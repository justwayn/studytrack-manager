# Phase 2 baseline and foundation verification

Verified on December 6, 2026 on `migration/nextjs` at `a48b04e88839bb04039bf01422cf510024b1a225`. The owner's Phase 2 brief corresponds to roadmap phase 1. It covers baseline verification and the isolated Next.js project.

## Test environments

- The host is macOS arm64 with Node 24.14.1, npm 11.11.0, and Python 3.9.6. PHP and MySQL were unavailable on PATH. Docker Desktop reported startup but its daemon socket remained unavailable.
- The routed legacy baseline used a temporary copy of the tracked source with portable PHP 8.4.1 and an official, checksum-matched MySQL 8.4.11 archive. The PHP runtime met the legacy PHP 8.2+ requirement and had PDO MySQL, cURL, OpenSSL, mbstring, fileinfo and sessions. Nine PHP files passed syntax checks. MySQL used a disposable schema and a private Unix socket with network listeners disabled. PHP used a clean environment and loopback HTTP. The test data and sessions belonged solely to the fixture.
- The static baseline served the current checked-in `dist/` over a separate loopback run. No export was regenerated. The legacy jsdom runner used Node 24.16.0 and a copy of the original npm lockfile in temporary storage.
- Playwright Headless Chromium 159.0.8154.6 captured the baselines at 1440, 1024, 768 and 390 CSS pixels with a 900 px viewport height, device scale 1 and a fixed Manila date. Browser requests outside loopback were blocked, including Google Fonts, so screenshots use the CSS fallbacks. Vivaldi stalled in the initial headless attempt. Use the Chromium run as evidence. [Screenshot index](baselines/README.md).

## Baseline differences and proposed resolutions

| Surface | Routed PHP baseline | Checked-in static baseline | Resolution before porting |
| --- | --- | --- | --- |
| Entry and persistence | Landing is public. Workspace routes require an authenticated file session and save account state to MySQL through `/api`. | Landing, dashboard and planner are public. Assignments and focus state are browser-local. Static workspace and timer use existing origin-scoped storage keys. | Use PHP behavior for authenticated routes. Preserve the checked-in demo and its original storage origin until the owner approves its destination. Keep account sync and demo data separate. |
| Workspace navigation | Five dedicated workspace pages plus profile and subscription. Dashboard includes bell, calendar and custom duration. Account toggle is hidden at 390 px, even though notifications remain visible. | Dashboard and planner only. Focus and upcoming deadlines are dashboard anchors and there is no calendar, account menu or subscription UI. | Use the PHP route and component inventory for account parity. Review access to account actions and horizontal overflow on small screens with the owner before changing the responsive behavior. |
| Auth and status UI | Registration stages, password rules, verify/reset forms, welcome, profile, pricing controls and billing success. Pricing toggles change display, while the forms omit billing period. Legacy success can render without provider confirmation. | The export has neither authenticated screens nor paid plans. The demo dialog opens the browser-local planner. | Keep PHP auth and plan journeys. Bind selected period to Stripe pricing, display verified status, and specify the subscription transition policy before billing implementation. |
| Loading and feedback | Workspace shows loading text during API reads, planner feedback on invalid updates, API failure banner, and profile upload errors. Current source includes a loader script, page CSS overrides and reveal effects. | Workspace initializes from local storage, shows empty search and storage errors, and retains the older landing reveal/menu scripts. | Preserve user-visible loading and error semantics for each runtime. Keep legacy motion rules as a reference and test reduced motion before porting loader timing. |
| Copy and capability | Plan API counts total saved assignments. The marketing copy still describes demo-local persistence. Optional browser tool hooks are source-confirmed. | Static FAQ describes browser-local behavior and the checked-in asset set reflects an older workspace. | Keep implemented limits and labels traceable in the parity matrix. Resolve conflicting copy and browser-tool privacy policy with the owner. |

The [UI/UX inventory](UI_UX_INVENTORY.md) describes design, navigation, states and source-level animations. The [parity matrix](FEATURE_PARITY_MATRIX.md) captures the proposed targets and acceptance checks.

## Foundation

The only application page is a minimal Server Component shell using the original brand assets and welcome styling. Tailwind compiles utilities from the isolated app using the inherited color extensions. The legacy CSS/artwork is copied verbatim and the original cascade assets are available for later parity work. No legacy scripts or PHP executables are served by the Next application.

| Direct dependencies | Installed versions and purpose |
| --- | --- |
| Next.js, React and React DOM | 16.5.0, 19.3.1 and 19.3.1 for App Router, server rendering and future client interactivity. [Next.js setup](https://nextjs.org/docs/app/getting-started/installation). |
| Zod | 4.6.7 for validating the optional server-side DB, Google, SMTP and Stripe groups during Next.js configuration. Inputs are explicit and errors report field names. [Zod](https://zod.dev/). |
| Tailwind and PostCSS adapter | Both 4.3.3 to maintain the legacy Tailwind version and build CSS for TSX sources. |
| TypeScript and types | TypeScript 5.9.3, Node types 24.19.4, React types 19.3.3, React DOM types 19.3.0. Strict TypeScript and generated route types. |
| ESLint and Next config | 9.39.5 with eslint-config-next 16.5.0. ESLint 10 lint execution worked but npm reported unsupported peer ranges for the Next config's import, React and accessibility plugins. Kept the peer-compatible v9 release, which npm marks deprecated. Recheck ESLint 10 when the peer ranges support it. |

The environment template has empty placeholders and every configured integration group validates as a unit. Stripe also requires `APP_URL`. The foundation has no provider clients and opens no database or provider connections. Production HTTPS enforcement and provider-specific credential checks belong to the deployment and integration checkpoints.

```text
apps/studytrack-next/
  app/
    layout.tsx
    page.tsx
  components/shared/brand.tsx
  server/
    README.md
    config/env.ts
  styles/tailwind.css
  public/assets/             # legacy CSS, logo and favicon
  .env.example
  .gitignore
  eslint.config.mjs
  next.config.ts
  package.json
  package-lock.json
  postcss.config.mjs
  tailwind.config.cjs
  tsconfig.json
  README.md
```

## Verification results

| Check | Result |
| --- | --- |
| Original `scripts/test_ui.cjs` on static HTML | Pass with isolated Node 24.16.0 and the legacy lockfile. It evaluates current public scripts over the static HTML. The separate Chromium run verified the checked-in static scripts. |
| Original `scripts/test_ui.cjs` on routed PHP | Fails on the unauthenticated redirect to the login markup. Its planner test expects a task form and does not sign in. |
| Original `scripts/test_api.py` on routed PHP | Reaches the PHP server, then fails at anonymous `GET /api` with HTTP 401. The test requires a login fixture. |
| Static browser | Pass for the three exported routes at all four widths. Verified sample dialog, mobile menu, creating an assignment, text rendering, toggling/saving completion, reload, empty search, timer pause and reload state and a storage parse error. |
| Routed PHP browser and API fixture | Pass for 15 pages at each of four widths. Verified fixture registration, OTP verification/reset via isolated development fallback, successful and failed sign-in, navigation, calendar month controls, pricing display, disabled checkout/Google, accepted PNG and rejected SVG upload, and workspace save/read-back. Anonymous reads and invalid CSRF/date writes returned the expected errors. |
| Deferred verification | Production schema and data, MariaDB runtime, real Google/SMTP/Stripe activity, hosted origin/storage behavior, Firefox and WebKit, actual web-font render and optional browser tool behavior remain unverified. |
| Next npm install | Pass for `npm ci` with the app lockfile and strict engine/peer checks. |
| Next type check and ESLint | Pass for `npm run typecheck` and `npm run lint`. |
| Next development and production | `npm run dev` and `npm start` served the shell, CSS and logo on loopback. The production build prerendered the shell and default not-found route. Both PHP and environment file requests returned 404. A production Chromium check confirmed the original logo, legacy color variables and compiled Tailwind utilities. |
| Environment startup | Production accepted omitted groups and complete synthetic groups. Invalid application URL, partial DB group and port 65536 failed startup with field names and no submitted values. The first implementation validated only in instrumentation, where Next printed Ready before reporting the error. Validation now runs in Next configuration. |
| Git and build isolation | Git reported `migration/nextjs`, with local `main` at the original commit. No existing tracked paths changed. Local env files, dependency folders and Next build/type output are ignored, and the example env is visible to Git. |

The next implementation phase is data and identity. Before starting it, confirm the owner-approved session store and sign-in transition, build a sanitized legacy hash and record corpus, and convert the existing API harness to authenticated fixtures. Keep the layout, workspace and billing port behind their own acceptance gates. [Migration tracker](MIGRATION_TRACKER.md).
