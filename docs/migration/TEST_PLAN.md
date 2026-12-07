# Test and verification plan

## Audit checks completed

- Read-only Git branch, HEAD, local main ref, initial status and tracked-path inventory.
- Compared all seven shared public/dist artifacts byte for byte and inspected asset metadata, static routes, lockfile and active CSS/JS entry points.
- Ran `node --check` on all five tracked public/dist browser scripts, both Node scripts and Tailwind config. Parsed both Python scripts with `ast.parse`. These are syntax checks.
- PHP executable and node_modules were absent. No PHP/database run, npm build, jsdom execution, browser acceptance or live provider test was performed.

The subsequent Phase 2 checkpoint used temporary PHP, MySQL, Node and browser tooling. Its actual pass, fail and unverified results supersede the audit's runtime limitations. [Phase 2 verification](BASELINE_VERIFICATION.md).

## Existing scripts and harness changes needed

| Script | What it asserts | Limitation and staging disposition |
| --- | --- | --- |
| [test_api.py](../../scripts/test_api.py) | Local page/asset checks, null-workspace assumption, saving/reloading, completion, CSRF failure and invalid date rejection. | Cookie jar never signs in. Default clean routes redirect and anonymous API is 401 with working DB. It writes workspace data, so adapt to an authenticated disposable fixture; assert exact routes rather than accepting followed redirects. |
| [test_ui.cjs](../../scripts/test_ui.cjs) | Four demo seeds, create/edit, inert markup in assignment title, checklist changes, filter/search, dashboard totals and timer completion/dedup. | Fetches live HTML without login, then forces static mode and evaluates public JS. Redirected auth HTML is unsuitable. Serve the appropriate static baseline or authenticated workspace fixture, pin the clock, run an actual browser for layout, and ensure JS matches the markup baseline. |

Use seeded isolated DB/schema fixtures, local mail capture, dedicated Google test-client configuration and Stripe test mode. Store only synthetic or approved de-identified data. Ensure tests cannot run against a live environment, and redact output. Treat desktop and mobile browser baselines as approval artifacts.

## Acceptance suites

| Suite | Scenarios and passing evidence |
| --- | --- |
| Domain and workspace (P08–P15) | Unit tests cover five checklist templates, deterministic dates and effort, overdue/unstarted/zero-step/empty handling, completed-step retention, Unicode byte limits, duplicate IDs, all enum/date/duration/count limits, comparison at midnight/DST/week and month rollover, and each dashboard/plan insight. API fixture tests cover null vs empty, read/round-trip of older/preserved fields, stale saves, simultaneous starter initialization, partial failure and restore, unauthenticated endpoints and real body limits. Confirm an empty-steps record or rejected malformed legacy record cannot poison dashboard rendering. |
| Identity and ownership (P02–P08) | Register/verify, unverified login, normal login, OAuth login/link/callback failures, forgot/reset, logout, private pages and active/expired sessions. Test old password-hash fixtures, maximum fields, OTP constraints/expiry, parallel consume, redirect safeguards, no sensitive log output, CSRF, and separate account access to profile and workspace. Test valid and invalid avatar formats/sizes and plain-text rendering of profile/assignment markup. |
| Browser UI (P01, P07, P09–P15, P17–P18) | Capture legacy/Next views with stable time and known data at 1440, 1024, 768 and 390 px, plus relevant breakpoint edges. Use Chromium, Firefox and WebKit for agreed browser coverage. Compare landing, auth, pricing, every workspace screen and all dialogs. Exercise deep-link, timer reload and two tabs, timezone, tier/empty/error states, key navigation, reduced motion and focus return. Verify no cross-account timer saves on shared browsers, demo storage continuity, and optional tool registration/cleanup with and without browser support. |
| Billing and email (P06, P15–P16) | In Stripe test mode confirm all four Checkout prices and matching period/currency; verify existing customer reuse, cancel and pending/success UX, valid/invalid signatures, replay and ordering, concurrent events, status reconciliation and multiple subscriptions. Confirm SMTP delivery, retry/failure UX, ten-minute expiry, and redacted diagnostics. Use provider evidence rather than purely mocked results for launch acceptance. |
| Deployment and data parity (all rows) | Type-check, lint, production build/start, build artifact exclusions, health and smoke routes behind staging proxy, cache isolation, production-like requests under limits, schema/row/snapshot parity, backup restore and rollback rehearsal. Record resource and latency/error baselines and agree on thresholds before cutover. |

A phase passes when assertions and owner-approved visual or integration checks have recorded evidence. Track exceptions with impact and disposition. [Parity matrix](FEATURE_PARITY_MATRIX.md) · [Tracker](MIGRATION_TRACKER.md).

## Phase 3 repeatable identity suite

Use `npm run test:identity` in the [isolated app](../../apps/studytrack-next/README.md) after building it. The suite starts a fresh database from legacy PHP DDL, creates runtime grants and the two additive auth tables in the fixture, and verifies genuine SMTP transport to a temporary TLS catcher. It uses Chromium for end-to-end form behavior, owner isolation and optional screenshot capture. Results and unverified cases are in the [identity verification report](IDENTITY_VERIFICATION.md).

## Phase 4 workspace suite

After building, run `npm run test:workspace` using the same disposable PHP/MySQL prerequisites as the identity suite. It verifies bound sessions, stale saves, plan boundaries, the byte-stream cap and browser interactions. With a screenshot destination, it also starts a local PHP server from a copy of the original source, captures both implementations with the same fixture and browser clock, and records image dimensions and common-area pixel differences. Continue running the independent identity suite and unchanged static-demo test for regression coverage. [Workspace verification](WORKSPACE_VERIFICATION.md).

## Phase 5 billing and regression verification

Run `npm run test:billing` against the production build and ephemeral PHP-seeded MySQL fixture. The official SDK uses a loopback-only test transport and its own signature generator. Exercise the lifecycle, ownership, replay and quota cases in the verification matrix. Repeat `test:identity` and `test:workspace` independently. A distinct provider acceptance run must exercise real hosted Checkout, the four Stripe Prices, supported currencies and end-to-end Stripe deliveries before release. [Commands and results](BILLING_VERIFICATION.md).

## Phase 6 integration testing

Run the isolated identity, Google, workspace and billing suites with npm run test:next. Verify regular development sign-in against the persistent private database. Report actual provider acceptance separately from local transport and TLS evidence. [Integration verification](INTEGRATION_VERIFICATION.md).
