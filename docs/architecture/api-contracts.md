# P02.4 — HTTP and realtime contract

Proposed implementation contract, not a list of existing endpoints. Only the scaffold health endpoint currently exists. Base path `/api/v1`; retain `/api/health` compatibility until versioned health is adopted. JSON, same-origin staff clients, UTC ISO timestamps, integer paise and explicit business-day IDs. IDs are opaque; clients cannot choose authoritative prices/totals/actors.

## Requests, results and security

- Every protected request validates active named user/session and capability; resource and field authorisation applies after authentication. Kitchen payloads omit financial/contact fields at query/serialisation boundaries.
- Session cookies: opaque high-entropy token stored hashed server-side, HttpOnly, SameSite=Strict, Secure for LAN HTTPS, bounded expiry/idle lock. Localhost HTTP is a constrained exception. All cookie-authenticated writes require session-bound CSRF token and validated origin; never use wildcard credentialed CORS.
- Login is rate limited per account/source, uses adaptive salted hashing and has five-attempt lockout. Owner bootstrap must be restricted to local initial setup and atomically unavailable after owner creation. Password/PIN inputs never reach audit/export/logs.
- Business writes carry `Idempotency-Key` UUID; mutable-resource commands include `expectedVersion`. Approval grant is single-action/entity/version/amount-bound and short-lived. Session revocation invalidates sockets and approvals as appropriate.
- Validate unknown fields, string/quantity bounds and printable characters. Default query page size 50, max 200; cursor pagination has stable ordering. Set body size limits (initial JSON target 256 KiB); catalogue imports use separately bounded staging, not unbounded request arrays. Reject unsafe integers and noninteger paise.
- Success: `{ data, meta: { requestId, operationId, serverTime, version? } }`. Async job acceptance is 202 with a job ID/state, not an assertion of completed physical work.
- Error: `{ error: { code, message, fieldErrors?, currentVersion?, retryable }, meta: { requestId } }`. No SQL/stack/secrets/private paths. Do not return another role's data when showing a conflict.

Example save intent:

```json
{
  "expectedVersion": 3,
  "additions": [{"variantId":"test-full","quantity":2,"modifierOptionIds":[],"note":"Less spicy"}]
}
```

Server resolves current availability, prices and tax-profile snapshot; accepted response contains persisted order version 4. A network retry reuses the same key/payload. A stale reviewed edit is a different intent and uses a new key.

| Status | Code examples | Client behaviour |
| --- | --- | --- |
| 400/422 | INVALID_PAYLOAD, ITEM_UNAVAILABLE, INVALID_TRANSITION | Keep attempted input; show field/action correction |
| 401 | AUTH_REQUIRED, SESSION_EXPIRED | Lock safely; retain saved workflow; do not replay under another user |
| 403 | FORBIDDEN, APPROVAL_REQUIRED | Explain required permission/approval, do not hide as network error |
| 409 | STALE_VERSION, TABLE_OCCUPIED, ALLOCATION_CONFLICT, IDEMPOTENCY_CONFLICT | Refresh/review current authoritative state; never silently overwrite |
| 423 | MAINTENANCE_MODE, ACCOUNT_LOCKED | Display wait/recovery route; no queued live mutation claims |
| 429 | RATE_LIMITED | Bounded retry-after; maintain pending versus rejected distinction |
| 503 | DATABASE_BUSY, DEPENDENCY_UNAVAILABLE | Only retry unchanged intent with same operation key; no duplicate external action |

## Endpoint families

O=owner, S=operator capability, K=kitchen; role names alone do not bypass per-action policy.

| Routes / commands | Permission and core contract |
| --- | --- |
| POST `/setup/owner`; POST `/auth/login`; POST `/auth/logout`; GET `/auth/me` | Bootstrap only before owner exists; safe generic login errors; logout revokes current session |
| `/staff`, `/sessions/{id}/revoke`, `/approvals` | O manages staff/sessions; approval requires fresh credential, bound intent and expiry |
| GET `/health`; GET/PUT `/settings/{domain}` | Minimal public liveness only; detailed operations/settings O or scoped S; PUT validates expected version/effective date |
| GET `/menu`; POST `/menu/imports`; POST `/menu/imports/{id}/activate` | S/O catalogue; O staged import; validate all before activation; kitchen receives only needed availability fields |
| POST `/menu/items/{id}/availability`; `/overrides` | Configured availability capability; O price override with reason/expiry |
| GET `/tables`; POST `/table-sessions`; POST `/table-sessions/{id}/{transfer,merge,release}` | S/O; participant versions and explicit preview token for merge; release guards |
| POST `/business-days`; GET `/business-days/current` | S/O opening; one active day; no implicit date rollover |
| POST `/orders`; GET `/orders`; GET `/orders/{id}`; PATCH `/orders/{id}` | S/O; explicit source/day/session and snapshots; typed commands rather than arbitrary record patching |
| POST `/orders/{id}/{hold,resume,cancel,complete,dispatch}` | S/O subject to approval; atomic guards; dispatch response returns KOT/job identity, not printed=true |
| GET `/kitchen/queue`; POST `/kitchen/items/{id}/transitions`; POST `/amendments/{id}/acknowledge` | K preparing/ready, S served/collected; O permitted; quantity/version required |
| POST `/orders/{id}/bill-preview`; POST `/invoices/issue` | S/O; preview digest/order+config versions bound to issue; stale preview rejected; optional item split children issued atomically |
| GET `/invoices`; GET `/invoices/{id}`; POST `/invoices/{id}/reprints` | S/O scoped; immutable invoice; reprint preserves original identity and duplicate reason |
| POST `/payments/{cash,upi,confirm,reject,reverse,report-difference,investigate,resolve,open-drawer}`; GET `/payments/invoice/{id}`; GET `/payments/review`; GET `/payments/operations/{key}` | Implemented in P12 ([contract](payments.md)). S/O receipt; verification O unless Settings allows S; fresh O approval for reversal, reused reference and drawer-only opening; amount/tender/reference/version validated |
| POST `/corrections/{credit-preview,credit,request-refund,approve-refund,start-refund,complete-refund,fail-refund,withdraw-refund}`; GET `/corrections/invoice/{id}`; GET `/corrections/operations/{key}` | Implemented in P13 ([contract](corrections.md)). S/O preview and refund request; fresh O approval for a credit, a refund and withdrawing an approved refund; amounts bounded by the invoice and payment; UPI completion needs the verifier, a channel and an unused reference |
| GET `/business-day/cash`; POST `/business-day/{cash-movement,correct-cash-movement,close-preview,close}`; GET `/business-day/closes`, `/business-day/closes/{id}`, `/business-day/operations/{key}` | Implemented in P14 ([contract](business-day-close.md)). S/O movements, with fresh O approval above the limit and for corrections; close O unless Settings allows S; fresh O approval for open work or a difference outside the limit; a stale check is refused; the response names the backup, whose result is shown separately |
| GET `/reports/{type}`; POST `/exports`; GET `/exports/{id}` | O detailed reports/export; S own permitted close summary only; fixed report types, matching filters, bounded jobs |
| GET `/print-jobs`; POST `/print-jobs/{id}/{retry,resolve}` | Operational capability; uncertain jobs require explicit review/reprint; no new kitchen dispatch |
| POST `/sync/refresh`; GET `/sync/status` | O refresh/conflict actions; scoped status without credentials |
| POST `/backups`; GET `/backups`; POST `/restore/validate`; POST `/restore/execute` | O fresh restore auth, compatible artifact and exclusive maintenance; no direct client filesystem paths |

Specify per-command schemas alongside implementation before enabling routes. File/download IDs map to server-owned paths; never concatenate arbitrary browser paths. State-changing operations are never GET requests.

## Realtime and reconnection

Events contain `{eventId, entityType, entityId, version, occurredAt, cursor}` with minimal role-filtered summary when needed. Families: orders, tables, kitchen, billing, payments, refunds, day, operations, sync, recovery, maintenance and session. Separate installation/environment streams. Rooms are assigned by server capabilities, never accepted from a client-provided role string.

Authenticate handshake using the same session, check allowed origin, and revalidate revocation/role changes. A kitchen socket never receives a counter/owner event payload. Emit after transaction commit from durable outbox, deduplicated by event ID/version at clients.

On connect/reconnect obtain authoritative snapshot plus transaction-consistent cursor, then consume subsequent events; subscribe before refetch and buffer events to avoid a snapshot/event gap. Replay only authorised events after cursor; if cursor expired or recovery uncertain, send `resync-required` and refetch. Global cursor gaps caused by role-filtered events are not automatically missing authorised events. Duplicate/stale versions are ignored; unknown newer versions prompt refetch.

Disconnected screen remains visibly offline; pending operation outcome is resolved using its original key after reconnect. Never automatically resubmit as a new operation. Socket delivery is an optimisation, not authoritative success. This follows the need for application replay/recovery rather than assuming durable delivery from [Socket.IO delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/) and [connection recovery](https://socket.io/docs/v4/connection-state-recovery/).
