# Deployment and rollback plan

The [free MVP readiness plan](MVP_RELEASE_READINESS.md) defines the initial Vercel release. The payment cutover notes below apply to later, separately approved billing work.

## Current evidence

The tracked [hosting manifest](../../.openai/hosting.json) selects static `dist`. The PHP development command serves `public` with `router.php` and reaches MySQL/MariaDB, optional Google/SMTP/Stripe, and local writable session/log storage. There is no tracked full-stack host specification, release workflow, production DB configuration or production readiness evidence. Confirm which origins and provider registrations exist before planning a switch. [README](../../README.md), [package scripts](../../package.json).

## Target and staging

1. Choose a supported Node server or container host with HTTPS, private database/TLS access, approved shared session storage and outbound Google, SMTP STARTTLS and Stripe access. Expose the raw-body webhook, enforce request/timeout limits, use trusted proxy settings and preserve the public callback origin. A static-file host can continue serving the standalone demo. [Next.js deployment options](https://nextjs.org/docs/app/getting-started/deploying).
2. Build from the isolated Next.js project after approval. Pin runtime and dependencies, serve only intended static assets, and exclude PHP, .env files, logs, session files, fixtures, database dumps and the legacy ZIP utility from release artifacts. Validate scoped environment settings without printing them. Keep health/readiness reports low-detail and cache authenticated responses privately.
3. Deploy staging against a disposable existing-shape database restore or synthetic equivalent and separate service credentials. Validate OAuth callback registration, SMTP port/sender, Stripe URLs/prices/signatures, cookie security through the proxy, private cache policy, request limit and session persistence across instances. Ensure logs omit OTPs, session tokens, personal payloads and payment secrets.
4. Record the approved parity/security test suite, DB baseline and rollback rehearsal. Set owners and thresholds for sign-in/OTP success, workspace 4xx/5xx and save conflicts, webhook errors/queue lag, entitlement drift, app latency and DB capacity. Agree on the support window and numeric rollback triggers before launch.

## Authorized cutover

1. Preserve the last working PHP release, static demo artifact, DNS/proxy config and provider routing. Verify restore capability and take a protected pre-cutover database backup with a record reconciliation checkpoint. Review copy and support communications about reauthentication, unfinished OTPs, billing and demo/timer data.
2. Prevent overlapping write ownership between PHP and Next for workspace, auth and billing. Route the production app at its canonical origin. Preserve stable deep links and static demo origin where feasible. Coordinate webhook handover so Stripe deliveries are processed by one writer; retain retry/replay and reconciliation checkpoints. Confirm secrets and service mode in the dashboard without exposing values.
3. Verify landing/protected redirects, authenticated workspace read/write on an authorized canary, profile, OTP/Google, timer continuity, billing return and a signed webhook outcome with appropriate test evidence. Compare plan/status totals and non-destructive account/workspace checks. Expand traffic only once agreed indicators and owner review pass.

## Rollback

- Trigger on breached agreed thresholds, sustained auth/workspace failures, privacy incidents, unexpected schema/data incompatibility or billing divergence. Pause rollout and take a reconciliation checkpoint.
- Route traffic back to the preserved PHP artifact and restore the prior callback/webhook routing with one writer. If rollback would re-expose a confirmed unsafe path, block that path at the proxy or pause the affected capability pending an authorized fix. Communicate another sign-in if app sessions differ.
- Keep valid post-cutover records. Check PHP compatibility before switching write traffic. Use the pre-cutover backup for recovery only under an authorized restore plan that accounts for later user edits. Reconcile Stripe events, subscriptions and entitlements before restoring payment access.
- Confirm route/DB health, reconcile counts and approved snapshots, check single webhook ownership and resume support coverage. Record incident times and evidence before attempting another cutover.

Browser storage belongs to the origin. Preserve the existing demo/timer origin where practical; an origin change requires a separate user-controlled transfer or continuity plan. [Browser storage behavior](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage).

## Phase 5 Stripe cutover gate

The checkpoint uses test keys and sandbox snapshot events exclusively. Before cutover, verify Stripe-hosted Checkout and signed provider events with the approved sandbox catalog. Approve the lifecycle policy, production mode support, schema installation and owner mapping of all existing subscriptions separately. Reconcile access for existing paid accounts before routing production traffic. Verify that PHP cannot bypass billing, and that Stripe events have one writer. Preserve new events, provider identifiers and workspace records during rollback. [Billing configuration and rollback](BILLING_ARCHITECTURE.md#data-and-deployment).

## Phase 6 integration prerequisites

Verify a valid Google Web application client, exact HTTPS callback, authorized consent audience and real test sign-in. Inspect preserved Google subjects and account mismatches before cutover. Install the additive Google schema only on an approved target. Grant the runtime reads of users.google_id and users.email, inserts of Google profile fields, users.google_id and users.verified, and updates to users.google_id for validated association. Grant SELECT, INSERT and DELETE on studytrack_google_attempts and schedule indexed cleanup of expired attempts.

Suppress query strings for the OAuth callback at ingress. Verify actual SMTP delivery and authorized sender policy separately from the local TLS suite. Require actual Stripe sandbox acceptance and owner signoff on lifecycle policy before production billing work. [Google SQL](../../apps/studytrack-next/sql/google.sql) · [Integration results](INTEGRATION_VERIFICATION.md) · [Subscription policies](SUBSCRIPTION_POLICY.md).
