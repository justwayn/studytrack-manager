# Free MVP readiness for Vercel

December 7, 2026, Asia/Manila. The free MVP retains Next.js App Router, React, TypeScript, Tailwind, MySQL, custom authentication, Google OAuth and Gmail SMTP. The local release checkpoint is prepared. A hosted deployment still requires approval and the environment checks below.

## Verification

The owner reports that all 15 real-provider authentication checks passed, including real Google sign-in, account and assignment persistence, real Gmail OTP delivery, password authentication and recovery. The owner resolved Google's `invalid_client` by correcting the client ID. This evidence is separate from the automated checks and applies to the owner's local browser, database and provider configuration.

| Area | Result |
| --- | --- |
| Automated regressions | The production build and identity, Google, workspace and billing suites passed against disposable MySQL. Covered session rotation/revocation, OTP expiry and replay, signed OAuth claims, account isolation, direct API quota enforcement, concurrent last-slot saves, and preservation of checklist history. Stripe used its local transport fixture. |
| Hosted safeguards | Hosted config tests rejected fixture settings, missing or mismatched providers, local/IP MySQL endpoints, disabled TLS verification and populated Stripe settings. A synthetic hosted-mode build ran on loopback. Chromium hydrated under the CSP, the avatar retained its separate sandbox CSP, anonymous API access was rejected, and Checkout and webhook did not accept unauthenticated or unconfigured writes. |
| Database | MySQL 8.4 created the fresh-schema SQL and identity/Google additions. A disposable TCP fixture negotiated TLS, rejected a wrong hostname and an untrusted CA, rolled back a transaction, and restored a dump into a second database with matching account, workspace and avatar data. The actual hosted connection and privileges remain unverified. |
| Code and dependencies | ESLint, strict TypeScript and production builds passed. The npm advisory check reported zero known vulnerabilities. |
| Source and Git safety | Reviewed tracked and non-ignored candidates without outputting secrets. No candidates matched the workspace's private secret values or the credential signatures checked. The original PHP, checked-in static demo and `main` matched the starting state. Credentials, OAuth JSON downloads, fixture records, logs, Vercel metadata and generated artifacts are excluded. |

The verified security controls include server-side session and owner checks, `__Host-` HttpOnly Secure SameSite=Lax cookies on HTTPS, exact Origin on browser mutations, session-bound workspace CSRF and revision checks, parameterized MySQL operations, bcrypt passwords, bounded rate and OTP attempts, and transactional OTP and OAuth-state consumption. Google uses PKCE, bound state, nonce, signed issuer/audience/expiry checks and guarded account association. React renders assignment data as text. Production now sends HSTS, nosniff, framing and referrer controls, plus a CSP for first-party resources and the existing Google font URLs. That CSP permits inline scripts/styles required by the current Next.js rendering and styling. Private API and avatar cache policies remain in force.

Hosted mode rejects the development launcher, a non-HTTPS origin, MySQL sockets, local SMTP and Stripe settings. The hosted pool allows up to two connections and one idle connection per Node instance with a bounded queue. Connection capacity across scaled instances still needs preview measurement. No UI redesign or payment activation was included.

## Required production environment

Set these privately in Vercel for each environment. Preview uses its own canonical origin, database and approved provider credentials.

| Settings | Values or constraints |
| --- | --- |
| `STUDYTRACK_HOSTED_MVP` | `1`. Expose Vercel system environment variables too. |
| `APP_URL` | Exact stable HTTPS origin, with no path. |
| `AUTH_SECRET` | 64 random hex characters. Keep stable within each environment. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Hosted MySQL DNS hostname matching its certificate, TCP port, schema, and least-privilege runtime account. Leave `DB_SOCKET_PATH` unset. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Approved Web application client, matching secret, and exact HTTPS `APP_URL/google-callback`. Use the intended consent audience. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM` | Gmail `smtp.gmail.com`, `465` (implicit TLS) or `587` (required STARTTLS), approved sender identity and credentials. `MAIL_FROM_NAME` is optional. |
| Stripe, fixture and browser-tool variables | Leave `STRIPE_*`, `STUDYTRACK_LOCAL_DEVELOPMENT`, and `WORKSPACE_BROWSER_TOOLS` unset. Keep TLS verification enabled. |

The mailer uses Next.js `after()` for delivery. The actual Vercel-to-Gmail flow still needs a preview OTP test. [Vercel SMTP guidance](https://vercel.com/kb/guide/serverless-functions-and-smtp) · [Google app passwords](https://support.google.com/accounts/answer/185833) · [Google OAuth web-server setup](https://developers.google.com/identity/protocols/oauth2/web-server).

## Database preparation and rollback

- Choose a separately hosted MySQL 8.4 database with InnoDB, utf8mb4, TLS with a trusted CA and matching DNS certificate, and a network policy that permits the planned Vercel connections. Choose a Function region near MySQL. Confirm storage, backup, egress and connection limits, including multiple Next.js instances. Hobby hosting does not provision or pay for the database. [Vercel pooling guidance](https://vercel.com/kb/guide/connection-pooling-with-functions) · [Vercel Function regions](https://vercel.com/docs/functions/configuring-functions/region).
- For an existing database, export a consistent backup and rehearse restoring it into a separate database before changing shared data. Compare account IDs, verification status, password hashes, Google IDs, workspace and avatar values, and preserved subscription rows. Use that restored schema. For an empty database use [legacy-base.sql](../../apps/studytrack-next/sql/legacy-base.sql). Apply [identity.sql](../../apps/studytrack-next/sql/identity.sql) and [google.sql](../../apps/studytrack-next/sql/google.sql) once if those tables are absent. A schema administrator applies SQL outside Vercel. The app runs no schema initialization. Billing SQL can be deferred for a free-only fresh schema.
- Give the runtime SELECT, INSERT, UPDATE and DELETE on the session and rate tables, and SELECT, INSERT and DELETE on the Google attempt table. On users, grant SELECT on id, email, password_hash, verified, first_name, last_name, age, education_level, avatar_data, workspace, plan, stripe_customer_id and google_id. Grant INSERT on email, password_hash, verified, first_name, last_name, age, education_level, google_id, verified and created_at, and UPDATE on password_hash, verified, first_name, last_name, age, education_level, google_id, avatar_data and workspace. It requires no administrator, DDL or delete permission on users. Avatars and workspace JSON remain in MySQL, so function restarts and filesystem changes cannot remove them. Require a working backup schedule and bounded expiry cleanup for session, rate and OAuth-attempt records.
- Keep one writer during cutover. Roll back application deployment first where compatible and preserve valid writes made since the backup. Rehearse database restore separately. [Deployment and rollback details](DEPLOYMENT_PLAN.md).

## Exact Vercel steps after approval

1. Confirm the experiment qualifies for Vercel Hobby personal, non-commercial use. Approve a hosted MySQL provider and an isolated preview database. Complete the backup and restore checks above. [Vercel Hobby plan](https://vercel.com/docs/plans/hobby).
2. After approving the Git checkpoint, import the Git repository in Vercel. Select **Next.js**, **Root Directory** `apps/studytrack-next`, and **Node.js 24.x**. In Build & Development Settings use Install Command `npm ci`, Build Command `npm run build`, and the default Next.js output directory. Keep the existing PHP and static export outside this project root. [Vercel project root](https://vercel.com/docs/monorepos) · [Vercel Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).
3. Set the Preview environment variables and one stable HTTPS preview origin. Register its exact Google callback before testing. Deploy the approved migration branch as a Preview only after deployment approval and keep automatic production deployment disabled until signoff. From the actual preview, verify HTTP security headers, HTTPS cookies, private cache headers, OAuth callback, Gmail verification and reset, avatar upload and refresh, assignment persistence, quota races, and disabled paid checkout. Inspect logs for callback query or secret exposure and confirm connection usage. Validate rate controls and schedule database backup and expiry cleanup.
4. After preview acceptance and separate production approval, configure the Production environment with the final HTTPS origin and its own provider settings. Register that OAuth callback, route public traffic to the Next.js app, and confirm the PHP write paths are retired. Repeat the canary sign-in, mail, avatar and workspace smoke checks before wider access. Keep the rollback release and database backup available. [Vercel environment variables](https://vercel.com/docs/environment-variables) · [Vercel deployment process](https://vercel.com/docs/projects/deploy-from-cli).

## Proposed Git checkpoint

Branch `migration/nextjs`. Proposed commit message `Prepare StudyTrackManager for the free Vercel MVP`. Review the pending root scripts and ignore rules, the complete Next.js app, and the migration documentation as the checkpoint. Proposed stage command after owner approval is `git add -- .gitignore package.json AGENTS.md apps/studytrack-next docs/migration`, followed by `git diff --cached --check` and `git diff --cached --stat`. Review the staged file list before running any commit or push.

**Open launch gates** are the approved repository checkpoint, selected hosted MySQL with TLS and backup/restore signoff, the actual preview verification with production-equivalent OAuth and Gmail, and explicit production approval. Nothing was staged, committed, pushed, provisioned or deployed.
