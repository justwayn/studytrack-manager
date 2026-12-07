# P0 authentication correction

Verified December 7, 2026, Asia/Manila, on `migration/nextjs`. The evidence below separates actual browser use against the persistent database, regression fixtures, and external provider results.

## Reproduction and root causes

| Area | Observed on the original launcher | Root cause and correction |
| --- | --- | --- |
| Password sign-in | The persistent MySQL server was reachable through its private socket. The generated account was verified and its stored PHP bcrypt hash matched. Chromium signed in on `127.0.0.1:3000`. The same account at `localhost:3000` returned `notice=origin` and set no auth cookie. | The launcher sets the canonical origin to `127.0.0.1`. The page loaded at `localhost`, but the auth Server Action correctly rejected that different Origin. A development-only redirect now normalizes the browser URL ahead of authentication. The Origin requirement and cookie policy still apply. |
| Registration, verification and reset | The normal launcher suppressed the SMTP group. The reset browser form returned the unavailable notice. The isolated identity test had supplied its own SMTP catcher, hiding the difference. | Normal development now supplies an authenticated STARTTLS catcher. The OTP goes through the existing verification and reset flow and can be read from the private local inbox. Messages remain in memory, and the catcher does not relay them. An approved external SMTP configuration remains opt-in. |
| Google OAuth | On port 3000 the Google start and callback returned the unavailable notice. The configured callback used port 8080, and the original launcher required `--google`. At the configured port, the app sent an authorization redirect with browser-bound state and S256 PKCE. Google returned `invalid_client` before consent. | The launcher now enables Google when the client settings are complete and the redirect URI matches the actual dev origin. The old client still needs owner action in Google Cloud. The local route already generates OAuth state and the provider rejected the client before the callback or secret exchange could occur. |

The launcher uses its own database credentials and auth secret from the protected persistent fixture. The private app environment's missing standalone DB password and auth key do not prevent sign-in through the standard launcher. Google client settings were present and the ID was syntactically plausible. Console client status, redirect registrations, authorized origins and the client secret could not be verified from the workspace. [Google setup](EXTERNAL_INTEGRATIONS.md#google-oauth).

## Acceptance results

| Evidence | Result |
| --- | --- |
| Actual local Chromium and persistent database | Passed for localhost normalization, the existing valid credential, invalid password, HttpOnly SameSite=Lax cookie, refresh, private routes and logout. A new synthetic account remained unverified until the correct locally delivered OTP was entered. An incorrect OTP was rejected. Password reset with a second delivered OTP revoked the previous session, rejected the old password, accepted the new one and preserved sign-in on refresh. |
| Requests, logs and data | Browser observed auth form responses and logout 303 redirects, plus 401 on protected API access before verification and after revocation. No browser page errors were observed. Server logs showed successful redirects and no delivery failure. Pre-existing user verification status, password hashes and workspace bytes matched their pre-test values. One synthetic QA account was added through registration. |
| Automated production-build suite | npm run test:next passed the production build and identity, Google, workspace and billing suites. ESLint and strict TypeScript passed. Automated tests used disposable MySQL and local provider transports. Local OAuth checks cover state, expiry and replay, signature and claims, account linking, and session rotation. |
| Actual Google provider | Chromium reached Google and received `invalid_client` before consent, using automatic configuration on port 8080 without the Google flag. The local callback rejected an unbound request. No real Google sign-in, account association, token exchange or session creation was verified. |
| External SMTP | Unverified. No external email was sent. The normal browser acceptance used local SMTP delivery only. |

## Owner configuration

For the standard development command, create or verify a Google **Web application** client in the approved Google Cloud project. Add the authorization callback `http://127.0.0.1:3000/google-callback`. If the app is external and in testing, add the intended Google account as a test user. Configure the client ID, its matching secret and the callback in the private app `.env`. Restart `npm run dev:next` and complete Google consent in the browser. This server redirect flow does not require a JavaScript origin. [Full Google Cloud steps](EXTERNAL_INTEGRATIONS.md#google-oauth).

For local email verification and recovery, use `npm run mail:next -- <email> [dev-port]`. The command reads the code from a private socket and does not use an external mailbox. Actual external email acceptance requires a separately authorized mailbox and approved SMTP settings. [Local walkthrough](LOCAL_DEVELOPMENT.md).

## Google follow-up on port 3000

The running web process predated the Google configuration edit. Its browser request reached `/auth/google` and returned the local unavailable notice without inserting an attempt or setting the OAuth cookie. Both MySQL tables existed. A clean restart with `npm run dev:next -- --google --smtp` created OAuth state and redirected to Google. The launcher now checks the application's port before loading provider settings, so a second launch cannot obscure an older listener with a configuration banner.

The Google button now performs a single browser navigation. Chromium observed one HTTP 303 authorization redirect, one new MySQL attempt, the matching localhost callback, S256 PKCE, and an HttpOnly SameSite=Lax browser cookie. A callback without bound state was rejected. Google returned `invalid_client` on its real authorization endpoint before consent. A successful provider callback and session remain pending on a valid Google Web application client. No SMTP test message was sent.

The owner subsequently corrected the Google client ID and reports passing real Google OAuth and Gmail SMTP acceptance. [MVP acceptance evidence and remaining hosted gates](MVP_RELEASE_READINESS.md).
