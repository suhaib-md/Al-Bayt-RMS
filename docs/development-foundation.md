# Engineering foundation after P03

18 September 2026 P03 foundation snapshot. At that checkpoint no production activation, authentication or trading workflow was implemented. The later P04 owner-independent access boundary is now described in [access-control documentation](security/access-control.md) and its [development evidence](testing/p04-development-evidence.md); production activation and trading workflows remain unavailable.

## Configuration and data identity

`RMS_ENV` accepts development, test, training or production. Each database persists its environment; mismatched access fails before pending migrations are applied. Training uses its own database and a visible TEST / TRAINING badge. Development and training may use the labelled seed; test fixtures use isolated test databases, and production seeding is rejected. Production requires an explicit path and cannot use any default nonproduction path. UNC paths are rejected; installation review must additionally verify that a local-looking path is not a mapped network drive or cloud-sync directory.

The service binds only to 127.0.0.1. No secret is required yet. Server configuration stays in server modules; do not put secrets in `VITE_` variables. Invalid configuration reports setting names without supplied values. App version is checked against package version when building; schema version and lockfile SHA-256 are recorded in the release manifest.

## Database owner and migration boundary

The service's dedicated worker owns SQLite. The HTTP thread requests typed health operations; raw SQL is not exposed over HTTP or the worker protocol. At most 64 pending requests are admitted. The worker processes requests serially. A sibling `.owner-lock` file prevents a second service or database CLI from opening the same canonical path through these entry points. Repository-level synchronous functions remain available for isolated tests; operational features must use the service worker boundary.

WAL, foreign keys, synchronous FULL and a 250ms busy timeout are checked. `retryBusy` retries a complete synchronous operation up to three attempts with yielding between attempts, with an approximately one-second contention budget. It must wrap an atomic transaction, never an external side effect. Non-lock errors are not retried. Long queries still need bounded query design and P19 workload measurements.

Migration 1 was not edited. Migration 2 rebuilds only the installation identity table to permit training, copying the original row/timestamp, and adds durable command results. Menu, staff, audit and table records survive. Applied checksums, sequence gaps and unknown newer versions are rejected. A failed migration rolls back its SQL and migration record together. Production boot asserts the schema and never migrates it.

For production maintenance: stop the service, obtain and verify the appropriate backup, set the explicit production path and `RMS_MAINTENANCE=true`, then run `npm run db:migrate`. Both maintenance mode and exclusive ownership are required. Reset maintenance to false before restarting. Backup/restore automation belongs to P09/P18; this guard is not a working backup system. Never downgrade an updated database with older binaries or edit applied migration SQL. Recovery must use a compatible release and verified snapshot with later financial-sequence reconciliation when those records exist.

### Stale ownership recovery

The lock records the owner PID and creation time, without credentials. Graceful worker closure removes it. A crash, forced termination, or Windows Ctrl+C through the npm/concurrently/tsx watch process tree can leave it behind. Startup then refuses access intentionally.

Stop all RMS service/watch/maintenance processes targeting this database. Verify the recorded PID is no longer running and the owning service has stopped; PID reuse means an apparently unrelated live PID still requires investigation. Preserve the database and its WAL/SHM files. Remove only that database's `.owner-lock` file after verifying the resolved path, then restart using the intended environment. Do not delete the database, WAL, SHM, or broad folders to unlock it. If ownership is uncertain, do not remove the lock. Automatic stale-lock deletion is deliberately absent. A Windows service supervisor and reliable forced-stop recovery are P20 packaging work.

## Commands, audit and diagnostics

`executeCommand` accepts a strict validated payload and a server-derived actor/authorization callback. Authorization runs before both initial execution and replay. Keys are UUIDs scoped to actor and this installation database; canonical action+payload fingerprints reject changed-payload reuse. Successful result, domain mutation and business audit commit in one transaction. Failed validation, stale versions and exceptions leave no result or partial mutation. Keys are retained; there is no automatic pruning. Results survive reopen. The only use so far is an isolated controlled test operation, not an anonymous write endpoint.

`requireVersion` rejects stale versions; callers must read/check/update inside the command transaction and use parameter binding. `appendAudit` stores actor, optional approver, action, entity, request ID, reason and timestamp. Caller-supplied clock/ID hooks enable deterministic tests. Do not put credentials or customer data in reasons. Existing triggers prohibit ordinary audit updates/deletes. OS administrators remain outside that guarantee. P04 now supplies authenticated actors and the exact-action approval primitive for implemented access operations; later business commands must use those boundaries.

HTTP errors use `{error:{code,message,retryable},meta:{requestId}}` and a generated X-Request-ID. Untrusted incoming request IDs are not adopted. JSON bodies are bounded to 256KiB, malformed input is rejected, and API responses are no-store. Unexpected errors return generic text. Health retains its existing body contract and exposes coarse checks, without storage figures, database paths or private configuration. Restricted diagnostics/configuration endpoints do not exist yet; any future endpoint must use the P04 authentication and server-capability boundary.

Diagnostic logs are separate from business audit. They allow only timestamp, generated request ID, method, status and safe error code. Request URLs, query strings, headers, payloads and raw exceptions are omitted. Logs rotate at 1MiB with two retained files; logs remain ignored. Log-storage failure emits a generic error and does not mutate business audit.

## Repeatable checks and distribution records

Run `npm ci`, then `npm run check` for domain/database/API tests, TypeScript and builds. `npm run check:all` additionally runs `npm run test:browser` with locally installed Microsoft Edge. Browser tests launch a compiled isolated training installation on 127.0.0.1:14311 and retain ignored artifacts under `test-results/`; unique test databases live under ignored `data/browser-checks/`. Do not reuse a production database. The runner may force-stop its process tree on Windows, leaving a lock only in its unique test directory. No CI hosting has been selected; no CI pass is claimed.

Use existing TypeScript/ES module conventions, parameter binding and focused changes; no formatter-wide rewrite or new lint framework was introduced. Financial/domain tests belong with their feature, not only in final UAT.

The release manifest records all locked package versions, licence metadata, integrity, development-only status and whether installed on this platform. Installed package licence/notice files and both bundled font notices are copied under `dist/licenses/`. Optional packages for other platforms remain in the lock manifest and are distinguished from installed packages. This is an inventory, not a legal opinion or a finished installer. Final packaging still needs an audit of the exact distributed artifacts.

Technical references: [Node SQLite](https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html), [Node worker threads](https://nodejs.org/api/worker_threads.html), [Playwright browser channels](https://playwright.dev/docs/browsers), [Playwright web server](https://playwright.dev/docs/test-webserver). Implemented behavior was tested on Node 24.18.0; newer documentation is not substitute runtime evidence.
