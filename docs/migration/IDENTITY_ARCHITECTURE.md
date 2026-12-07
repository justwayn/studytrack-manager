# Identity architecture decision

Phase 3 selects opaque, database-backed sessions with the application's existing MySQL/MariaDB deployment. Two additive Next.js tables are proposed. Applying them to any shared or production database requires explicit approval. Phase 3 applies them only to a new isolated fixture.

| Option | Assessment |
| --- | --- |
| PHP file sessions | PHP uses a named cookie and local session files. Reading those files across runtimes would couple the deployment to file formats, host placement and inconsistent legacy expiry. |
| Self-contained signed or encrypted cookies | Easy to distribute between instances. Immediate logout, password-reset revocation and OTP replay prevention still need shared state. |
| Database-backed opaque sessions | Every instance can validate, expire or revoke the same token. InnoDB transactions make challenge consumption and credential updates atomic. Uses the existing database provider and avoids a separate session service. |

Use a 256-bit random bearer token in an HttpOnly, SameSite=Lax host-only cookie. Store only its SHA-256 digest in the database. Use distinct authentication and pending-flow cookies, with the `__Host-` prefix and Secure on HTTPS. Only loopback development supports HTTP. Authentication expires after 30 days and pending flows after 30 minutes. Verification and sign-in issue fresh tokens. Logout revokes current tokens and expires both cookies. Password reset revokes all Next.js login sessions and pending challenges for the account. Treat existing PHP sessions and OTPs as ending at cutover. Ask users to sign in again or request a fresh code using their existing account and password.

The new tables store credential state, per-flow keyed OTP digests, and shared rate-limit counters. They leave the existing user, subscription and legacy OTP definitions intact. Keep existing account IDs and bcrypt hashes, verify compatibility in both directions for rollback, and audit real hash formats through a separately authorized review. Google now uses a separate additive attempt table and the existing session and account model. [Google ownership rules](EXTERNAL_INTEGRATIONS.md#google-oauth).

Use an approved HTTPS application origin for every browser mutation. Resolve account access from the verified session, including reads from media handlers. Use MySQL TLS with certificate and identity verification for remote connections, or a private local socket. Runtime credentials need only the specific reads and writes exercised by the auth layer. The application executes no DDL. Establish expiry cleanup and auth rate monitoring before shared deployment.

## Operational handoff

Apply the additive SQL to a staging restore first. Verify account column privileges, the foreign key to `users.id`, and the runtime's connection and certificate settings. Schedule bounded deletion of expired rows using each table's expiry index. Keep the auth key outside the database, consistent across instances and inaccessible to browser code. Key changes invalidate pending OTP digests and reset rate-limit buckets. Session bearer tokens use independent SHA-256 digests and can be revoked explicitly.

The application applies fixed-window shared sign-in and delivery limits with per-address keys and a global auth budget. OTP attempts are also bounded within each flow. Configure production ingress controls against high-volume requests without trusting unsanitized forwarded headers in the app.

At cutover, direct account writes to one runtime and route the static demo separately. Expire PHP access to authenticated routes and direct handlers before accepting Next.js password changes. PHP and Next.js do not share revocation state. Do not re-enable stale PHP sessions when rolling back. New and changed passwords remain readable by PHP through compatible bcrypt hashes. In-flight PHP verification and reset challenges require a fresh request. Schedule the cutover only after the Google-specific account path has an accepted reconciliation plan.
