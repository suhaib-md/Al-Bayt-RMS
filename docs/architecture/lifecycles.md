# P02.2 — State transitions and invariants

All transitions below are server commands with validated actor/capability and expected version where mutable. Successful business mutations persist their audit event, request ID and outbox notification atomically. Rejected operations have no business side effect; diagnostic/security rejection logging is separate and excludes secrets.

Roles: O=owner; S=operator with configured capability; K=kitchen restricted to preparation. An approval names the requesting user and fresh approving owner; it never grants a general owner session. “Event” names an invalidation family, not a full sensitive record broadcast.

| Entity / transition | Actor and guard | Persisted effect / audit | Event / typical rejection |
| --- | --- | --- | --- |
| Staff uninitialised→owner configured | Local authenticated setup context; zero existing owners; unique bootstrap lock | Salted adaptive credential hash, owner identity, setup audit | staff.changed / SETUP_COMPLETE |
| Session active→locked/revoked/expired | Timer, logout or authorised O | Invalidate token/access; retain order state | session.revoked / AUTH_REQUIRED on further writes |
| Business day absent→open | O/S allowed; no other active day | Date/float/opener + unique active marker | day.changed / DAY_ALREADY_OPEN |
| Table free→occupied | S/O; guest inputs valid, active day, table unassigned | Session + table links in one transaction | tables.changed / TABLE_OCCUPIED |
| Session occupied→bill requested→awaiting settlement | S/O; active session | Service-request flags; settlement status derived from invoices | tables.changed / STALE_VERSION |
| Session transfer/group/merge | S/O; validated preview/version of all participants | New assignment links; original invoice identities retained | tables.changed / TABLE_CONFLICT |
| Session occupied/settled→awaiting clearance→released | S/O; all obligations resolved or explicit documented exception; departure/clearance policy | Release time and actor; free active table links | tables.changed / UNRESOLVED_WORK |
| Order new→open; open→held→resumed | S/O; active day, valid catalogue | Durable order/line snapshots; held is an independent flag, no kitchen dispatch | orders.changed / ITEM_UNAVAILABLE |
| Order line unsent→changed/cancelled | S/O; expected version and reason for cancellation | New revision or cancellation record; retained prior history | orders.changed / STALE_VERSION |
| Order unsent quantity→KOT queued | S/O; positive eligible quantity | Ticket/sequence/items/sent accounting + print job | kitchen.changed / NOTHING_TO_SEND |
| KOT item queued→preparing→ready | K/O; positive remaining quantity and valid transition | Per-quantity timestamps; partial progress allowed | kitchen.changed / INVALID_TRANSITION |
| KOT item ready→served/collected | S/O; dine-in/takeaway context | Handover quantity/time | kitchen.changed / INVALID_QUANTITY |
| Sent item→partly/fully cancelled | S/O subject to approval; cannot silently cancel delivered quantities | Linked amendment and cancellation quantity/reason; prepared waste reason; no stock deduction | kitchen.changed / APPROVAL_REQUIRED |
| Amendment unacknowledged→acknowledged | K/O authorised | Acknowledging actor/time; original amendment retained | kitchen.changed / STALE_VERSION |
| Draft preview→revised/split/cancelled | S/O; only eligible unissued quantities | Versioned preview/allocation plan; final split committed with issuance | billing.changed / ALLOCATION_CONFLICT |
| Unissued quantity→issued invoice | S/O; current preview/version and valid setup | Immutable financial snapshot + series allocation + source quantities | billing.changed / SETUP_INCOMPLETE |
| Payment recorded pending→confirmed | S/O verifier; trusted UPI evidence or explicit cash receipt | Append confirmation and invoice allocation posting | payments.changed / DUPLICATE_REFERENCE_REVIEW |
| Confirmed payment→reversed + replacement | Authorised O or fresh approval | Linked postings/reason; original unchanged | payments.changed / EXCEEDS_ELIGIBLE_AMOUNT |
| Issued invoice→credited/corrected | O or fresh approval; permitted document policy | New linked adjustment, bounded original quantity/value | billing.changed / CREDIT_LIMIT |
| Refund requested→approved→pending execution | S request, O approval; remaining refundable amount available | Reserve approved refundable balance and execution identity | refunds.changed / REFUND_LIMIT |
| Refund pending→completed or failed | Authorised executor; method-specific evidence | Completion posting or failed attempt; failure retains obligation/reservation | refunds.changed / EVIDENCE_REQUIRED |
| Failed refund→pending execution | Authorised executor; same approved obligation, no completed return | New attempt, stable obligation identity | refunds.changed / ALREADY_COMPLETED |
| Order open→completed | S/O; all billable quantities invoiced, balance settled/resolved, food fulfilled/cancelled | Completion time; do not release table automatically | orders.changed / UNRESOLVED_WORK |
| Order open→cancelled | S/O with required approval; kitchen/money disposition resolved | Linked cancellations/credits/refunds retained | orders.changed / FINANCIAL_DISPOSITION_REQUIRED |
| Business day open→closed | S/O; counted cash + resolved/approved exceptions | Immutable close snapshot + backup intent | day.changed / CLOSE_BLOCKED |
| Print pending→sending→adapter accepted | Worker lease; valid target and document snapshot | Attempt/result timestamps | operations.changed / printer failure |
| Print sending→failed or uncertain | Worker/recovery; distinguish definitely-unsent from possibly-sent | Failure details; uncertainty requires manual review | operations.changed / no blind retry |
| Print failed→pending / uncertain→resolved | Bounded safe retry / authorised staff review | Reprint is separate attempt, duplicate label, actor/reason | operations.changed / REVIEW_REQUIRED |
| Sync pending→sending→published/conflict/failed | Worker; authoritative revision/version | Remote result and local queue state | sync.changed / VERSION_CONFLICT |
| Backup requested→running→validated→external verified | Worker; consistent snapshot and checksum/readability | Separate local/external records/times | recovery.changed / integrity/storage failure |
| Restore idle→maintenance→validated→restored→reconciliation→active | O reauthentication; exclusive service lock | Restore audit, prior snapshot, issuance hold until sequences reconciled | maintenance.changed / INCOMPATIBLE_BACKUP |

Derived states are not independent editable flags: KOT aggregate readiness comes from its items; invoice outstanding comes from postings/allocations; table occupancy comes from active links; order completion comes from all children. Billing preview never consumes invoice numbering. “Adapter accepted,” “UPI pending,” and “invoice issued” never mean “physically printed,” “money received,” or “food fulfilled.”

## Quantity and financial conservation

- Each order-line revision retains accepted quantity, cancelled-unsent quantity, dispatched quantity and linked amendments. Dispatched units are tracked by ticket allocation; cancelled-sent units remain linked to the original batch.
- Kitchen transition commands specify quantity, bounded by units still in the source state. Ready/preparing/cancelled/served counters are derived from immutable quantity events or equivalent constrained ledgers; partial readiness cannot be a single ambiguous line status.
- Each non-cancelled billable unit is assigned to at most one issued invoice allocation. Later additions receive new line identity/revision; old invoices never change.
- Discount/charge/tax shares sum exactly to document amounts. Cash tender minus change equals cash allocation; only confirmed allocated amounts settle balances.
- Credit remaining balance and refund remaining balance are separate: a credit adjusts sales/tax; completed refund returns money. Pending/failed refund does neither by assumption. Credit/refund reservations prevent concurrent overuse.
- Close snapshots preserve facts as of close; later correction/resolution has its own posting date and audit trail.

## Required walkthroughs

Prepaid takeaway: issue→confirm payment→prepare→collect, independent transitions. Additions after issue: new line→incremental KOT→additional invoice. Sent cancellation: amendment→acknowledgement→financial disposition as needed. Stale edit: reject with current version and explicit review. Lost response after commit: repeat same operation ID returns original result. Restore: resume read/reconciliation capability first, not final issuance or automatic uncertain reprints.

P13 implementation note (22 December 2026): refunds are implemented as requested → approved → executing (UPI only) → completed or failed, plus withdrawn. A blocked whole-order cancellation returns `CANCELLATION_BLOCKED` with plain reasons rather than `FINANCIAL_DISPOSITION_REQUIRED`. See [corrections](corrections.md).

P14 implementation note (22 December 2026): a day is open until one recorded close; there is no separate closing state. Work carried over keeps its original dates, and later resolution is shown next to the saved close. See [day close](business-day-close.md).
