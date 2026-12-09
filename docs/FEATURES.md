# Features and business rules

This describes the current Next.js implementation. [Testing](TESTING.md) tracks evidence.

## Study workflow

| Surface | Implemented behavior |
| --- | --- |
| Assignments and Planner | Add, edit, delete, search, filter, and sort assignments. Capture title, subject, type, due date, priority, and notes. Assignment type supplies a starter checklist. Users can add, rename, reorder, and remove steps, edit estimates, complete or reopen work, and set or rebuild dates for unfinished steps. Each task has up to 40 steps. After another tab saves, retrying an edit preserves fields changed only in that tab. If both tabs changed the same field to different values, the editor shows both values and asks which to keep before saving the other edits. |
| Dashboard | Overview counts, next steps with direct step completion, upcoming active deadlines, and a month view with date-based To-do and a dedicated Past due group. |
| Upcoming Deadlines | Chronological groups for upcoming work, with stable Past due and Completed filters. Cards show checklist progress and link to the plan. The nearest assignment can offer a contextual focus action. |
| Study Calendar | Month navigation, today and selected-date states, direct plan links and a selected-date agenda for assignment deadlines and unfinished study steps. Narrow layouts show a date-grouped agenda. |
| Focus Session | Presets of 15/25/50 minutes and custom whole-minute durations from 1–180. Sessions can be linked to an assignment or entered from a contextual study step. Running and paused sessions are protected from replacement and require confirmation to reset from Focus. If saving a completed session fails, **Retry saving session** remains available in the same browser and account after reload. A retry uses the original timer ID. Recent history shows the newest 30 sessions. Equal completion times use reverse saved order. Older date-only sessions use the start of their local date for ordering. The timer does not complete checklist steps automatically. |
| Notifications | The workspace bell groups deadline and study-step reminders by assignment. It shows a count, previews up to eight assignments, and links to Planner, Upcoming Deadlines, and reminder preferences. |
| Profile | Edit first and last name, age (13–120), and education level. Email is read-only. Preview an optional replacement photo before saving. Server checks JPG, PNG, or WebP, up to 2,000,000 bytes, decoded format and dimensions, and single-frame input. Log out remains a separate action. |

Dashboard and Upcoming Deadlines use Monday through Sunday in the student's local calendar for deadline weeks. Dashboard's This week count includes active work due today through Sunday. Upcoming Deadlines labels Today and Tomorrow separately, including when Tomorrow is the start of the next week. An assignment explicitly marked complete without checklist steps shows 100% wherever assignment progress is displayed.

## Checklist editing

In Planner, **Edit checklist** shows draft progress and total estimated effort. It saves added steps, step names, estimates (1–240 whole minutes), ordering, and removals together. Cancel discards the draft. New steps get scheduled when saved, and adding them in the editor preserves the dates of existing steps. Renaming, estimate changes, and reordering preserve step IDs, scheduled dates, and completion. Planner highlights the first unfinished step and recalculates progress and remaining estimated minutes from the saved checklist. Removing completed steps requires confirmation. Removing the final step preserves the assignment's prior completion state. If steps remain, the normal all-steps-done rule applies. Adding an unfinished step to a completed assignment reopens it and requires an available active slot.

## Study step scheduling

In an expanded Planner checklist, **Edit schedule** lets students choose dates for unfinished steps and save or cancel all changes together. A date selected in the calendar is Manual. **Use automatic** redistributes the reset step using its position among unfinished automatic steps and leaves other stored dates in place. Earlier saved steps without a schedule mode are Automatic.

Dates are local calendar days. A manually selected date may be in the past or on the assignment deadline, but cannot be after it. A deadline change that conflicts with an unfinished manual step is blocked until the student moves or resets the step or chooses a later deadline. Completed steps are read-only in the schedule editor and retain their dates and scheduling mode. A completed manual step beyond a revised deadline stays in history. Before reopening that step, extend the deadline to accommodate its saved date.

Missed dates remain visible until explicitly changed, reset, or rebuilt. Rebuilding redistributes only unfinished automatic steps, including missed automatic steps. Deadline edits redistribute future and due-today automatic steps while preserving missed dates. Automatic scheduling for overdue assignments uses the current local day. Checklist edits preserve the dates of existing steps. Dashboard and Deadlines use scheduled dates for displayed next steps, and Study Calendar lists unfinished study steps alongside separate assignment deadlines.

## Personalized study planning

Open **Your study routine** in Planner or use **Edit study routine** in My Profile to open the same editor. Planner shows daily durations and a weekly total for configured routines. Each weekday can have its own study window or be disabled. An end time earlier than the start ends the following day. Daily and weekly totals count the union of available minutes, including Sunday night spill into Monday, even when the receiving day has no window of its own. Equal start and end times are invalid. Turn off **Use a personalized weekly routine** and save to return to default scheduling.

With a routine, creating an assignment, adding a checklist step, returning a date to automatic, rebuilding a schedule, or redistributing after a deadline change uses the remaining preferred minutes on eligible local calendar dates. The planner counts unfinished work across active assignments, including manual dates, and excludes the steps being redistributed. It respects the order of the steps it moves and works around retained automatic dates when they are already in order. Existing work from other assignments keeps its dates.

A backwards pass first checks whether all eligible steps fit by the calendar day before the deadline. If they do, a forward pass starts early and applies priority spacing within those bounds. Higher priorities prefer shorter gaps. If the full schedule needs more room, the planner retries with the deadline included. An assignment due today starts with that day's capacity.

If a preferred fit falls short, the planner keeps the steps dated and intact. Fallback dates follow the existing date distribution where it fits between surrounding automatic steps. For each overloaded date, Planner shows combined unfinished work, preferred minutes, and the excess. Estimates longer than any preferred day in the remaining deadline window are listed separately. The warning opens the assignment's existing date editor. Routine, estimate, and completion changes refresh these messages without moving saved dates. Students can edit dates, complete steps, and use Focus Session outside preferred hours. Accounts without a routine keep the default scheduler.

## Adaptive schedule recovery

Planner offers recovery when unfinished automatic steps have dates before today in the student's local calendar. The suggestion counts those steps and their estimated minutes. It shows the proposed workload by date, and the review lists each assignment, its original deadline, and each proposed date change. For a configured routine, the review shows unused preferred minutes before each deadline against the saved workload. Overlapping deadline windows share those minutes.

Recovery uses the personalized scheduler in deadline order, with higher priority first on ties. Each proposed assignment counts as workload for the next assignment. Only missed automatic dates are eligible to move. Manual dates, completed steps, existing future work, order, and estimates are preserved. Overdue steps use today and keep the original deadline. Recovery reports overloaded dates and steps that reach their deadline. With default scheduling, preferred capacity is unknown.

Reviewing and dismissing a suggestion leave dates as saved. **Dismiss suggestion**, Escape from the review, and **Keep schedule and dismiss** hide the suggestion in the current tab for the same account, workspace revision, and local day. With missed-step reminders on, **Open schedule recovery** in Notifications restores the suggestion. Applying an approved proposal revalidates it against the current revision and saves all proposed dates together. If the proposal is stale, reopen the review from the updated Planner.

## Study reminders

The bell derives reminders from the current workspace and the student's local date. Categories cover deadlines in the next seven days, assignments due today, overdue assignments, unfinished steps scheduled today, and missed unfinished steps. When several categories apply, an assignment appears once with its relevant details. Completed assignments and steps are excluded. The bell links to the existing Planner recovery panel when missed automatic steps qualify. Missed manual steps remain available through their assignment links.

My Profile saves the five reminder categories per account. All five are enabled for accounts without a saved preference. Preference changes also apply to existing assignments.

## Assignment priority and sorting

Planner offers **Edit priority** in the assignment actions menu. It opens the existing assignment editor at the Priority field. High, Medium, and Low use the same indicator in Planner, Dashboard, Upcoming Deadlines, and Calendar assignment details. A priority-only edit preserves scheduled dates. Priority still informs future automatic planning and explicit rebuilds.

Planner remembers the account's existing **Due date**, **Priority**, or **Name** sort choice. Due date is the default. Upcoming Deadlines and Calendar continue to use chronological ordering.

## Plans and assignment limits

| Plan | Active assignments | Saved focus sessions |
| --- | ---: | ---: |
| Free | 10 | 100 |
| Pro | 100 | 1,000 |
| Ultra | 500 | 5,000 |

An assignment is complete when every checklist step is done, or when explicitly marked complete with no steps. Every other assignment counts as active, including overdue and in-progress work. Completing or deleting active work frees a slot. Completed assignment history remains unless explicitly deleted. Reopening adds an active assignment and requires an available slot. After a downgrade, existing active work may be edited above the new limit as long as the save adds no newly active IDs. The workspace request byte ceiling applies independently. These rules are implemented in the [workspace schema](../apps/studytrack-next/domain/study/schema.ts) and enforced on the server.

The app trims recorded focus history to the plan limit when appending a new session. Pro exposes checklist completion and weekly focus insights. Ultra provides subject workload and due-soon insights. Checkout offers monthly and yearly paid plans when configured. Verified provider state controls paid access. Hosted Free MVP configuration keeps Stripe disabled. See the [catalog](../apps/studytrack-next/domain/billing/catalog.ts), [billing architecture](migration/BILLING_ARCHITECTURE.md), and [deferred subscription policy](migration/SUBSCRIPTION_POLICY.md).
