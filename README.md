# StudyTrack Manager

StudyTrack Manager is a PHP 8.2+, MySQL/MariaDB, HTML, CSS, and vanilla JavaScript study planner. It includes registration and sign-in, email OTP, Google OAuth, task planning, focus sessions, deadlines, a calendar, and subscription checkout integration.

## Requirements

- PHP 8.2+ with `pdo_mysql`, `curl`, `openssl`, `mbstring`, and fileinfo extensions enabled
- MySQL or MariaDB (XAMPP includes MariaDB)
- Node.js/npm only if you plan to rebuild the CSS or static export

## Run locally on Windows/XAMPP

1. Clone this repository and open its folder in PowerShell.
2. Copy `.env.example` to `.env`, then fill in local settings. The app reads `.env` through `router.php`; `.env` is intentionally excluded from Git.
3. Start MySQL in the XAMPP Control Panel. The configured database user needs permission to create the `studytrack` database and tables. The app creates the database and schema when it first connects.
4. Start the PHP development server from the project root:

   ```powershell
   & 'C:\xampp\php\php.exe' -S 127.0.0.1:8080 -t public router.php
   ```

5. Open <http://127.0.0.1:8080>.

To use the default XAMPP database settings, set `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_NAME=studytrack`, `DB_USER=root`, and your local `DB_PASSWORD` in `.env`.

## Optional service setup

### Google sign-in

Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` in your private `.env`. For the default local URL, add `http://127.0.0.1:8080` as an authorized JavaScript origin and `http://127.0.0.1:8080/google-callback` as an authorized redirect URI in Google Cloud Console. Add each developer's own local callback when they use another host or port.

### Email OTP

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `MAIL_FROM`. For Gmail, use an App Password and keep it in your own `.env`; each teammate should configure their own mail credentials. Local OTP fallback output is written under `data/otp.log`, which Git ignores.

### Stripe subscriptions

Set `APP_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and the four `STRIPE_PRICE_*` variables in `.env`. Use Stripe test-mode credentials for development and configure the webhook endpoint at `/billing/webhook`. Without these values, billing is not active.

## Workspace pages

- `/dashboard` — overview, subscription offer, notifications, and next steps
- `/planner` — create and manage assignments and checklists
- `/focus` — focus timer and saved session history
- `/deadlines` — upcoming, overdue, and completed assignments
- `/calendar` — monthly assignment due-date view
- `/profile` — account details and profile picture
- `/subscription` — plans and billing options

## Sharing this project safely

- Commit `.env.example` so teammates know which settings to configure.
- Do not commit `.env`, real OAuth credentials, Gmail App Passwords, Stripe keys, OTP logs, database files, or PHP session data. These are excluded by `.gitignore`.
- Share actual service credentials through a password manager or the appropriate GitHub environment/repository secrets, not in source files or chat.
- Credentials previously pasted or shown in screenshots should be revoked and replaced before using them again.
- Each teammate should copy `.env.example` to `.env` and provide their own credentials. Never ask Git to force-add `.env`.

## Build commands

The checked-in CSS lets the PHP app run without Node. To rebuild styles, run `npm install` and `npm run build:css`. `npm start` starts the PHP development server when PHP is on PATH.

## Source map

- `router.php` — local `.env` loading and application routes
- `public/index.php`, `src/workspace.php` — shared shell and workspace page markup
- `public/auth.php`, `public/api.php`, `public/db.php`, `public/mailer.php` — accounts, workspace API, database schema, and email
- `public/billing.php`, `public/subscription.php` — Stripe billing integration and plan page
- `public/assets/study.js` — planner, notifications, calendar, focus timer, and page interactions
- `public/assets/*.css` — site, workspace, and component styles
- `scripts/` — static export and optional test/build helpers

## Current limitations

Stripe checkout only works when valid Stripe products, prices, and webhook secrets are configured. The app is a development project; use HTTPS, secure production secrets, and a production-ready deployment/database setup before publishing it for real users.
