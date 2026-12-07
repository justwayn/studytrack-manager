# Proposed system architecture

Use the Next.js App Router on a supported Node.js LTS release, strict TypeScript and version-matched React. Keep the legacy source in place and put the new project under `apps/studytrack-next/` after approval. This isolates its public asset directory from PHP executables under the legacy `public/` and gives both applications independent build and rollback paths. [App Router](https://nextjs.org/docs/app), [supported Node releases](https://nodejs.org/en/about/previous-releases).

The Phase 2 foundation now occupies that directory. Its implemented file tree and verification are recorded separately from the future route and service layout below. [Foundation verification](BASELINE_VERIFICATION.md).

## Request and trust boundaries

- Use Server Components by default for landing, layouts, identity, billing summaries and page shells. Render private views dynamically with per-request authorization, minimal data projections and private/no-store response policy. Only public assets and public content are candidates for shared caches. [Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components).
- Use Client Components for the registration stages, profile preview if supported by baseline, menus/dialogs, planner controls, calendar navigation, clock and browser storage, pricing toggle and browser tools. Derive dashboard metrics and planning rules from shared typed functions. Use current browser-local date rules consistently and prevent server/client timezone mismatches.
- Keep `GET/POST /api` for workspace compatibility and route handlers for OAuth callback and Stripe. Use Server Actions for first-party auth/profile/logout and plan forms when they fit. An `/auth` page and a handler cannot own the same route segment, so legacy form posts requiring compatibility can use a dedicated internal handler path selected by an explicit same-origin rewrite after usage verification. In every entry point verify session and authorization inside the service invocation; workspace layout redirects are only an additional page guard. [Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers).
- Use schema-driven validation with strict forms, JSON and environment boundaries, stable typed errors and safe user-facing messages. Limit actual request bytes, verify origin and CSRF on browser writes, and match file MIME/type and size before storing avatars. Pass React text and controlled URLs to views. Never expose database rows, secrets, hashes or billing metadata through client props.
- Phase 3 uses opaque cookie tokens with an additive MySQL session and challenge store. Account IDs, hashes and provider data remain behind server-side queries. Scope each challenge to its purpose and flow token, rotate sessions at sign-in and verification, and revoke them after password reset or logout. The shared schema application and expiry cleanup require separate rollout approval. [Identity architecture](IDENTITY_ARCHITECTURE.md).
- The implemented workspace service keeps MySQL snapshots and existing IDs. It serializes writes against content and plan revisions, checks current plan limits, and uses null-conditional initialization and stable focus session IDs. Keep the static origin separate. Decisions about transfer of the unowned PHP timer key and editing over-quota accounts remain open. [Workspace architecture](WORKSPACE_ARCHITECTURE.md).
- The billing service validates raw webhook bytes before parsing, verifies the event environment, correlates owner/customer and catalog, and applies current subscription state in a transaction. The isolated implementation uses the existing unique subscription ID with additive checkout reservations, event receipts and expiring payment evidence. Shared schema installation is separately gated. Preserve provider identity and existing contracts. [Stripe webhook guidance](https://docs.stripe.com/webhooks).

## Target layout

```text
apps/studytrack-next/
  app/
    layout.tsx
    page.tsx
    not-found.tsx
    auth/
      page.tsx                  # Keeps action query conventions
      actions.ts
    google-callback/route.ts
    logout/route.ts            # POST only
    welcome/page.tsx
    profile/
      page.tsx
      actions.ts
    subscription/
      page.tsx
      actions.ts
    billing/
      checkout/route.ts
      success/page.tsx
      cancel/route.ts
      webhook/route.ts
    api/route.ts               # Legacy workspace contract
    (workspace)/
      layout.tsx
      loading.tsx
      error.tsx
      dashboard/page.tsx
      planner/page.tsx
      focus/page.tsx
      deadlines/page.tsx
      calendar/page.tsx
  components/
    landing/
    auth/
    workspace/
    billing/
    shared/
  domain/
    study/
    validation/
  server/
    config/
    db/
    repositories/
    auth/
    workspace/
    billing/
    mail/
  styles/
  public/assets/                # Reviewed visual assets only
  tests/
    unit/
    integration/
    browser/
```

## Design decisions pending verification

Hosting needs a persistent Node runtime, DB/SMTP access, approval to provision the identity tables and HTTPS webhooks. Keep the static demo available on its existing origin where possible. Decide with the owner whether any demo import, URL compatibility shim, paid cancellation/portal workflow or alternative provider is needed. Build staging against an existing-shape clone, then review whether new data services or schema extensions are needed in distinct proposals. [Deployment plan](DEPLOYMENT_PLAN.md).

## Phase 5 billing

The Stripe SDK runs on the server. The distinct Checkout, cancellation, reconciliation, success and webhook entry points share a single ownership and catalog policy. Workspace reads and writes resolve plan limits from current verified evidence, with writes serialized on the same account row as billing updates. [Billing architecture](BILLING_ARCHITECTURE.md).

## Phase 6 external identity

Google authorization uses a short-lived browser-bound database attempt and the existing account session service. Local development uses a persistent private socket database. Automated acceptance uses separate disposable databases and local provider transports. [Integration architecture and setup](EXTERNAL_INTEGRATIONS.md).
