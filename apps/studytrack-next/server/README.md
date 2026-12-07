# Server boundaries

Next.js validates settings during startup. Runtime credentials stay in `config/runtime.ts` and server-only modules. The Node process creates its MySQL pool when a request needs the database. The application issues prepared statements and no DDL.

| Module | Ownership |
| --- | --- |
| `db/pool.ts` | Bounded MySQL pool, parameter bindings and transaction lifecycle. Remote database connections require TLS and certificate/hostname verification. |
| `repositories/accounts.ts` | Credential lookup and creation keyed to legacy account records. |
| `auth/` | PHP bcrypt compatibility, verified-session checks, token rotation and revocation, rate limits, atomic OTP consumption and owner-scoped profile/avatars. |
| `workspace/store.ts` | Account-bound workspace reads and version-checked snapshot writes, server-side plan quotas and insights. |
| `mail/otp.ts` | Redacted SMTP transport with TLS, delivery after response and recoverable resend. |
| `config/env.ts` | Explicit configuration parsing. Includes a Stripe sandbox group with server-only validation. |

The `billing/` modules implement Checkout reservations, signed webhook receipts and reconciliation into expiring workspace entitlements. [Billing architecture](../../../docs/migration/BILLING_ARCHITECTURE.md). Read the [identity decision](../../../docs/migration/IDENTITY_ARCHITECTURE.md) and [verification results](../../../docs/migration/IDENTITY_VERIFICATION.md).
