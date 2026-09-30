# P02.1 — Local deployment decisions

Status: selected development direction under the user's retained-stack decision; runtime/hardware acceptance pending. No new framework, cloud service or installer dependency selected.

## ADR-001: one local service and one database owner

Retain React/TypeScript/Tailwind/Vite for compiled staff screens, Express/Node for HTTP, Socket.IO for notifications and SQLite for authoritative records. A Windows service package will host the API, authenticated staff assets and background task coordinators. The OS service wrapper and HTTPS termination mechanism are deferred to packaging evaluation; no specific untested wrapper is mandated.

```mermaid
flowchart LR
  POS[Host POS browser] --> HTTP[Local HTTP or private LAN HTTPS]
  LAN[Authenticated staff and KDS browsers] --> HTTP
  HTTP --> API[Node application service]
  API --> DOMAIN[Domain services and role checks]
  DOMAIN --> DB[(Local SQLite)]
  API --> JOBS[Print / sync / backup coordinators]
  JOBS --> DOMAIN
  JOBS --> PRINT[Printer adapters]
  JOBS --> BACKUP[Verified local and separate backups]
  JOBS -->|Outbound only| CMS[Sanity]
  API -->|Committed notifications| LAN
```

Only the service opens the live database. Maintenance commands acquire an exclusive installation lock and require the running service stopped, or delegate authorised operations to the service. Browsers, printer helpers and the website never open SQLite directly. No DB path in a network share/cloud-sync folder; no public port forwarding. Other devices are clients, not replica writers. Guest Wi-Fi cannot reach staff interfaces.

Consequence: server loss stops authoritative writes on every device. Browser drafts can remain visibly unsaved, but cannot be acknowledged as restaurant orders. Internet loss only pauses outbound integration, not local order/payment records. Manual UPI verification still relies on trusted external evidence.

## ADR-002: retain built-in SQLite, isolate blocking work

Keep `node:sqlite` initially, behind a repository/transaction boundary. SQLite serialises writers; WAL permits reader/writer concurrency, not multiple simultaneous writers. Avoid long write transactions and network calls inside transactions. These choices follow [SQLite isolation](https://www.sqlite.org/isolation.html) and [WAL constraints](https://www.sqlite.org/wal.html).

Target one dedicated database executor thread within the service process for synchronous SQL, keeping HTTP/socket handling responsive. All DB operations, including job claims, use this executor. Thread introduction belongs to P03/P02 implementation review, not this document's code changes. Large reports use indexed/paged queries; streaming export formatting and PDF rendering operate on bounded result batches outside the executor. Cap request queues and return retryable busy errors rather than unbounded memory growth. A consistent backup may be queried for a long report only if the report clearly states its snapshot time and requirements permit it.

The existing main-thread synchronous scaffold is not performance acceptance. P03.1 reproduces it; P03.3/4 establish the executor/bounded transaction contract. Initial target: <=250ms SQLite lock wait per attempt, maximum 3 full-transaction attempts within a 1-second request budget, yielding between retries. Benchmark/tune in P19; do not retain the current 5-second event-loop stall as an unexplained default.

Use the driver's supported backup operation, with its handle coordinated by the DB owner, followed by integrity/checksum verification. The [Node 24 SQLite API](https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html) documents `DatabaseSync` and backup; driver/API availability must be checked against the exact packaged runtime, not assumed from a newer documentation build.

Reconsider the driver/thread strategy only if measured compatibility, backup or latency fails. Multi-server/PostgreSQL migration is outside selected scope; extra browser clients alone do not require it.

## ADR-003: directories and environment identity

| Area | Development | Proposed Windows installation layout |
| --- | --- | --- |
| Immutable program | Source + generated dist | `<program-root>/releases/<version>/` |
| DB/config/logs | Ignored local data/test/temp directories | `<data-root>/<environment>/{database,config,logs}/` |
| Local recovery | Separate ignored test backup path | `<data-root>/<environment>/backups/` |
| External recovery | Explicit test destination, not disaster-proof | Client-selected physically separate destination |
| Secrets | Server-only protected local configuration | ACL-restricted secrets store/config outside program updates |

Roots are installation parameters, never developer absolute paths. Persist installation ID, environment (development/test/training/production), schema and configuration state. Reject mismatched environment/database IDs. Production requires explicit paths and validated activation; training has TEST banners and independent series. No production seeding or implicit migration on boot. Updates must not overwrite data.

## ADR-004: transaction outbox and external adapters

Domain transaction writes data + audit + operation result + outgoing event/job intent. Only committed intents are delivered. Printer, Sanity and backup adapters run outside SQL transactions, with bounded attempts and persisted outcomes. A worker crash after potential print transmission becomes uncertain; do not replay blindly. Adapter acceptance is not proof of paper.

Job claims use leases and stable job IDs. Expired leases are interpreted per side effect: printer sending→uncertain; sync→reconcile version/idempotency; backup→validate or discard incomplete artifact. Small internal queues and health alerts protect against backlog. No Redis, cloud broker or optional gateway dependency needed for baseline.

## ADR-005: access and configuration boundaries

Same-origin compiled UI/API with opaque server-side sessions, HttpOnly/SameSite cookies, CSRF protection and role-filtered responses. Secure cookie and HTTPS trust are required on LAN; localhost HTTP is explicitly limited to host access. Session revocation also disconnects sockets. Secrets never use VITE_ variables. Sensitive approvals are fresh, short-lived and bound to actor/action/entity/version/amount.

Use validated, versioned domain settings, not arbitrary executable rules. Catalogue authority remains Sanity for approved master fields and RMS for availability. Tax/client values are unset for production until approved; test profiles do not silently activate. Optional services and public ordering remain excluded.

## Deployment acceptance still outstanding

Actual service startup/restart, LAN certificate lifecycle, firewall/guest isolation, device printing, recovery and target performance are P19–P21 checks. Proposed host sizes are assumptions, not measured evidence. No OS/network setting changed in P02.

P03 evidence update: the dedicated executor, 64-request admission bound, 250ms SQLite lock wait, three-attempt retry helper and stopped-service maintenance/ownership checks are implemented and tested on Node 24.18.0. See [foundation guide](../development-foundation.md) for the Windows forced-stop stale-lock limitation. This does not certify P19 workload targets or implement live backups.
