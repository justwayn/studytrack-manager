# Phase 3 data and identity verification

This checkpoint corresponds to roadmap phase 2. Implementation lives under `apps/studytrack-next/`. The original PHP and static demo remain the references for authenticated behavior and browser-local behavior respectively.

## Implementation

- `mysql2` 3.26.1 provides a bounded MySQL pool and parameterized queries. The transactional path handles OTP issuance, consumption, account verification, credential changes and session revocation where those operations need to be atomic. `users`, legacy OTPs and subscription tables retain their existing format. The runtime uses no schema bootstrap.
- Native bcrypt 6.0.0 verifies PHP bcrypt hashes with the `$2y$` prefix, including PHP's default fixture and Unicode credentials. New writes use cost 12 and the PHP-compatible prefix. Sign-in supports valid historical bcrypt passwords without rewriting them. Registration and reset enforce the same rule set and a 72 UTF-8 byte write limit. The presence of other historical hash formats in deployed records is unknown.
- React and Server Actions implement staged registration, password visibility, sign-in, email verification, resend and password reset. MySQL stores hashed cookie tokens and keyed, expiring OTP digests. Nodemailer 10.6.4 uses authenticated TLS delivery. Sharp 0.35.6 validates and re-encodes uploads with file and pixel limits. Protected avatar reads set private no-store caching and fixed image content types.
- The Next.js routes for sign-in, welcome, profile, and POST logout use the legacy URL conventions. `/dashboard` is a protected account entry while dashboard functionality remains pending. Other recognized workspace paths retain the anonymous sign-in gate. Google has a preserved UI and callback boundary, with an explicit unavailable response.

[Architecture and cutover](IDENTITY_ARCHITECTURE.md) · [Proposed additive SQL](../../apps/studytrack-next/sql/identity.sql) · [Setup and test commands](../../apps/studytrack-next/README.md)

## Verification results

Tested locally on December 6, 2026 with Node 24.14.1, the Phase 2 PHP 8.4.1 portable binary, MySQL 8.4.11 and Playwright Chromium 159. The test runner creates a unique temporary directory, starts a socket-only MySQL instance, bootstraps the legacy schema using isolated PHP, and applies the two additive identity tables there. A limited runtime account writes only the required identity columns and tables. The mail catcher requires STARTTLS and authentication. Synthetic passwords, OTPs and bearer tokens are redacted from the runner's diagnostics.

- Authentication uses PHP-generated hashes for existing accounts. Negative checks cover unknown accounts, a nullable Google-only credential, wrong passwords, unverified accounts, expired and revoked tokens, and forbidden logout without the correct Origin. A PHP process verifies the replacement password written by Next.js. Fixture assertions compare the legacy ID, hash, plan, Stripe customer reference and workspace before and after identity operations.
- Owner checks cover manipulated profile and avatar identifiers, a second account, untrusted text rendering, a rejected SVG and an accepted PNG. The server also rejects direct PHP and billing paths. No workspace API or new entitlement writer is exposed.
- The OTP suite exercises real local mail, fresh and expired OTPs, resend cooldown, replacement, five-failure lockout, recovery, and revocation across separate browser contexts. The password reset and verification routes require a pending flow. Tests redact codes and check application logs for secrets.
- Locked installation, lint, strict type checking, production build and the full browser identity suite passed. The production app ran on loopback against the fixture. Git verification checks the original branch refs, PHP source, root dependencies and demo artifacts.

## Visual parity

Eighteen Chromium captures include paired desktop and phone views and two active challenge screens. The views use the original StudyTrack art, dark cards, inherited control and button styles and fallback fonts from the prior baseline. Tailwind utilities are built without its global reset to retain native legacy form styling. The registration stages and strength meter keep the original visual hierarchy. Deliberate differences include an accessible password eye on sign-in/reset, reset confirmation and rules, a resend control, email-delivery copy in place of the plaintext OTP log instruction, and status feedback during form submission. POST logout replaces the legacy link while preserving its button appearance.

[Side-by-side screenshot index](baselines/README.md#nextjs-identity-comparisons)

## Release gates and next phase

Shared identity schema provisioning requires separate approval. Hosted HTTPS and proxy behavior, multi-instance rollout, MariaDB, real database layouts and hash distribution, Google OAuth, real SMTP services and Stripe remain unverified. Treat the local STARTTLS catcher as transport evidence only. Keep known legacy small-screen workspace issues separate from identity comparison.

The recommended next phase is workspace and UI parity. Start by authorizing cross-account workspace fixtures, then add the account-bound snapshot API, enforce plan limits, and port planner and dashboard behavior against the separate PHP and static baselines. This checkpoint stops before those changes.

This report records the Phase 3 checkpoint. See the [Phase 6 integration report](INTEGRATION_VERIFICATION.md) for the migrated Google flow and current external acceptance status.
