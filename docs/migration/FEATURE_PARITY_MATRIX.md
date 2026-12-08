# Feature parity matrix

All rows are grounded in the checked-out source. “Conditional” means code exists and requires configuration, browser capability or an eligible plan. Checkpoint status is recorded below the matrix. Targets in later phases remain pending. [Route contracts](API_INVENTORY.md) and [test scenarios](TEST_PLAN.md) supply detailed acceptance checks.

| ID | Legacy feature and status | Evidence and observed behavior | Next.js target and parity check |
| --- | --- | --- | --- |
| P01 | Landing and public navigation | [Index](../../public/index.php#L11) and [app.js](../../public/assets/app.js#L8). Landing sections, anchors, FAQ, mobile menu, sample-task dialog and planner/dashboard links. | Landing Server Component and interactive menu/dialog. Compare layout, anchors, keyboard handling, and authenticated versus anonymous destinations. |
| P02 | Registration and OTP verification | [Auth](../../public/auth.php#L5), [router](../../router.php#L7), [auth-stage.js](../../public/assets/auth-stage.js). Two stages, strength/rules and password visibility, confirmation, email uniqueness, OTP, welcome. | Auth page with staged client form and server validation. Verify same journey, including duplicate, invalid/expired and success cases and approved security changes. |
| P03 | Sign-in and logout | [Auth](../../public/auth.php#L9), [router](../../router.php#L9), [workspace](../../src/workspace.php#L19). Verified login to dashboard, unverified login issues code, sign-out dialog and direct profile link. | Unified sessions and route gates. Retain confirmation, use protected POST, verify session rotation/revocation and redirects. |
| P04 | Forgot and reset password | [Auth](../../public/auth.php#L9). Email request and OTP reset with return to login. | Shared challenge/password services. Keep both screens and redirects, apply common validation, rate limits and atomic consumption. |
| P05 | Google account authentication (conditional) | [Auth](../../public/auth.php#L7). OAuth redirect, callback, existing-account match or account creation. | Keep Google and callback URL. Verify stable-subject login, safe account linking, provider failure and denial. |
| P06 | SMTP OTP delivery (conditional) | [Mailer](../../public/mailer.php), [OTP issuer](../../public/auth.php#L5). STARTTLS email and logged development fallback. | SMTP adapter with equivalent email purpose and ten-minute window, safe local delivery and visible recoverable failure. |
| P07 | Welcome, account menus and profile | [Router](../../router.php#L13), [index](../../public/index.php#L19). Identity/initials/avatar, account actions, education, name and age editing, email display, avatar upload. | Shared server identity projection, client menu, multipart profile action. Verify per-account ownership, default identity and image limits. |
| P08 | Account-scoped workspace | [API](../../public/api.php), [study.js](../../public/assets/study.js#L68). Load/save snapshot and plan, first-time four starter assignments, empty/error states. | Typed workspace service and compatible Route Handler. Preserve existing snapshots; seed a new uninitialized account once and keep intentional empties. |
| P09 | Assignment creation and scheduling | [Study templates](../../public/assets/study.js#L14), [dialog](../../src/workspace.php#L19). Title, subject, type, due, priority, notes and five deterministic checklist templates. | Shared planner functions and task form. Assert exact template titles/minutes, date distribution and default fields. |
| P10 | Edit, progress and discovery | [Planner JS](../../public/assets/study.js#L56). Edit details preserving steps, reschedule remaining by due date or rebuild, add custom step, toggle step, mark/reopen all, filter, search, sort, deep-link scroll. | Client planner and server-owned persistence. Concurrent metadata edits merge at the field level with explicit resolution for overlapping changes. Planner, Deadlines and Calendar share assignment progress, including 100% for checklist-free completed work. |
| P11 | Dashboard and progress | [Workspace markup](../../src/workspace.php#L4), [calculations](../../public/assets/study.js#L54). Active tasks, due in 0–7 days, completed steps, today's focus, next steps, four due-sorted active entries, progress ring and calendar. | Dashboard's This week count uses the local Monday–Sunday deadline grouping. Deadline reminders retain their rolling horizon. |
| P12 | Focus timer and session history | [Focus views](../../src/workspace.php#L5), [timer](../../public/assets/study.js#L62). Dashboard and dedicated screen; 15/25/50 presets and integer custom 1–180; start, pause/resume, reset, reload, one completion per ID, capped history and totals, latest 30 shown on focus page. | Shared browser timer, account-scoped history and idempotent completion. A pending completion supports retry after reload in the same browser. Sort history by completion time and apply the 30-entry limit after sorting. |
| P13 | Deadline board and bell | [Deadline markup](../../src/workspace.php#L11), [notification logic](../../public/assets/study.js#L29). Upcoming/overdue/completed groups, 0–7 day active badge with 9+ cap, up to eight links, overflow, close outside/Escape. | Shared selectors, grouped date rows and bell client control. Verify inclusive windows, links, ordering and empty states. |
| P14 | Monthly calendar | [Calendar renderer](../../public/assets/study.js#L32). Dashboard and full calendar, Sun–Sat, previous/next/today, today highlight, due dates, two entries per cell and overflow count, complete styling. | Reusable calendar Client Component. Test multi-month and multiple-event fixtures with planner links. |
| P15 | Plans, quotas and insights | [Pricing](../../public/subscription.php#L8), [API caps](../../public/api.php#L25), [insights](../../public/assets/study.js#L30). Free promotion, Pro completion and seven-day focus stats, Ultra top-four subject workload and 0–3 day count. Task/session limits count the total saved records. | Shared entitlement policy and plan selectors; test plan-specific views and boundaries. Resolve copy for active versus total, and Ultra's “Everything in Pro” claim (legacy renders its own card instead). |
| P16 | Stripe Checkout and plan lifecycle (conditional) | [Billing](../../public/billing.php). Paid checkout, customer reuse, confirmation and signed subscription events. Free writes local plan. Pricing toggles are cosmetic in legacy forms. | Keep Stripe and route URLs; wire selected period, confirm charge catalog, tie status to validated subscription and reconcile downgrades. Document deliberate corrections and validate with Stripe test mode. |
| P17 | Static demo and browser tool hooks (conditional) | [Export](../../scripts/export.mjs), [demo JS](../../dist/assets/study.js), [current hooks](../../public/assets/study.js#L69). Browser-local workspace at same keys, optional tools for read and set completion. | Retain existing demo origin/artifact until a replacement is accepted. Keep draft/local data separate, and carry optional tools with appropriate privacy controls. |
| P18 | Shared interaction feedback and accessibility | [Index](../../public/index.php#L10), [app.js](../../public/assets/app.js), [workspace](../../src/workspace.php). Loader, reveal effects, modal focus/labels, alerts, empty views, toast/live regions and responsive layouts. | Reuse styling and interaction semantics. Verify keyboard, reduced motion and load/save/error behavior in browser. |

No repository evidence establishes assignment deletion, manual editing/deletion of an existing checklist step, live AI planning, email/push deadline alerts, admin roles, account deletion, email change, general password change from profile, billing portal, or automated recurring study assignments. These are outside confirmed parity. Stripe credentials, live payments and operational provider health are unverified.

## Phase 3 identity checkpoint

| Rows | Status and intentional differences |
| --- | --- |
| P02–P04 | Implemented with staged registration, proof-bound verification and reset, resend, expiring sessions, and POST logout. Verification and recovery display generic delivery copy and never render an OTP log location. Existing PHP passwords work with reauthentication. |
| P05 | Google configuration, route and UI entry retained with an explicit unavailable response. Authorization-code exchange, callback and account linking remain unimplemented. |
| P06 | SMTP delivered real messages to an isolated STARTTLS catcher. Production provider compatibility and actual email delivery remain unverified. |
| P07 | Welcome, owner-scoped profile, avatar upload and retrieval implemented. The workspace account menu and its logout dialog remain in the later workspace phase. |
| P08–P18 | Workspace data and demo baselines retained. No workspace API, study workflow, plan mutation, checkout or webhook was enabled in the identity app. |

[Phase 3 verification](IDENTITY_VERIFICATION.md).

## Phase 4 workspace evidence

| Rows | Verified behavior and remaining scope |
| --- | --- |
| P01, P07, P18 | Landing, sample dialog, original layouts, account dropdown, confirmed POST logout, timer overlay, loading/error and keyboard behavior. Profile and identity regression passed. [Visual captures](baselines/README.md#workspace-comparisons) |
| P08–P10 | Two-account isolation, conditional snapshots, intentional empty replacement, protected malformed records, assignment creation/edit, checklist actions, search/sort/filter and reload. [API and tests](WORKSPACE_VERIFICATION.md#functional-verification) |
| P11–P14 | Dashboard metrics, focus timing across pages, single completion, owner-specific timer, calendar month/deep links and notification controls. [Visual captures](baselines/README.md#workspace-comparisons) |
| P15 | Exact Free/Pro/Ultra limits and blocked overages. Server-derived plan insights and displayed pricing controls. [Plan and API behavior](WORKSPACE_ARCHITECTURE.md#data-and-plan-behavior) |
| P16 | Checkout, cancellation, downgrades and webhooks remain pending. Read-only plan comparison and method guard verified. |
| P17 | Checked-in static demo regression passed. Optional browser adapter verified against a test interface and disabled by default pending actual browser and privacy approval. |

## Phase 5 billing status

| Feature | Status |
| --- | --- |
| P15 pricing, quotas and insights | Verified locally. The original price amounts, plan cards and workspace limits remain. The server uses time-bounded billing evidence and preserves over-limit data. |
| P16 selection, Stripe Checkout and return | Verified against the isolated Stripe transport fixture. All four plan/period mappings and ownership gates are exercised. Hosted Checkout with the real sandbox catalog is blocked on configuration. |
| P16 subscription lifecycle | Local signed webhook, retry, replay, renewal, payment failure, cancellation and provider-driven price changes verified. In-app paid switching and cancellation of active contracts await owner policy. |

[Billing architecture](BILLING_ARCHITECTURE.md) · [Verification](BILLING_VERIFICATION.md)

## Phase 6 provider acceptance

Google sign-in retains the original button, account subject and welcome destination. First-time association validates verified email ownership and rejects conflicting matches. The local OAuth and SMTP workflows passed. Provider verification status is recorded in the [integration report](INTEGRATION_VERIFICATION.md).

## Phase 7 audit

Core functionality passed production-build fixture testing. Functional, settled visual, accessibility and external acceptance results are tracked separately in the [Phase 7 audit](PHASE_7_AUDIT.md). Inherited mobile problems and current accessible-name and contrast failures remain open.

## Active assignment quotas

The current Next.js planner applies the 10, 100 and 500 assignment limits to active work. It preserves completed work and supports explicitly confirmed assignment deletion. The PHP and static demo baselines retain their original behavior. [Workspace quota and data behavior](WORKSPACE_ARCHITECTURE.md#data-and-plan-behavior).

F1 extends the Next.js Planner with checklist renaming, estimate edits, reordering, and step removal with confirmation for completed work. The legacy baseline remains the reference for P10. [Checklist editing](../FEATURES.md#checklist-editing).

F2 adds inline step scheduling and study-step Calendar entries to Next.js. Legacy due-date and checklist behavior remains the parity baseline. [Study step scheduling](../FEATURES.md#study-step-scheduling).

F3 adds an account-level study routine and capacity-aware automatic dates to the Next.js Planner. Without a routine, the existing date distribution still applies. [Personalized study planning](../FEATURES.md#personalized-study-planning).

F3.2 prefers dates before the deadline when all eligible automatic steps fit in preferred capacity. When they need more room, the deadline is included in the scheduling window. [Personalized study planning](../FEATURES.md#personalized-study-planning).

F3.1 refines the routine editor and Planner summary. Overload warnings now show the affected dates and their scheduled, preferred, and excess minutes. [Personalized study planning](../FEATURES.md#personalized-study-planning).

F6 adds opt-in recovery for missed automatic steps using the existing personalized scheduler and workspace save path. [Adaptive schedule recovery](../FEATURES.md#adaptive-schedule-recovery).

F4 extends the workspace bell with grouped reminders and account-level category preferences. F5 persists Planner sorting and standardizes assignment priority labels. [Study reminders and priority](../FEATURES.md#study-reminders).
