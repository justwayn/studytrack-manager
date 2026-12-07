# Workspace architecture

Phase 4 corresponds to roadmap phase 3. The routed PHP workspace remains the source for authenticated behavior. The checked-in static demo remains a separate destination with its own browser-local keys. The Next.js workspace neither reads that demo state nor writes to its keys.

## Workspace API

[`app/api/route.ts`](../../apps/studytrack-next/app/api/route.ts) handles the existing `GET /api` and `POST /api` paths. [The store](../../apps/studytrack-next/server/workspace/store.ts) derives the account from the verified Next.js session. The only persisted changes go through a parameterized update to that account's existing `users.workspace` field. No schema additions or live Stripe writes belong to this phase.

| Operation | Contract |
| --- | --- |
| GET | `{state, csrf, plan, revision, timerScope, insight}`. State remains null for an uninitialized account and remains empty for an intentionally empty snapshot. Responses have a private no-store cache policy and the same revision in `ETag`. |
| POST | JSON `{state:{tasks,sessions}}` with the current revision in `If-Match`, the session-bound value in `X-CSRF-Token`, and the configured origin. Success keeps `saved:true`, adds the updated plan insight, and returns the new `ETag`. |
| Failures | 401 for missing or expired authorization on reads or at the persistence boundary, 403 for CSRF/origin or plan limits, 409 for a changed workspace or plan, 413 for an oversized body, 415 for a non-JSON content type, 422 for invalid fields or unreadable saved records, 428 for a missing or malformed revision, 405 for unsupported methods, and 503 for a temporary storage failure. |

An optional `date=YYYY-MM-DD` query selects a local calendar day for plan insights. It changes neither the account nor the plan. The browser sends its local date. API calls without a date use the server's UTC calendar day.

## Data and plan behavior

- The save transaction locks the verified session and account row, compares the expected version based on the stored data and plan, checks current quotas, and only then updates the snapshot. Tabs cannot overwrite a concurrent change from the same revision. On a conflict, the UI refreshes the current workspace and asks the user to review the failed change before retrying. Integrations that POST the old unversioned contract require a coordinated client update.
- The PHP contract treats a save as a full snapshot replacement. An authorized save that omits an item still removes it from the snapshot. Next.js lets an owner explicitly delete an assignment after confirmation in the edit dialog. The deletion uses the existing revision-checked snapshot save. Completing an assignment retains its checklist and progress. Explicit deletion removes that assignment and its checklist while retaining focus sessions.
- Existing nested assignment, step and session data that passes the legacy contract is carried through the JSON document. The read path accepts PHP associative-array collections and normalizes them to arrays. Malformed records are reported and kept intact. Seeding uses the null revision so two first-use pages cannot both initialize the record, and it never replaces an intentional empty list.
- Phase 5 supersedes the legacy cached account plan with expiring, customer-bound Stripe proof. Free, Pro and Ultra retain the same quota counts. [Entitlement synchronization](BILLING_ARCHITECTURE.md#events-and-entitlement-synchronization). Free, Pro and Ultra permit 10, 100 and 500 active assignments respectively. Overdue and in-progress assignments occupy slots. Completion releases a slot and reopening consumes one. No separate count cap applies to completed tasks. The 40-step limit, focus session limits of 100, 1,000 and 5,000, template and field checks, and the 500,000-byte workspace snapshot cap apply. After downgrade, owners can edit, complete or delete existing work above their current limit. Adding or reopening an assignment requires a slot. Existing over-limit focus history may stay as-is during an assignment change.
- The server supplies Pro checklist completion and seven-day focus minutes, or Ultra's top four subjects and three-day deadline load. Free receives no optional insight. All five checklist templates remain available since the legacy planner never restricts templates by plan. Marketing language about active assignments and Ultra including Pro is recorded separately from this behavior. The subscription page retains its pricing view. Plan actions use dedicated billing endpoints while direct POST to the subscription page remains rejected.
- Focus timing persists across pages and reloads in an opaque account-specific browser key. Completed sessions use stable IDs and deduplicate in the checked snapshot before saving. The static demo retains `studytrack.timer.v1` and `studytrack.workspace.v1`. The old generic authenticated timer key has no reliable owner and is not imported. Keep the old origin for continuity or request owner approval before adding a timer transfer.
- Optional browser tools retain the original tool names and workspace actions behind `WORKSPACE_BROWSER_TOOLS=1`. The registered callbacks share normal save/ownership checks and are canceled when leaving the workspace. The flag is off by default pending a decision on exposing private tasks to a browser integration.

## Component mapping

| PHP surface | Next.js implementation |
| --- | --- |
| Shared shell, sidebar, notifications, account menu and log-out dialog | Protected route group and [workspace frame](../../apps/studytrack-next/components/workspace/frame.tsx), with verified profile projection and POST logout |
| Dashboard metrics, plan insights, next step, deadlines and progress | [Dashboard](../../apps/studytrack-next/components/workspace/dashboard.tsx) and [reusable task rows](../../apps/studytrack-next/components/workspace/task-elements.tsx) |
| Planner, forms, search and checklist | [Planner](../../apps/studytrack-next/components/workspace/planner.tsx), [assignment dialog](../../apps/studytrack-next/components/workspace/assignment-dialog.tsx) and deterministic [scheduling functions](../../apps/studytrack-next/domain/study/planning.ts) |
| Shared timer and focus history | [Account timer provider and controls](../../apps/studytrack-next/components/workspace/focus-clock.tsx) and [focus history](../../apps/studytrack-next/components/workspace/overview-pages.tsx) |
| Monthly calendar and grouped deadlines | [Shared calendar](../../apps/studytrack-next/components/workspace/calendar.tsx) and [deadline groups](../../apps/studytrack-next/components/workspace/overview-pages.tsx) |
| Landing, FAQ, mobile navigation and sample dialog | [Landing Server Component](../../apps/studytrack-next/app/page.tsx) and [interactive controls](../../apps/studytrack-next/components/landing/interactions.tsx) |
| Subscription pricing | [Protected pricing client](../../apps/studytrack-next/components/workspace/pricing.tsx) and [method guard](../../apps/studytrack-next/proxy.ts) |

The original stylesheets, typefaces, class names, assets and transition timings carry through this layout. The Tailwind reset is scoped to the landing and workspace, so it does not restyle the accepted identity screens. [Verification](WORKSPACE_VERIFICATION.md).
