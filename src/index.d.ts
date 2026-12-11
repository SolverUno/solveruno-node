// Type declarations for the solver.uno Node.js SDK. Parameter names are the exact wire names of the API.

export declare const VERSION: '0.1.0';
export declare const DEFAULT_BASE_URL: 'https://api.solver.uno';

export type TaskType =
  | 'recaptcha-v2'
  | 'recaptcha-v3'
  | 'recaptcha-mobile'
  | 'hcaptcha'
  | 'turnstile'
  | 'geetest-v3'
  | 'geetest-v4'
  | 'funcaptcha'
  | 'datadome'
  | 'cloudflare-challenge'
  | 'aws-waf'
  | 'mtcaptcha'
  | 'akamai'
  | 'imperva'
  | 'kasada'
  | 'image-to-text';

export declare const TASK_TYPES: readonly TaskType[];

export type ErrorCodeValue =
  | 'KEY_INVALID'
  | 'KEY_REVOKED'
  | 'KEY_EXPIRED'
  | 'IP_NOT_ALLOWED'
  | 'SCOPE_MISSING'
  | 'RATE_LIMITED'
  | 'DAILY_LIMIT_REACHED'
  | 'BUDGET_EXCEEDED'
  | 'BALANCE_INSUFFICIENT'
  | 'TYPE_DISABLED'
  | 'NO_PROVIDER'
  | 'VALIDATION_FAILED'
  | 'TASK_NOT_FOUND'
  | 'TASK_TIMEOUT'
  | 'MAINTENANCE'
  | 'INTERNAL_ERROR';

export declare const ErrorCode: { readonly [K in ErrorCodeValue]: K };

// ---------------------------------------------------------------------------
// Parameters per captcha type

/** Optional on every type. */
export interface CommonParams {
  /** HTTPS URL registered as a webhook endpoint in the panel; receives the finished task. */
  callbackUrl?: string;
}

export interface RecaptchaV2Params extends CommonParams {
  websiteURL: string;
  websiteKey: string;
  isInvisible?: boolean;
  isEnterprise?: boolean;
  enterprisePayload?: Record<string, unknown>;
  dataS?: string;
  apiDomain?: 'google.com' | 'recaptcha.net';
  /** Cookie header form: `a=1; b=2`. */
  cookies?: string;
  proxy?: string;
  userAgent?: string;
}

export interface RecaptchaV3Params extends CommonParams {
  websiteURL: string;
  websiteKey: string;
  pageAction: string;
  /** 0.1 to 0.9. */
  minScore?: number;
  isEnterprise?: boolean;
  apiDomain?: 'google.com' | 'recaptcha.net';
  cookies?: string;
  proxy?: string;
  userAgent?: string;
}

export interface RecaptchaMobileParams extends CommonParams {
  appPackageName: string;
  appKey: string;
  appAction: string;
  appDevice?: 'android' | 'ios';
  proxy?: string;
}

export interface HcaptchaParams extends CommonParams {
  websiteURL: string;
  websiteKey: string;
  isInvisible?: boolean;
  isEnterprise?: boolean;
  enterprisePayload?: Record<string, unknown>;
  proxy?: string;
  userAgent?: string;
}

export interface TurnstileParams extends CommonParams {
  websiteURL: string;
  websiteKey: string;
  action?: string;
  data?: string;
  pageData?: string;
  proxy?: string;
  userAgent?: string;
}

export interface GeetestV3Params extends CommonParams {
  websiteURL: string;
  gt: string;
  challenge: string;
  geetestApiServerSubdomain?: string;
  proxy?: string;
  userAgent?: string;
}

export interface GeetestV4Params extends CommonParams {
  websiteURL: string;
  captchaId: string;
  proxy?: string;
  userAgent?: string;
}

export interface FuncaptchaParams extends CommonParams {
  websiteURL: string;
  websitePublicKey: string;
  funcaptchaApiJSSubdomain?: string;
  /** A JSON string. */
  data?: string;
  proxy?: string;
  userAgent?: string;
}

export interface DatadomeParams extends CommonParams {
  websiteURL: string;
  captchaUrl: string;
  proxy: string;
  userAgent: string;
}

export interface CloudflareChallengeParams extends CommonParams {
  websiteURL: string;
  proxy: string;
  userAgent: string;
  variant?: 'waf' | 'interstitial' | 'uam' | 'js';
  html?: string;
  mode?: 'cookie' | 'token';
  /** Required when `mode` is `token`, rejected otherwise. */
  websiteKey?: string;
  pageAction?: string;
  data?: string;
  pageData?: string;
}

export interface AwsWafParams extends CommonParams {
  websiteURL: string;
  websiteKey: string;
  iv: string;
  context: string;
  challengeScript?: string;
  captchaScript?: string;
  proxy?: string;
}

export interface MtcaptchaParams extends CommonParams {
  websiteURL: string;
  websiteKey: string;
  proxy?: string;
  userAgent?: string;
}

export interface AkamaiParams extends CommonParams {
  websiteURL: string;
  proxy: string;
  userAgent: string;
  scriptUrl?: string;
  cookies?: string;
  version?: '2' | '3';
  acceptLanguage?: string;
}

export interface ImpervaParams extends CommonParams {
  websiteURL: string;
  scriptUrl: string;
  cookies: string;
  proxy: string;
  reese84Endpoint?: string;
  userAgent?: string;
}

export interface KasadaParams extends CommonParams {
  websiteURL: string;
  proxy: string;
  userAgent: string;
  scriptUrl?: string;
}

export interface ImageToTextParams extends CommonParams {
  /** Base64 PNG, JPEG or GIF without a `data:` prefix. */
  body: string;
  /** Case-sensitive answer. */
  case?: boolean;
  minLength?: number;
  maxLength?: number;
  comment?: string;
}

export interface ParamsByType {
  'recaptcha-v2': RecaptchaV2Params;
  'recaptcha-v3': RecaptchaV3Params;
  'recaptcha-mobile': RecaptchaMobileParams;
  hcaptcha: HcaptchaParams;
  turnstile: TurnstileParams;
  'geetest-v3': GeetestV3Params;
  'geetest-v4': GeetestV4Params;
  funcaptcha: FuncaptchaParams;
  datadome: DatadomeParams;
  'cloudflare-challenge': CloudflareChallengeParams;
  'aws-waf': AwsWafParams;
  mtcaptcha: MtcaptchaParams;
  akamai: AkamaiParams;
  imperva: ImpervaParams;
  kasada: KasadaParams;
  'image-to-text': ImageToTextParams;
}

/** Parameters for a known type; any object for a type this version does not know yet. */
export type ParamsFor<T extends string> = T extends TaskType ? ParamsByType[T] : Record<string, unknown>;

// ---------------------------------------------------------------------------
// Responses

export type TaskStatus = 'queued' | 'solving' | 'ready' | 'failed';

export interface FieldError {
  field: string;
  message: string;
}

export interface ErrorDetail {
  code: string;
  /** For humans; never parse it. */
  message: string;
  docs?: string;
  requestId?: string;
  fields?: FieldError[];
}

/**
 * The solution object as the API sent it. Which fields are present depends on the type;
 * a sandbox key returns `{ token: 'uno_test_...' }` for every type.
 */
export interface Solution {
  token?: string;
  userAgent?: string;
  challenge?: string;
  validate?: string;
  seccode?: string;
  captcha_id?: string;
  lot_number?: string;
  pass_token?: string;
  gen_time?: string;
  captcha_output?: string;
  cookie?: string;
  cookies?: Record<string, string>;
  headers?: Record<string, string>;
  text?: string;
  [field: string]: unknown;
}

export interface Task {
  id: string;
  type: TaskType | (string & {});
  status: TaskStatus | (string & {});
  solution?: Solution;
  error?: ErrorDetail;
  /** RFC 3339 timestamp. */
  createdAt: string;
  finishedAt?: string;
  /** 1 USD = 100000 milli-cents. Absent until ready, for failed tasks and for sandbox keys. */
  costMilliCents?: number;
  costUsd?: string;
  [field: string]: unknown;
}

export interface Balance {
  balanceMilliCents: number;
  balanceUsd: string;
  currency: string;
}

export interface UsageRow {
  date?: string;
  type?: TaskType | (string & {});
  keyId?: string;
  solved: number;
  failed: number;
  costMilliCents: number;
  costUsd: string;
}

export interface Usage {
  from: string;
  to: string;
  days: UsageRow[];
}

export interface Plan {
  id: string;
  name: string;
  kind: 'payg' | 'subscription' | 'unlimited' | 'pack' | (string & {});
  period: 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'lifetime' | (string & {}) | null;
  priceMilliCents: number;
  priceUsd: string;
  discountPct: number;
  finalPriceMilliCents: number;
  finalPriceUsd: string;
  solvesPerMinute: number | null;
  threadLimit: number | null;
  rpsLimit: number | null;
  dailySolveLimit: number | null;
  includedSolves: number;
  allowedTypes: Array<TaskType | (string & {})> | null;
  priority: number;
}

export interface PublicPlans {
  plans: Plan[];
  generatedAt: string;
}

// ---------------------------------------------------------------------------
// Client

export interface ClientOptions {
  /** Defaults to the SOLVER_UNO_KEY environment variable. */
  apiKey?: string;
  /** Defaults to https://api.solver.uno. Must be https:// (http:// only for localhost). */
  baseUrl?: string;
  /** Per HTTP attempt, connect plus full response. Default 130000. */
  timeoutMs?: number;
  /** Retries after the first attempt. Default 3; 0 disables. */
  maxRetries?: number;
  /** A fetch implementation, for tests or proxies. Defaults to the global fetch. */
  fetch?: typeof globalThis.fetch;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface SolveOptions extends RequestOptions {
  /** Seconds the server keeps the request open, 1 to 120. */
  wait?: number;
  /** 1 to 128 printable ASCII characters. A random UUID is used when omitted. */
  idempotencyKey?: string;
}

export interface UsageOptions extends RequestOptions {
  groupBy?: 'day' | 'type' | 'key';
}

export type Verdict = 'good' | 'incorrect';

export declare class Client {
  constructor(options?: ClientOptions);
  readonly baseUrl: string;
  solve<T extends TaskType | (string & {})>(type: T, params: ParamsFor<T>, options?: SolveOptions): Promise<Task>;
  getTask(id: string, options?: RequestOptions): Promise<Task>;
  reportTask(id: string, verdict: Verdict, options?: RequestOptions): Promise<void>;
  getBalance(options?: RequestOptions): Promise<Balance>;
  /** Inclusive UTC range of at most 90 days; a Date uses its UTC date part. */
  getUsage(from: string | Date, to: string | Date, options?: UsageOptions): Promise<Usage>;
  /** Unauthenticated: the key is not sent. */
  getPublicPlans(options?: RequestOptions): Promise<PublicPlans>;
  toJSON(): { baseUrl: string; apiKey: '***' };
}

// ---------------------------------------------------------------------------
// Errors

export declare class SolverUnoError extends Error {
  constructor(message?: string, options?: { cause?: unknown });
}

/** Missing key, bad base URL, bad option or argument. Raised before any request. */
export declare class ConfigurationError extends SolverUnoError {}

export interface ApiErrorInit {
  status: number;
  code?: string | null;
  message?: string | null;
  requestId?: string | null;
  docs?: string | null;
  fields?: FieldError[];
  retryAfter?: number | null;
  body?: unknown;
  idempotencyKey?: string | null;
}

/** Any non-2xx answer. */
export declare class ApiError extends SolverUnoError {
  constructor(init: ApiErrorInit);
  readonly status: number;
  readonly code: ErrorCodeValue | (string & {}) | null;
  readonly requestId: string | null;
  readonly docs: string | null;
  readonly fields: FieldError[];
  /** Seconds from the Retry-After header. */
  readonly retryAfter: number | null;
  /** Parsed JSON body, or the raw text when it was not JSON. */
  readonly body: unknown;
  /** Set on errors raised by `solve`. */
  readonly idempotencyKey: string | null;
}

/** 400 */
export declare class ValidationError extends ApiError {}
/** 401 */
export declare class AuthenticationError extends ApiError {}
/** 402 */
export declare class InsufficientFundsError extends ApiError {}
/** 403 */
export declare class PermissionDeniedError extends ApiError {}
/** 404 */
export declare class NotFoundError extends ApiError {}
/** 429 */
export declare class RateLimitError extends ApiError {}
/** 5xx */
export declare class ServerError extends ApiError {}

/** `solve` got a finished task with status `failed`. Nothing is charged. */
export declare class TaskFailedError extends SolverUnoError {
  constructor(task: Task, idempotencyKey?: string | null);
  readonly task: Task;
  readonly code: ErrorCodeValue | (string & {}) | null;
  readonly idempotencyKey: string | null;
}

/** DNS, connect, TLS, reset or timeout. */
export declare class NetworkError extends SolverUnoError {
  constructor(message: string, options?: { cause?: unknown; isTimeout?: boolean; idempotencyKey?: string | null });
  readonly isTimeout: boolean;
  readonly idempotencyKey: string | null;
}
