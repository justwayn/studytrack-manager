# Features and business rules

This describes the current Next.js implementation. [Testing](TESTING.md) tracks evidence.

## Study workflow

| Surface | Implemented behavior |
| --- | --- |
| Assignments and Planner | Add, edit, delete, search, filter, and sort assignments. Capture title, subject, type, due date, priority, and notes. Assignment type supplies a starter checklist. Users can add steps, complete or reopen work, and rebuild dates for unfinished steps. Each task has up to 40 steps. |
| Dashboard | Overview counts, next steps with direct step completion, upcoming active deadlines, and a month view with date-based To-do and a dedicated Past due group. |
| Upcoming Deadlines | Chronological groups for upcoming work, with stable Past due and Completed filters. Cards show checklist progress and link to the plan. The nearest assignment can offer a contextual focus action. |
| Study Calendar | Month navigation, today and selected-date states, direct assignment links and a selected-date agenda. Narrow layouts show a date-grouped agenda. |
| Focus Session | Presets of 15/25/50 minutes and custom whole-minute durations from 1–180. Sessions can be linked to an assignment or entered from a contextual study step. Running and paused sessions are protected from replacement and require confirmation to reset from Focus. Completed sessions are saved by timer ID. The timer does not complete checklist steps automatically. |
| Notifications | The workspace bell derives upcoming active deadlines due today through seven days out. It shows a count, previews up to eight due items and links to the full list and plans. |
| Profile | Edit first and last name, age (13–120), and education level. Email is read-only. Preview an optional replacement photo before saving. Server checks JPG, PNG, or WebP, up to 2,000,000 bytes, decoded format and dimensions, and single-frame input. Log out remains a separate action. |

## Plans and assignment limits

| Plan | Active assignments | Saved focus sessions |
| --- | ---: | ---: |
| Free | 10 | 100 |
| Pro | 100 | 1,000 |
| Ultra | 500 | 5,000 |

An assignment is complete when every checklist step is done, or when explicitly marked complete with no steps. Every other assignment counts as active, including overdue and in-progress work. Completing or deleting active work frees a slot. Completed assignment history remains unless explicitly deleted. Reopening adds an active assignment and requires an available slot. After a downgrade, existing active work may be edited above the new limit as long as the save adds no newly active IDs. The workspace request byte ceiling applies independently. These rules are implemented in the [workspace schema](../apps/studytrack-next/domain/study/schema.ts) and enforced on the server.

The app trims recorded focus history to the plan limit when appending a new session. Pro exposes checklist completion and weekly focus insights. Ultra provides subject workload and due-soon insights. Checkout offers monthly and yearly paid plans when configured. Verified provider state controls paid access. Hosted Free MVP configuration keeps Stripe disabled. See the [catalog](../apps/studytrack-next/domain/billing/catalog.ts), [billing architecture](migration/BILLING_ARCHITECTURE.md), and [deferred subscription policy](migration/SUBSCRIPTION_POLICY.md).
