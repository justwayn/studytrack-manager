# API and route inventory

Clean URLs below describe the PHP development router. Redirects are PHP `Location` responses, normally 302. Query strings and fragments used by links are part of the compatibility baseline. The Next.js interface should retain documented URLs or provide deliberate replacements for unsafe request semantics.

## Pages and request handlers

| Path | Input and access | Observed outcome |
| --- | --- | --- |
| `/` | Public | Landing, FAQ, demo dialog and workspace links. |
| `/dashboard`, `/planner`, `/focus`, `/deadlines`, `/calendar` | Session user; anonymous goes to `/auth?action=login`. Planner reads `?task=<id>`; links may also carry a task fragment. | Shared workspace and route-specific bodies. Legacy routing mainly dispatches by path. |
| `/auth` / `?action=login` | Public GET renders; POST takes form `email`, `password`, `csrf`. | Valid verified credentials go to dashboard; unverified credentials issue OTP and go to verify. Invalid credentials render an error. |
| `/auth?action=register` | Public GET; POST takes `first_name,last_name,age,education_level,email,password,password_confirmation,csrf`. Confirmation and complexity are router checks. | Duplicate email message; valid insert establishes pending user, issues OTP, redirects to verify. |
| `/auth?action=verify` | GET form; POST `otp,csrf` and pending-user session. | Latest unused unexpired verification code marks verified, consumes code, signs in and goes to welcome. |
| `/auth?action=forgot` / `?action=reset` | GET forms; forgot POST `email,csrf`; reset POST `otp,password,csrf` plus reset-user session. | Forgot always redirects to reset in the ordinary flow; existing account gets OTP. Successful reset updates credential/verified, consumes code and redirects to login. Errors render HTML. |
| `/auth?action=google`, `/google-callback` | Browser GET authorization and callback with `code,state`; session state and server credentials. The auth action can also select the callback handler. | Google auth-code exchange plus UserInfo, links or creates user and redirects to welcome. Missing configuration/usable identity or state mismatch leads to an error or generic auth markup. |
| `/welcome` | Session user or redirect to `/auth`. | Welcome and dashboard link. |
| `/profile` | Session user; POST form `first_name,last_name,age,education_level,csrf`, optional multipart `avatar`. | Displays email read-only, updates account details and avatar, renders success/error. Age 13–120; JPEG/PNG/WebP with decoded image/type checks and a 2,000,000-byte cap. |
| `/logout` | Legacy link, no method/CSRF check. | Destroys PHP session and redirects to `/`. Next design uses a protected POST and expires the cookie. |
| `/subscription` | Session user for page and Free POST (`plan,csrf`); router sends paid `pro`/`ultra` POSTs to checkout. | Three plan cards and display toggles; Free writes users.plan with no cancellation. The pricing forms omit `period`; the checkout defaults monthly. |
| `/billing/checkout` | Reads POST fields `csrf,plan,period` and session; plan pro/ultra, period monthly/yearly. Unset period defaults monthly. | Reuses/creates Stripe customer; starts Checkout, redirects to provider. Plain-text 403 for invalid session/token, 503 missing Stripe key, 422 unsupported plan/period/price. No explicit method guard and Stripe request failures can escape. |
| `/billing/success` | Public; Stripe redirect supplies `session_id`, which the handler ignores. | Informational HTML saying activation follows webhook; it performs no session lookup or activation. |
| `/billing/cancel` | Public | Redirects to subscription. Checkout's actual cancel URL is `/subscription`. |
| `/billing/webhook` | No user session requirement. Raw request body and `Stripe-Signature`; HMAC and timestamp window under 300 seconds. | 503 missing Stripe secret; 400 invalid signature; 200 plain `ok` after handling or ignoring event. Handles `checkout.session.completed`, `customer.subscription.updated`, and `customer.subscription.deleted`. Legacy has no explicit POST guard. |
| Other routes | Router delegates files that exist under `public/`. | Unknown clean paths return 404 text; unknown billing actions return a distinct 404. Direct PHP routes are deployment risks and should be inventoried before retiring, with unsafe behavior omitted. |

## Direct PHP entry points

Under the documented `php -S … -t public router.php` invocation, paths for existing files fall through to the PHP server. This is source-inferred and was not exercised against a running deployment. See [public-file dispatch](../../router.php#L18).

| File path | Behavior through direct execution |
| --- | --- |
| `/index.php` | The literal path selects the default landing view. |
| `/api.php` | Same workspace handler and session/CSRF checks as `/api`. |
| `/auth.php` | Auth actions run from the query string. The router adds registration checks and the staged client script only on `/auth`. |
| `/billing.php` | Billing dispatches by the `action` query parameter; the recognized actions match the clean URL variants. |
| `/subscription.php` | Requires a session and renders pricing. Its POST branch can write any recognized plan locally when its token check passes. |
| `/db.php`, `/mailer.php` | Database script connects and executes bootstrap DDL; mailer only defines the SMTP helper. Neither is a documented public API. |

## Workspace JSON endpoint

[`public/api.php`](../../public/api.php) serves `/api` with JSON UTF-8, `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`. It starts a session and loads the DB before rejecting an anonymous request.

| Method or condition | Contract |
| --- | --- |
| GET | 200 `{state,csrf,plan}`. State is the decoded saved document or null, plan defaults to free when missing. |
| POST | JSON `{state:{tasks,sessions}}`; header `X-CSRF-Token` must match session. On success, 200 `{saved:true}`; saved to the session owner's row. |
| Errors | 401 anonymous; 403 CSRF or tier limit; 413 if declared content length exceeds 500,000 bytes; 422 invalid workspace, assignment, step or session; authenticated unsupported method gets 405 with `Allow: GET, POST`. Error responses from the handler use `{error:string}`. DB failures may fall outside that envelope. |

- Plans cap total tasks at 10/100/500 and focus sessions at 100/1,000/5,000 for Free/Pro/Ultra. Absolute limits are 500 tasks and 5,000 sessions before plan checks. Actual byte ceilings can be reached before count ceilings.
- Task IDs are unique across tasks; step IDs across a task; session IDs across sessions. IDs are nonempty strings capped at 80 bytes. Task title max 400 bytes, subject 200, notes 4,000 (may be empty); type must match one of five templates and priority Low/Medium/High. Date-only strings must round-trip as valid YYYY-MM-DD. Each task allows up to 40 steps. Step title max 400 bytes, done boolean, integer minutes 1–240. Session integer minutes 1–180. Client form maxima differ from API maxima.
- API resolves user from session rather than a caller-supplied user ID. It validates declared input fields but allows extra nested fields. The proposal in [system architecture](SYSTEM_ARCHITECTURE.md) preserves the observable JSON and removes reliance on declared content length for enforcement.

## Browser integration surface

Under `document.modelContext.registerTool`, the client registers `get_study_plan` (empty object input; cloned tasks result) and `set_study_step_completed` (`taskId,stepId,completed`; returns `{completed}` after normal persistence). Registration is optional and lifecycle-scoped to pagehide. Access, privacy and browser support are on the test plan. [Client implementation](../../public/assets/study.js#L69).

## Phase 4 Next.js changes

Next.js implements protected `GET /api` and `POST /api` with additive response fields, a session-bound CSRF token, exact Origin, conditional snapshot replacement and byte-stream validation. It does not expose the PHP filenames. The subscription page remains a GET. Billing writes use the dedicated Phase 5 routes below. [Implementation and updated contract](WORKSPACE_ARCHITECTURE.md#workspace-api).

## Phase 5 billing routes

| Route | Next.js contract |
| --- | --- |
| `GET /subscription` | Verified account pricing, current plan and eligible actions. |
| `POST /billing/checkout` | Verified account, exact Origin and CSRF. Free requires no payable Checkout or billable subscription. Paid choices require an approved plan/interval/currency and create or resume a server-owned Checkout. Returns 303. |
| `GET /billing/success?session_id=…` | Private status display after the server verifies the Checkout and customer relationship. |
| `GET /billing/cancel` | Redirects to the pricing page with a canceled-return message. |
| `POST /billing/cancel` | Same verified browser-write contract. Expires only the account's own open unpaid Checkout. |
| `POST /billing/reconcile` | Same verified browser-write contract. Re-reads Stripe's current state for the account and returns a pricing notice. |
| `POST /billing/webhook` | Raw signed, size-limited Stripe snapshot payload at the pinned API version in test mode. Accepted/ignored events return 200, invalid requests 400, oversized bodies 413, and transient processing failures 503. |

[Events and state mapping](BILLING_ARCHITECTURE.md#events-and-entitlement-synchronization).

## Phase 6 Google routes

The original auth Google action leads to the Google start handler at /auth/google. The callback at /google-callback consumes browser-bound state, exchanges the code, verifies Google's signed ID token and rotates the app session on success. Errors and cancellation return a generic notice. [Google ownership rules](EXTERNAL_INTEGRATIONS.md#google-oauth).
