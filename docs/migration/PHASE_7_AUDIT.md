# Phase 7 security, parity and quality audit

December 7, 2026, Asia/Manila. Audited `migration/nextjs` at parent commit `a48b04e` with the local migration worktree. The application retains Next.js App Router, strict TypeScript and MySQL. The production build ran without configured dependencies on PHP or local MySQL. PHP ran only in the verification fixtures and the checked-in static demo ran on its own loopback origin. The persistent development database and configured external services were outside the audit.

**Checkpoint status.** Local functional regression and settled Chromium visual comparisons passed. Accessibility and release safeguards have open findings. Production readiness remains pending. The same findings apply to the current isolated build until addressed and verified. No application behavior changed in this audit.

## Findings and disposition

| Priority | Finding | Evidence and release disposition |
| --- | --- | --- |
| High | Mobile account actions are unavailable from the workspace header. | Both runtimes hide the header account trigger at 768 px and hide both the trigger and sidebar profile at 390 and 320 px. The confirmation and focus restoration work at desktop widths. Provide an accessible mobile route to account settings and sign-out while retaining the existing visual design. |
| High | The Next.js app has no application-wide framing policy or Content Security Policy in the tested HTML responses. | The private avatar already sends a sandbox CSP and same-origin resource policy. Define document-level CSP and framing protection for the hosted app, with Google consent, Stripe redirects, fonts and Next.js inline scripts considered in staging. Check HTTPS, ingress logging, redirects and header propagation through the real proxy before release. |
| Medium | Billing synchronization and Checkout can hold account or event row locks and pool slots across Stripe I/O. | Checkout can make multiple calls inside one transaction. Webhooks serialize updates to avoid stale provider state. Establish provider-latency, lock-wait and pool budgets in staging, and preserve idempotency when changing transaction boundaries. |
| Medium | Billing association conflicts and expiry cleanup need operational owners. | Unmapped or conflicting webhook events become terminal receipt outcomes and have no automated queue for account remapping. There is no scheduled cleanup of expired session, rate and OAuth-attempt rows. Add reconciliation, monitoring and retention procedures before shared rollout. |
| Medium | Authentication throughput relies partly on a shared fixed-window budget. | Global and account-scoped limits exist. Track rejected traffic and deploy approved ingress controls to protect the shared budget and avoid impairing unrelated logins or recovery. Run staging mail failure/recovery and rate-limit acceptance. |
| Medium | Landing and pricing copy can misrepresent storage or limits. | The landing FAQ still describes browser-local storage. Signed-in workspaces sync to MySQL. Pricing says “active assignments” while the API counts all saved assignments. Ultra marketing says “Everything in Pro” while the two paid dashboards render distinct insights. Approve copy against the confirmed product rules. |
| Medium | Workspace save traffic grows with the full snapshot. | The client clones and sends the whole workspace, and the server validates and hashes serialized state. Count quotas and the 500,000-byte request cap are independent limits. Preserve revision checks and data compatibility before considering a narrower write contract. |
| Medium | Notification and pricing layouts overflow on small screens. | At 390 px the opened notification view measures 412 px and clips the panel's right-side control. Pricing measures 399 px. The matched PHP views show the same defects. Fix reflow without visually redesigning either feature. |
| Low | Styles and interaction timeouts have overlapping ownership. | Legacy styles intentionally overlap scoped workspace resets and route-specific CSS, which makes focus, breakpoint and cascade changes fragile. The entrance overlay and scroll lock are timer-based and run with reduced motion. Establish a measured ready-state transition and preserve screenshots across any stylesheet simplification. |

## Security and privacy

The fixture suites verified owner-scoped profile, avatar and workspace access, anonymous rejection, exact browser Origin, CSRF and conditional updates, authenticated image handling, session rotation and revocation, OTP expiry and resend limits, and Google claim and state handling. Billing tests rejected direct plan writes, customer and price misuse, and invalid webhook signatures. They verified replay, retry, authoritative ordering, renewal, cancellation and time-bounded proof using local Stripe-compatible responses. npm's live advisory registry reported zero advisories for the isolated Next.js lockfile at review time.

Reviewed server-only provider imports, bound MySQL values, DB-backed cookie digests, exact Google account matching, payment secret and webhook body handling, untrusted HTML rendering, and body/image limits. Public UI and private route cache policy were examined separately. React renders workspace strings as text. The private workspace API sends private/no-store and nosniff. The normal Next build starts without PHP, its fixture scripts or development binaries. The 23 route dependency traces contained no PHP or fixture runtime paths. TLS verification for remote MySQL exists in the pool configuration and has no hosted acceptance evidence yet.

The legacy PHP source still contains the original session, OTP and direct-route risks documented earlier in the migration. Keep original PHP and the static export separate from Next.js, and explicitly gate legacy write traffic at cutover. Views backed by synthetic users establish local behavior only. [Security assessment](SECURITY_ASSESSMENT.md) · [Provider verification](INTEGRATION_VERIFICATION.md) · [Deployment prerequisites](DEPLOYMENT_PLAN.md).

## Functional parity

| Matrix scope | Phase 7 disposition |
| --- | --- |
| P01, P07 | Landing entry points, dashboard/planner links, protected profile, avatar ownership and desktop account controls exercised. Mobile account access remains a finding. |
| P02–P06 | Password and PHP hash compatibility, OTP verification/resend/reset, logout, expiry and local STARTTLS passed. Signed Google identity, browser-bound state and account association passed locally. Google and SMTP external acceptance remain deferred. |
| P08–P14 | Workspace isolation, conditional saves, corruption and empty state handling, assignment/checklist, dashboard, timers/history, deadlines, notifications and calendar passed. The dedicated static demo check confirmed browser-local creation, escaped task text, completion across reload and one recorded focus session. |
| P15–P16 | All quota tiers, verified entitlements, checkout ownership, webhook handling and reconciliation passed in disposable fixtures. Hosted Stripe acceptance and policy approval remain deferred. |
| P17–P18 | Checked-in export preserved, optional browser tool adapter locally exercised, controlled loading/error, keyboard and responsive audit performed. Actual browser tool integration and assistive technology acceptance remain open. |

Existing intentional differences include secure POST logout, provider-verified billing and Google association, conditional snapshot writes, and no reuse of unowned PHP session or timer state. No new business policy was introduced. [Full parity matrix](FEATURE_PARITY_MATRIX.md).

## Visual parity

The existing workspace capture runner reproduced 80 matched PHP and Next.js images across 1440, 1024, 768 and 390 px, plus controlled loading and failure states. This used the same Manila date and fixture data, fallback fonts, and settled screens. Across 24 paired landing and core workspace views, dimensions matched and common-area differences were 0–0.02% at the established threshold of more than 16 RGB levels in any channel. Pricing differed by 0.32–0.61% in the common area. Its 390 px Next.js capture is 14 px shorter and both are 399 px wide. This capture uses the Free account with fixture billing availability messaging. Fresh identity captures cover sign-in, registration, reset, verification, welcome and profile at 1440 and 390 px. The fresh sign-in and historical PHP images share dimensions at those sizes. A separate current activation fixture recaptured pricing and the owned active-payment return at all four widths. Activated pricing is 74–78 px taller because it shows billing recovery controls. The active-payment card adds branding and verified status copy to the old public generic confirmation. Hosted Checkout and actual provider states are outside this comparison.

The samples below show PHP on the left and Next.js on the right. The measured parity includes the inherited small-screen overflow. [Desktop dashboard](baselines/phase7/dashboard-1440.jpg) · [Mobile notification clipping](baselines/phase7/notifications-390.jpg) · [Mobile pricing](baselines/phase7/subscription-390.jpg) · [All 28 measurements](baselines/phase7/visual-comparison.json) · [Mobile sign-in](baselines/phase7/login-390.jpg) · [Mobile verified billing return](baselines/phase7/billing-success-390.jpg) · [Identity and billing dimensions](baselines/phase7/identity-billing-dimensions.json).

## Code quality

ESLint, strict TypeScript and the production build passed. Reviewed the App Router boundary, fixture isolation, narrow account/plan projections and shared domain functions. Intentional lint exceptions are limited to Next.js stylesheet rules where inserting a legacy stylesheet at an exact position preserves the cascade. The audit found no application-side use of raw HTML insertion or JavaScript evaluation in the reviewed Next.js TypeScript source. The remaining maintainability work is to define stylesheet ownership, give auth and billing operational errors structured redacted context, and instrument snapshot, database and provider boundaries before changing their behavior.

## Accessibility

Axe-core 4.14.1 checked WCAG 2.x Level A/AA rules on 28 public, authenticated and dialog states across 1440 and 390 px. This is a sampled automated audit. Axe reported issues in 26 samples. Both assignment dialog samples had no reported violations. The desktop notification button opened by keyboard, Escape returned focus to the bell, and the logout dialog received and restored focus.

| Finding | Evidence | Disposition |
| --- | --- | --- |
| Visible text and accessible names differ | Axe reported `label-content-name-mismatch` on the shared brand, bell and desktop avatar trigger. The brand's visible words are joined while its explicit accessible name contains spaces. The bell includes a changing count and the avatar control displays initials while overriding its name. | Align the programmatic names with their visible labels and present status separately. Verify voice and keyboard operation. WCAG 2.5.3. |
| Sidebar text misses contrast minimum | The workspace label measured 4.32:1 and the profile subtitle 4.42:1 against a 4.5:1 target at desktop size. | Adjust these text colors within the existing design and recheck adjacent states. WCAG 1.4.3. |
| Narrow layouts lose space or controls | Pricing exceeds 390 px by 9 px. At 320 px the welcome, profile and subscription views measured 344, 346 and 399 px. The notification panel clips at mobile width. The workspace account trigger and profile block are hidden at 390 px in both runtimes. | Review 320 px reflow and provide a visible, keyboard-operable account menu and reachable panel actions. WCAG 1.4.10 and 2.1.1. |
| Route titles and navigation landmarks can be clearer | The root metadata defines one title for the app. The workspace has a main landmark and navigation labels but no explicit skip link in the shared frame. | Add meaningful route titles and confirm keyboard bypass of repeated navigation and heading order with assistive technology. WCAG 2.4.1 and 2.4.2. |
| Reduced motion still retains the entrance delay | The legacy CSS disables animations for reduced motion. The React overlay and scroll lock still run on timers. | Evaluate a reduced-motion path that makes content available as soon as it is ready. |

Screen-reader, voice-control, forced-colors and non-Chromium acceptance remain open, along with manual review of axe's incomplete results. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Browser evidence](baselines/phase7/browser-audit.json).

## Performance

Five fresh headless Chromium contexts per page and implementation measured the local production Next.js build against the routed PHP fixture. Same-origin traffic was measured with external requests blocked. The server and database were already running. These are unthrottled loopback medians. They do not represent hosted latency, field Core Web Vitals or concurrency capacity.

| View | Median TTFB PHP / Next.js | Median DOM ready PHP / Next.js | Same-origin requests PHP / Next.js | Same-origin transfer PHP / Next.js |
| --- | --- | --- | --- | --- |
| Landing | 0.3 / 1.2 ms | 32.9 / 36.0 ms | 8 / 21 | 609.23 / 691.02 KiB |
| Dashboard | 1.7 / 2.9 ms | 35.8 / 38.8 ms | 9 / 33 | 615.65 / 739.68 KiB |

The dashboard counters had rendered at median 52.31 ms in PHP and 84.13 ms in Next.js. The entrance overlay remained until median 1.85 s and 1.89 s respectively. The dashboard's Next.js script-initiated encoded JavaScript measured 184.74 KiB versus 30.15 KiB in PHP. Prioritize the entrance delay and measure client navigation/prefetch costs on a slow device before optimizing database work from these timings.

The workspace API served a four-task starter state in median 1.41 ms with a 3,841-byte response (20 warm requests). The 500-task and 5,000-session synthetic Ultra fixture returned 393,023 bytes in median 10.09 ms across 20 warm requests. These were authenticated reads. Save throughput, sustained concurrency, slow network conditions, hosted MySQL TLS latency, and billing provider latency remain unmeasured. [Raw browser and API measurements](baselines/phase7/browser-audit.json).

## Reproduction and release gate

Run `npm run test:next` from the repository root for the production build and identity, Google, workspace and billing regression. ESLint and strict TypeScript passed separately. The static demo smoke check served the original `dist` files read-only and exercised the landing sample dialog, planner persistence and a single timer completion. Use the standard toolchain and fixture setup in the [development guide](LOCAL_DEVELOPMENT.md).

For the browser audit, install axe-core 4.14.1 into an audit-only directory. From `apps/studytrack-next`, point to that installation's `axe.min.js` and a separate output directory:

```sh
STUDYTRACK_AXE_PATH=/path/to/axe.min.js \
  STUDYTRACK_AUDIT_OUTPUT=/path/to/audit-output \
  node tests/identity.mjs --phase7
STUDYTRACK_TEST_SCREENSHOTS=/path/to/visual-output npm run test:workspace
```

The audit found open mobile, accessibility and security hardening work. Resolve it and reverify before release signoff. Keep Stripe sandbox acceptance, external Google OAuth and SMTP delivery, subscription lifecycle approval, hosted MySQL configuration and production deployment as separate deferred gates. The original PHP source, checked-in demo and `main` matched the starting state. No persistent development data was used and no commit, push or deployment took place.
