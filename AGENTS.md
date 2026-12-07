# StudyTrackManager repository instructions

The approved `migration/nextjs` checkpoint covers the Phase 7 security, parity, code quality, performance and accessibility audit of the isolated Next.js app under `apps/studytrack-next/`. Shared schema changes, live billing and deployment require separate approval. Follow the phase order in [the migration plan](docs/migration/MIGRATION_PLAN.md) and record evidence in [the tracker](docs/migration/MIGRATION_TRACKER.md).

- Work on `migration/nextjs`. Check Git status before editing and preserve existing changes. Keep `main` and the legacy PHP application intact. Commit or push only with explicit authorization.
- The baseline for the authenticated application is `router.php`, the PHP handlers and templates, and `public/assets/`. The checked-in `dist/` is a separate browser-local demo. Verify both before deciding parity.
- Keep foundation dependencies and configuration inside the isolated app. Preserve the original application files, records, deployment configuration and checked-in static demo. Apply identity, billing and Google SQL only in an isolated fixture unless the owner explicitly approves a shared target.
- Avoid running PHP routes against unknown database settings. The database bootstrap executes DDL and some scripts write data, artifacts or provider state. Use verified, disposable fixtures for authorized runtime work. Keep real secrets, OTPs, sessions and personal data out of code, logs, docs and test output.
- During implementation, preserve the established design, public URLs, record ownership and provider integrations. Track deliberate security and behavioral changes in the parity matrix. Record the exact checks run, their environment, and pending verification.

Start with the [codebase audit](docs/migration/CODEBASE_AUDIT.md).
