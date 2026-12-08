# Roadmap

**Planned** means scoped future work. **In progress** means active work or acceptance. **Implemented** means present in source. **Verified** names its evidence and environment. **Deferred** requires a later decision or authorization.

| Status | Work | Evidence or next step |
| --- | --- | --- |
| Verified | Isolated Next.js foundation, identity, workspace parity, and quota handling at migration checkpoints | Prior fixture builds, suites, and Chromium comparisons are recorded in the [tracker](migration/MIGRATION_TRACKER.md) and [Phase 7 audit](migration/PHASE_7_AUDIT.md). |
| Verified | Real Google and Gmail authentication at the local Free MVP checkpoint | Owner-reported local acceptance, distinct from mock-provider suites. [Release evidence](migration/MVP_RELEASE_READINESS.md) |
| Implemented | Stripe checkout, webhook, reconciliation, and entitlements | Local transport evidence exists. Actual Stripe sandbox and live activation remain open. [Billing verification](migration/BILLING_VERIFICATION.md) |
| Implemented | Workspace shell, Dashboard, Planner, Focus, Deadlines, Calendar, and standalone Profile refinements | Present in the current UI checkout. [Change summary](CHANGELOG.md) |
| Verified | F1 customizable study plans | Disposable MySQL and Chromium workspace suite passed. Planner supports renaming, estimates, ordered steps, and confirmed completed-step removal through the workspace save path. [Feature rules](FEATURES.md#checklist-editing) |
| Verified | F2 customizable study schedules | Disposable workspace suite and Chromium review at 1440, 390, and 320 px. Inline Planner dates and automatic reset, deadline conflict handling, plus Calendar study-step entries. [Schedule rules](FEATURES.md#study-step-scheduling) |
| Verified | F3 personalized study planning | Domain tests, disposable workspace regression suite, and Chromium review at 1440, 390, and 320 px. [Feature rules](FEATURES.md#personalized-study-planning) · [Testing](TESTING.md#f3-personalized-study-planning) |
| Verified | F3.1 study routine UI refinement | Seven-day overview, wider editor, and date-specific capacity warnings verified in Chromium. [Testing](TESTING.md#f31-study-routine-ui) |
| Verified | F4 in-app study reminders | Grouped deadline and step reminders, account preferences, and Planner recovery navigation verified with disposable fixtures. [Testing](TESTING.md#f4-reminders-and-f5-assignment-priority) |
| Verified | F5 priority customization | Priority editing, saved Planner sort, and shared indicators verified in Chromium at three widths. [Testing](TESTING.md#f4-reminders-and-f5-assignment-priority) |
| Deferred | External reminder delivery and extended priority models | The current scope covers in-app reminders and the three existing assignment priorities. |
| Verified | F6 adaptive schedule recovery | Planner review and atomic approval verified with domain tests, disposable workspace regression, and Chromium. [Testing](TESTING.md#f6-adaptive-schedule-recovery) |
| In progress | Acceptance of the current UI revisions | Review compact layouts, focus order and restoration, touch targets, and section reflow. Verify the photo preview/save/reset flows and compact duration selector. [Checklist](TESTING.md) |
| Planned | Cross-page consistency and remaining accessibility findings | Align due-status wording and controls where useful. Recheck historical contrast and landmark findings against current pages. [Audit](migration/PHASE_7_AUDIT.md) |
| Planned | Current regression and performance baseline | Run authorized disposable-fixture regressions and measure slow-device and authenticated paths. [Testing](TESTING.md) · [Performance](PERFORMANCE.md) |
| Planned | Hosted Free MVP readiness | Confirm hosted TLS, least-privilege schema access, backup/restore, origin and provider delivery on an approved preview. [Release gates](migration/MVP_RELEASE_READINESS.md) |
| Deferred | Shared-schema cutover, public deployment, live billing, and subscription lifecycle changes | Owner authorization and distinct verification are required. [Deployment](migration/DEPLOYMENT_PLAN.md) · [Policy](migration/SUBSCRIPTION_POLICY.md) |
| Deferred | Future ideas | Consider a supported demo transfer flow and optional private-account browser tools only after ownership, consent, and support policy are settled. [Open decisions](migration/MIGRATION_TRACKER.md#open-decisions-and-evidence-requests) |
