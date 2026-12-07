# Phase 4 workspace verification

Verified December 7, 2026 on `migration/nextjs`. The public landing and authenticated dashboard, planner, focus, deadlines and calendar have Next.js implementations. Notifications and account controls reuse the corresponding PHP workflows. Pricing is protected and read-only during this checkpoint. The checked-in static demo operates separately. [Workspace architecture and API](WORKSPACE_ARCHITECTURE.md).

## Functional verification

The workspace and identity suites use new socket-only MySQL fixtures. Legacy PHP bootstraps the schema and password hashes. Production Next.js runs on an isolated loopback port with a local TLS mail catcher for identity tests. The workspace suite only changes fixture data and uses synthetic Free, Pro and Ultra entitlements.

| Check | Result |
| --- | --- |
| Workspace authorization | Anonymous GET and POST rejected. Cross-account CSRF and revisions rejected. Owner snapshots remained independent after tampered parameters and concurrent saves. |
| Validation and persistence | Invalid dates, duplicate IDs, excessive steps, oversized UTF-8 fields and a streamed body over 500 KB failed. A pinned version allowed one of two concurrent writers. The losing write returned 409. Empty replacement stayed empty after reload, stored legacy data remained readable, and corrupt JSON was retained. |
| Plan boundaries | All three task and focus limits accepted at the boundary and rejected above it. A change to the stored plan invalidated the prior revision. Optional insights were typed according to server plan. Pricing period/currency controls worked, and plan-changing POST returned 405. |
| Workspace interactions | Created and edited assignments, retained checklist completion when rescheduling, added and toggled steps, marked complete and reopened, used search/filter/sort, verified persistence after reload, followed calendar deep links, used the notification bell and Escape, and opened and dismissed account/logout dialogs. |
| Focus, browser tools and errors | Custom duration worked across non-timer pages, completion recorded once, and signing in as another account loaded its own timer and history. Verified the optional tool adapter against a synthetic browser interface, including saving a step and cleanup on navigation. Forced API delay and failure exercised loading/error states. No unexpected browser console exceptions were found in the suite. |
| Regression | Phase 3 identity suite passed, covering registration, login, logout, OTP and reset, sessions, profile/avatar ownership and legacy hashes. The original jsdom test passed against the checked-in demo. |
| Build and integrity | ESLint, strict TypeScript, development startup, production build and production startup passed. The original tracked files and both Git refs matched the starting commit. |

## Visual comparisons

Chrome Headless Shell captured both runtimes from matching fixture data, fixed Manila time, fallback fonts and 900 px viewport height at 1440, 1024, 768 and 390 px widths. The fresh PHP captures wait for the entrance overlay and scroll lock to finish, so they supplement the earlier screenshots that include loading. The automated comparison counts common-area pixels with at least one channel differing by more than 16 RGB levels and records the full image dimensions separately. The 24 landing and core workspace pairs matched dimensions and reported 0.00–0.02% changed pixels. The four pricing pairs reported 1.50–2.49%. Three pricing pairs matched dimensions. At 390 px the Next.js pricing page was 28 px shorter, reflecting the intentional billing-status copy and unavailable actions. The capture set includes 80 paired images and two controlled Next.js loading/error images.

[Matched workspace screenshots](baselines/README.md#workspace-comparisons) · [Pixel measurements](baselines/workspace/comparison.json)

## Remaining decisions

- The hidden 390 px account toggle and legacy notification and pricing overflow are existing issues. At a 390 px viewport, the expanded notification and pricing views measured 412 px and 399 px wide in both runtimes. Approve a keyboard-accessible mobile account control, a viewport-bounded bell panel and a responsive pricing header as separate usability changes.
- Pricing differences reflect unavailable plan actions during this phase, including disabled buttons and updated status copy. Stripe Checkout, webhook delivery, live plan synchronization and Google OAuth are pending.
- The landing FAQ retains the original demo wording about browser storage, while the authenticated workspace syncs to MySQL. Copy changes require a decision about how the deployed app will present its demo.
- The unowned PHP timer key remains in its original browser context. A user-reviewed migration of in-progress values and the actual hosted demo URLs require separate decisions. The optional browser tools remain off until approved and verified with a supporting browser.
- Screen-reader testing, other browser engines, production database/provider behavior and web-font parity remain unverified. The comparison establishes measured Chromium parity for the covered fixture and settled screens.

Recommended next checkpoint is Stripe billing. Start with owner approval for the plan transition policy, then verify the real test-mode catalog and signed event reconciliation before enabling pricing actions. [Migration tracker](MIGRATION_TRACKER.md).
