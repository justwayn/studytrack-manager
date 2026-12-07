# StudyTrack Manager repository instructions

The current web app lives in `apps/studytrack-next/`. The routed PHP app and checked-in browser-local demo are separate parity references.

## Read in order

1. [README](README.md) for setup and entry points.
2. [Product](PRODUCT.md), then [Features](docs/FEATURES.md) for user journeys and business rules.
3. For UI work, read [Design](DESIGN.md) and [Components](docs/COMPONENTS.md). For backend work, read [Architecture](docs/ARCHITECTURE.md).
4. Consult [Decisions](docs/DECISIONS.md), [Roadmap](docs/ROADMAP.md), [Testing](docs/TESTING.md), and [Performance](docs/PERFORMANCE.md) as relevant. Start migration or legacy parity work with the [codebase audit](docs/migration/CODEBASE_AUDIT.md), then follow the [plan](docs/migration/MIGRATION_PLAN.md) and record evidence in the [tracker](docs/migration/MIGRATION_TRACKER.md).

## Working rules

- Check Git status before editing and preserve staged, unstaged, and untracked work. Use `migration/nextjs` for the approved migration checkpoint. Keep `main`, the PHP app, and the checked-in demo intact. Commit or push only with explicit authorization.
- Keep changes scoped to the requested feature. Follow the app's TypeScript conventions, descriptive camelCase identifiers, PascalCase components, and kebab-case component and stylesheet filenames. Preserve route paths, API and form contracts, authorization, record ownership, quotas, and provider integrations.
- Reuse existing domain helpers, components, tokens, and primitives first. Keep local concerns local. Keep dependencies and config inside the isolated app, and add dependencies only when existing tools cannot meet the requirement.
- Preserve Calm Productivity, keyboard and focus behavior, labels, reduced motion, responsive reflow, and readable error states. Minimize client scope, repeated work, and hidden mounted content. Measure before claiming performance gains.
- Match verification to scope and user authorization. For runtime work use disposable fixtures. PHP bootstrap can execute DDL. Shared schemas, live billing, and deployment require separate approval. Keep secrets, OTPs, sessions, and personal data out of source, docs, logs, and test output.
- Report the exact checks, environment, and remaining gaps. Update the owning living document when behavior, design, or verification changes. Preserve historical evidence and record intentional migration behavior changes in the [parity matrix](docs/migration/FEATURE_PARITY_MATRIX.md).
