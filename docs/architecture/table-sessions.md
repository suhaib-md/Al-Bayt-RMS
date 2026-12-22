# P06.3–P06.5 — Durable table sessions

9 October 2026. Development contract for TBL-02–05, DAT-01–03 and the AT-04/11 table subsets. The user explicitly authorised the whole Phase 6. All writes currently create isolated TEST records; production session writes reject. Client DEC-03/05/07 and final financial acceptance remain open under the pre-opening exception.

## Identity, occupancy and history

Migration 8 adds immutable session headers, versioned snapshots, events, merge lineage, original order/session references and work revisions. Only current `table_assignments` pointers are mutable. A primary key on table ID prevents duplicate occupancy; the single database worker and `BEGIN IMMEDIATE` own the entire command. Existing migrations 1–7 and their records are preserved. Legacy scaffold table rows remain separate from effective settings.

Seating requires an active business day, its exact ID, the current global grid version and latest/effective settings versions. Every selected table must be configured, active and free. Guest count must be a whole number from 1–1000 within combined capacity; this bound applies to merged parties too. Tables retain their effective ID, label, capacity, zone and settings revision in the session snapshot. The opening actor is immutable. Optional staff attribution must select an active owner/operator; omission attributes the party to the actor. Names at opening are snapshotted; history also retains actor IDs.

Every command persists revisions, assignments, audit and replay result together. The UUID key belongs to the actor and exact validated intent. Identical retries return the original acknowledgement after restart, while changed intent conflicts. Access, lock/revocation and current write permission are checked even for replay. A global event sequence conservatively conflicts on any intervening session/work command, including activity on another table; this deliberately favours review over simultaneous unrelated saves.

The authenticated grid derives indicators from committed assignments and internal work. No assignment means free. A present assignment never becomes free because money or kitchen work changes. Known unresolved money displays awaiting settlement; settled, fulfilled work displays awaiting clearance only when the captured policy requires staff clearance. Otherwise the party remains occupied or bill requested until explicit release. Unknown linked work blocks release and is conservatively treated as unsettled. Current table labels may change, but previous session snapshots do not. Immediate archival of an occupied table rejects. A previously scheduled archive can become effective while occupied: the grid retains that table with a review warning, and transfer/release remains available.

## Transfer, grouping and merge

Transfer/group replaces the source session's assignments with reviewed active free tables (its own tables may also be retained). Party identity, start time, staff, day, work links and previous snapshots remain. The party must fit the resulting capacity.

Merge previews contain both session records, combined table/guest assignments, original order/session links, invoice IDs/numbers/balances, verification evidence and blockers. Confirmation binds a server-generated SHA-256 preview to the source/target revisions, grid and settings. Revalidation runs inside the write transaction; stale reviews reject. Unknown/conflicting work evidence blocks merging. Failure rolls back both participants, every pointer, lineage, audit and result.

The source gains a `merged` revision pointing to the surviving target. The target gains the combined assignments/guest count and retains its own identity/opening attribution. Either party's bill request survives. Staff clearance wins if either captured policy requires it. Original order/session links and invoice references are retained, never reassigned or renumbered. Recursive indexed lineage includes earlier merged sources. Future work updates on a source order revise the surviving root, invalidating old previews.

These are dependency-reference tests, not issued financial-document tests. P11/P12 must prove the same identity and allocation invariants using actual issued invoices, split bills, payments and corrections.

## Explicit release and approval

Release requires a current preview, printable English reason, explicit guest departure and explicit staff clearance when the session captured that requirement. Pending clearance uses the conservative staff-confirmed development fallback. An alternative departure-confirmed setting disables the awaiting-clearance indicator but still requires explicit departure and a release command. No payment or fulfilment callback deletes occupancy.

| Dependency state | Release rule |
| --- | --- |
| No linked orders/invoices | Explicit departure and applicable clearance |
| Linked work fully verified and resolved | Same explicit flow |
| Missing or conflicting work verification | Reject; no exception can bypass it |
| Verified kitchen, unissued billable quantity, pending payments, invoice balance or refund obligation | Reject unless the effective owner-exception policy and a fresh exact owner grant permit it |

Pending/disabled exception policy never permits bypass. An allowed grant binds the requester, `table-session.release-exception`, session ID, next revision, exact reason and total invoice balance plus refunds in integer paise. Amounts and counts use checked integer aggregation. The grant is consumed atomically with release/audit/result; rollback leaves it unused. Secret credentials/tokens are transport-only and excluded from persisted intent, snapshots and evidence. Release closes the session and removes only current table pointers. Unresolved work, original invoice identities and amounts remain accessible through recorded history; an exception does not settle or forgive them.

## Settings and future producers

Optional `limits.tableSessionWriter` supports pending/owner/operator; omitted or pending means owner-only. Optional `limits.tableReleaseException` supports pending/disabled/owner; omitted or pending disables exceptions. Existing JSON and request hashes preserve omitted fields without parser defaults. New policy fields are visible in owner Settings and history. Effective settings control permissions and exceptions; clearance is captured at seating and preserved across later configuration changes.

Internal `linkSessionOrderInTransaction` and `recordSessionWorkInTransaction` require an existing transaction. They cannot be called through HTTP. Linking requires the current active root/day/version and retains the original session ID. Work requires an existing link and optimistic work version; previously recorded invoice ID/number pairs cannot disappear or change. Duplicate invoice balances are counted once and inconsistent copies fail verification. Simulations cannot verify production work.

P07 must link every saved dine-in order in the same transaction as its authoritative order mutation. P08/P11/P12/P13 must derive work from actual kitchen/ledger records inside the same producer transaction, then record the session revision/audit. Never accept these counts, amounts or `evidence` flags from a browser. Refund counts must reflect actual obligations without duplication. P12/P14 must complete prepaid/settlement, day-close/carry-forward and unresolved-exception regression tests. There are currently no order, invoice or payment producers, and no claim of financial-flow acceptance.

## API and realtime

- `GET /api/v1/tables/sessions/history` — 20 events, optional positive `beforeSeq` cursor.
- `GET /api/v1/tables/sessions/:id` — current record/work and 50 revisions, optional positive `beforeVersion` cursor.
- `POST /api/v1/tables/sessions/preview` — strict move/merge/release proposal; CSRF-protected read, no mutation.
- `POST /api/v1/tables/sessions/{seat,move,merge,release,bill-request}` — strict `{payload, approvalToken}` envelope, CSRF/origin plus UUID idempotency key.

Reads require an unlocked owner/operator, trusted origin and `tables.view`, and do not extend idle sessions. Writes require `tables.manage` and the effective writer policy. Kitchen and cross-site access reject. All responses are no-store. Grid staff choices expose only active owner/operator IDs and display names, bounded to 500 choices; no credentials or unrelated financial configuration.

The worker emits a version-only committed hint after the command returns. Replay/failure emits none; a two-participant merge emits one final hint. Before sending through `/staff`, the server rechecks the socket's unlocked session and table-read capability without extending idle time. Browsers refetch the API. An open dialog freezes its review if a hint or disconnection arrives; socket payloads never create authoritative local assignments.

## Operator UI and design

Selected-table panels offer seating, transfer/grouping, merge, bill request and departure/clearance when permitted. Native modal dialogs reuse existing form/panel/token conventions, with focus wrapping, Escape cancellation and focus return. Guest/reason errors are associated with their fields. Merge/release review displays linked identities and explicit TEST simulation labels. Confirmation is unavailable before detail/preview review, during save, or after a stale/disconnected review.

An uncertain response freezes the submitted values and UUID for identical retry or checking saved tables. Busy actions disable duplicate controls and cancellation. Leaving an open draft warns; no client success is shown before a durable acknowledgement. History shows real recorded revisions, attribution, old labels, linked work and outstanding amounts after release/merge.

Design sources: package README evidence labels; RMS handoff global layout, Tables, dialog/form/state/accessibility guidance; visual-spec identity/typography/geometry/motion; components-and-interactions RMS reuse boundaries; audit-and-differences contrast/focus/persistence; brand/RMS/Tailwind/JSON tokens; visual reference and `qa/1440-tables.png`. Existing `.ab-rms`, fonts, palette, 208px/64px shell, 140×116px tiles, 16px gaps and ≥44px controls are retained. No new visual theme, asset or design exception. [Phase evidence](../testing/p06-completion.md) records actual viewport/manual comparisons.

## Final configuration and acceptance

Q03/12/21/26/29, DEC-03/05/07/13 cover party limits, table inventory, staff attribution/writer permissions, clearance preference and owner exceptions. Current bounds/fallbacks and TEST policy fixtures are adjustable development assumptions, not owner approval. Confirm them before production activation. M1 still requires P07–P09; client/accountant/hardware and full AT-04/11/14 remain pending. Next eligible slice after phase review is P07.1 only.

P14 update (22 December 2026): a table still seated at close is listed as open work. When it is carried over, the party keeps its table and can order, move, ask for the bill and leave on the next day. Parties from different days still cannot be merged. See [day close](business-day-close.md).
