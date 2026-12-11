# solver.uno Node.js SDK

Solve reCAPTCHA, hCaptcha, Turnstile, GeeTest and 12 more captcha types with one request.

[![CI](https://github.com/SolverUno/solveruno-node/actions/workflows/ci.yml/badge.svg)](https://github.com/SolverUno/solveruno-node/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-94DB08.svg)](LICENSE)
[![Node.js 20+](https://img.shields.io/badge/node-%3E%3D20-94DB08.svg)](https://nodejs.org)

## What is solver.uno

[solver.uno](https://solver.uno) is a captcha solving API. One request solves one captcha: `POST /v1/solve` keeps
the connection open until the task is finished (up to 120 seconds), so there is no polling. You pay per solved task
from a prepaid balance; failed and timed-out tasks cost nothing, and `uno_test_` sandbox keys are free.

This SDK is written in plain ES modules with TypeScript declarations, uses the global `fetch` and has no runtime
dependencies.

## Install

```bash
npm install github:SolverUno/solveruno-node#v0.1.0
```

Requires Node.js 20 or later. A release on npm is planned; until then install from this repository.

## Quick start (sandbox)

```bash
export SOLVER_UNO_KEY=uno_test_...          # PowerShell: $env:SOLVER_UNO_KEY = "uno_test_..."
```

```js
import { Client } from 'solveruno';

const client = new Client(); // reads SOLVER_UNO_KEY

const task = await client.solve('turnstile', {
  websiteURL: 'https://example.com/login',
  websiteKey: '0x4AAAAAAAXXXXXXXXXXXXXX',
});

console.log(task.solution.token);
```

A sandbox key is validated like a live key but never reaches a solver: after about a second it returns a `ready`
task whose `token` is a placeholder starting with `uno_test_`, for every captcha type, and it costs nothing. Switch
to a `uno_live_` key to solve for real; no other change is needed.

Runnable scripts for all 16 types are in [`examples/`](examples).

## Usage

### Create a client

```js
const client = new Client({
  apiKey: process.env.SOLVER_UNO_KEY, // default: the SOLVER_UNO_KEY environment variable
  baseUrl: 'https://api.solver.uno',   // default
  timeoutMs: 130_000,                  // per HTTP attempt, default 130 s
  maxRetries: 3,                       // default 3, 0 disables retries
});
```

A client is cheap to keep and safe to share; it never logs and never prints the key.

### Solve

`solve(type, params, options)` takes the type slug and the parameters with their API (wire) names. In TypeScript each
type literal maps to its parameter interface, so missing or misspelled parameters are compile errors. A type this
version does not know yet is accepted with any parameters, and the server decides.

```js
const task = await client.solve(
  'recaptcha-v2',
  { websiteURL: 'https://example.com/login', websiteKey: '6LcXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX' },
  { wait: 60 }, // seconds the server keeps the request open, 1 to 120
);
```

### Idempotency key

Every `solve` call sends an `Idempotency-Key` header: a fresh random UUID unless you pass one. The same key is reused
on every retry of that call, so a retried request reattaches to the task that is already running instead of starting
(and paying for) a second one. Errors raised by `solve` carry the key in `err.idempotencyKey`; repeating the request
with that key within 24 hours waits for the same task.

```js
const task = await client.solve('turnstile', params, { idempotencyKey: `order-${orderId}` });
```

### Read the solution

The solution fields depend on the type; `task.solution` is the object the API sent.

```js
const { token, userAgent, cookies, cookie, headers, text } = task.solution;
// token types: token (and userAgent when one applies)
// cloudflare-challenge, akamai, imperva: cookies, e.g. cookies.cf_clearance; reuse userAgent with the same proxy
// datadome, aws-waf: cookie;  kasada: headers;  image-to-text: text
// geetest-v3: challenge, validate, seccode;  geetest-v4: captcha_id, lot_number, pass_token, gen_time, captcha_output
```

### Get a task

```js
const task = await client.getTask('0193a5b2-7c41-7e2a-9f3d-5b8c1e6a4d20'); // any status, failed tasks included
```

### Report a result

```js
await client.reportTask(task.id, 'incorrect'); // the site rejected the solution; 'good' when it was accepted
```

### Balance

```js
const balance = await client.getBalance();
console.log(balance.balanceUsd, balance.balanceMilliCents); // 1 USD = 100000 milli-cents
```

### Usage

```js
const usage = await client.getUsage('2026-11-01', '2026-11-30', { groupBy: 'type' }); // inclusive UTC, max 90 days
for (const row of usage.days) console.log(row.type, row.solved, row.failed, row.costUsd);
```

### Public plans

```js
const { plans } = await client.getPublicPlans(); // unauthenticated: the key is not sent
```

Every method accepts `{ signal }` (an `AbortSignal`) to cancel the call, including a pending retry.

## Captcha types

| Type | Required parameters | Docs |
|---|---|---|
| `recaptcha-v2` | `websiteURL`, `websiteKey` | [reCAPTCHA v2](https://solver.uno/en/captcha/recaptcha-v2) |
| `recaptcha-v3` | `websiteURL`, `websiteKey`, `pageAction` | [reCAPTCHA v3](https://solver.uno/en/captcha/recaptcha-v3) |
| `recaptcha-mobile` (soon) | `appPackageName`, `appKey`, `appAction` | [reCAPTCHA Mobile](https://solver.uno/en/captcha/recaptcha-mobile) |
| `hcaptcha` | `websiteURL`, `websiteKey` | [hCaptcha](https://solver.uno/en/captcha/hcaptcha) |
| `turnstile` | `websiteURL`, `websiteKey` | [Turnstile](https://solver.uno/en/captcha/turnstile) |
| `geetest-v3` | `websiteURL`, `gt`, `challenge` | [GeeTest v3](https://solver.uno/en/captcha/geetest-v3) |
| `geetest-v4` | `websiteURL`, `captchaId` | [GeeTest v4](https://solver.uno/en/captcha/geetest-v4) |
| `funcaptcha` | `websiteURL`, `websitePublicKey` | [FunCaptcha](https://solver.uno/en/captcha/funcaptcha) |
| `datadome` | `websiteURL`, `captchaUrl`, `proxy`, `userAgent` | [DataDome](https://solver.uno/en/captcha/datadome) |
| `cloudflare-challenge` | `websiteURL`, `proxy`, `userAgent` | [Cloudflare Challenge](https://solver.uno/en/captcha/cloudflare-challenge) |
| `aws-waf` | `websiteURL`, `websiteKey`, `iv`, `context` | [AWS WAF](https://solver.uno/en/captcha/aws-waf) |
| `mtcaptcha` | `websiteURL`, `websiteKey` | [MTCaptcha](https://solver.uno/en/captcha/mtcaptcha) |
| `akamai` (soon) | `websiteURL`, `proxy`, `userAgent` | [Akamai](https://solver.uno/en/captcha/akamai) |
| `imperva` (soon) | `websiteURL`, `scriptUrl`, `cookies`, `proxy` | [Imperva](https://solver.uno/en/captcha/imperva) |
| `kasada` (soon) | `websiteURL`, `proxy`, `userAgent` | [Kasada](https://solver.uno/en/captcha/kasada) |
| `image-to-text` | `body` (Base64 image, no `data:` prefix) | [Image to text](https://solver.uno/en/captcha/image-to-text) |

Types marked "soon" are not enabled yet and answer `TYPE_DISABLED` (403); the types are declared so your code is
ready when they open. Optional parameters (`proxy`, `userAgent`, `callbackUrl`, `isEnterprise`, ...) are listed on
each docs page and in the TypeScript declarations. These catalogue pages are variants of the types above:

| Page | Send as |
|---|---|
| [reCAPTCHA Enterprise](https://solver.uno/en/captcha/recaptcha-enterprise) | `recaptcha-v2` or `recaptcha-v3` with `isEnterprise: true` |
| [hCaptcha Enterprise](https://solver.uno/en/captcha/hcaptcha-enterprise) | `hcaptcha` with `isEnterprise: true` |
| [Cloudflare WAF](https://solver.uno/en/captcha/cloudflare-waf) | `cloudflare-challenge` with `variant: 'waf'` |
| [Cloudflare Interstitial](https://solver.uno/en/captcha/cloudflare-interstitial) | `cloudflare-challenge` with `variant: 'interstitial'` |
| [Cloudflare UAM](https://solver.uno/en/captcha/cloudflare-uam) | `cloudflare-challenge` with `variant: 'uam'` |
| [Cloudflare JS Challenge](https://solver.uno/en/captcha/cloudflare-js-challenge) | `cloudflare-challenge` with `variant: 'js'` |

## Errors

Every error extends `SolverUnoError`. API errors are classified by HTTP status, so a future error code still lands in
the right class; the code itself is kept in `err.code`.

| Class | When | Codes |
|---|---|---|
| `ConfigurationError` | missing key, bad base URL, bad `wait`, idempotency key or verdict; thrown before any request | |
| `ApiError` | any non-2xx answer: `status`, `code`, `message`, `requestId`, `docs`, `fields`, `retryAfter`, `body`, `idempotencyKey` | |
| `ValidationError` | 400 | `VALIDATION_FAILED` (`fields` says which parameter) |
| `AuthenticationError` | 401 | `KEY_INVALID`, `KEY_REVOKED`, `KEY_EXPIRED` |
| `InsufficientFundsError` | 402 | `BALANCE_INSUFFICIENT`, `BUDGET_EXCEEDED` |
| `PermissionDeniedError` | 403 | `IP_NOT_ALLOWED`, `SCOPE_MISSING`, `TYPE_DISABLED` |
| `NotFoundError` | 404 | `TASK_NOT_FOUND` |
| `RateLimitError` | 429 | `RATE_LIMITED`, `DAILY_LIMIT_REACHED` |
| `ServerError` | 5xx | `INTERNAL_ERROR`, `NO_PROVIDER`, `MAINTENANCE` |
| `TaskFailedError` | `solve` returned a finished task with status `failed` (not charged): `task`, `code`, `idempotencyKey` | `TASK_TIMEOUT`, `NO_PROVIDER` |
| `NetworkError` | DNS, connect, TLS, reset or timeout: `isTimeout`, `cause`, `idempotencyKey` | |

```js
import {
  Client, AuthenticationError, ValidationError, InsufficientFundsError, TaskFailedError, NetworkError,
} from 'solveruno';

try {
  const task = await client.solve('turnstile', { websiteURL: 'https://example.com/login', websiteKey: '0x4AAAAAAAXXXXXXXXXXXXXX' });
  console.log(task.solution.token);
} catch (err) {
  if (err instanceof AuthenticationError) console.error('The key was rejected:', err.code);
  else if (err instanceof ValidationError) for (const f of err.fields) console.error(`${f.field}: ${f.message}`);
  else if (err instanceof InsufficientFundsError) console.error('Top up the balance at https://solver.uno');
  else if (err instanceof TaskFailedError) console.error('Not solved, not charged:', err.code);
  else if (err instanceof NetworkError) console.error('Network problem, timeout:', err.isTimeout, err.idempotencyKey);
  else throw err;
}
```

`err.message` reads like `401 KEY_INVALID: The API key is not valid. (request req_...)`; include the request id
when you contact support. The [errors page](https://solver.uno/en/docs/errors) explains every code.

## Retries and timeouts

- Retried automatically, up to `maxRetries` (default 3) times: network errors and timeouts, 429 `RATE_LIMITED`, and
  500, 502, 503 (including `NO_PROVIDER` and `MAINTENANCE`) and 504.
- Never retried: 400, 401, 402, 403, 404, 429 `DAILY_LIMIT_REACHED` (it lasts until midnight UTC) and failed tasks.
- Backoff: 1, 2, 4, 8, 16 seconds with random jitter of up to the same amount again. A `Retry-After` header replaces
  the base delay; when it asks for more than 60 seconds the error is thrown at once with `err.retryAfter` set.
- Each HTTP attempt has a 130 second timeout (`timeoutMs`), enough for a 120 second solve plus margin.
- `solve` sends the same idempotency key on every retry, so a retry never starts a second task, and the key is on
  the error if all attempts fail.
- Disable retries with `new Client({ maxRetries: 0 })`; cancel any call, including its backoff, with an `AbortSignal`.

## Links

- Website: https://solver.uno
- Documentation: https://solver.uno/en/docs
- API reference: https://solver.uno/en/docs/api
- OpenAPI: https://solver.uno/openapi.json
- Errors: https://solver.uno/en/docs/errors
- llms.txt: https://solver.uno/llms.txt
- llms-full.txt: https://solver.uno/llms-full.txt
- agents.md: https://solver.uno/agents.md
- Telegram: https://t.me/solveruno
- Pricing: https://solver.uno/en/pricing

## License

[MIT](LICENSE)
