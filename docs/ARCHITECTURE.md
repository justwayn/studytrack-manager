# Architecture

[Current app](../apps/studytrack-next/) uses the Next.js App Router. The routed PHP baseline and static demo serve separate surfaces. [Migration architecture](migration/SYSTEM_ARCHITECTURE.md) preserves earlier design and parity context.

| Layer | Responsibility |
| --- | --- |
| [app/](../apps/studytrack-next/app/) | Landing, authentication, protected study routes, profile, subscriptions, server actions, and route handlers |
| [components/](../apps/studytrack-next/components/), [ui/](../apps/studytrack-next/ui/), [styles/](../apps/studytrack-next/styles/) | Client interactivity, workspace shell, reusable controls, and shared/scoped styles |
| [domain/](../apps/studytrack-next/domain/) | Identity and workspace schemas, planning and date calculations, quotas, insights, and billing catalog |
| [server/](../apps/studytrack-next/server/) | Server-only identity, workspace, database, mail, and Stripe access |
| [sql/](../apps/studytrack-next/sql/), [tests/](../apps/studytrack-next/tests/) | Baseline and additive schema definitions plus isolated verification fixtures |

## Routes and rendering

`/` is public. `/auth`, `/auth/google`, and `/google-callback` handle identity. The `(study)` layout authenticates `/dashboard`, `/planner`, `/focus`, `/deadlines`, and `/calendar` on the server, then renders the interactive workspace frame and client providers. `/profile` has its own authenticated server page and client editor. `/profile/avatar` returns the owner's private image bytes. `/subscription` and `/billing/*` handle plan and provider flows. Sign-out uses POST `/logout`.

Workspace state is loaded by a React context and shared across study routes. The provider initializes a starter state for a missing workspace and serializes saves through the workspace API. Assignment, deadline, and notification views derive from that snapshot and browser-local date keys. The assignment editor compares the opened values and the draft with the refreshed snapshot when saving, then sends the merged edit through the same revision check. The focus timer keeps a completed timer in its account-scoped browser record until the workspace confirms that timer ID. New history entries include an optional `completedAt` millisecond timestamp in the existing JSON snapshot. See [workspace state](../apps/studytrack-next/components/workspace/state.tsx) and [focus clock](../apps/studytrack-next/components/workspace/focus-clock.tsx).

## Workspace API

| Endpoint | Contract |
| --- | --- |
| `GET /api?date=YYYY-MM-DD` | Authenticated owner snapshot with `state`, `plan`, `insight`, `csrf`, `revision`, and `timerScope`. The revision also appears as `ETag`. |
| `POST /api?date=YYYY-MM-DD` | JSON `{ state }` with optional `confirmedStepRemovals: { taskId, stepIds }` for completed steps removed from a retained assignment, exact Origin, session-bound `X-CSRF-Token`, and current `If-Match`. Returns `{ saved: true, insight }` and the new `ETag`. |
| `POST /api?date=YYYY-MM-DD` recovery approval | JSON `{ recovery: { date, changes: [{ taskId, stepId, date }] } }` uses the same Origin, token, revision, and response contract. The request date must match the preview day. The server rebuilds the proposed dates from the locked owner's snapshot and checks that the approved changes match before writing. |
| `GET /api?view=reminders&date=YYYY-MM-DD` | Authenticated Profile projection with the current reminder preferences, CSRF token, and revision. |
| `POST /api?date=YYYY-MM-DD` reminder preferences | JSON `{ reminderPreferences }` applies all five category choices to the locked workspace using the same Origin, token, and revision checks. Planner sort saves through `{ state }`. |
| `POST /billing/checkout`, `/billing/cancel`, `/billing/reconcile` | Account-bound checkout and synchronization actions. `POST /billing/webhook` uses the Stripe signature and event handling path. |

The optional date takes a validated calendar key and defaults to the server's UTC date if omitted. Snapshot requests are bounded to 500,000 bytes. The server locks the owner row, checks revision and effective plan, validates quotas and schedule transitions, then writes. Workspace steps may carry a `scheduleMode` of `manual` or `automatic`. Earlier snapshots with no mode use automatic scheduling. A conflict returns 409 rather than overwriting another save. Malformed persisted state is an error. See [route](../apps/studytrack-next/app/api/route.ts), [store](../apps/studytrack-next/server/workspace/store.ts), and [billing architecture](migration/BILLING_ARCHITECTURE.md).

## Identity and storage

MySQL stores profile and avatar data plus the workspace JSON in `users`. The legacy baseline also defines OTP and subscription tables. Additive SQL defines identity sessions and rate limits, Google attempts, and billing checkout, event, and check records. Next.js uses a server-only pool and parameterized queries. Schema installation is a separate administrative action.

The optional `studyRoutine` field lives in the same owner-scoped workspace snapshot. It maps all seven weekdays to either a validated local `HH:mm` window or a disabled day. Current clients send explicit `null` to restore default scheduling. Snapshot requests that omit the field retain the last saved value. Preference saves use the existing row lock, CSRF token and revision, and need no schema migration. For personalized plans, the server validates new automatic placements from today through the deadline, or today for overdue work. It also validates routine shape and preserves the existing checks for manual dates and completed-step history. Preferred capacity is advisory.

Password authentication supports legacy bcrypt hashes. Session tokens use HttpOnly SameSite=Lax cookies and hashed storage, with Secure and `__Host-` naming on HTTPS. OTP and OAuth state are consumed with server safeguards. Billing access derives from verified provider-backed entitlement, with Free fallback. See [identity](migration/IDENTITY_ARCHITECTURE.md), [database analysis](migration/DATABASE_ANALYSIS.md), and [feature rules](FEATURES.md).
