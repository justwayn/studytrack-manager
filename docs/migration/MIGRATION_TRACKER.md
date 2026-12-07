# Migration tracker

| Item | Status | Evidence or next gate |
| --- | --- | --- |
| Repository audit, routes, features, UI, security and architecture | Complete at source-review depth | 45 tracked paths inventoried at `a48b04e`; routed PHP and checked-in static demo compared; requested documentation delivered. |
| Phase 2 approval | Complete for the requested scope | Owner authorized baseline verification and isolated initialization. This corresponds to roadmap phase 1. |
| Disposable legacy baseline and screenshots | Complete for local fixtures | PHP 8.4.1 and socket-only MySQL 8.4.11 plus the checked-in static demo were exercised separately. 100 screenshots at desktop, tablet and phone widths. [Verification](BASELINE_VERIFICATION.md) · [Captures](baselines/README.md) |
| Existing legacy tests | Mixed | Static jsdom pass. The original API and UI scripts fail against routed PHP without sign-in; authenticated browser and API fixture checks passed. |
| Isolated Next.js foundation | Verified | Strict npm installation, lint, type check, build, dev and production start, invalid configuration rejection and artifact ignore checks passed. [Foundation](../../apps/studytrack-next/README.md) |
| Data and identity | Implemented and verified in the isolated fixture | MySQL-backed sessions, PHP bcrypt compatibility, staged registration, SMTP OTP, reset, profile and private avatars. [Architecture](IDENTITY_ARCHITECTURE.md) · [Verification](IDENTITY_VERIFICATION.md) |
| Workspace and UI parity | Implemented and verified in the isolated fixtures | Owner-scoped API, all plan boundaries, React workspace and landing, matched PHP/Next comparisons and identity regression. [Verification](WORKSPACE_VERIFICATION.md) |
| Stripe billing (Phase 5, roadmap phase 4) | Implemented and verified locally. Stripe sandbox verification is blocked. | Checkout, signed webhook processing and verified entitlements work against isolated fixtures. Provider credentials and catalog, live access policy and a pre-cutover subscriber reconciliation are outstanding. [Architecture](BILLING_ARCHITECTURE.md) · [Verification](BILLING_VERIFICATION.md) |
| Deployment/platform and production schema verification | Pending | Static manifest is known. Host capabilities, live database and provider details require separate access and approval. |

## Open decisions and evidence requests

| ID | Question | Needed before |
| --- | --- | --- |
| D1 | Where are the PHP app and static demo actually served, and which origins/URLs or direct PHP entry points have consumers? Should the demo continue at its origin or receive a supported transfer flow? | Demo and route cutover decisions |
| D2 | Which MySQL/MariaDB version, SQL mode, collation and schema are deployed? Are there historical hash variants, corrupt or null workspaces, over-limit records or duplicate customer/account links? | Data layer and rollback signoff |
| D3 | When can the shared MySQL identity schema, Node host, expiry cleanup and reauthentication cutover be approved? | Auth and deployment |
| D4 | Which Google callback, SMTP sender and delivery policy, Stripe account mode/API version/price catalog and events are configured? Are any paid subscriptions active or manually managed? | Integration verification |
| D5 | Approve or revise the grace policy, active plan switching, Choose Free for an active contract, cancellation timing and proration. Confirm entitlement and pricing copy. | Billing/UI acceptance |
| D6 | How should over-limit accounts edit existing work without losing it? What is the desired size/retention policy when the plan count ceiling and request byte ceiling differ? | Workspace acceptance |
| D7 | Should the optional browser tool adapter be enabled for private accounts, and what consent/visibility is expected? | Browser integration release |
| D8 | What maintenance window, support coverage, latency/error thresholds, and recovery targets apply? | Release rehearsal |

Record date, fixture/host, commit, commands, results and owner acceptance as each item is verified. [Plan](MIGRATION_PLAN.md) · [Tests](TEST_PLAN.md) · [Deployment](DEPLOYMENT_PLAN.md).

## Phase 5 checkpoint

Next, request approval for isolated Stripe sandbox acceptance and lifecycle policy review. Follow it with the roadmap's staging and release rehearsal after the billing evidence is complete. The remaining gates and commands are in [Billing verification](BILLING_VERIFICATION.md).

## Phase 6 checkpoint

The isolated development environment and Google migration are implemented and locally verified. The configured development Google client was rejected, no external SMTP message was authorized, and Stripe sandbox configuration remains missing. Follow the [local development guide](LOCAL_DEVELOPMENT.md), [integration results](INTEGRATION_VERIFICATION.md), and [subscription policy register](SUBSCRIPTION_POLICY.md). Final security and parity verification is the next migration phase and requires explicit approval.

## Phase 7 checkpoint

The comprehensive local audit is recorded in [Phase 7 audit](PHASE_7_AUDIT.md). Local functional fixtures and settled Chromium visual parity passed. Address the mobile account access, reflow, accessible names, contrast and document security findings before release signoff. The prior external-provider, billing-policy, hosted MySQL and deployment gates remain deferred.

## P0 authentication correction

The [P0 authentication report](P0_AUTHENTICATION.md) records the localhost origin and local SMTP fixes, the persistent browser verification, and the owner action for Google provider acceptance.

## Free MVP readiness

The owner verified all 15 real-provider authentication acceptance checks with Google and Gmail. The free Vercel checkpoint is prepared and awaiting Git approval, hosted MySQL and preview signoff. [Free MVP release report](MVP_RELEASE_READINESS.md).

## Landing page iconography

On December 8, 2026, the landing page on `improvement/ui-ux` switched its feature strip, floating links, and other glyph-based controls and indicators to Lucide SVGs. The feature strip retains its existing compact layout, which hides Progress at widths of 700 px and below.

In the isolated Next.js app, `npm run build:local`, `npm run lint`, `npm run typecheck`, and `git diff --check` passed. Headless Chromium checks against the loopback production build at 1440, 390, and 320 px covered reflow, SVG rendering and dimensions, accessible labels, keyboard activation, dialog focus restoration, FAQ expansion, and mobile navigation. Desktop and mobile hero screenshots were reviewed. The nine JavaScript files referenced by the initial landing document grew from 622,684 to 627,043 bytes raw and from 193,713 to 195,330 bytes when gzipped individually. Browser verification covered local Chromium.

## Living documentation

The [living roadmap](../ROADMAP.md) tracks the current Next.js implementation and pending verification. The [testing guide](../TESTING.md) links back to the historical evidence in this directory. The documentation pass reviewed the current checkout and did not rerun application verification.
