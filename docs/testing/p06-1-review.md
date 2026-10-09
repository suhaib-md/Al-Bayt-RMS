# P06.1 development review — 9 October 2026

User scope: review and commit the current P06.1 work, then continue with the next eligible subphase, P06.2. This is a local development checkpoint, not client acceptance or production activation.

Reviewed the strict input/permission boundary, current and scheduled policy versions, exact opening cash, immutable facts, single active marker, audit/result transaction, durable replay authorization, rollback, restart and old settings payload compatibility. Also reviewed the Overview/header, shared offline handling, owner policy controls and the synthetic evidence boundary.

One recovery finding was corrected: after `INVALID_TRADING_DATE`, the form could keep stale date-picker bounds and permit another attempt against the same loaded window. It now freezes the opening fields and asks for reload/review. The browser check covers rejection, explicit discard/reload and restored opening controls. The server continues to reject out-of-window/future dates independently.

No remaining blocking finding within P06.1. Fresh npm run check:all passes: 52 backend tests, both TypeScript checks, build/release manifest and all 40 browser scenarios (21 access/settings, 10 catalogue, 9 opening). [Review summary](evidence/p06-1-review/verification-summary.json) and [date rejection/reload state](evidence/p06-1-review/day-date-reload.png) use synthetic TEST/TRAINING data. [Original evidence](p06-1-business-day-evidence.md) remains dated historical verification; final operating permissions/date/cash/cutoff policy, client equipment, M1 and production activation remain pending.

Next authorised implementation: P06.2 only. Reuse immutable restaurant settings for labels/capacities/zones and grid order. Table sessions and real occupied/billing/clearance integration remain P06.3 and later financial phases; do not create demonstration transactions in an operational database.
