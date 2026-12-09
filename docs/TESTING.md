# Testing

## Commands

Run only when authorized. Use the [local fixture setup](migration/LOCAL_DEVELOPMENT.md) for Node, MySQL, PHP, OpenSSL or LibreSSL, and Chromium prerequisites.

| Command | Purpose |
| --- | --- |
| `npm run test:next` from root | Local production build plus identity, Google, workspace, and billing suites against disposable fixtures. |
| `npm --prefix apps/studytrack-next run build:local` | Build with isolated local settings. |
| `npm --prefix apps/studytrack-next run lint` and `npm --prefix apps/studytrack-next run typecheck` | ESLint and generated Next route types plus strict TypeScript. |
| `npm --prefix apps/studytrack-next run test:identity`, `test:google`, `test:workspace`, `test:billing` | Individual suites after the fixture build. |
| `node --test apps/studytrack-next/tests/study-planning.mjs` | Study planning, weekly capacity, deadline boundaries and assignment progress without a database or browser. |
| `node tests/identity.mjs --phase7` from the app directory | Historical audit runner using the fixture harness. See the [audit](migration/PHASE_7_AUDIT.md) for environment and scope. |

Suite sources are in [tests/](../apps/studytrack-next/tests/). Coverage includes password and OTP flows, session revocation, signed Google claims and callback association, workspace isolation and revisions, quotas and concurrent last-slot saves, checklist/date and focus flows, and Stripe checkout/webhook/reconciliation with local transport. Screenshots may be collected with `STUDYTRACK_TEST_SCREENSHOTS` as described in the [app README](../apps/studytrack-next/README.md). The legacy standalone scripts require the correct runtime and authentication context. See [legacy test plan](migration/TEST_PLAN.md).

## Manual release checklist

| Area | Exercise with synthetic accounts and data |
| --- | --- |
| Responsive and keyboard | At desktop, a short laptop, and phones around 390 and 320 px, check overflow, text wrap, panel ordering, 44 px standalone touch targets, date-picker fit at 320 px, native route scrolling, focus visibility, keyboard-only paths, dialog Escape/focus return, screen-reader names/status, and reduced motion. |
| Assignments and quotas | Add/edit/delete, search and clear search, switch filters, expand steps, mark done, reopen, and reschedule. Edit names and estimates, move steps with the keyboard, and confirm completed-step removal. Check progress, remaining minutes, last-step removal, and persistence. At each tier boundary, complete/delete to free a slot, try reopening at capacity, confirm completed history, and exercise downgrade and concurrent saves. |
| Workspace loading | Simulate a slow load and a failed load. Check that placeholders track the request, one alert and Retry are available, and operation errors still appear independently. |
| Dates and navigation | Check today, past due and upcoming, local-date boundaries, month changes, day overflow and selected-day links, notification previews, and deep links to the correct assignment. |
| Study routine | Try weekday and overnight windows, overlapping Sunday-to-Monday availability, and clearing the routine. Confirm that preference and estimate edits keep saved dates, then rebuild an assignment that competes with existing scheduled work. Check that the shortest supported viewport can scroll through Sunday while keeping Save and Cancel available. |
| Schedule recovery | Preview missed automatic steps across assignments and confirm the revision stays the same. Check that keeping or cancelling dismisses the same suggestion in the tab. Approve a fresh preview and try approving a stale preview after another tab saves. |
| Focus | Test presets and custom limits, contextual start, pause/resume, cancellation and confirmation of reset, restore on navigation, and one history entry per completion. |
| Authentication | Verify protected routes, registration/resend/reset, session expiry, logout, provider errors, and persistence with another test account. Use provider fixtures unless authorized to use real integrations. |
| Profile | Test real fixture values, legacy education, focus order, no-photo edits, valid and invalid uploads including the size boundary, unsaved preview, repeat save, stored photo after reload, and accessible success/error feedback. |
| Subscriptions | Check Free fallback, checkout ownership, retries, reconciliation, and entitlement changes with fixture or approved Stripe sandbox data. Confirm hosted Free MVP leaves billing disabled. |

## Evidence status

### F7.2 UI/UX consistency audit · 2026-12-08

Audited the clean `improvement/features` checkout at `fc259af`, equal to its local `origin/improvement/features` tracking ref. Impeccable critique used two independent assessments, one for visual usability and one for technical evidence. Calm Productivity remains coherent. The restrained palette, selective serif emphasis, explicit statuses, and assignment-to-focus links serve a recognizable student workflow. The highest-priority refinements are in conflict resolution, mobile Subscription, and text contrast.

| Assessment | Score | Basis |
| --- | --- | --- |
| Technical audit | **13/20 · Acceptable** | Accessibility 2, performance 3 (provisional source review), responsive design 3, theming 3, implementation integrity 2. The workspace uses shared controls and intentional reflow. Subscription, small-text contrast and conflicting persistence copy reduce consistency. |
| Nielsen critique | **27/40 · Acceptable** | Status 3, real-world match 3, user control 2, consistency 3, error prevention 3, recognition 2, efficiency 3, minimalist design 3, error recovery 3, help 2. The study path is clear once opened. Dismissal, mobile density and some recovery states make the next action harder to find. |

**Verified findings.** No P0 blocker was observed. Target sizes use the project's 44 px guidance unless a WCAG criterion is named.

| Priority | Observation and impact | Targeted refinement and evidence |
| --- | --- | --- |
| P1 | **Assignment conflict choices can appear before the comparison.** At 320 × 600, both resolution buttons are visible while the conflicting Notes values start below the viewport. After scrolling the comparison into view, the 215 px sticky action block still covers part of it. Focus remains on ordinary Save changes. This makes it easy to confirm a value before reading it. | Bring focus to the conflict heading, put the saved and draft values above one compact set of resolution actions, and leave room for both values to scroll clear of the footer. [Assignment dialog](../apps/studytrack-next/components/workspace/assignment-dialog.tsx#L220) · [Sticky footer](../apps/studytrack-next/styles/workspace-assignment-create.css#L100) · [320 px screenshot](evidence/f7.2/320-conflict-review.png) · [1440 px comparison](evidence/f7.2/1440-conflict-review.png) |
| P1 | **Subscription overflows on phones.** The document is 399 px wide at both 320 and 390 px. At 320 px, only 21 px of the 100 px Dashboard link is in the initial viewport. The route also lacks a main landmark, and the checkout availability note follows all three stacked cards. | Let the header wrap using the established stacked brand. Place the comparison in a main landmark and explain unavailable checkout near the plan controls. [Pricing component](../apps/studytrack-next/components/workspace/pricing.tsx#L33) · [Header styles](../apps/studytrack-next/styles/pricing.css#L115) · [320 px screenshot](evidence/f7.2/320-subscription-viewport.png) · [Full comparison](evidence/f7.2/320-subscription.png) · [WCAG 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) |
| P1 | **Shared shell text falls below minimum contrast.** Measured the workspace footer at 3.80:1 (`#557780` on `#0e1519`) and sidebar education text at 4.43:1 (`#657f84` on `#0b1215`). Both are normal-size text below 4.5:1. | Use a readable secondary text token on both actual surfaces and remeasure. [Footer](../apps/studytrack-next/components/workspace/frame.tsx#L67) · [Sidebar](../apps/studytrack-next/components/workspace/sidebar.tsx#L118) · [Footer screenshot](evidence/f7.2/768-dashboard.png) · [Sidebar screenshot](evidence/f7.2/320-sidebar.png) · [WCAG 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) |
| P2 | **Focus failure and Retry appear in different viewports.** In a simulated save failure at 320 × 600, the generic workspace alert began at y80. The Retry saving session button began at y631, below the fold. The timer remained recoverable and retry succeeded. | Put the session-specific failure beside Retry, associate the text with the action, and keep the timer feedback localized. [Workspace alert](../apps/studytrack-next/components/workspace/frame.tsx#L58) · [Focus controls](../apps/studytrack-next/components/workspace/focus-page.tsx#L209) · [Alert viewport](evidence/f7.2/320-focus-save-error.png) · [Retry viewport](evidence/f7.2/320-focus-save-retry.png) |
| P2 | **Recovery dismissal is difficult to predict.** Cancel and Escape close the review and hide its Planner entry for the current revision and day, the same outcome as Keep existing schedule. At 320 px, Cancel moved focus to Edit routine. The bell's Open schedule recovery link restores the entry. | Explain the dismissal effect on the existing action and keep the route back to recovery apparent. Give the dismissal a related focus destination when the opener disappears. Preserve the saved dates and the existing proposal rules. [Recovery component](../apps/studytrack-next/components/workspace/study-recovery.tsx#L54) · [Notification entry](../apps/studytrack-next/components/workspace/notification-popover.tsx#L97) · [Review](evidence/f7.2/320-recovery.png) · [Bell](evidence/f7.2/320-notifications.png) |
| P2 | **Dashboard's date view hides part of the week and flattens completion.** At 320 px, the 308 px date strip sits in 254 px of visible space. Saturday is offscreen until a horizontal scroll or keyboard focus reveals it. At 390 px, all days fit. The Today To-do list also styles a completed assignment like active work, while Calendar labels it Completed. | Keep seven days discoverable at 320 px or make the existing agenda path explicit. Apply the shared Completed cue to the To-do row. [Date strip styles](../apps/studytrack-next/styles/workspace-dashboard.css#L358) · [To-do rows](../apps/studytrack-next/components/workspace/dashboard.tsx#L224) · [Date strip](evidence/f7.2/320-dashboard-calendar.png) · [Dashboard and Calendar](evidence/f7.2/768-dashboard.png) · [Mobile agenda](evidence/f7.2/390-calendar.png) |
| P2 | **Landing FAQ blurs demo storage and account storage.** The task-persistence answer describes a browser-only demo while the primary CTA leads to sign-in and the signed-in app saves to an account. The copy makes it unclear whether a student can return to the same plan from elsewhere. | Name the browser demo and signed-in workspace explicitly in the same answer. Keep sign-in and registration destinations clear. [Landing FAQ](../apps/studytrack-next/app/page.tsx#L364) · [Workspace store](../apps/studytrack-next/server/workspace/store.ts#L139) · [Expanded FAQ](evidence/f7.2/320-landing-faq.png) |
| P2 | **The narrow Landing menu undershoots the project touch target.** Its actual hit area is 24 × 24 px on the sampled narrow views. Several authentication links are also 24 px tall. | Expand the standalone menu hit area to 44 × 44 px without enlarging the glyph. Give prominent authentication links more tap space where layout permits. [Landing styles](../apps/studytrack-next/styles/landing.css#L40) · [Authentication error viewport](evidence/f7.2/320-auth-error.png) · [Project target guidance](../DESIGN.md#components) |

**P3 · Design preference.** The recovery card is helpful but takes precedence over the assignment list at narrow widths. In the sampled 320 × 600 fixture the first assignment title began around y1191. An optional refinement is a shorter collapsed recovery summary and clearer wording that identifies repeated per-date capacity warnings as combined workload. Keep the before/after detail in the existing review. [Planner](../apps/studytrack-next/components/workspace/planner.tsx#L335) · [320 px Planner](evidence/f7.2/320-planner.png) · [Desktop Planner](evidence/f7.2/1440-planner.png)

**Preserve.** Keep the Dashboard’s direct next-step actions, visible timing and priority labels, and full Calendar’s phone agenda. Keep the grouped reminders and their links to preferences and recovery. Enter opened the bell and Escape returned to its trigger at all four widths. The mobile drawer and checklist editor also restored focus. The routine and recovery dialogs kept Cancel and Save or Apply reachable at 320 px. The separate state pass confirmed Dashboard loading, empty and Retry states, Profile preference success, and a successful Focus retry. [Checklist](evidence/f7.2/320-checklist.png) · [Overnight routine](evidence/f7.2/390-routine.png) · [Dashboard Retry](evidence/f7.2/320-dashboard-load-error.png) · [Profile save](evidence/f7.2/320-profile-save-success.png) · [Focus success](evidence/f7.2/320-focus-save-success.png)

**Verification and limits.** `npm --prefix apps/studytrack-next run build:local` and `git diff --check` passed. Headless Chromium inspected Landing and authentication, workspace navigation, Dashboard, Planner, Focus, Deadlines, Calendar, Profile, Subscription, and sampled dialogs and popovers at 1440 × 900, 768 × 900, 390 × 740 and 320 × 600. Used Node 24.14.1, PHP 8.4.1, disposable socket-only MySQL 8.4.11, local provider fixtures and Manila dates. One technical pass captured 70 views and recorded no page errors. External requests were blocked, so the screenshots show fallback fonts. Screen readers, physical devices, other browsers, performance timings, hosted services and live providers remain unverified. The Impeccable launcher and detector exited 127 because engine 0.1.5 was unavailable. The two playbooks, browser captures, DOM measurements and source review supplied the audit evidence. The owner's persistent database was untouched.

#### F7.2 targeted polish verification · 2026-12-09

Remediated the recorded findings on `improvement/features` at `fc259af`. The original screenshots above are the before-state. The final captures and measured element bounds are in the [after evidence](evidence/f7.2/after/measurements.json).

| Finding | Verified resolution | Before and after |
| --- | --- | --- |
| Assignment conflicts | The comparison receives focus and displays both values above a footer with just the two resolution choices. At 320 × 600, the draft ended at y402 and the first choice began at y441. Both choices were reachable in keyboard order. The workspace suite checks the 409 retry and both resolution paths. | [Before](evidence/f7.2/320-conflict-review.png) · [320 px after](evidence/f7.2/after/320-conflict.png) · [1440 px after](evidence/f7.2/after/1440-conflict.png) |
| Subscription | Document width matched the viewport at all four sizes. Dashboard was fully visible and keyboard-operable at 320 and 390 px. The comparison is in one main landmark and the availability note is above the cards. Paid actions stayed disabled in the disabled-checkout fixture. | [Before](evidence/f7.2/320-subscription-viewport.png) · [320 px after](evidence/f7.2/after/320-subscription.png) · [390 px after](evidence/f7.2/after/390-subscription.png) |
| Shell contrast | The footer improved from 3.80:1 to **10.32:1** and sidebar education text from 4.43:1 to **10.59:1**, using the existing `--stm-workspace-secondary` token on the rendered surfaces. | [Footer before](evidence/f7.2/768-dashboard.png) · [Footer after](evidence/f7.2/after/768-footer.png) · [Sidebar before](evidence/f7.2/320-sidebar.png) · [Sidebar after](evidence/f7.2/after/320-sidebar.png) |
| Focus save failure | A simulated `503` showed a session-specific alert next to Retry at every width. Retry describes the alert and can be activated by keyboard. The retry saved the pending session. The workspace suite covers reload, account isolation and duplicate protection. | [Before](evidence/f7.2/320-focus-save-error.png) · [After](evidence/f7.2/after/320-focus-retry.png) |
| Recovery dismissal | The review explains how to reopen a dismissed suggestion. Dismiss and Escape move focus to Notifications, where **Open schedule recovery** restores access. Tighter mobile spacing preserves counts, effort, notices, both actions and the detailed review. | [Before](evidence/f7.2/320-recovery.png) · [After](evidence/f7.2/after/320-recovery.png) |
| Dashboard | All seven columns fit at 320 px, and Saturday could be selected by keyboard. Completed assignments have a visible Completed label in To-do. | [Calendar before](evidence/f7.2/320-dashboard-calendar.png) · [Calendar after](evidence/f7.2/after/320-calendar.png) · [Completed row](evidence/f7.2/after/320-completed.png) |
| Landing | The FAQ names browser-demo storage and account-backed persistence separately. The narrow menu hit area measured 44 × 44 px at 768, 390 and 320 px and opened from the keyboard. | [FAQ before](evidence/f7.2/320-landing-faq.png) · [FAQ after](evidence/f7.2/after/320-landing-faq.png) · [Menu measurements](evidence/f7.2/after/measurements.json) |

The batched review identified a leftover edit eyebrow in the conflict state. The final confirmation covers the corrected view at 1440 × 900, 768 × 900, 390 × 740 and 320 × 600. Headless Chromium loaded the project’s DM Sans and Instrument Serif from temporarily cached public font assets. The original audit captures use fallback fonts. Used Node 24.14.1, PHP 8.4.1, disposable socket-only MySQL 8.4.11 and local provider fixtures. The owner's persistent database was untouched. Impeccable engine 0.1.5 was unavailable, so the polish playbook was followed manually. Physical devices, other browsers, screen readers and live checkout remain unverified.

Passed `npm --prefix apps/studytrack-next run build:local`, `test:workspace`, `lint`, `typecheck`, and `git diff --check`. The final workspace run covered F1–F6 plus the F7.1 conflict and Focus retry regressions, with assertions for comparison focus, the local Focus alert, and recovery focus return.

### F7.1 functional acceptance audit · 2026-12-08

Audited `improvement/features` at `1df5264`. The starting tree was clean and matched the local `origin/improvement/features` tracking ref. Production acceptance used Node 24.14.1, headless Chromium in `Asia/Manila`, PHP 8.4.1 and fresh socket-only MySQL 8.4.11 databases. SMTP, Google and Stripe used local fixture transports. The owner's persistent database was untouched. Live provider delivery, hosted behavior and deployment remain unverified for this revision.

| Student workflow | Verified coverage |
| --- | --- |
| Sign up and return to the account | OTP registration, verification and resend, password sign-in and reset, session expiry and logout, Google callback and account association with the local transport, profile and avatar ownership, and saved workspace after sign-in. |
| Turn an assignment into a study plan | Creation, metadata and priority edits, checklist names, estimates, order and removal, manual dates, automatic reset and rebuild, priority sort after reload, and completion, reopen and deletion. Free, Pro and Ultra boundaries, downgrade behavior and concurrent last-slot saves exercised. |
| Plan around available time | Routine persistence, overnight and week-boundary capacity, advisory overloads, scheduling before the deadline when feasible, and recovery preview, dismissal, atomic approval and revision conflicts. Followed a missed-step reminder into recovery using overnight capacity. Verified the recovered date in Dashboard, Calendar and Upcoming Deadlines, the unchanged manual date and assignment deadline, and the bell update after saving a preference. |
| Work from the plan and review progress | One fresh registration continued through assignment creation, a checklist estimate edit, contextual Focus, Dashboard focus minutes and step completion, Calendar removal of the finished step and updated Upcoming Deadlines progress. Account isolation and independent preference saves were also exercised. |

Passed `npm run test:next` (isolated production build and identity, Google, workspace and billing suites), `npm --prefix apps/studytrack-next run lint`, `npm --prefix apps/studytrack-next run typecheck`, `node --test apps/studytrack-next/tests/study-planning.mjs` (13 tests), `node --test apps/studytrack-next/tests/hosted-config.mjs` (1), and `git diff --check`. Targeted Chromium checks reused the production fixture harness with a fixed browser date and a one-time simulated Focus save failure.

#### Verified findings

**P0 — Release blockers.** None observed in the disposable acceptance runs.

**P1 — Retrying an assignment edit can silently overwrite another tab's saved changes.** Open the same assignment editor in two tabs. Save a Notes change in tab A. Change only Subject in tab B, save, and click Save changes again after the `409` message. Expected the retry to preserve A's Notes or require review of the latest assignment. Actual the retry returned `200`, saved B's Subject and restored the stale Notes value. Keep the draft tied to its original assignment values and either reconcile field-level changes against current data or require reopening after a relevant conflict. [Assignment dialog](../apps/studytrack-next/components/workspace/assignment-dialog.tsx#L94) · [Conflict refresh](../apps/studytrack-next/components/workspace/state.tsx#L170)

**P1 — A temporary save failure can lose a finished Focus Session.** Start a one-minute timer and make its first completion save return `503`. Restore normal responses and reload. Expected the finished session to remain pending and be recoverable once saves work again. Actual the timer stayed at `00:00` with Start focus, history and totals omitted the session, and the page offered no retry. Persist the pending completion by timer ID and retry transient failures or expose a retry action that writes the same ID. [Focus clock](../apps/studytrack-next/components/workspace/focus-clock.tsx#L109) · [Focus controls](../apps/studytrack-next/components/workspace/focus-page.tsx#L178)

**P2 — Dashboard and Upcoming Deadlines use different meanings of “This week.”** On Friday, December 11, create an active assignment due Monday, December 14. Expected consistent calendar-week meanings across pages or an explicit rolling range on Dashboard. Actual the assignment incremented Dashboard's This week count and appeared under Next week in Upcoming Deadlines. Give the Dashboard metric a rolling-window label or share the calendar-week boundary. [Dashboard count](../apps/studytrack-next/components/workspace/dashboard.tsx#L29) · [Deadline groups](../apps/studytrack-next/components/workspace/overview-pages.tsx#L40)

**P2 — Recent Focus history can omit the most recently saved session.** With 31 sessions saved on the same local day in chronological insertion order, open Focus. Expected the newest 30 with the latest session first. Actual it listed entries 1–30 oldest-first and omitted entry 31. Use append order to resolve equal dates before applying the 30-entry limit. [Focus history](../apps/studytrack-next/components/workspace/focus-page.tsx#L238)

**P2 — A completed assignment with no checklist shows an empty progress bar in Upcoming Deadlines.** Mark an assignment with no steps complete and open it from the Completed deadline filter. Expected a completion cue consistent with Planner or an explicit no-checklist state. Actual the deadline card showed Completed alongside a progress bar reporting 0%, while Planner reported 100%. Derive the completed-state progress from the assignment status or omit checklist progress when there are no steps. [Deadline card](../apps/studytrack-next/components/workspace/overview-pages.tsx#L104) · [Planner progress](../apps/studytrack-next/components/workspace/planner.tsx#L199)

**P3 — Optional improvements.** None recorded. The findings above were reproduced in Chromium with disposable fixtures. No application fixes were made in this audit.

#### F7.1 remediation verification · 2026-12-08

Reproduced all five findings against the pre-fix production build at `1df5264` before running the corresponding checks on the remediated build.

| Finding | Regression evidence |
| --- | --- |
| Concurrent assignment saves | With editors open in two tabs, the stale save received `409`. Retrying kept the first tab's notes and deadline, the second tab's subject, and the saved manual step date. When both tabs changed Notes, the editor showed both versions and required an explicit choice. Both choices were verified. |
| Failed Focus completion | A simulated `503` left the completed timer ready to retry after reload. Switching accounts in the same browser exposed neither the pending timer nor its minutes in the second account. Repeated failures, a rapid double-click, and a response lost after the server committed resulted in exactly one saved session and one minute on Dashboard. |
| Deadline weeks | Verified Friday to Monday, Sunday to Monday, month-end and year-end with a fixed Manila browser clock. Dashboard counts due dates from today through Sunday. Upcoming Deadlines uses a Monday boundary and continues to label an imminent Monday as Tomorrow when viewed on Sunday. |
| Recent Focus history | Verified the 30-entry limit after sorting 34 same-day sessions, including 31 legacy records, completion timestamps saved out of order, and equal timestamps. |
| Checklist-free completion | Marked a checklist-free assignment complete and verified 100% in Planner, Upcoming Deadlines and Calendar. Domain checks also covered an active empty checklist and partial completion. |

The browser checks run in the existing workspace suite with disposable accounts and MySQL. Focus recovery depends on the pending timer remaining in the same browser's account-scoped storage.

Passed `npm run test:next` (isolated production build, identity, Google, workspace and billing), `npm --prefix apps/studytrack-next run lint`, `npm --prefix apps/studytrack-next run typecheck`, `node --test apps/studytrack-next/tests/study-planning.mjs apps/studytrack-next/tests/hosted-config.mjs` (15 domain tests and one configuration test), and `git diff --check`. Used Node 24.14.1, PHP 8.4.1, headless Chromium and disposable MySQL 8.4.11. SMTP, Google and Stripe used local fixture transports. The owner's persistent database was untouched.

### F4 reminders and F5 assignment priority

- ESLint, strict TypeScript, the isolated production build, 13 study domain tests, the full workspace regression suite, and `git diff --check` passed. The workspace suite used disposable MySQL 8.4.11, PHP 8.4.1, and headless Chromium.
- Verified category eligibility, unique assignment rows, unfinished effort totals, removal after completion, preference persistence, account isolation, and concurrent saves. The bell reopens the existing F6 recovery panel for eligible missed automatic steps. The priority shortcut focuses the existing field and preserves study dates after saving.
- Checked the saved Planner sort after reload and consistent priority labels across Planner, Dashboard, Upcoming Deadlines, and Calendar at 1440, 390, and 320 px. Deadlines remained chronological. The full suite covered F1, F2, F3, and F6. Set `STUDYTRACK_REMINDER_SCREENSHOTS` to capture the tested views with `test:workspace`.

### F6 adaptive schedule recovery

- ESLint, strict TypeScript, the isolated production build, 11 scheduling and recovery domain tests, the full workspace regression suite, and `git diff --check` passed on Node 24.14.1. The workspace suite used disposable MySQL 8.4.11, PHP 8.4.1, and headless Chromium.
- Domain tests cover deadline and priority order, previously proposed workload, overnight rollover, capacity and overdue limits, default scheduling, and preservation of manual, completed, and future steps. Workspace tests confirm that preview and dismissal leave stored dates and the revision unchanged. They exercise approval, stale and tampered proposals, a mismatched planning day, account isolation, and concurrent approvals.
- Inspected the suggestion and review at 1440 × 900, 390 × 700, and 320 × 550. The sample distributes 95 minutes across two dates. A separate fixture shows capacity and overdue warnings. Set `STUDYTRACK_RECOVERY_SCREENSHOTS` when running `test:workspace` to capture the views.

### F3.1 study routine UI

- ESLint, strict TypeScript, the isolated production build, nine scheduling and capacity tests, the full workspace regression suite, and `git diff --check` passed. The workspace suite used Node 24.14.1, disposable MySQL 8.4.11, PHP 8.4.1, and headless Chromium.
- Inspected Planner and the routine editor at 1440, 390, and 320 px. All seven enabled weekdays, the chart, and footer fit at 1440 × 768 without scrolling. At 390 × 600 and 320 × 530, the weekday area scrolls independently and keeps Cancel and Save routine visible.
- Checked the seven-day overview, overnight windows, minute precision, invalid equal times, saving, cancelling, keyboard focus, disabling personalization, and the warning's link to the existing schedule editor. Warning checks verify exact workload, capacity, and excess values and their updates after estimate and completion edits. Set `STUDYTRACK_ROUTINE_SCREENSHOTS` when running `test:workspace` to capture these views.

### F3.2 pre-deadline scheduling

- Eight scheduling domain tests, the full workspace regression suite, ESLint, strict TypeScript, the isolated production build, and `git diff --check` passed on Node 24.14.1. The workspace suite used disposable MySQL 8.4.11, PHP 8.4.1, and headless Chromium.
- The Medium-priority Web Development fixture moved 115 minutes from Dec 14 to Dec 10 without a capacity warning. Combined minutes on Dec 9, 10, 11, and 14 changed from 170, 90, 45, and 115 to 170, 205, 45, and 0. Tests cover High, Medium, and Low spacing, dates due today or tomorrow, necessary deadline use, insufficient capacity and oversized work, fixed manual dates, completed and missed steps, and consistent rebuilds with other assignments held in place.

### F3 personalized study planning

- ESLint, strict TypeScript, the isolated production build, five domain tests, the full workspace regression suite, and `git diff --check` passed on Node 24.14.1. The workspace suite used disposable MySQL 8.4.11, PHP 8.4.1, and headless Chromium.
- The domain tests cover weekday totals, overnight rollover and overlap, invalid ranges, competing assignments, priority and urgency, capacity and oversized steps, checklist order, and manual, completed, missed, overdue, and default scheduling behavior. The workspace suite covers routine persistence across refresh and sign-in, unchanged dates on preference and estimate saves, conflict updates, automatic creation and adding, deadline edits, rebuilding, server validation, account isolation, concurrent saves, and F1 and F2 regression paths.
- Inspected Planner and the routine editor at 1440, 390, and 320 px. At 320 px the weekday area scrolls through Sunday's overnight controls while the footer stays visible. Set `STUDYTRACK_ROUTINE_SCREENSHOTS` to capture the views with `test:workspace`.

### F2 study step scheduling

- ESLint, strict TypeScript, isolated production build, and workspace suite passed with disposable MySQL 8.4.11 and headless Chromium. Coverage includes date selection and reset, cancelled drafts, missed dates, deadline rejection, completed history, F1 estimate compatibility, refresh and sign-in, invalid dates, account isolation, and revision conflicts.
- Inspected the Planner and current Next.js Calendar at 1440, 390, and 320 px. The targeted test checked that the manually scheduled step appears on its own day and links back to its plan, while assignment deadlines retain their dates. Set `STUDYTRACK_SCHEDULE_SCREENSHOTS` to capture the same views independently of the optional legacy Calendar comparison.

### F1.1 checklist editor

- The isolated production build, lint, strict TypeScript, and workspace suite passed with disposable MySQL and headless Chromium. The editor checks covered live draft totals, keyboard reorder and focus, adding and discarding draft steps, existing dates, quota protection, and a scrollable checklist with an accessible save footer.
- Set `STUDYTRACK_CHECKLIST_SCREENSHOTS` to a local output directory when running `test:workspace` to capture the editor at 1440, 390, and 320 px. These captures are independent of the legacy parity screenshot run.

### F1 customizable study plans

- The isolated production build, lint, strict TypeScript, and workspace regression suite passed. The suite used disposable MySQL 8.4.11, PHP 8.4.1, and headless Chromium.
- Checklist checks covered editor layout and keyboard dismissal at 1440, 390, and 320 px, renaming, duration, ordering, removal confirmation, updated progress and workload, and persistence across refresh and sign-in. Server checks covered malformed edits, completed and active final-step rules, active quota enforcement, cross-account isolation, and stale revisions. The workspace suite also covered concurrent last-slot saves across the existing quota scenarios.

### Post-merge stabilization

- The isolated Next.js production build compiled the merged routes, CSS, and components. Lint, typecheck, and the hosted-config test passed. The hosted-config test confirms that a blank database password is rejected.
- Identity, Google, and billing regressions passed with disposable MySQL 8.4.11 and PHP 8.4.1 fixtures, headless Chromium, and local provider transports. The Profile checks cover the approved heading, saved-name escaping, client/server photo validation, preview, and owner-only retrieval.
- The workspace suite passed on a separate rerun after updating Planner assertions for the current checkbox, action menu, filters, and collapsed checklists. It covered quota boundaries, concurrent last-slot saves, load failure and Retry, calendar and focus, and keyboard date-picker behavior across five viewport widths including 320 px.
- In a disposable development fixture at 1440 and 390 px, Chromium navigated from Landing and through the workspace into Focus, selected an assignment, and exercised pause and reset. Neither the Fragment style warning nor the smooth-scroll navigation warning appeared on that path. Landing retained smooth scrolling with normal motion settings and the workspace used native scrolling.

Hosted deployment, live provider acceptance for this revision, and the separate historical Phase 7 audit were outside this run. Earlier evidence remains in the [Phase 7 audit](migration/PHASE_7_AUDIT.md) and [Free MVP checkpoint](migration/MVP_RELEASE_READINESS.md).
