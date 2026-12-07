# Database analysis

The PHP runtime uses PDO MySQL with InnoDB and `utf8mb4`. README also documents MariaDB via XAMPP. [Database bootstrap](../../public/db.php) first connects without selecting the database, issues `CREATE DATABASE IF NOT EXISTS`, opens a second connection, issues table DDL and tries three `ALTER TABLE` statements. Those ALTER errors are suppressed. The database creation identifier is filtered, but the configured name is passed separately to the DSN. Verify the actual server/version, SQL mode, time zone, schema and collation under separate read-only authorization.

| Table | Declared shape and constraints | Application access |
| --- | --- | --- |
| `users` | Unsigned INT auto-increment PK. First/last name and education `VARCHAR(80)`, nullable unsigned tinyint age, unique email `VARCHAR(255)`, nullable password hash and unique Google ID `VARCHAR(255)`, verified flag default 0, nullable workspace `LONGTEXT`, required `DATETIME` creation. Bootstrap adds nullable avatar `LONGTEXT`, plan `VARCHAR(20)` default free, nullable unique Stripe customer ID `VARCHAR(255)`. | Auth looks up case-insensitive email or Google subject, inserts accounts and updates verified, Google ID and hash. Shell/profile fetch identity; profile updates name/age/education/avatar for session user. API reads workspace/plan and replaces workspace for session user. Billing reads identity/customer and updates customer/plan. Pricing reads plan and has a local plan-write branch. |
| `otp_codes` | Unsigned BIGINT auto-increment PK, indexed user FK with cascade delete, purpose `VARCHAR(100)`, code hash `VARCHAR(255)`, unsigned epoch expiry, used flag default 0, creation timestamp. | Auth inserts a hashed six-digit code with 600-second expiry and selects latest unused, unexpired code by user and purpose pattern. Verify/reset writes user and used flag in separate statements. |
| `subscriptions` | Unsigned BIGINT auto-increment PK, indexed user FK with cascade delete. Unique Stripe subscription ID, nullable Stripe customer ID, plan/period/status strings, nullable signed INT `current_period_end`, creation/update timestamps. Users can have multiple rows. | Completed Checkout upserts subscription and updates user plan/customer. Subscription update/delete looks up by Stripe subscription ID, updates status and can downgrade the user. `current_period_end` is declared with no observed writer. |

[Auth queries](../../public/auth.php#L4), [workspace queries](../../public/api.php#L18), [billing writes](../../public/billing.php#L7), [profile operations](../../router.php#L13), [pricing update](../../public/subscription.php#L6).

## Storage and migration implications

- Keep MySQL/MariaDB and the existing records and identifiers. The initial Next.js data layer should use prepared statements, a bounded connection pool, explicit transactions and least-privilege credentials. Remove request-time DDL from the Next.js path. Share the existing schema during a reversible cutover.
- `users.workspace` is a serialized document with `tasks` and `sessions`. A task holds ID, title, subject, type, due date, priority, notes and steps; a step holds ID, title, minutes, date and done; a session holds ID, minutes and date. The API reindexes arrays and keeps accepted nested fields. No independent task, step, reminder or focus tables exist. Keep date-only values, stable IDs, order, notes, unknown existing fields and completed states. Keep missing workspace distinct from an intentionally empty one. Inventory invalid JSON and historical shapes before enabling strict writes. Never replace unreadable data with starter data.
- Current workspace save replaces the whole snapshot. Session-local client locking leaves concurrent clients vulnerable to lost updates. Propose a server-issued content version on GET and a conditional save using a transaction or compare-and-swap against the loaded snapshot; introduce it additively and establish behavior for legacy writers before enforcing it.
- Preserve password hashes, Google subjects, verification status and Stripe identifiers. Verify actual PHP hash formats and prefix compatibility in a fixture (bcrypt `$2y$` is a candidate, not a confirmed live format). Handle nullable passwords for Google-created records, age 0 defaults, Unicode, SQL-mode differences in PHP's `date('c')` values and very large BIGINT values without lossy JS number conversion. Keep existing avatar data URIs readable.
- The PHP session files, OTP log and browser storage are separate from the relational backup. Prefer a planned sign-in and fresh OTP challenge for in-flight auth on cutover. Keep demo data and active timers available on their original origin or offer an explicitly authorized, user-reviewed transfer. Keep imported demo data separate from account state until confirmed by the user.
- Verify with a protected staging restore. Compare tables, column/index/FK shapes, row counts, aggregate plan/status buckets, null/empty workspace counts, credential-format counts, and digests of approved rows or JSON with access controls. Exercise backups, restoration and rollback with synthetic or authorized data. Inventory orphan/inconsistent provider links before changing entitlement logic. No live schema, contents or record counts were inspected.

## Phase 3 implementation

The Next.js pool uses mysql2 prepared statements with string representation for BIGINT values and date/time fields, UTC connection conventions, a bounded queue and transaction-scoped connections. The current account path reads legacy integer user IDs and writes UTC creation timestamps. Its account/profile writes leave workspace, Stripe customer ID, plan, Google subject and subscription rows untouched. There is no runtime DDL.

The two additive auth tables were applied exclusively to a fresh MySQL 8.4.11 fixture bootstrapped by the original PHP. Existing OTP rows are retained for the legacy runtime. Next.js stores its session-bound keyed digests separately. Confirm the deployed engine, grants, FK column type, collation, timestamp handling, and historical hash formats with approved read-only evidence before rollout. MariaDB and remote DB TLS behavior remain unverified. [Proposed SQL](../../apps/studytrack-next/sql/identity.sql) · [Identity verification](IDENTITY_VERIFICATION.md).

## Phase 5 additive billing schema

| Table | Role |
| --- | --- |
| `studytrack_billing_checkout` | Durable per-user Checkout reservation for idempotent creation, resumption and expiry. |
| `studytrack_billing_events` | Durable per-event receipt and processing outcome, including failures and association conflicts. |
| `studytrack_billing_checks` | Per-subscription, customer-bound test-mode plan proof with an eligibility deadline. |

Reconciliation reuses the existing `subscriptions` and `users` records. It synchronizes owned subscription fields and the plan cache as one transaction, preserving provider identifiers and workspace data. The schema was applied only to disposable fixtures. Retain these tables through rollback until provider events and stored entitlements reconcile. [SQL](../../apps/studytrack-next/sql/billing.sql) · [Compatibility and rollback](BILLING_ARCHITECTURE.md#data-and-deployment).

## Phase 6 Google and persistent development data

The additive studytrack_google_attempts table holds hashed state and browser tokens, nonce, PKCE verifier and an indexed expiry. Valid callback consumption deletes the attempt transactionally. Google account association uses the existing unique users.google_id and retains account IDs, passwords and workspaces. The persistent development fixture uses a separate private MySQL data directory. [SQL](../../apps/studytrack-next/sql/google.sql) · [Local fixture](LOCAL_DEVELOPMENT.md).
