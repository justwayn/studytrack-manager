# StudyTrack Manager

StudyTrack Manager (STM) helps students turn assignments into dated study steps, see upcoming work, and record focused study time. The current web app is an isolated Next.js migration alongside the original PHP app and a checked-in static demo. See [Product](PRODUCT.md) and [Features](docs/FEATURES.md) for scope and rules.

## Current app

Next.js 16 App Router, React 19, TypeScript, MySQL via `mysql2`, Tailwind CSS and scoped CSS, with Radix, Animate UI and Lucide. Nodemailer supports email OTP, Google supports OAuth sign-in, and Stripe supports optional paid checkout. See the [app manifest](apps/studytrack-next/package.json) for exact declarations.

### Local setup

1. Install Node 24 compatible with the app's `^24.14.1` engine, npm, a MySQL 8.4 server binary, and PHP CLI with PDO MySQL for fixture initialization.
2. From the root, install the isolated app's dependencies and start its local launcher.

   ```sh
   npm --prefix apps/studytrack-next ci
   npm run dev:next
   ```

3. Open `http://127.0.0.1:3000/auth`. The launcher creates a private socket-only MySQL fixture, a synthetic account, and a local mail catcher. Read the fixture credential file privately as described in the [local development guide](docs/migration/LOCAL_DEVELOPMENT.md).

Use [the Next.js environment template](apps/studytrack-next/.env.example) and [environment reference](docs/migration/ENVIRONMENT_REFERENCE.md) for direct or approved hosted configuration. Set the exact browser origin for `APP_URL`, configure database and identity settings privately, and enable provider groups only as needed. The local launcher supplies fixture settings. Keep credentials, OTPs, databases, and local mail out of Git. See [provider setup](docs/migration/EXTERNAL_INTEGRATIONS.md) and [testing](docs/TESTING.md).

### Repository layout

| Location | Role |
| --- | --- |
| [apps/studytrack-next](apps/studytrack-next/) | App Router pages and API, shared UI, domain rules, server code, SQL, and fixtures |
| [docs](docs/) | Living architecture, product operations, verification, and change history |
| [docs/migration](docs/migration/) | Migration checkpoints, parity baselines, and deployment preparation |
| [router.php](router.php), [public](public/), [src](src/) | Original routed PHP app |
| [dist](dist/) | Separate checked-in browser-local demo |

### Legacy development

The routed PHP app uses PHP 8.2+ with PDO MySQL, cURL, OpenSSL, mbstring, and fileinfo, plus MySQL or MariaDB. Configure a private root `.env` from [the legacy template](.env.example). Use a disposable database because the legacy bootstrap creates schema. Run `npm start` with PHP on PATH or `php -S 127.0.0.1:8080 -t public router.php`. On XAMPP, use its PHP executable with the same arguments. The legacy `npm run build:css` regenerates PHP CSS, and root `npm run build` also exports the static demo. See the [legacy audit](docs/migration/CODEBASE_AUDIT.md) for distinctions between the two.

## Documentation

- [Agent instructions](AGENTS.md) · [Product](PRODUCT.md) · [Design](DESIGN.md)
- [Architecture](docs/ARCHITECTURE.md) · [Features and business rules](docs/FEATURES.md) · [Components](docs/COMPONENTS.md)
- [Roadmap and verification status](docs/ROADMAP.md) · [Decisions](docs/DECISIONS.md) · [Changelog](docs/CHANGELOG.md)
- [Performance](docs/PERFORMANCE.md) · [Testing](docs/TESTING.md) · [Deployment preparation](docs/migration/DEPLOYMENT_PLAN.md)
