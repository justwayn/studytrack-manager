# Stripe billing architecture

Phase 5 implements roadmap phase 4 inside the isolated Next.js app. The provider transport uses `stripe` 23.2.0 and pins API and snapshot webhook version `2026-11-18.endive`. The application accepts Stripe test keys and test events at this checkpoint. A separate review is required before configuring live mode. [Stripe SDK](https://github.com/stripe/stripe-node) · [Snapshot webhook setup](https://docs.stripe.com/webhooks).

## Legacy behavior and policy decisions

[PHP pricing](../../public/subscription.php#L8) supplies three cards and the following configured catalog. Only the four Price identifiers are configurable. The legacy price toggles changed display but the submitted forms omitted billing interval and currency. Checkout used monthly by default and charged its configured Price rather than an amount from the browser. The new checkout carries the selected interval and currency and verifies both on the authoritative Stripe Price, including the expected minor-unit amount. The other currency is available for payment only when that same Price supports the amount in the Next.js catalog.

| Plan | PHP monthly / yearly | USD monthly / yearly | Workspace counts |
| --- | --- | --- | --- |
| Free | Free | Free | 10 assignments and 100 sessions |
| Pro | ₱299 / ₱2,999 | $5.99 / $59.99 | 100 assignments and 1,000 sessions |
| Ultra | ₱599 / ₱5,999 | $10.99 / $109.99 | 500 assignments and 5,000 sessions |

[Legacy billing](../../public/billing.php) reuses the saved Stripe customer or creates one. Its signed webhook writes on Checkout completion and subscription update/delete. It treats checkout completion as active and clears the plan for canceled or unpaid status. It has no authoritative invoice checks, explicit grace duration, failed payment handling, managed subscription portal, proration or coherent switching policy. The Free form changes the local plan with no Stripe cancellation. Its success page trusts navigation for its display, although the page itself makes no entitlement write.

- **Existing billable subscriptions.** A second Checkout is blocked. Verified price changes on the existing Stripe subscription synchronize to the application. Self-service transitions, cancellation timing and proration require a separate owner policy. Free can be selected after Stripe confirms there is no billable subscription or pending payable Checkout. Closing an unpaid Checkout expires the Checkout Session rather than terminating a subscription.
- **Grace and trials.** In the isolated checkpoint, only a recognized active subscription with a verified paid invoice through its current period qualifies. Legacy left the previous plan in place during states such as past due until Stripe reported unpaid/canceled. Agree on the desired grace behavior and real account settings before enabling live mode. Trialing and paused states have no confirmed legacy entitlement policy. No new grace period or trial is introduced here.
- **Existing identifiers.** The unique local customer association is authoritative for ownership. A disconnected legacy subscription, ambiguous customer or owner mismatch is referred for reconciliation. A signed webhook or Stripe metadata alone cannot bind an unknown customer to a local account.

## Current Next.js catalog

Pro monthly is ₱199. All yearly totals use a 17% discount on twelve monthly payments, rounded to the nearest centavo or cent. Monthly USD and Ultra amounts retain their existing values.

| Plan | PHP monthly / yearly | USD monthly / yearly |
| --- | --- | --- |
| Pro | ₱199 / ₱1,982.04 | $5.99 / $59.66 |
| Ultra | ₱599 / ₱5,966.04 | $10.99 / $109.46 |

The server checks the configured Stripe Price against these amounts. Checkout requires matching sandbox Prices and currency options for the revised totals. Existing subscriptions retain their Stripe billing amounts.

## Checkout and access boundaries

The preserved URLs are detailed in the [API inventory](API_INVENTORY.md#phase-5-billing-routes). All mutations require an active verified account, the canonical Origin and a session-bound CSRF token. The price is looked up by server-controlled plan and interval. The currency and numeric amount are checked against the selected legacy display option. The server supplies quantity, return URLs and the persisted customer. Payment details stay with Stripe.

A committed checkout reservation survives a worker crash. The checkout step locks the account, checks existing subscriptions and open sessions, and uses stable SDK idempotency keys for customer creation, Checkout creation, and expiry. Retries recover an owned open session. An uncertain reservation beyond the safe idempotency window requires operator review. Hosted URLs are restricted to Stripe Checkout. Returning from Stripe displays the owned session's current status. Only reconciliation updates paid access.

## Events and entitlement synchronization

Subscribe to exactly these snapshot events at `/billing/webhook`.

- `checkout.session.completed`, `checkout.session.async_payment_succeeded`, and `checkout.session.async_payment_failed` cover hosted completion and delayed settlement.
- `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, and `customer.subscription.resumed` cover lifecycle and price/cancellation changes.
- `invoice.paid` and `invoice.payment_failed` recheck recurring payment outcomes for subscription invoices.

The raw, size-limited request body goes to Stripe signature verification. The endpoint verifies the pinned snapshot version and test environment. The event ledger deduplicates provider IDs and retains pending entries after transient errors. A worker locks the event and then the local account before reading Stripe's latest subscriptions and expanded last invoices. This prevents an older event body or slower concurrent worker from reapplying stale state. The same transaction updates eligible evidence, the compatible subscription rows, and `users.plan`. The owner-only **Refresh billing status** operation re-reads Stripe if a delivery is delayed. Missing associations and conflicts are recorded for investigation. Only a temporary processing failure returns a retryable response. [Stripe webhook retry and ordering](https://docs.stripe.com/webhooks) · [Subscription events](https://docs.stripe.com/billing/subscriptions/webhooks).

| Stripe state and evidence | Effective access |
| --- | --- |
| Active, valid mapped price and one licensed item, known owner, paid last subscription invoice and future period end | The mapped Pro or Ultra plan until the period expires. Cancellation scheduled at period end has no immediate effect while this evidence is valid. |
| Checkout paid or completed, sync pending | Existing verified access applies until authoritative reconciliation succeeds. |
| Active with unpaid or unexpanded invoice, elapsed period, or unknown/mismatched price | Free unless a different owned subscription has valid evidence. |
| Incomplete, incomplete expired, past due, unpaid, canceled, trialing, paused or an unresolved association | Free unless separate, verified evidence qualifies. A billable nonterminal subscription prevents duplicate Checkout even if it has no paid entitlement. |

Use the highest eligible subscription when legacy records contain multiple subscriptions. Direct workspace calls resolve this server-side on every read and under the same account lock on writes. The old cached plan alone confers no paid access. Expiration or downgrade keeps the workspace readable and preserves existing data. The existing quota policy applies to later writes.

## Data and deployment

[Additive SQL](../../apps/studytrack-next/sql/billing.sql) adds checkout reservations, event receipts, and expiring test evidence. It does not change the shape of the three original application tables. The stored event receipt includes only provider event ID, type, outcome and failure count. It retains no card data or raw Stripe payload. The app runs no DDL. The current schema's signed period-end column limits representable dates to January 2038 and remains unchanged.

Configure the exact `APP_URL`, database/identity settings, `STRIPE_SECRET_KEY` with a test key, `STRIPE_WEBHOOK_SECRET`, and the four distinct `STRIPE_PRICE_{PRO,ULTRA}_{MONTHLY,YEARLY}` values in an isolated environment. Use the Stripe sandbox that owns the IDs and choose snapshot webhooks on the pinned version. Do not copy live customer identifiers to a test target expecting them to resolve. If a checkout reservation is older than the supported retry window, use the provider's records and the reservation's attempt metadata to investigate before approving any cleanup.

Before cutover, obtain separate permission for schema installation and live-mode support. Reconcile existing subscribers against the proper Stripe account before changing the workspace entitlement source in production. Use one writer and one target environment per provider event stream. Rollback must preserve post-cutover subscription/workspace rows, coordinate event delivery, and block any legacy path that can change a paid plan without provider evidence. Keep the added tables until reconciliation and rollback review are complete. [Deployment plan](DEPLOYMENT_PLAN.md) · [Billing verification](BILLING_VERIFICATION.md).
