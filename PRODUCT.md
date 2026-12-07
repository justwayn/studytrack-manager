# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Students managing coursework, especially assignments with multiple steps, overlapping deadlines, and limited study time. The profile supports high school, college or university, graduate study, and other education levels.

## Product Purpose

StudyTrack Manager helps a student decide what to work on next. Success means turning an assignment into a usable plan, finding its next step, and seeing what still needs attention.

## Positioning

Assignment type gives the student a starting checklist. Dated steps, completion state, deadline views, and an optional assignment-linked focus timer carry that plan into daily work.

## Operating Context

Students sign in, add an assignment with a due date and subject, and adjust the suggested steps in Study Planner. They return to the Dashboard for next steps, use Upcoming Deadlines and Study Calendar to review dates, and use Focus Session to study and see saved time. Profile changes and plan choices are separate account tasks.

## Capabilities and Constraints

The implemented app includes password and configured Google sign-in, email verification and recovery, the study workspace, derived notifications, profile/photo management, and subscription routes. Free is the default tier. Pro and Ultra increase active-assignment and focus-history limits and expose tier-specific insights. The [feature rules](docs/FEATURES.md) own the exact limits and paid eligibility. Hosted readiness and live paid activation have separate gates in the [roadmap](docs/ROADMAP.md).

## Brand Commitments

Use StudyTrack Manager (STM), the existing logo, and Calm Productivity. The voice is direct and encouraging. The motivational sidebar belongs to the workspace. [Design](DESIGN.md) owns visual implementation.

## Evidence on Hand

The current [application](apps/studytrack-next/) supplies implemented behavior. [Migration screenshots](docs/migration/baselines/README.md) and [verification records](docs/TESTING.md) describe earlier fixtures and owner reports. Latest UI acceptance remains open.

## Product Principles

- Give the student a concrete next action.
- Let students edit their steps and retain completed work.
- Separate assignment priority from due-date urgency.
- Explain limits, incomplete actions, and errors clearly.

## Accessibility & Inclusion

Support keyboard and touch, visible focus, readable text, and compact layouts from phone to desktop. Respect reduced-motion preferences. [Testing](docs/TESTING.md) tracks outstanding validation.
