// solver.uno Node.js SDK. Zero dependencies: uses the global fetch of Node.js 20+.

export const VERSION = '0.1.0';
export const DEFAULT_BASE_URL = 'https://api.solver.uno';
const USER_AGENT = `solveruno-node/${VERSION}`;

export const TASK_TYPES = Object.freeze([
  'recaptcha-v2',
  'recaptcha-v3',
  'recaptcha-mobile',
  'hcaptcha',
  'turnstile',
  'geetest-v3',
  'geetest-v4',
  'funcaptcha',
  'datadome',
  'cloudflare-challenge',
  'aws-waf',
  'mtcaptcha',
  'akamai',
  'imperva',
  'kasada',
  'image-to-text',
]);

export const ErrorCode = Object.freeze({
  KEY_INVALID: 'KEY_INVALID',
  KEY_REVOKED: 'KEY_REVOKED',
  KEY_EXPIRED: 'KEY_EXPIRED',
  IP_NOT_ALLOWED: 'IP_NOT_ALLOWED',
  SCOPE_MISSING: 'SCOPE_MISSING',
  RATE_LIMITED: 'RATE_LIMITED',
  DAILY_LIMIT_REACHED: 'DAILY_LIMIT_REACHED',
  BUDGET_EXCEEDED: 'BUDGET_EXCEEDED',
  BALANCE_INSUFFICIENT: 'BALANCE_INSUFFICIENT',
  TYPE_DISABLED: 'TYPE_DISABLED',
  NO_PROVIDER: 'NO_PROVIDER',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  TASK_NOT_FOUND: 'TASK_NOT_FOUND',
  TASK_TIMEOUT: 'TASK_TIMEOUT',
  MAINTENANCE: 'MAINTENANCE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
});

// ---------------------------------------------------------------------------
// Errors

export class SolverUnoError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class ConfigurationError extends SolverUnoError {}

export class ApiError extends SolverUnoError {
  constructor({ status, code = null, message = null, requestId = null, docs = null, fields = [], retryAfter = null, body = null, idempotencyKey = null }) {
    const head = code ? `${status} ${code}` : `${status}`;
    super(`${head}${message ? `: ${message}` : ''}${requestId ? ` (request ${requestId})` : ''}`);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.docs = docs;
    this.fields = fields;
    this.retryAfter = retryAfter;
    this.body = body;
    this.idempotencyKey = idempotencyKey;
  }
}

export class ValidationError extends ApiError {}
export class AuthenticationError extends ApiError {}
export class InsufficientFundsError extends ApiError {}
export class PermissionDeniedError extends ApiError {}
export class NotFoundError extends ApiError {}
export class RateLimitError extends ApiError {}
export class ServerError extends ApiError {}

export class TaskFailedError extends SolverUnoError {
  constructor(task, idempotencyKey = null) {
    const code = typeof task.error?.code === 'string' ? task.error.code : null;
    const detail = typeof task.error?.message === 'string' ? task.error.message : null;
    super(`Task ${task.id} failed${code ? `: ${code}` : ''}${detail ? `: ${detail}` : ''}`);
    this.task = task;
    this.code = code;
    this.idempotencyKey = idempotencyKey;
  }
}

export class NetworkError extends SolverUnoError {
  constructor(message, { cause, isTimeout = false, idempotencyKey = null } = {}) {
    super(message, { cause });
    this.isTimeout = isTimeout;
    this.idempotencyKey = idempotencyKey;
  }
}

const STATUS_CLASSES = new Map([
  [400, ValidationError],
  [401, AuthenticationError],
  [402, InsufficientFundsError],
  [403, PermissionDeniedError],
  [404, NotFoundError],
  [429, RateLimitError],
]);

function apiErrorFor(status, text, headers, idempotencyKey) {
  let body = text;
  try {
    body = JSON.parse(text);
  } catch {
    // not JSON (for example an HTML page from a proxy): keep the raw text
  }
  const envelope = body !== null && typeof body === 'object' ? body.error : undefined;
  const detail = envelope !== null && typeof envelope === 'object' ? envelope : {};
  const str = (v) => (typeof v === 'string' && v !== '' ? v : null);
  const ErrorClass = STATUS_CLASSES.get(status) ?? (status >= 500 && status <= 599 ? ServerError : ApiError);
  return new ErrorClass({
    status,
    code: str(detail.code),
    message: str(detail.message) ?? str(envelope) ?? `HTTP ${status}`,
    requestId: str(detail.requestId) ?? headers.get('x-request-id'),
    docs: str(detail.docs),
    fields: Array.isArray(detail.fields) ? detail.fields : [],
    retryAfter: parseRetryAfter(headers.get('retry-after')),
    body,
    idempotencyKey,
  });
}

function parseRetryAfter(value) {
  // An HTTP-date Retry-After is treated as absent.
  return value !== null && /^\d+$/.test(value.trim()) ? Number(value.trim()) : null;
}

function isRetryable(error) {
  if (error instanceof NetworkError) return true;
  if (!(error instanceof ApiError)) return false;
  if (error.status === 429) return error.code !== ErrorCode.DAILY_LIMIT_REACHED;
  return [500, 502, 503, 504].includes(error.status);
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

// ---------------------------------------------------------------------------
// Client

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const IDEMPOTENCY_KEY = /^[\x20-\x7E]{1,128}$/;
const VERDICTS = new Set(['good', 'incorrect']);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function toDate(value, name) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) throw new ConfigurationError(`${name} is an invalid Date`);
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'string' && value !== '') return value;
  throw new ConfigurationError(`${name} must be a YYYY-MM-DD string or a Date`);
}

export class Client {
  #apiKey;
  #baseUrl;
  #timeoutMs;
  #maxRetries;
  #fetch;

  constructor({ apiKey, baseUrl = DEFAULT_BASE_URL, timeoutMs = 130_000, maxRetries = 3, fetch: fetchImpl } = {}) {
    const key = (typeof apiKey === 'string' ? apiKey.trim() : '') || (globalThis.process?.env?.SOLVER_UNO_KEY ?? '').trim();
    if (!key) throw new ConfigurationError('No API key: pass { apiKey } or set the SOLVER_UNO_KEY environment variable');

    let url;
    try {
      url = new URL(baseUrl);
    } catch {
      throw new ConfigurationError(`Invalid base URL: ${baseUrl}`);
    }
    // The key must never travel in clear text: plain http is accepted for local test servers only.
    if (!(url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname)))) {
      throw new ConfigurationError(`Base URL must use https:// (http:// only for localhost): ${baseUrl}`);
    }
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new ConfigurationError('timeoutMs must be a positive number');
    if (!Number.isInteger(maxRetries) || maxRetries < 0) throw new ConfigurationError('maxRetries must be a non-negative integer');
    const fetchFn = fetchImpl ?? globalThis.fetch;
    if (typeof fetchFn !== 'function') throw new ConfigurationError('No fetch implementation available (Node.js 20+ is required)');

    this.#apiKey = key;
    this.#baseUrl = String(baseUrl).replace(/\/+$/, '');
    this.#timeoutMs = timeoutMs;
    this.#maxRetries = maxRetries;
    this.#fetch = fetchFn;
  }

  get baseUrl() {
    return this.#baseUrl;
  }

  [Symbol.for('nodejs.util.inspect.custom')]() {
    return `Client { baseUrl: '${this.#baseUrl}', apiKey: '***' }`;
  }

  toJSON() {
    return { baseUrl: this.#baseUrl, apiKey: '***' };
  }

  async solve(type, params = {}, { wait, idempotencyKey, signal } = {}) {
    if (typeof type !== 'string' || type === '') throw new ConfigurationError('type must be a non-empty string');
    if (!isPlainObject(params)) throw new ConfigurationError('params must be an object');
    if (wait !== undefined && (!Number.isInteger(wait) || wait < 1 || wait > 120)) {
      throw new ConfigurationError('wait must be an integer from 1 to 120');
    }
    if (idempotencyKey !== undefined && (typeof idempotencyKey !== 'string' || !IDEMPOTENCY_KEY.test(idempotencyKey))) {
      throw new ConfigurationError('idempotencyKey must be 1 to 128 printable ASCII characters');
    }
    // One key per solve call, reused on every retry, so a retried request reattaches to the same task.
    const key = idempotencyKey ?? globalThis.crypto.randomUUID();
    const body = { type };
    for (const [name, value] of Object.entries(params)) {
      if (name !== 'type' && value !== undefined && value !== null) body[name] = value;
    }
    const task = await this.#request('POST', '/v1/solve', {
      query: wait === undefined ? undefined : { wait: String(wait) },
      body,
      idempotencyKey: key,
      signal,
    });
    assertTask(task);
    if (task.status === 'failed') throw new TaskFailedError(task, key);
    return task;
  }

  async getTask(id, { signal } = {}) {
    if (typeof id !== 'string' || id === '') throw new ConfigurationError('id must be a non-empty string');
    const task = await this.#request('GET', `/v1/tasks/${encodeURIComponent(id)}`, { signal });
    assertTask(task);
    return task;
  }

  async reportTask(id, verdict, { signal } = {}) {
    if (typeof id !== 'string' || id === '') throw new ConfigurationError('id must be a non-empty string');
    if (!VERDICTS.has(verdict)) throw new ConfigurationError("verdict must be 'good' or 'incorrect'");
    await this.#request('POST', `/v1/tasks/${encodeURIComponent(id)}/report`, { body: { verdict }, signal });
  }

  getBalance({ signal } = {}) {
    return this.#request('GET', '/v1/balance', { signal });
  }

  getUsage(from, to, { groupBy, signal } = {}) {
    const query = { from: toDate(from, 'from'), to: toDate(to, 'to') };
    if (groupBy !== undefined) query.groupBy = groupBy;
    return this.#request('GET', '/v1/usage', { query, signal });
  }

  getPublicPlans({ signal } = {}) {
    // Public endpoint: the key is not sent (least privilege).
    return this.#request('GET', '/v1/public/plans', { auth: false, signal });
  }

  async #request(method, path, { query, body, auth = true, idempotencyKey = null, signal } = {}) {
    const url = this.#baseUrl + path + (query ? `?${new URLSearchParams(query)}` : '');
    const headers = { Accept: 'application/json', 'User-Agent': USER_AGENT };
    if (auth) headers.Authorization = `Bearer ${this.#apiKey}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt++) {
      let error;
      try {
        return await this.#attempt(method, url, headers, payload, signal, idempotencyKey);
      } catch (err) {
        if (!(err instanceof ApiError || err instanceof NetworkError)) throw err;
        error = err;
      }
      const retryAfter = error instanceof ApiError ? error.retryAfter : null;
      if (attempt >= this.#maxRetries || !isRetryable(error) || (retryAfter !== null && retryAfter > 60)) throw error;
      const base = retryAfter ?? Math.min(2 ** attempt, 16);
      await sleep((base + Math.random() * base) * 1000, signal);
    }
  }

  async #attempt(method, url, headers, payload, signal, idempotencyKey) {
    if (signal?.aborted) throw signal.reason;
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.#timeoutMs);
    const onAbort = () => controller.abort(signal.reason);
    signal?.addEventListener('abort', onAbort, { once: true });

    let response;
    let text;
    try {
      response = await this.#fetch(url, { method, headers, body: payload, signal: controller.signal });
      text = await response.text(); // the timeout covers the whole body, not just the headers
    } catch (err) {
      if (signal?.aborted && !timedOut) throw signal.reason ?? err; // caller cancellation is not wrapped
      const reason = err?.cause?.code ?? err?.cause?.message ?? err?.message ?? String(err);
      throw new NetworkError(timedOut ? `Request timed out after ${this.#timeoutMs} ms` : `Network error: ${reason}`, {
        cause: err,
        isTimeout: timedOut,
        idempotencyKey,
      });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }

    if (!response.ok) throw apiErrorFor(response.status, text, response.headers, idempotencyKey);
    if (response.status === 204 || text === '') return undefined;
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new SolverUnoError(`Invalid JSON in a ${response.status} response`, { cause: err });
    }
    if (!isPlainObject(data)) throw new SolverUnoError(`Unexpected response shape (status ${response.status})`);
    return data;
  }
}

function assertTask(task) {
  if (!isPlainObject(task) || typeof task.id !== 'string' || typeof task.status !== 'string') {
    throw new SolverUnoError('Unexpected response shape: not a task');
  }
}
