# Subscription lifecycle policy decisions

These are recommendations for owner review. Phase 6 keeps the Phase 5 billing and entitlement rules.

| Decision | Options and implications | Recommendation |
| --- | --- | --- |
| Past due | Phase 5 grants Free when Stripe reports past due. A grace policy could retain the last verified tier for a fixed time only after a previously paid period. Indefinite access depends on Stripe retry settings and risks stale entitlements. | Keep the current behavior until the owner approves a bounded grace period and support policy. Keep never-paid or unverified subscriptions on Free. |
| Grace period | No grace is simplest. Explicit grace needs a persisted deadline, clear renewal/failure UI, and reconciliation that survives event retries. Billing retries and workspace access can have different deadlines. | If approved, derive a deadline from the last verified paid period and explicit dunning policy. Do not extend it from replayed events. |
| Cancel paid | Immediate cancellation removes eligibility once verified and requires a refund/credit policy. End-of-period cancellation preserves the paid term. Both need provider-state reconciliation and clear confirmation. | Offer end-of-period cancellation as the standard once authorized. Reserve immediate cancellation for approved support cases. |
| Upgrade | Immediate switch can produce an invoice and support proration. A future switch waits until renewal. Creating a second subscription leaves overlapping contracts. | Switch the existing subscription with an explicit Stripe quote and grant the new tier after payment is verified. |
| Downgrade or choose Free | Immediate change may remove paid rights early and may require credits. A scheduled change retains paid access and avoids surprise quota changes. Phase 5 protects active contracts from both actions. | Schedule lower paid tiers at renewal, and treat a move to Free as cancellation at period end after explicit confirmation. |
| Proration | Full proration yields credits or charges when switching mid-term. No proration is simpler if changes happen at renewal. Provider settings, tax and currency affect actual amounts. | Show the provider's final preview before any immediate change. Use no mid-cycle charges for changes applied at renewal. |
| Renewal | Current access extends only with a verified active subscription and paid invoice. Provisional continuation would add an unverified access window. | Continue verifying payment and reconcile when deliveries are late. Show the renewal date separately from the latest delivery state. |
| Expiration | Current access returns to Free when proof expires. Workspace records stay readable, and later snapshot saves enforce the new limits. Automatic trimming loses user data. | Keep existing data and the Free fallback. Address any over-limit editing policy as its own owner decision. |

The legacy PHP webhook kept the prior tier through `past_due` until `unpaid` or `canceled` and had no coherent Stripe-backed rule for choosing Free from a paid plan. The owner must approve the target policy before live billing. [Legacy analysis and Phase 5 state mapping](BILLING_ARCHITECTURE.md).
