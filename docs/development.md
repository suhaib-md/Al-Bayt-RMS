# Development and deployment

Use Node 24.18.0 (tested) or a compatible later Node 24 release and the committed npm lockfile. The foundation uses built-in `node:sqlite`; warning/stability status depends on the selected Node release. Reassess driver/runtime maturity during release packaging.

| Variable | Default | Meaning |
| --- | --- | --- |
| `RMS_ENV` | `development` | development, test, training or production; persisted installation marker |
| `RMS_PORT` | `4310` | Local API and compiled UI port, 1024–65535 |
| `RMS_DATABASE_PATH` | `./data/<environment>.sqlite` | Explicit separate path required for production |

Run commands from the repository root. `.env` is read by server/database commands and Vite. Never put secrets in browser-visible `VITE_` variables. No secrets are needed for this scaffold. Quote Windows paths containing spaces in `.env`.

`npm run dev` starts API watch mode and Vite. Vite proxies API and Socket.IO to the configured local port. `npm run build` checks TypeScript, bundles client assets, compiles the server and records exact dependencies. `npm start` serves compiled assets without hot reload; it still defaults to development mode. No external service is required after installation.

The build writes `dist/release-manifest.json`. Keep package.json and APP_VERSION aligned when releasing. Current schema version is 2; migration 1 is preserved. Append new migrations; never modify applied SQL. Unknown/modified schemas are rejected. Production startup never automatically migrates.

## Database boundaries

Only backend code opens SQLite. WAL, synchronous FULL writes, foreign keys and strict tables are enabled. A 250ms busy timeout bounds each lock attempt; the service uses a dedicated database worker and bounded admission. Transaction helpers roll back failed synchronous mutations. Future operational routes must translate contention into retryable errors and implement optimistic versioning and durable idempotency.

Initial tables cover foundation records only. Tax profiles, operational catalogue rules and financial schemas remain unimplemented. Prices use integer paise. Development/training seed data is TEST-labelled; environment markers prevent seeding a production installation. Audit triggers prohibit normal updates/deletes, but cannot protect against a privileged OS administrator. The staff table is not an authentication implementation.

## Security boundary

Only non-sensitive health data is exposed. No business routes, default users or credential bypasses exist. The server binds to 127.0.0.1. Socket.IO permits local application origins and emits only health; Helmet sets response headers and API health is not cached.

Before operational endpoints: implement owner bootstrap, adaptive credential hashing, account/source lockouts, session expiry/revocation, CSRF protection, validation and API role checks. Before LAN access: implement HTTPS/device trust, authenticated sockets, firewall scope and guest-network isolation. Do not expose the foundation publicly.

## Verification and release limits

`npm test` uses temporary/in-memory databases and ephemeral HTTP ports. Tests cover rollback, constraints, audit immutability, persistence, repeated migrations/seed, environment isolation, drift detection and health failure responses. SRS AT-01–22 remains pending; these tests do not certify financial correctness, workload performance, printer compatibility or recovery.

This is not a Windows installer. `dist/` alone lacks Node/runtime dependencies. Client release needs a tested service package, restricted writable directories, restart recovery, shortcut, guides and actual-device UAT. Separate binaries from data. Production-mode validation requires RMS_ENV=production and an explicit separate RMS_DATABASE_PATH; run db:migrate with RMS_MAINTENANCE=true while the service is stopped, then clear maintenance mode before startup.

Backups are not implemented: do not enter live records. Implement consistent live backup, verified manifests, external-copy verification, retention, maintenance-mode restore and sequence/queue reconciliation before go-live. Copying an open WAL database is not a backup strategy. Future updates require a verified backup, stopped service, explicit migrations and smoke tests; rollback after live writes requires reconciliation.

References: [Vite prerequisites](https://vite.dev/guide/) and [Node 24 SQLite API](https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html).

See [P03 foundation guide](development-foundation.md) for worker ownership, stale-lock recovery, idempotency/audit contracts, log rotation, training isolation, browser checks and release notices. [P03 verification](testing/p03-completion.md) records the current results.
