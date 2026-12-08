# Decisions

## Accepted in implementation

| Decision | Rationale and source |
| --- | --- |
| Isolate the Next.js migration | Keep routed PHP and the static demo available as references while exercising Next.js with disposable fixtures. Preserve routes, account ownership, and data shape. [Migration plan](migration/MIGRATION_PLAN.md) |
| Calm Productivity | Use established STM typography, muted accents, flat surfaces and a motivational sidebar. Make student tasks and status the visual priority. [Design](../DESIGN.md) |
| Reuse UI primitives with restrained motion | Share form controls and domain helpers. Keep animations purposeful and honor reduced motion. [Components](COMPONENTS.md) |
| Share calendar calculations | Keep due-date indexing and date math in pure helpers, with separate Dashboard and full-calendar presentations. [Calendar helpers](../apps/studytrack-next/domain/study/calendar.ts) |
| Isolate countdown updates | Separate clock state from per-second display updates so the workspace can share timer state without all consumers ticking. [Clock](../apps/studytrack-next/components/workspace/focus-clock.tsx) |
| Mount checklist detail on demand | Use the planner's Radix Collapsible and keep checklists out of settled collapsed content. Preserve Animate UI checkbox behavior when visible. [Planner](../apps/studytrack-next/components/workspace/planner.tsx) |
| Count active assignments, keep history | Count unfinished assignments identically in the UI and server. Keep completed work and protect available plan slots on reopen. [Rules](FEATURES.md) |
| Keep My Profile standalone | Reuse Brand and form controls with server-authenticated data and the existing save action. Keep the assignment, notification, and timer providers scoped to study routes. [Profile](../apps/studytrack-next/app/profile/page.tsx) |
| Store routine preferences with the workspace | The existing snapshot revision protects both dates and routine settings during concurrent saves. Planner reads both from one source and My Profile links to that editor. [Architecture](ARCHITECTURE.md#identity-and-storage) |

## Pending decisions and proposals

- Shared schema cutover, hosted environment, and live billing each require separate approval. See [deployment plan](migration/DEPLOYMENT_PLAN.md).
- Grace periods, cancellation timing, paid tier changes, and proration are [billing policy proposals](migration/SUBSCRIPTION_POLICY.md).
- Demo transfer, optional browser tools, and over-limit editing policy have open decisions in the [migration tracker](migration/MIGRATION_TRACKER.md).
