# Testing

## Commands

Run only when authorized. Use the [local fixture setup](migration/LOCAL_DEVELOPMENT.md) for Node, MySQL, PHP, OpenSSL or LibreSSL, and Chromium prerequisites.

| Command | Purpose |
| --- | --- |
| `npm run test:next` from root | Local production build plus identity, Google, workspace, and billing suites against disposable fixtures. |
| `npm --prefix apps/studytrack-next run build:local` | Build with isolated local settings. |
| `npm --prefix apps/studytrack-next run lint` and `npm --prefix apps/studytrack-next run typecheck` | ESLint and generated Next route types plus strict TypeScript. |
| `npm --prefix apps/studytrack-next run test:identity`, `test:google`, `test:workspace`, `test:billing` | Individual suites after the fixture build. |
| `node --test apps/studytrack-next/tests/study-planning.mjs` | Personalized scheduling and weekly capacity tests without a database or browser. |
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
