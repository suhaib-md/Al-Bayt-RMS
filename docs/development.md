# Development and deployment

Use Node 24.18.0 (tested) or a compatible later Node 24 release and the committed npm lockfile. The foundation uses built-in `node:sqlite`; warning/stability status depends on the selected Node release. Reassess driver/runtime maturity during release packaging.

| Variable | Default | Meaning |
| --- | --- | --- |
| `RMS_ENV` | `development` | development, test, training or production; persisted installation marker |
| `RMS_PORT` | `4310` | Local API and compiled UI port, 1024–65535 |
| `RMS_DATABASE_PATH` | `./data/<environment>.sqlite` | Explicit separate path required for production |
| `RMS_AUTH_IDLE_MINUTES` | `10` | Validated development idle-lock policy, 1-240 minutes; final client value pending |
| `RMS_AUTH_LOCKOUT_MINUTES` | `15` | Validated development account-lock duration, 1-1440 minutes; final client value pending |
| `RMS_AUTH_SESSION_HOURS` | `8` | Absolute session lifetime, 1-24 hours; final client value pending |

Run commands from the repository root. `.env` is read by server/database commands and Vite. Never put secrets in browser-visible `VITE_` variables. No secrets are needed for this scaffold. Quote Windows paths containing spaces in `.env`.

`npm run dev` starts API watch mode and Vite. Vite proxies API and Socket.IO to the configured local port. `npm run build` checks TypeScript, bundles client assets, compiles the server and records exact dependencies. `npm start` serves compiled assets without hot reload; it still defaults to development mode. No external service is required after installation.

The build writes `dist/release-manifest.json`. Keep package.json and APP_VERSION aligned when releasing. Current schema version is 9; migrations 1 through 9 are append-only. Migration 9 adds immutable order headers/accepted lines and append-only revisions/dependency facts/events, preserving prior version-8 data. Append new migrations; never modify applied SQL. Unknown/modified schemas are rejected. Production startup never automatically migrates.

## Database boundaries

Only backend code opens SQLite. WAL, synchronous FULL writes, foreign keys and strict tables are enabled. A 250ms busy timeout bounds each lock attempt; the service uses a dedicated database worker and bounded admission. Transaction helpers roll back failed synchronous mutations. Future operational routes must translate contention into retryable errors and implement optimistic versioning and durable idempotency.

The schema includes the P04 access boundary, immutable settings/catalogue revisions, Phase 6 sessions and Phase 7 saved orders. Tax profiles have explicit pending/test/approved state; final tax calculations, financial documents and production activation remain unimplemented. Settings definitions do not mutate the scaffold table master; sessions use immutable snapshots and unique current assignments. Accepted order prices/choices and original session links survive master changes and merge. Prices/monetary settings use integer paise with checked BigInt sums. Environment markers isolate TEST data. Immutable-history triggers prohibit normal updates/deletes, but cannot protect against a privileged OS administrator.

The owner-only Settings screen saves complete validated revisions, with optimistic versions, durable idempotency, fresh owner confirmation and effective times. The approval token is consumed atomically with the settings/audit/result and excluded from replay fingerprints/results. Test settings cannot be saved in production, and this slice never enables live invoicing. Refer to the [settings contract](architecture/restaurant-settings.md) for routes, scheduling, pending inputs, payload compatibility and deferred workflows; [P05.1 evidence](testing/p05-1-configuration-evidence.md) records verification.

## Security boundary

Only non-sensitive health data is public. No default users, shared credential or credential bypass exists. The server binds to `127.0.0.1`. One-time owner setup is loopback-only; current protected HTTP operations require revocable staff sessions, allowed local origins and CSRF tokens. Staff sockets use the authenticated `/staff` namespace and are periodically revalidated; the public namespace remains coarse health only. Helmet sets response headers and API responses are not cached.

Credentials use salted scrypt hashes. Session and approval tokens are random; the CSRF value is derived from its random session token, and only their hashes are persisted. The cookie is `HttpOnly` and `SameSite=Strict`, with `Secure` added under HTTPS. Failed login, unlock and approval reauthentication share the durable five-attempt account lockout and per-source request limit. Staff disable/reset/revocation invalidates access. See the [access-control boundary](security/access-control.md) for capabilities, exact-action approvals and owner-dependent limitations.

The owner is unavailable, so production owner bootstrap, final role/limit approval, recovery identity and an executable verified owner-recovery procedure are suspended. There is no anonymous owner reset or developer backdoor. Before LAN access: implement HTTPS/device trust, firewall scope, guest-network isolation and installation permission checks, then test on actual devices. Do not expose the development service publicly.

## Verification and release limits

`npm test` uses temporary/in-memory databases and ephemeral HTTP ports. Tests cover rollback, constraints, audit immutability, persistence, repeated migrations/seed, environment isolation, drift detection and health failure responses. SRS AT-01–22 remains pending; these tests do not certify financial correctness, workload performance, printer compatibility or recovery.

The P04 test slice additionally covers one-time bootstrap, adaptive hashes, account lockout, direct API role denial, CSRF/origin controls, session lock/revocation, staff disable/reset, protected socket revalidation, approval mismatch/replay, credential-safe audit data and responsive browser states. The recorded run passed 24 backend tests and 13 Microsoft Edge scenarios; see the [P04 development evidence](testing/p04-development-evidence.md). This is synthetic development evidence; final permission policy, owner recovery, full AT-02/AT-21 and client validation remain open.

This is not a Windows installer. `dist/` alone lacks Node/runtime dependencies. Client release needs a tested service package, restricted writable directories, restart recovery, shortcut, guides and actual-device UAT. Separate binaries from data. Production-mode validation requires RMS_ENV=production and an explicit separate RMS_DATABASE_PATH; run db:migrate with RMS_MAINTENANCE=true while the service is stopped, then clear maintenance mode before startup.

Backups are not implemented: do not enter live records. Implement consistent live backup, verified manifests, external-copy verification, retention, maintenance-mode restore and sequence/queue reconciliation before go-live. Copying an open WAL database is not a backup strategy. Future updates require a verified backup, stopped service, explicit migrations and smoke tests; rollback after live writes requires reconciliation.

References: [Vite prerequisites](https://vite.dev/guide/) and [Node 24 SQLite API](https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html).

See [P03 foundation guide](development-foundation.md) for worker ownership, stale-lock recovery, idempotency/audit contracts, log rotation, training isolation, browser checks and release notices. [P03 verification](testing/p03-completion.md) records the foundation result; [P04 development evidence](testing/p04-development-evidence.md) records the owner-independent access-control slice.

P05 catalogue completion (3 October 2026): stable item/portion/modifier/charge contracts, staged approved atomic imports, durable replay/version checks, local availability/expiring overrides and owner/operator menu UI are verified. See [catalogue contract](architecture/local-catalogue.md) and [P05 evidence](testing/p05-completion.md). Selection review validates current data and returns a detached snapshot; it never saves an order. P07 must validate inside its authoritative transaction, with order charges attached once to the order. Final client data/tax/permissions and live Sanity remain pending.

Browser verification: npm run test:browser now runs 82 checks across separate access/settings, catalogue, day-opening, table-grid, session and order fixtures. The full 81-scenario gate passed, followed by a final focused 16-scenario order gate including the new denied-uncertain-retry regression; 82 distinct scenarios are verified. Fixtures use fresh training installations/ports and explicit TEST settings; the original settings fixture stays unconfigured. Run npm run build before a focused browser command. Credentials remain random and ignored under data/browser-checks; never retain raw reports/traces containing them.

P06.1 opening (5 October 2026): additive schema 7, explicit trading date/counted float, one active day, immutable policy snapshot, atomic audit/replay and reminder-only cutoff are implemented. Overview and owner policy fields are verified with isolated TEST/TRAINING data; production opening always rejects until final activation. See [opening contract](architecture/business-day-opening.md) and [verification](testing/p06-1-business-day-evidence.md). Use npm run test:browser:business-day for the focused browser gate. All browser suites have separate evidence output directories. Table sessions, cash movements, close, backup and live trading remain pending.

P06.2 table grid (9 October 2026): labels/seats/zones and simple order reuse immutable approved settings. Saved IDs are retained; archive unused definitions. The protected owner/operator grid excludes private financial/identity settings, derives future status from internal assignment facts and keeps seating unavailable. Schema remains 7; legacy scaffold table rows are not the inventory. Focused browser command: npm run test:browser:tables. See [table-grid contract](architecture/table-grid.md) and [evidence](testing/p06-2-table-grid-evidence.md). Actual sessions/unique occupancy and operational history remain P06.3; billing/settlement/clearance comes later.


Phase 6 sessions (9 October 2026) supersede the earlier P06.2-only unavailable-seat state. Additive schema 8 supplies durable session revisions, unique assignments, merge lineage and internal order/work references. Effective writer policy, strict optimistic previews, immutable links, committed hints, guarded release and uncertain-save retry are implemented. See [session contract](architecture/table-sessions.md) and [phase evidence](testing/p06-completion.md). Focused command: npm run build then npm run test:browser:sessions (12 scenarios, port 14315, separate fresh TRAINING database). Pending writer is owner-only; pending clearance is staff-confirmed; pending exceptions are disabled. Production writes reject. Actual producer/financial regression and P12/P14 prepaid/settlement/close acceptance remain required; no order, invoice, payment, close or backup operation is introduced here.

Phase 7 orders (completed/reviewed 11 October 2026) supersede earlier unsaved-order status. See [order contract](architecture/orders.md) and [phase evidence](testing/p07-completion.md). Focused command: npm run build then npm run test:browser:orders (16 scenarios, port 14316, fresh TRAINING data). Missing order writer is owner-only; missing unsent-cancellation policy requires fresh owner approval. Quantity omission uses 99, owner-configurable 1–999, preserving historical snapshots and old JSON fingerprints. Saving/holding never dispatches. Actual dine-in creation and work updates share the session transaction; original links survive merge. Unconfirmed requests keep the original actor/key/intent through lock and denied retries, with actor-scoped outcome lookup. POS loads in a local lazy chunk without an internet dependency. Future KOT/invoice/payment/refund/completion and recovery acceptance remain conditional; production writes reject.
