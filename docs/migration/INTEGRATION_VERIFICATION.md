# Phase 6 external integration verification

December 7, 2026 (Asia/Manila), branch `migration/nextjs`, parent `a48b04e`. Development and automated regression used separate socket-only MySQL 8.4.11 instances. The schema came from the PHP bootstrap and additive Next.js SQL. The persistent fixture used the regular root npm development commands. Tests used the production build with synthetic data and local provider transports.

| Integration or check | Status | Evidence and remaining acceptance |
| --- | --- | --- |
| Local developer environment | Implemented and verified | Initialized the persistent fixture, restarted it, and signed in through Chromium at the regular localhost server. The private dashboard and workspace API served the seeded Free account. External providers were disabled for this sign-in. |
| Google OAuth | Implemented and verified locally. Partially exercised externally. | Local checks covered the authorization contract, PKCE, JWT signatures and claims, state expiry, replay, browser binding, provider denial, exact account association and session rotation. The configured app reached Google's real authorization endpoint, which returned `invalid_client` before consent. Actual account sign-in, callback, token exchange and Google JWKS validation require a valid approved development Web OAuth client. |
| SMTP | Implemented and verified locally | Authenticated STARTTLS, verification, OTP resend, code expiry, attempt limits, password reset and session revocation passed. The user selected local-only SMTP testing. No external messages were sent. Deliverability and sender acceptance remain pending. |
| Stripe | Implemented and verified locally. Sandbox acceptance blocked. | Checkout, signed webhooks, retries, replay, renewal, cancellation, quotas and data preservation passed through a local SDK transport. Sandbox key, endpoint signing secret and four Price IDs were empty. No real Stripe payment or delivery was exercised. |
| Identity and workspace | Verified locally | PHP passwords, account isolation, profile/avatar, session expiry, dashboard, planner, focus, deadlines, calendar, notifications, conditional snapshot saves and all three plan boundaries passed. |
| Build and browser | Verified locally | ESLint, strict TypeScript, production build, production startup and Chromium suites passed. The static demo passed planner, dashboard, timer and duplicate-session browser checks. The Google button retains the existing auth styling and route entry. |
| Billing policy | Owner decision pending | Phase 5 behavior remains in effect. Self-service changes, proration and the paid-access grace policy need approval. |
| Production integration | Pending | Live Stripe support is outside the test-only build. Shared schema installation, approved provider validation, existing account reconciliation, ingress redaction, deployment settings and cutover rehearsal remain release gates. |

## Commands and isolation

```sh
npm run db:next:init
npm run dev:next -- --port 8080
npm --prefix apps/studytrack-next run lint
npm --prefix apps/studytrack-next run typecheck
npm --prefix apps/studytrack-next run build:local
npm --prefix apps/studytrack-next run test:identity
npm --prefix apps/studytrack-next run test:google
npm --prefix apps/studytrack-next run test:workspace
npm --prefix apps/studytrack-next run test:billing
```

Set the portable fixture tool paths from the [development guide](LOCAL_DEVELOPMENT.md). The static demo was checked separately with the existing Chromium baseline runner. Git ignored the active `.env` and generated fixture credentials. The root package manifest adds Next.js commands while retaining the original PHP and static scripts. Original PHP sources, the checked-in demo and the `main` reference remained unchanged.

[Integration setup](EXTERNAL_INTEGRATIONS.md) · [Environment reference](ENVIRONMENT_REFERENCE.md) · [Subscription policies](SUBSCRIPTION_POLICY.md) · [Release prerequisites](DEPLOYMENT_PLAN.md#phase-6-integration-prerequisites)

See the [P0 authentication correction](P0_AUTHENTICATION.md) for the current standard-launcher behavior and the persistent browser acceptance results.
