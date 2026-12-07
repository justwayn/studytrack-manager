# Next.js environment reference

Keep values in the app's Git-ignored `.env` or an approved deployment secret store. The [app environment template](../../apps/studytrack-next/.env.example) contains empty placeholders. The root environment template describes the original PHP app. Keep these configurations independent. An integration group with any value present must be complete, except for the optional settings below. Invalid configuration errors identify the group or field without printing values.

| Variable | Purpose |
| --- | --- |
| `STUDYTRACK_HOSTED_MVP` | Set to `1` for the free hosted MVP. Vercel Preview and Production also enable it automatically when system variables are exposed. Hosted mode enforces HTTPS, DNS-based MySQL, external TLS SMTP, Google and empty Stripe settings. |
| `APP_URL` | Canonical origin with scheme, host and optional port. Use the exact browser origin and HTTPS outside loopback. |
| `AUTH_SECRET` | 32 random bytes expressed as 64 hex characters. Required together with the database group. Share securely across instances. Rotating it invalidates existing OTP and rate-key digests. |
| `DB_HOST`, `DB_PORT`, `DB_NAME` | MySQL host, port, and existing schema name. The isolated launcher sets these automatically for the fixture. |
| `DB_USER`, `DB_PASSWORD` | Next.js requires a non-empty runtime password. Grant only required DML privileges. Schema installation uses a separate administrator. Remote connections require validated TLS with host verification. |
| `DB_SOCKET_PATH` | Optional absolute private Unix socket. Local development uses a socket with TCP disabled. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google Web application OAuth client credentials. The client ID is part of the public authorization request. The secret stays on the server. |
| `GOOGLE_REDIRECT_URI` | Must exactly match `APP_URL` plus `/google-callback`, including port. |
| `SMTP_HOST`, `SMTP_PORT` | SMTP host and port. Use implicit TLS on 465 or required STARTTLS on other ports. |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | SMTP runtime credentials or provider-approved app password. |
| `MAIL_FROM`, `MAIL_FROM_NAME` | Authorized sender email and optional display name. The display name defaults to StudyTrack Manager. |
| `STRIPE_SECRET_KEY` | Sandbox key starting with `sk_test_` or `rk_test_`. Live keys are outside this checkpoint. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for the specific dashboard endpoint, or the CLI forwarder secret for local tests. |
| `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY`, `STRIPE_PRICE_ULTRA_MONTHLY`, `STRIPE_PRICE_ULTRA_YEARLY` | Four distinct active recurring Prices from the same sandbox. Verify interval, amount and each expected currency. |
| `WORKSPACE_BROWSER_TOOLS` | Set to `1` only when the optional private browser study tools are approved. Default off. |

Sessions are database-backed. Login cookies expire after 30 days. OTPs expire after 10 minutes. Google attempts expire after 10 minutes and are bound to a separate browser token held in an HttpOnly cookie. Cookies use HttpOnly, SameSite=Lax and Secure on HTTPS. HTTPS cookies use the `__Host-` prefix.

The launcher accepts `STUDYTRACK_DEV_PHP` and `STUDYTRACK_DEV_MYSQL_BASEDIR` to locate fixture tools. For automated regression, the corresponding variables are `STUDYTRACK_TEST_PHP` and `STUDYTRACK_TEST_MYSQL_BASEDIR`. `STUDYTRACK_TEST_SCREENSHOTS` optionally writes screenshot artifacts. A local SMTP catcher with a private TLS CA may set `NODE_EXTRA_CA_CERTS` to the CA file; the app preserves certificate and hostname verification. Keep CA trust settings environment-specific.

For staging and production, obtain approval for the deployment DB and schema, configure runtime secrets independently, use an HTTPS origin, retain provider-specific callback registrations and distinct signing secrets, and configure monitoring and expiration cleanup. Build-time credentials are optional. Pre-cutover entitlement reconciliation and live Stripe support remain release prerequisites. [Deployment plan](DEPLOYMENT_PLAN.md).
