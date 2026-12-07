# Dependency and integration analysis

## Existing dependencies

| Component | Evidence and constraints |
| --- | --- |
| PHP 8.2+ | README requires PDO MySQL, cURL, OpenSSL, mbstring and fileinfo. Source uses native sessions, password hashing, image checks, random generation and HTTPS/SMTP. No Composer manifest or PHP framework is tracked. |
| Node/npm and Tailwind | package-lock v3 with 96 non-root entries, including platform-optional packages. Direct dev resolutions are Tailwind 4.3.3, @tailwindcss/cli 4.3.0, and jsdom 30.1.2. The generated utility CSS is checked in. Existing jsdom lock metadata requires Node `^22.22.2 || ^24.15.0 || >=26.0.0`; local Node was 24.14.1. Define and verify runtime/test engine floors at implementation. |
| Browser APIs | Native dialog, Web Storage, structuredClone, crypto.randomUUID, Array.toSorted, IntersectionObserver and optional modelContext. Confirm secure-context and browser support. |
| Scripts | PHP executable for export (`PHP_BIN` override), Node for CSS/export/jsdom, Python standard library for HTTP testing and ZIP packaging. No dependency installation or build was run. |
| Other external surfaces | Google Fonts stylesheet, manual Google OAuth cURL, Stripe REST cURL/webhook, SMTP socket with STARTTLS. No deployed credentials or provider versions were inspected. |

[README](../../README.md), [package](../../package.json), [lock](../../package-lock.json), [export](../../scripts/export.mjs), [browser logic](../../public/assets/study.js).

## Recommended replacement libraries

| Need | Proposed choice and rationale |
| --- | --- |
| Runtime and UI | Supported Node LTS at a patched version meeting chosen framework and test engines, matched Next.js/React/React DOM, strict TypeScript, and the existing Tailwind 4 utility/style baseline. Choose pinned versions and scan advisories at the approved implementation checkpoint. Use browser-local state and React state for the limited interactive pieces. [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [Node release schedule](https://nodejs.org/en/about/previous-releases). |
| DB | Evaluate `mysql2/promise` for MySQL/MariaDB, pools and prepared statements. SQL is small and storage is an existing JSON snapshot, so an ORM or database-provider migration would add conversion risk without a demonstrated requirement. [mysql2 project](https://github.com/sidorares/node-mysql2). |
| Validation | Evaluate Zod for shared runtime validation and typed request/environment schemas. [Zod](https://zod.dev/). Keep byte-length and date-only validation explicit and keep persisted-read validation compatible with historical shapes. |
| Session/password | Use Node cryptography for opaque random tokens and secrets and a vetted bcrypt-compatible verifier chosen after checking PHP fixture compatibility and hosting native-build support. Adopt a supported session-store client for the approved infrastructure. The custom OTP and existing identity records require explicit adapters; Auth.js adoption would need proven compatibility and adds no required provider today. |
| Google identity | Keep existing Google OAuth provider. Evaluate Google's supported library for token validation with a standard authorization-code flow (state, PKCE, nonce as applicable). Link by subject and require proof for email-based linking. [Google OIDC](https://developers.google.com/identity/openid-connect/openid-connect). |
| Billing | Keep the existing Stripe billing provider. Prefer official Stripe Node SDK for typed API calls, signature verification and idempotency support, with pinned API version and account settings verified in staging. [Stripe webhooks](https://docs.stripe.com/webhooks). |
| OTP mail | Keep current SMTP service (Gmail is documented as an example). Prefer Nodemailer to replace handwritten SMTP and enforce TLS and timeouts. Use an isolated mailbox/catcher for nonproduction. [Nodemailer SMTP](https://nodemailer.com/smtp). |
| Tests | Keep useful unit fixtures/behaviors from jsdom and API scripts. Evaluate Node test tooling or Vitest for deterministic domain tests and Playwright for real multi-account/browser and visual acceptance. Select once staging/CI runtime is confirmed. |

## Environment contract

| Existing setting | Usage and proposed validation |
| --- | --- |
| `APP_URL` | Checkout success/cancel base and candidate public canonical origin. Require valid HTTPS production origin and verify provider allowlists. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Legacy provides local defaults. Validate host, port and database identifier, require production credentials from secret storage and establish DB TLS policy. Avoid root/blank production defaults. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Optional integration in legacy; validate as an all-or-none group when enabled, and agree on the public callback and origin. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM`, `MAIL_FROM_NAME` | Legacy defaults port 587, sender to SMTP user and name to StudyTrack Manager. Validate complete settings when OTP email enabled, STARTTLS reachability and sender identity. Production password registration/reset requires deliverable OTP. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY`, `STRIPE_PRICE_ULTRA_MONTHLY`, `STRIPE_PRICE_ULTRA_YEARLY` | Validate enabled billing as a complete group. Verify environment separation, supported Stripe prices/currencies and webhook event subscriptions in provider dashboards with authorization. |
| `PHP_BIN` | Local legacy static build override; no proposed role in the Node production runtime. |

Next.js will need environment-specific session-store, origin and observability settings once a host and session policy are approved. Classify each as required, feature-conditional or optional and keep secrets server-only. [Environment template](../../.env.example), [PHP router](../../router.php#L2).
