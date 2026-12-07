# Testing

## Commands

Run only when authorized. Use the [local fixture setup](migration/LOCAL_DEVELOPMENT.md) for Node, MySQL, PHP, OpenSSL or LibreSSL, and Chromium prerequisites.

| Command | Purpose |
| --- | --- |
| `npm run test:next` from root | Local production build plus identity, Google, workspace, and billing suites against disposable fixtures. |
| `npm --prefix apps/studytrack-next run build:local` | Build with isolated local settings. |
| `npm --prefix apps/studytrack-next run lint` and `npm --prefix apps/studytrack-next run typecheck` | ESLint and generated Next route types plus strict TypeScript. |
| `npm --prefix apps/studytrack-next run test:identity`, `test:google`, `test:workspace`, `test:billing` | Individual suites after the fixture build. |
| `node tests/identity.mjs --phase7` from the app directory | Historical audit runner using the fixture harness. See the [audit](migration/PHASE_7_AUDIT.md) for environment and scope. |

Suite sources are in [tests/](../apps/studytrack-next/tests/). Coverage includes password and OTP flows, session revocation, signed Google claims and callback association, workspace isolation and revisions, quotas and concurrent last-slot saves, checklist/date and focus flows, and Stripe checkout/webhook/reconciliation with local transport. Screenshots may be collected with `STUDYTRACK_TEST_SCREENSHOTS` as described in the [app README](../apps/studytrack-next/README.md). The legacy standalone scripts require the correct runtime and authentication context. See [legacy test plan](migration/TEST_PLAN.md).

## Manual release checklist

| Area | Exercise with synthetic accounts and data |
| --- | --- |
| Responsive and keyboard | At desktop, a short laptop, and phones around 390 and 320 px, check overflow, text wrap, panel ordering, 44 px standalone touch targets, date-picker fit at 320 px, native route scrolling, focus visibility, keyboard-only paths, dialog Escape/focus return, screen-reader names/status, and reduced motion. |
| Assignments and quotas | Add/edit/delete, search and clear search, switch filters, expand steps, mark done, reopen, and reschedule. At each tier boundary, complete/delete to free a slot, try reopening at capacity, confirm completed history, and exercise downgrade and concurrent saves. |
| Workspace loading | Simulate a slow load and a failed load. Check that placeholders track the request, one alert and Retry are available, and operation errors still appear independently. |
| Dates and navigation | Check today, past due and upcoming, local-date boundaries, month changes, day overflow and selected-day links, notification previews, and deep links to the correct assignment. |
| Focus | Test presets and custom limits, contextual start, pause/resume, cancellation and confirmation of reset, restore on navigation, and one history entry per completion. |
| Authentication | Verify protected routes, registration/resend/reset, session expiry, logout, provider errors, and persistence with another test account. Use provider fixtures unless authorized to use real integrations. |
| Profile | Test real fixture values, legacy education, focus order, no-photo edits, valid and invalid uploads including the size boundary, unsaved preview, repeat save, stored photo after reload, and accessible success/error feedback. |
| Subscriptions | Check Free fallback, checkout ownership, retries, reconciliation, and entitlement changes with fixture or approved Stripe sandbox data. Confirm hosted Free MVP leaves billing disabled. |

## Evidence status

### Post-merge stabilization

- The isolated Next.js production build compiled the merged routes, CSS, and components. Lint, typecheck, and the hosted-config test passed. The hosted-config test confirms that a blank database password is rejected.
- Identity, Google, and billing regressions passed with disposable MySQL 8.4.11 and PHP 8.4.1 fixtures, headless Chromium, and local provider transports. The Profile checks cover the approved heading, saved-name escaping, client/server photo validation, preview, and owner-only retrieval.
- The workspace suite passed on a separate rerun after updating Planner assertions for the current checkbox, action menu, filters, and collapsed checklists. It covered quota boundaries, concurrent last-slot saves, load failure and Retry, calendar and focus, and keyboard date-picker behavior across five viewport widths including 320 px.
- In a disposable development fixture at 1440 and 390 px, Chromium navigated from Landing and through the workspace into Focus, selected an assignment, and exercised pause and reset. Neither the Fragment style warning nor the smooth-scroll navigation warning appeared on that path. Landing retained smooth scrolling with normal motion settings and the workspace used native scrolling.

Hosted deployment, live provider acceptance for this revision, and the separate historical Phase 7 audit were outside this run. Earlier evidence remains in the [Phase 7 audit](migration/PHASE_7_AUDIT.md) and [Free MVP checkpoint](migration/MVP_RELEASE_READINESS.md).
