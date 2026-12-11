import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { inspect } from 'node:util';
import {
  Client,
  VERSION,
  TASK_TYPES,
  SolverUnoError,
  ConfigurationError,
  ApiError,
  ValidationError,
  AuthenticationError,
  InsufficientFundsError,
  NotFoundError,
  RateLimitError,
  ServerError,
  TaskFailedError,
  NetworkError,
} from '../src/index.js';

const KEY = 'uno_test_example';
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const TURNSTILE = { websiteURL: 'https://example.com/login', websiteKey: '0x4AAAAAAAXXXXXXXXXXXXXX' };

const FIXTURES = {
  task_ready: {
    id: '0193a5b2-7c41-7e2a-9f3d-5b8c1e6a4d20',
    type: 'turnstile',
    status: 'ready',
    solution: { token: 'uno_test_9f2c41d07a8e4b6c93d15e0a7b2c8f64' },
    createdAt: '2026-11-04T12:00:00Z',
    finishedAt: '2026-11-04T12:00:01Z',
    futureField: true,
  },
  task_failed: {
    id: '0193a5b2-7c41-7e2a-9f3d-5b8c1e6a4d21',
    type: 'turnstile',
    status: 'failed',
    error: {
      code: 'TASK_TIMEOUT',
      message: 'The task could not be solved in time.',
      docs: 'https://solver.uno/en/docs/errors#task_timeout',
      requestId: 'req_test_2',
    },
    createdAt: '2026-11-04T12:00:00Z',
    finishedAt: '2026-11-04T12:02:00Z',
  },
  balance: { balanceMilliCents: 1250000, balanceUsd: '12.50', currency: 'USD' },
  usage: {
    from: '2026-11-01',
    to: '2026-11-04',
    days: [{ type: 'turnstile', solved: 120, failed: 3, costMilliCents: 12000, costUsd: '0.12' }],
  },
  plans: {
    plans: [
      {
        id: '0190f1d2-7a3b-7c4d-8e5f-6a7b8c9d0e1f',
        name: '1 Day Unlimited',
        kind: 'unlimited',
        period: 'daily',
        priceMilliCents: 15000000,
        priceUsd: '150.00',
        discountPct: 0,
        finalPriceMilliCents: 15000000,
        finalPriceUsd: '150.00',
        solvesPerMinute: 3500,
        threadLimit: 1500,
        rpsLimit: null,
        dailySolveLimit: null,
        includedSolves: 0,
        allowedTypes: ['turnstile'],
        priority: 0,
      },
    ],
    generatedAt: '2026-11-04T12:00:00Z',
  },
};

const ok = (body) => ({ status: 200, body });
function envelope(status, code, message, requestId, extra = {}, headers = {}) {
  return {
    status,
    headers: { 'X-Request-Id': requestId, ...headers },
    body: {
      error: { code, message, docs: `https://solver.uno/en/docs/errors#${code.toLowerCase()}`, requestId, ...extra },
    },
  };
}
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// In-process mock of the API on 127.0.0.1 that records every request.
async function mock(t, handler) {
  const requests = [];
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', async () => {
      const url = new URL(req.url, 'http://127.0.0.1');
      const record = {
        method: req.method,
        path: url.pathname,
        query: url.search.slice(1),
        headers: req.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      };
      requests.push(record);
      const reply = await handler(record, requests.length - 1);
      if (res.destroyed) return;
      const headers = { ...reply.headers };
      let payload = '';
      if (reply.body !== undefined) {
        payload = typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body);
        headers['Content-Type'] ??= 'application/json';
      }
      res.writeHead(reply.status, headers);
      res.end(payload);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  return { baseUrl: `http://127.0.0.1:${server.address().port}`, requests };
}

function client(baseUrl, options = {}) {
  return new Client({ apiKey: KEY, baseUrl, ...options });
}

test('T1 solve_success', async (t) => {
  const api = await mock(t, () => ok(FIXTURES.task_ready));
  const c = client(api.baseUrl);

  const task = await c.solve('turnstile', TURNSTILE);
  assert.equal(api.requests.length, 1);
  const [req] = api.requests;
  assert.equal(req.method, 'POST');
  assert.equal(req.path, '/v1/solve');
  assert.equal(req.query, '');
  assert.equal(req.headers.authorization, `Bearer ${KEY}`);
  assert.equal(req.headers['user-agent'], `solveruno-node/${VERSION}`);
  assert.equal(req.headers['content-type'], 'application/json');
  assert.equal(req.headers.accept, 'application/json');
  assert.match(req.headers['idempotency-key'], UUID_V4);
  assert.equal(
    req.body,
    '{"type":"turnstile","websiteURL":"https://example.com/login","websiteKey":"0x4AAAAAAAXXXXXXXXXXXXXX"}',
  );
  assert.equal(task.status, 'ready');
  assert.equal(task.solution.token, 'uno_test_9f2c41d07a8e4b6c93d15e0a7b2c8f64');
  assert.equal(task.futureField, true);

  await c.solve('turnstile', { ...TURNSTILE, action: undefined, data: null }, { wait: 30 });
  assert.equal(api.requests[1].query, 'wait=30');
  assert.doesNotMatch(api.requests[1].body, /null|action|data/);
});

test('T2 solve_task_failed', async (t) => {
  const api = await mock(t, () => ok(FIXTURES.task_failed));
  const err = await client(api.baseUrl)
    .solve('turnstile', TURNSTILE)
    .catch((e) => e);
  assert.ok(err instanceof TaskFailedError);
  assert.ok(err instanceof SolverUnoError);
  assert.equal(err.code, 'TASK_TIMEOUT');
  assert.equal(err.task.id, FIXTURES.task_failed.id);
  assert.equal(err.idempotencyKey, api.requests[0].headers['idempotency-key']);
  assert.equal(api.requests.length, 1);
});

test('T3 auth_error', async (t) => {
  const api = await mock(t, () => envelope(401, 'KEY_INVALID', 'The API key is not valid.', 'req_test_1'));
  const err = await client(api.baseUrl)
    .getBalance()
    .catch((e) => e);
  assert.ok(err instanceof AuthenticationError);
  assert.ok(err instanceof ApiError);
  assert.equal(err.name, 'AuthenticationError');
  assert.equal(err.status, 401);
  assert.equal(err.code, 'KEY_INVALID');
  assert.equal(err.requestId, 'req_test_1');
  assert.equal(err.docs, 'https://solver.uno/en/docs/errors#key_invalid');
  assert.equal(err.body.error.code, 'KEY_INVALID');
  assert.equal(err.message, '401 KEY_INVALID: The API key is not valid. (request req_test_1)');
  assert.equal(api.requests.length, 1);
  for (const text of [err.message, String(err), err.stack, inspect(err), JSON.stringify(err)]) {
    assert.ok(!text.includes(KEY), 'the key must not leak');
  }
  const c = client(api.baseUrl);
  assert.ok(!inspect(c).includes(KEY));
  assert.ok(!JSON.stringify(c).includes(KEY));
});

test('T4 validation_error', async (t) => {
  const fields = [{ field: 'websiteKey', message: 'is required' }];
  const api = await mock(t, () => envelope(400, 'VALIDATION_FAILED', 'Invalid request.', 'req_test_4', { fields }));
  const err = await client(api.baseUrl)
    .solve('turnstile', { websiteURL: 'https://example.com/login' })
    .catch((e) => e);
  assert.ok(err instanceof ValidationError);
  assert.deepEqual(err.fields, fields);
  assert.equal(err.idempotencyKey, api.requests[0].headers['idempotency-key']);
  assert.equal(api.requests.length, 1);
});

test('T5 balance_error', async (t) => {
  const api = await mock(t, () => envelope(402, 'BALANCE_INSUFFICIENT', 'Top up your balance.', 'req_test_5'));
  const err = await client(api.baseUrl)
    .solve('turnstile', TURNSTILE)
    .catch((e) => e);
  assert.ok(err instanceof InsufficientFundsError);
  assert.equal(err.code, 'BALANCE_INSUFFICIENT');
  assert.equal(api.requests.length, 1);
});

test('T6 rate_limit_retry_after', async (t) => {
  const api = await mock(t, (_req, i) =>
    i === 0
      ? envelope(429, 'RATE_LIMITED', 'Slow down.', 'req_test_6', {}, { 'Retry-After': '1' })
      : ok(FIXTURES.task_ready),
  );
  const started = performance.now();
  const task = await client(api.baseUrl).solve('turnstile', TURNSTILE);
  const elapsed = performance.now() - started;
  assert.equal(task.status, 'ready');
  assert.equal(api.requests.length, 2);
  assert.ok(elapsed >= 1000, `elapsed ${elapsed} ms`);
  assert.equal(api.requests[0].headers['idempotency-key'], api.requests[1].headers['idempotency-key']);
});

test('T7 daily_limit_not_retried', async (t) => {
  const api = await mock(t, () =>
    envelope(429, 'DAILY_LIMIT_REACHED', 'Daily limit reached.', 'req_test_7', {}, { 'Retry-After': '1' }),
  );
  const err = await client(api.baseUrl)
    .solve('turnstile', TURNSTILE)
    .catch((e) => e);
  assert.ok(err instanceof RateLimitError);
  assert.equal(err.code, 'DAILY_LIMIT_REACHED');
  assert.equal(err.retryAfter, 1);
  assert.equal(api.requests.length, 1);
});

test('T8 server_error_exhausted', async (t) => {
  const api = await mock(t, () => envelope(500, 'INTERNAL_ERROR', 'Something went wrong.', 'req_test_8'));
  const err = await client(api.baseUrl, { maxRetries: 2 })
    .getBalance()
    .catch((e) => e);
  assert.ok(err instanceof ServerError);
  assert.equal(err.code, 'INTERNAL_ERROR');
  assert.equal(api.requests.length, 3);
});

test('T9 timeout', async (t) => {
  const api = await mock(t, async () => {
    await delay(2000);
    return ok(FIXTURES.task_ready);
  });
  const started = performance.now();
  const err = await client(api.baseUrl, { timeoutMs: 500, maxRetries: 0 })
    .solve('turnstile', TURNSTILE)
    .catch((e) => e);
  assert.ok(err instanceof NetworkError);
  assert.equal(err.isTimeout, true);
  assert.match(err.idempotencyKey, UUID_V4);
  assert.ok(performance.now() - started < 2000);
});

test('T10 idempotency_key_reuse', async (t) => {
  const api = await mock(t, async (_req, i) => {
    if (i === 0) await delay(1000);
    return ok(FIXTURES.task_ready);
  });
  const c = client(api.baseUrl, { timeoutMs: 500 });
  await c.solve('turnstile', TURNSTILE);
  assert.equal(api.requests.length, 2);
  const first = api.requests[0].headers['idempotency-key'];
  assert.equal(api.requests[1].headers['idempotency-key'], first);

  await c.solve('turnstile', TURNSTILE);
  assert.notEqual(api.requests[2].headers['idempotency-key'], first);

  await c.solve('turnstile', TURNSTILE, { idempotencyKey: 'order-42' });
  assert.equal(api.requests[3].headers['idempotency-key'], 'order-42');
});

test('T11 connection_refused', async () => {
  const server = http.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  const err = await client(`http://127.0.0.1:${port}`, { maxRetries: 0 })
    .getBalance()
    .catch((e) => e);
  assert.ok(err instanceof NetworkError);
  assert.equal(err.isTimeout, false);
  assert.ok(err.cause);
});

test('T12 get_task', async (t) => {
  const api = await mock(t, (req) =>
    req.path === `/v1/tasks/${FIXTURES.task_failed.id}`
      ? ok(FIXTURES.task_failed)
      : envelope(404, 'TASK_NOT_FOUND', 'No such task.', 'req_test_12'),
  );
  const c = client(api.baseUrl);
  const task = await c.getTask(FIXTURES.task_failed.id);
  assert.equal(task.status, 'failed');
  assert.equal(task.error.code, 'TASK_TIMEOUT');
  assert.equal(api.requests[0].method, 'GET');
  assert.equal(api.requests[0].headers.authorization, `Bearer ${KEY}`);
  const err = await c.getTask('00000000-0000-4000-8000-000000000000').catch((e) => e);
  assert.ok(err instanceof NotFoundError);
  assert.equal(err.code, 'TASK_NOT_FOUND');
});

test('T13 report_task', async (t) => {
  const api = await mock(t, () => ({ status: 204 }));
  const result = await client(api.baseUrl).reportTask(FIXTURES.task_ready.id, 'good');
  assert.equal(result, undefined);
  assert.equal(api.requests.length, 1);
  assert.equal(api.requests[0].method, 'POST');
  assert.equal(api.requests[0].path, `/v1/tasks/${FIXTURES.task_ready.id}/report`);
  assert.equal(api.requests[0].body, '{"verdict":"good"}');
});

test('T14 account_and_plans', async (t) => {
  const api = await mock(t, (req) => {
    if (req.path === '/v1/balance') return ok(FIXTURES.balance);
    if (req.path === '/v1/usage') return ok(FIXTURES.usage);
    return ok(FIXTURES.plans);
  });
  const c = client(api.baseUrl);

  const balance = await c.getBalance();
  assert.equal(balance.balanceMilliCents, 1250000);
  assert.equal(balance.balanceUsd, '12.50');
  assert.equal(balance.currency, 'USD');

  const usage = await c.getUsage('2026-11-01', new Date(Date.UTC(2026, 10, 4)), { groupBy: 'type' });
  assert.equal(api.requests[1].query, 'from=2026-11-01&to=2026-11-04&groupBy=type');
  assert.equal(usage.days[0].type, 'turnstile');
  assert.equal(usage.days[0].solved, 120);
  assert.equal(usage.days[0].costUsd, '0.12');

  const plans = await c.getPublicPlans();
  assert.equal(api.requests[2].path, '/v1/public/plans');
  assert.equal(api.requests[2].headers.authorization, undefined);
  assert.equal(plans.plans[0].rpsLimit, null);
  assert.equal(plans.plans[0].dailySolveLimit, null);
  assert.deepEqual(plans.plans[0].allowedTypes, ['turnstile']);
  assert.equal(plans.generatedAt, '2026-11-04T12:00:00Z');
});

test('T15 configuration', async (t) => {
  const saved = process.env.SOLVER_UNO_KEY;
  t.after(() => {
    if (saved === undefined) delete process.env.SOLVER_UNO_KEY;
    else process.env.SOLVER_UNO_KEY = saved;
  });
  const api = await mock(t, () => ok(FIXTURES.balance));

  process.env.SOLVER_UNO_KEY = '  uno_test_from_env  ';
  await new Client({ baseUrl: api.baseUrl }).getBalance();
  assert.equal(api.requests[0].headers.authorization, 'Bearer uno_test_from_env');
  await new Client({ apiKey: KEY, baseUrl: api.baseUrl }).getBalance();
  assert.equal(api.requests[1].headers.authorization, `Bearer ${KEY}`);

  delete process.env.SOLVER_UNO_KEY;
  assert.throws(() => new Client({ baseUrl: api.baseUrl }), ConfigurationError);
  assert.throws(() => new Client({ apiKey: '   ', baseUrl: api.baseUrl }), ConfigurationError);
  assert.equal(api.requests.length, 2);

  assert.throws(() => client('http://example.com'), ConfigurationError);
  assert.throws(() => client('not a url'), ConfigurationError);
  const local = client(`${api.baseUrl}/`);
  assert.equal(local.baseUrl, api.baseUrl);
  assert.equal(client(undefined).baseUrl, 'https://api.solver.uno');

  for (const wait of [0, 121, 1.5]) {
    await assert.rejects(local.solve('turnstile', TURNSTILE, { wait }), ConfigurationError);
  }
  await assert.rejects(local.solve('turnstile', TURNSTILE, { idempotencyKey: 'x'.repeat(129) }), ConfigurationError);
  await assert.rejects(local.solve('turnstile', TURNSTILE, { idempotencyKey: 'bad\nkey' }), ConfigurationError);
  await assert.rejects(local.solve('', TURNSTILE), ConfigurationError);
  await assert.rejects(local.reportTask('id', 'bad'), ConfigurationError);
  assert.equal(api.requests.length, 2);
});

test('T16 builders', async (t) => {
  // Node has no builder classes: solve(type, params) sends `type` first, then the wire names as given.
  const REQUIRED = {
    'recaptcha-v2': ['websiteURL', 'websiteKey'],
    'recaptcha-v3': ['websiteURL', 'websiteKey', 'pageAction'],
    'recaptcha-mobile': ['appPackageName', 'appKey', 'appAction'],
    hcaptcha: ['websiteURL', 'websiteKey'],
    turnstile: ['websiteURL', 'websiteKey'],
    'geetest-v3': ['websiteURL', 'gt', 'challenge'],
    'geetest-v4': ['websiteURL', 'captchaId'],
    funcaptcha: ['websiteURL', 'websitePublicKey'],
    datadome: ['websiteURL', 'captchaUrl', 'proxy', 'userAgent'],
    'cloudflare-challenge': ['websiteURL', 'proxy', 'userAgent'],
    'aws-waf': ['websiteURL', 'websiteKey', 'iv', 'context'],
    mtcaptcha: ['websiteURL', 'websiteKey'],
    akamai: ['websiteURL', 'proxy', 'userAgent'],
    imperva: ['websiteURL', 'scriptUrl', 'cookies', 'proxy'],
    kasada: ['websiteURL', 'proxy', 'userAgent'],
    'image-to-text': ['body'],
  };
  assert.deepEqual([...TASK_TYPES], Object.keys(REQUIRED));
  assert.equal(TASK_TYPES.length, 16);

  const api = await mock(t, () => ok(FIXTURES.task_ready));
  const c = client(api.baseUrl);
  for (const [i, type] of TASK_TYPES.entries()) {
    const params = Object.fromEntries(REQUIRED[type].map((name) => [name, `v-${name}`]));
    await c.solve(type, { ...params, callbackUrl: undefined, proxy: params.proxy ?? null });
    const sent = JSON.parse(api.requests[i].body);
    assert.deepEqual(Object.keys(sent), ['type', ...REQUIRED[type]], type);
    assert.equal(sent.type, type);
  }

  const exact = [
    ['recaptcha-v2', { websiteURL: 'u', websiteKey: 'k', dataS: 's', isInvisible: true }],
    ['funcaptcha', { websiteURL: 'u', websitePublicKey: 'k', funcaptchaApiJSSubdomain: 'client-api.example.com' }],
    ['image-to-text', { body: 'iVBORw0KGgo=', case: true, minLength: 4 }],
    ['recaptcha-v3', { websiteURL: 'u', websiteKey: 'k', pageAction: 'login', minScore: 0.7 }],
  ];
  for (const [type, params] of exact) {
    await c.solve(type, params);
    assert.equal(api.requests.at(-1).body, JSON.stringify({ type, ...params }));
  }
});

test('T17 non_json_error', async (t) => {
  const api = await mock(t, () => ({
    status: 502,
    headers: { 'Content-Type': 'text/html' },
    body: '<html><body>Bad Gateway</body></html>',
  }));
  const err = await client(api.baseUrl, { maxRetries: 0 })
    .getBalance()
    .catch((e) => e);
  assert.ok(err instanceof ServerError);
  assert.equal(err.status, 502);
  assert.equal(err.code, null);
  assert.equal(err.body, '<html><body>Bad Gateway</body></html>');
  assert.equal(api.requests.length, 1);
});

test('caller cancellation stops at once and is not wrapped', async (t) => {
  const api = await mock(t, () => envelope(503, 'MAINTENANCE', 'Back soon.', 'req_test_c', {}, { 'Retry-After': '30' }));
  const controller = new AbortController();
  setTimeout(() => controller.abort(new Error('stop')), 200);
  const started = performance.now();
  const err = await client(api.baseUrl)
    .getBalance({ signal: controller.signal })
    .catch((e) => e);
  assert.equal(err.message, 'stop');
  assert.ok(!(err instanceof SolverUnoError));
  assert.ok(performance.now() - started < 5000);
  assert.equal(api.requests.length, 1);
});

test('a Retry-After above 60 seconds is not waited for', async (t) => {
  const api = await mock(t, () => envelope(503, 'NO_PROVIDER', 'Busy.', 'req_test_r', {}, { 'Retry-After': '61' }));
  const err = await client(api.baseUrl)
    .getBalance()
    .catch((e) => e);
  assert.ok(err instanceof ServerError);
  assert.equal(err.retryAfter, 61);
  assert.equal(api.requests.length, 1);
});
