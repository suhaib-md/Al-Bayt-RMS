# P02.3 — Logical records and atomic boundaries

Design only; new tables are introduced with the owning feature's migration, never by rewriting schema version 1. UUID-style immutable internal IDs are distinct from display references. Persist UTC timestamps; display Asia/Kolkata; explicit business-day IDs survive midnight. Monetary storage uses integer paise; exact rational/decimal intermediates are used for tax/allocation before documented rounding, not floating-point totals. Validate safe bounds before JSON number conversion.

## Record catalogue

| Group | Proposed logical records / important links and constraints |
| --- | --- |
| Installation/config | installation(environment, installation_id, activation_state); config_versions(domain, effective_at, payload, actor); source/schema/app versions; protected secrets separate |
| Staff/access | staff, credential records, sessions(token hash, expiry/idle/device), auth attempts/lockouts, approval grants(bound action/entity/version/amount, expiry, consumed_by) |
| Menu | categories, items(source ID/revision), variants, modifier groups/options and selection limits, tax-profile versions, local availability/version, overrides(reason/expiry) |
| Tables | table master; sessions; session_table links with unique active assignment per table; merge/transfer history; guest/staff/start/release |
| Trading | business_days with unique open marker per location; opening float, cash movements and immutable close snapshots/exceptions |
| Orders | orders(source/reference/day/actor/version/held); order lines and accepted snapshots/revisions; cancellations and amendment links; optional minimal customer data |
| Kitchen | KOT header(unique day+sequence), ticket-line quantity allocations, kitchen quantity transitions, amendments and acknowledgements; preparation/handover times |
| Financial docs | invoice header(unique series+financial-year+number), immutable lines/tax components/charges/discount allocations; original-order quantity allocations; adjustment headers/lines linked to original invoice |
| Payments | payment identity/method/reference, confirmations, reversals/replacements; invoice allocations; tender/change separate from allocation; reference-reuse review records |
| Refunds | obligation linked to original invoice/payment; approvals/reservations; execution attempts and completed posting; remaining eligibility constraints |
| Operations | idempotency operations, transactional outbox, print jobs/attempts, sync intents/attempts, backup runs/artifacts/external copies, restore events/reconciliation holds |
| Audit | actor/approver/action/entity/request/reason and relevant safe before/after; append-only, no entered credentials |

All relationships use foreign keys with restricted deletion for historical/financial references. Archive master records. Index active orders/day, order lines, active table assignment, active kitchen state/dispatch time, invoice series/day, payment invoice/reference lookup, audit entity/time and pending job availability/lease. Avoid indexing every column; verify query plans on the P19 dataset.

```mermaid
erDiagram
  BUSINESS_DAY ||--o{ ORDER : owns
  TABLE_SESSION ||--o{ ORDER : groups
  TABLE_SESSION ||--o{ SESSION_TABLE : occupies
  TABLE ||--o{ SESSION_TABLE : assigned
  ORDER ||--o{ ORDER_LINE : snapshots
  ORDER_LINE ||--o{ KOT_LINE : dispatches
  KOT ||--o{ KOT_LINE : contains
  ORDER_LINE ||--o{ INVOICE_ALLOCATION : allocates
  INVOICE ||--o{ INVOICE_ALLOCATION : bills
  INVOICE ||--o{ PAYMENT_ALLOCATION : settles
  PAYMENT ||--o{ PAYMENT_ALLOCATION : funds
  INVOICE ||--o{ ADJUSTMENT : corrects
  PAYMENT ||--o{ REFUND : returns
```

## Atomic command protocol

Authenticate/authorise and syntactically validate; begin a short write transaction; check or insert operation identity; compare versions/current permissions/configuration; validate domain invariants; assign sequences; write domain + audit + result + outbox; commit; acknowledge. Never perform printing, provider IO or expensive rendering inside the transaction. Recheck time-sensitive authorisation at mutation time. Emit notifications only after commit.

| Command | Must commit together | Must remain outside |
| --- | --- | --- |
| Seat/transfer/merge | Participant versions, assignment links, session history, audit/replay result | UI refresh/event transmission |
| Save order | Authoritative prices/availability snapshots, changed lines/order version, audit/replay | External catalogue fetch |
| Dispatch | KOT sequence/header/quantities, sent ledger, print intent, audit/replay | Physical send |
| Amend kitchen | Bounded changed quantities, linked amendment, print intent, acknowledgement requirement | Printer delivery |
| Issue/split invoices | Preview/version check, all child financial snapshots, unique sequences, conserved source allocations, print intents, audit/replay | Receipt rendering/printing |
| Confirm collection | Payment confirmation, invoice allocations/balance guard, cash tender/change, duplicate review linkage, audit/replay | External UPI verification performed by authorised person before confirmation |
| Credit/refund | Original remaining value check, reservation or immutable posting, approval consumption, audit/replay | Manual money transfer and evidence collection |
| Close | Current totals/exceptions snapshot, close identity, day state, backup intent, audit/replay | Snapshot backup execution |
| Availability change | Local version + outgoing sync intent + audit/replay | Sanity request |

## Idempotency, conflict and crash policy

- Scope operation uniqueness by installation/environment + actor + operation UUID. Store command type, target, canonical validated payload hash (including expected version), HTTP result and committed entity IDs. Secret inputs are excluded/redacted, not hashed into public records; authentication uses separate replay rules.
- Same key/same payload returns the original committed result after current access checks. Same key/different payload returns 409 IDEMPOTENCY_CONFLICT. Invalid syntactic requests need not reserve a key. A rolled-back transaction leaves no successful result.
- Retain successful business mutation keys for the life of the related business records initially (no automatic pruning). A later retention policy requires archived replay tombstones or a documented expiry contract that cannot duplicate a committed operation. This exceeds ordinary reconnect windows and is explicit rather than an assumed short cache.
- Persist expected-version compare-and-swap. A failed version check returns 409 with safe current version; never auto-merge monetary edits. A revised operation after user review gets a new key; a network retry of unchanged intent uses the old key.
- BEGIN IMMEDIATE serialises writes; bounded lock retries rerun the complete transaction only if it rolled back. Never repeat an external side effect as part of SQL retry. Process crash before commit has no success; after commit replay finds the result.
- Outbox delivery is at least once. Consumers use event/job identity and entity version; reconnect snapshot is authoritative. Stable IDs do not imply exactly-once physical effects.

## Financial and recovery constraints

Limit aggregate credits/refund reservations transactionally; individual CHECK constraints alone cannot protect cross-row sums. Historical posting corrections append linked records; refunds cannot delete payment allocations. Financial year/series counters and invoice insertion share a transaction; failed issue consumes no committed document; issued/voided references remain traceable.

Restore acquires maintenance exclusivity, pauses jobs, verifies schema/environment/manifest and keeps a pre-restore snapshot where possible. It restores a compatible complete dataset and requires sequence reconciliation before new issuance. Queue states are reconciled against external evidence. Schema/application version alone does not establish highest externally issued invoice number.

P14 implementation note (22 December 2026): cash movements, closes and carried items are immutable rows in schema 16. The close, its open items, the backup request, the end of the active day and the audit entry commit together. See [day close](business-day-close.md).
