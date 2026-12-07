# External integration configuration

[Environment reference](ENVIRONMENT_REFERENCE.md) · [Local development](LOCAL_DEVELOPMENT.md) · [Integration results](INTEGRATION_VERIFICATION.md)

## Google OAuth

1. In the approved development Google Cloud project, use **Google Auth Platform** to set the app branding and audience. Add the authorized Google account under **Audience → Test users** if the app is external and in testing mode.
2. Under **Clients**, create an OAuth client of type **Web application**. For `npm run dev:next`, add `http://127.0.0.1:3000/google-callback` under **Authorized redirect URIs**. This server-side flow does not require any **Authorized JavaScript origins**. If you also configure a browser-side Google widget for that client, its development origin is `http://127.0.0.1:3000`. Use a separate approved client and exact HTTPS callback for staging. [Google OAuth clients](https://console.cloud.google.com/auth/clients) · [Google Web server flow](https://developers.google.com/identity/protocols/oauth2/web-server).
3. In the Git-ignored `apps/studytrack-next/.env`, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from that same client and set `GOOGLE_REDIRECT_URI=http://127.0.0.1:3000/google-callback`. Stop and restart `npm run dev:next`. The launcher reports which settings group it loaded for that launch. If it reports that the port already has a listener, stop the previous dev server before restarting so the browser reaches the new process. If you use port 8080 deliberately, register `http://127.0.0.1:8080/google-callback`, use that same value in `.env`, and start `npm run dev:next -- --port 8080`.
4. Open the auth page on the matching origin, select **Continue with Google**, consent with an authorized test account and verify the welcome page and authenticated dashboard. Sign out and repeat to confirm the same account is used. The client previously configured for port 8080 was rejected with `invalid_client` before consent. Verify that the client is present in the expected project, or create a development Web client there and use its matching secret. Keep credentials and callback parameters private. [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).

The Next.js start endpoint creates one-time browser-bound state with a 10-minute expiry, a nonce and S256 PKCE. The callback consumes the state before exchanging the code and verifies the Google-signed token's issuer, audience, expiry and nonce. It does not store Google tokens. Existing Google subjects keep their account, and conflicting account associations are rejected. First-time email association requires a verified local account and a Google-authoritative verified email. Unverified local accounts, replaced subjects, and new non-authoritative third-party emails use email sign-in or registration. This avoids activating a pre-existing unverified password or linking by a stale email claim. [Google's email authority rules](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).

The app records only generic provider errors. Configure any ingress, proxy and access logs to omit the `/google-callback` query string. Give the runtime `SELECT`, `INSERT`, `DELETE` privileges on `studytrack_google_attempts` and the account column permissions listed in the [deployment prerequisites](DEPLOYMENT_PLAN.md#phase-6-integration-prerequisites).

## SMTP and OTP

The normal development launcher starts a private authenticated STARTTLS catcher. To read a verification or reset code, run `npm run mail:next -- <email> [dev-port]` from your own terminal. The delivery is local and in-memory. The automated identity suite uses its own independent STARTTLS catcher with synthetic addresses. It verifies registration, verification and resend, password recovery, expiry, attempt limits, and redaction.

For an explicitly authorized mailbox, set the SMTP group in the app `.env`, start `npm run dev:next -- --smtp`, and register using that address to check receipt, sender and branded message. Resend after the cooldown and finish verification with the current code. Then exercise password reset from the same test mailbox and confirm the original password and sessions are revoked. Use the provider-authorized sender and SMTP port. Delivery behavior is generic to reduce account disclosure. A failed attempt produces a redacted server message. The app does not log codes or place them in a plaintext fallback file.

The PHP baseline uses the StudyTrack Manager subject and verification/reset code messages. Next.js keeps that branding and the 10-minute OTP window, enforces TLS 1.2 or newer with certificate checks, and retains resend and request rate limits. Local TLS and inbox checks establish application behavior. External acceptance additionally needs an approved mailbox and sender policy.

## Stripe sandbox acceptance

- Create the four active recurring Prices in an approved Stripe sandbox. Compare them with the [legacy catalog and amounts](BILLING_ARCHITECTURE.md#legacy-behavior-and-policy-decisions). Supply a test secret from that sandbox and only its Price IDs. Use the same Price's currency options for additional supported currencies.
- Use the documented snapshot event set and pinned version `2026-11-18.endive`. For a hosted sandbox endpoint, use its specific webhook signing secret. For local forwarding, use the secret emitted by the Stripe CLI in the terminal session and keep it in private configuration. Pass only the subscribed snapshot events to the CLI. Verify that the forwarded payloads use the pinned version before accepting the result. [Stripe webhook forwarding](https://docs.stripe.com/webhooks) · [Event inventory](BILLING_ARCHITECTURE.md#events-and-entitlement-synchronization).

```sh
stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,customer.subscription.paused,customer.subscription.resumed,invoice.paid,invoice.payment_failed \
  --forward-to http://127.0.0.1:3000/billing/webhook
npm run dev:next -- --stripe
```

- Verify each plan and interval in hosted Checkout, each supported currency, account ownership, customer reuse and duplicate protection. Exercise payment success, decline, delayed settlement, canceled checkout, renewal, subscription cancellation, entitlement expiration and authorized sandbox price changes. Compare resent and out-of-order event receipts with current Stripe state and use **Refresh billing status** to reconcile.
- Verify the expected workspace plan after each status and keep at least one over-limit existing workspace to verify data preservation. Record provider acceptance separately from signed local fixtures. [Acceptance matrix and steps](BILLING_VERIFICATION.md#stripe-sandbox-acceptance).
