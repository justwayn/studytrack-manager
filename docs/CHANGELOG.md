# Changelog

This records repository changes and checkpoints. See the [roadmap](ROADMAP.md) for verification status.

## Current working changes

- Added grouped deadline and study-step reminders, Profile reminder preferences, a priority editing shortcut, and account-persisted Planner sorting.

- Added optional Planner recovery for missed automatic study dates, with a read-only preview and explicit, revision-checked approval.

- Refined the routine editor and added a weekly availability strip in Planner. Capacity warnings show the affected dates, scheduled and preferred minutes, and a direct schedule edit action.

- Personalized schedules now keep eligible steps before the deadline whenever all of them fit within preferred capacity.

- Added an optional weekly study routine and automatic scheduling that accounts for preferred hours and existing workload. Planner flags overloaded days and oversized steps.

- Added inline scheduling for unfinished Planner steps, with manual dates, return to automatic scheduling, deadline conflict feedback, and study-step entries in Calendar.

- Added Planner checklist editing for step names, estimates, order, and removal. Completed-step removal requires confirmation, and removing the final step preserves the assignment status.

- Removed the workspace entrance delay and made the frame the owner of load errors and retry. Shared the Select and segmented-control styles, aligned narrow control sizing, and standardized Past due wording.

- Refined the workspace shell, account navigation, and deadline notifications. Updated landing and authentication presentation.
- Added compact Dashboard statistics, a dedicated Past due To-do group, Planner contextual empty states, and stable Deadlines filters with simpler secondary cards.
- Added a selected-date Calendar agenda and compact Focus duration controls with reset confirmation for engaged sessions.
- Redesigned standalone My Profile around existing account data, floating fields, a local unsaved photo preview, and the existing save action.
- Added living product, design, feature, architecture, component, decision, testing, performance, and roadmap documentation.

## Earlier migration checkpoints

- Isolated the Next.js app alongside routed PHP and the browser-local demo. Added private database-backed sessions, staged OTP registration and recovery, Google OAuth, and owner-scoped profile/avatar access.
- Ported the workspace with validated, revision-checked snapshot saves, signed-in planning views, focus history, and tier limits that count active assignments.
- Added Stripe checkout, signed webhook processing, reconciliation, and verified entitlements. Prepared a Free MVP hosted configuration with Stripe disabled.
- Recorded disposable-fixture regression, legacy parity, and local Free MVP readiness evidence. See the [migration tracker](migration/MIGRATION_TRACKER.md), [parity matrix](migration/FEATURE_PARITY_MATRIX.md), and [release checkpoint](migration/MVP_RELEASE_READINESS.md).
