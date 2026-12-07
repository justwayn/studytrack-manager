# Performance

## Current implementation

- Workspace navigation has no timed entrance overlay or scroll lock. The frame and panel placeholders follow actual workspace loading state. Historical entrance timings describe the earlier implementation.
- Keep server routes responsible for identity and database access. Mount workspace providers only in study routes. The standalone Profile uses a form editor and local photo preview.
- Share a due-date index between calendar implementations through the same pure grouping function. Memoize it separately in each consumer against task data. The full calendar mounts one responsive presentation and limits detailed content to the selected date.
- Planner memoizes filtering and sorting and releases collapsed checklist content. Deadlines memoizes status/date grouping and renders only the active filter list.
- Focus separates countdown seconds from shared clock context. The date-picker calendar loads on demand. Use route-scoped styles and avoid adding a dependency or motion layer for an existing primitive.
- Workspace saves send whole snapshots with a 500,000-byte cap. The documented connection limits are per Node instance. Treat concurrent database capacity, larger payloads, and provider timing as verification questions. [Architecture](ARCHITECTURE.md) · [Hosted notes](migration/MVP_RELEASE_READINESS.md)

## Measurements on hand

The [Phase 7 audit](migration/PHASE_7_AUDIT.md#performance) owns historical timing and transfer figures. It used unthrottled loopback Chromium on production Next.js and the routed PHP fixture. For example, Dashboard median TTFB was 2.9 ms on Next.js, while authenticated workspace GET medians were 1.41 ms for the four-task starter and 10.09 ms for a synthetic Ultra snapshot. These are earlier fixture measurements. The [landing checkpoint](migration/MIGRATION_TRACKER.md#landing-page-iconography) separately records changes in referenced JavaScript bytes.

## Next verification

Measure the current production build with cold and warm navigation, an authenticated compact viewport and realistic task/history sizes. Separate server time, API payloads, rendering, and interaction responsiveness. Cover dashboard/agenda navigation, Planner expand/search, clock ticks, and Profile image preview. Record fixture, device/throttling, run count, and raw evidence. Hosted MySQL TLS, write throughput, sustained concurrency, provider latency, and field Core Web Vitals still need evidence. No fresh measurements were taken in this documentation pass.
