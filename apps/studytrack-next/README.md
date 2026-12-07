# StudyTrack Manager Next.js

Use Node 24.14.1 or a compatible Node 24 update and npm. Within this directory:

```sh
npm ci
npm run lint
npm run typecheck
npm run build:local
npm run dev:local
```

Use `build:local` for a production build without deployment settings. Plain `npm run build` validates the supplied environment. It rejects a legacy PHP configuration with a blank database password. See the [local build guide](../../docs/migration/LOCAL_DEVELOPMENT.md#production-build-for-local-verification).

The local development and production-start commands bind to loopback. With integration settings empty, the app shell is available and identity routes cannot sign users in. For an approved disposable database, set the optional groups shown in `.env.example`, use a 32-byte random secret encoded as 64 hex characters, and set `APP_URL` to the browser's exact origin. Run the proposed [identity SQL](sql/identity.sql) only against that fixture or a separately authorized target with the legacy `users` table. Configure SMTP to exercise registration, email verification and reset. Host-level HTTPS, operational cleanup and real provider validation are deployment gates.

The PHP application and checked-in browser-local demo retain their original entry points. This app exposes the protected dashboard, planner, focus, deadlines, calendar, pricing and account workflows. Checkout and subscription reconciliation are available with a configured Stripe sandbox. Google sign-in is available with a valid development OAuth client. Run the root Next.js commands using the [local development guide](../../docs/migration/LOCAL_DEVELOPMENT.md) and [provider setup](../../docs/migration/EXTERNAL_INTEGRATIONS.md).

## shadcn/ui

The component sources live in `ui/` and are available through imports such as `@/ui/button`. The registry and aliases are configured in `components.json`. Run `npm exec -- shadcn add <component>` from this directory to add another component.

When adopting the components, import `@/styles/shadcn.css` in the layout that introduces them. If the consuming routes use their own Tailwind utilities, include their source paths in the stylesheet’s `@source` declarations as needed. Wrap the relevant subtree in `TooltipProvider` for tooltips and mount a `Toaster` for Sonner notifications. The stylesheet uses the existing dark palette and omits Tailwind Preflight.

## Identity fixture

`npm run test:identity` launches its own temporary MySQL instance with networking disabled, creates a disposable schema from the PHP bootstrap, then starts a TLS SMTP catcher, production Next server and Chromium. It removes its instance after execution. The launcher discovers the installed PHP and MySQL binaries automatically. See the [local development guide](../../docs/migration/LOCAL_DEVELOPMENT.md) for prerequisites, then run:

```sh
npm run build:local
npm run test:identity
```

Optionally set `STUDYTRACK_TEST_SCREENSHOTS` to a destination for the desktop and mobile identity captures. The test requires OpenSSL and makes no requests to live providers. [Architecture](../../docs/migration/IDENTITY_ARCHITECTURE.md) · [Verification](../../docs/migration/IDENTITY_VERIFICATION.md)

## Workspace fixture

Run `npm run test:workspace` after building. Use `STUDYTRACK_TEST_SCREENSHOTS` to run the matched PHP and Next.js capture and pixel analysis. Leave it unset for the functional tests only. [Workspace API and architecture](../../docs/migration/WORKSPACE_ARCHITECTURE.md) · [Verification](../../docs/migration/WORKSPACE_VERIFICATION.md)

## Billing fixture

Run `npm run test:billing` after building. This suite applies [additive billing SQL](sql/billing.sql) in a disposable schema and uses a local Stripe transport fixture. Set `STUDYTRACK_TEST_SCREENSHOTS` to capture pricing and return screens. For real sandbox use, configure matching test keys and Price IDs in the documented environment group. [Architecture](../../docs/migration/BILLING_ARCHITECTURE.md) · [Verification](../../docs/migration/BILLING_VERIFICATION.md)
