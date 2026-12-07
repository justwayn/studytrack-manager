# Local Next.js development

The root `npm start` and `npm run build` still use the original PHP application and static exporter. The `*:next` commands target `apps/studytrack-next/`.

## One-time setup

Install Node 24 (at least 24.14.1) and a permanent MySQL 8.4 server binary. Install PHP CLI with PDO MySQL for initial fixture creation and automated tests. On this Mac, both are installed under `~/Library/Application Support/StudyTrackManager/`, with MySQL 8.4.11 in `mysql-8.4` and PHP 8.4.1 in `php-8.4`. Open a new terminal in the repository and run:

```sh
npm --prefix apps/studytrack-next ci
npm run dev:next
```

On another Mac, one installation option is `brew install mysql@8.4 php@8.4`. The launchers start the MySQL processes they need, so there is no Homebrew service to start. Development and automated tests share tool discovery. It checks the per-user directories above, `~/.local/share/StudyTrackManager`, Homebrew's versioned paths, and system locations including `PATH`. The resolver checks that the binaries run and that PHP has PDO MySQL. [MySQL Homebrew formula](https://formulae.brew.sh/formula/mysql%408.4) · [PHP Homebrew formula](https://formulae.brew.sh/formula/php%408.4).

The default commands require no tool-path exports. For a custom permanent installation, set `STUDYTRACK_DEV_MYSQL_BASEDIR` or `STUDYTRACK_TEST_MYSQL_BASEDIR` to the directory containing `bin/mysqld`, and `STUDYTRACK_DEV_PHP` or `STUDYTRACK_TEST_PHP` to the PHP executable. An explicit permanent override takes priority. If an inherited override points into temporary storage, the resolver reports that it ignored the override and searches for a permanent installation. Remove obsolete exports from shell startup files if present. A fixture that is already using a temporary MySQL process can be stopped with `npm run db:next:stop` before restarting.

The launcher starts its own MySQL process under your user account with TCP and the X Plugin disabled. It uses the private Unix socket and data directory under `apps/studytrack-next/.studytrack-dev/`. The installed binary and development data live in separate locations. Avoid changing the data directory when relocating the binary. Existing fixtures start with automatic MySQL upgrades disabled. Use the same tested version for an existing fixture, and plan any MySQL upgrade separately.

`db:next:init` initializes and stops the development database. It creates a synthetic verified Free account using a PHP-compatible password hash and applies the additive identity, billing and Google schemas. Running `dev:next` directly does the same setup on first start. Later starts use the existing database, account, application key and workspace data. Open [the localhost sign-in page](http://127.0.0.1:3000/auth) and use the account in the private, Git-ignored `apps/studytrack-next/.studytrack-dev/account.json` file. Keep its contents out of logs and chat.

The standard launcher uses a private local TLS mail catcher. Register at `http://127.0.0.1:3000/auth?action=register` with a development address. Read the current OTP from your own terminal using `npm run mail:next -- new-student@example.invalid`, replacing the example with the address entered in the form. Enter the code in the browser. Use the same command after requesting a password reset or resend. For a different development port, pass it as the second argument. The command displays the code only on request through a private Unix socket. Messages stay in memory and expire after ten minutes. The default inbox sends no mail to an external address.

Opening `http://localhost:3000` redirects to the canonical `127.0.0.1` origin before loading the sign-in form. Use the redirected address when retrying a form opened before this change. Session cookies are scoped to the canonical host and browser writes still require its exact Origin.

Choose another port with `npm run dev:next -- --port 8080`. The launcher enables Google when all three Google environment variables are set and the callback exactly matches the current canonical origin. With `--google`, incomplete or mismatched configuration fails at startup with the required callback. An intentionally approved external SMTP configuration uses `--smtp` instead of the private inbox. The launcher always supplies its own loopback origin, private socket, database identity and auth key. [Google and SMTP setup](EXTERNAL_INTEGRATIONS.md).

Stop the dev server with Ctrl-C. The launcher stops Next.js and allows its MySQL process to shut down cleanly. `npm run db:next:stop` is available from a second terminal. It verifies the fixture's socket, data directory and disabled TCP before sending MySQL a shutdown request and waiting for the socket to close. It leaves existing records on disk.

On startup, check the selected MySQL version and binary path in the terminal. If the server fails to start, inspect the reported socket error and the private `apps/studytrack-next/.studytrack-dev/mysql.log` file. A missing runtime, an incompatible server version, and a previously initialized data directory require different fixes. Preserve the fixture and its credential files while diagnosing startup errors. Use a shorter checkout path if the OS rejects the Unix socket path.

## Production build for local verification

Run `npm --prefix apps/studytrack-next run build:local` from the repository root. It runs the production Next.js build with integrations blanked by the existing fixture wrapper. A plain app-level `npm run build` loads deployment settings and validates a populated environment. A legacy local PHP configuration with blank `DB_PASSWORD` does not satisfy the Next.js database and identity contract. Keep it separate from Next.js runtime settings. The developer launcher supplies a generated password for its private socket fixture. Use plain `npm run build` with complete approved settings for a configured deployment.

## Repeatable verification

The automated suite uses the same installed binaries as development. Each suite creates its own temporary data directory, database and private socket with MySQL networking disabled. It verifies the data directory and socket before seeding, supplies isolated provider settings in place of the private `.env` values and removes the disposable fixture on completion. The persistent development database is separate. Install OpenSSL or LibreSSL and the Playwright Chromium headless shell.

```sh
npm --prefix apps/studytrack-next exec -- playwright-core install --only-shell chromium
npm run test:next
npm --prefix apps/studytrack-next run lint
npm --prefix apps/studytrack-next run typecheck
```

`test:next` builds the production app and runs identity, Google, workspace and billing against fresh databases. Test output identifies the detected PHP and MySQL versions and paths. If discovery fails, check that the reported executable exists, runs on your architecture, and provides the expected version or extension. `build:local` and type generation use integration-empty settings. To run the production binary outside these fixtures, supply a complete approved runtime environment. [Environment reference](ENVIRONMENT_REFERENCE.md).

## Vercel and hosted MySQL

Vercel would run the Next.js Node.js application and connect to a separately hosted MySQL service. The local launcher, binaries and Unix socket are development-only. Configure the hosted database through `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` and `DB_PASSWORD`, and leave `DB_SOCKET_PATH` unset there. The existing `mysql2` pool supports TCP with TLS and hostname verification for remote hosts. In staging, verify that the provider's TLS certificate chain is trusted, its network rules allow Vercel to connect, and its MySQL version, schema and transaction support are compatible with the app. The runtime account should have only the required data privileges. [Environment reference](ENVIRONMENT_REFERENCE.md) · [Deployment prerequisites](DEPLOYMENT_PLAN.md).

The pool is scoped to a Node.js instance, so concurrent Vercel instances can each open connections. Place the function region close to the hosted database and test the provider's connection budget under concurrent requests. Evaluate Fluid Compute idle-connection management if needed during the separately approved deployment work. No Vercel or hosted MySQL configuration was changed for this local fix. [Vercel function regions](https://vercel.com/docs/functions/configuring-functions/region) · [Vercel connection pooling](https://vercel.com/kb/guide/connection-pooling-with-functions).
