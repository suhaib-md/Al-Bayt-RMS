# P02.6 — Synthetic datasets and verification plan

Design cases to implement with each feature; **not test results**. All profiles below are synthetic and not restaurant tax advice/configuration. Source acceptance AT-01–22 remains authoritative. Fixtures use an isolated test/training installation, deterministic clock/IDs and no real credentials/customers. Seed scripts must reject production identity.

## Dataset definitions

- Named accounts TEST Owner, TEST Counter A/B and TEST Kitchen with separate credentials; disabled/locked users and revoked sessions. Credentials generated for tests, never real users or a shared production password.
- Table layouts A: 12×4; B: 10 mixed-capacity tables/zones; unavailable/archived table and transfer/merge conflict fixtures. Adjustable guest/clearance policies.
- Catalogue: TEST Rice half/full, TEST Bread, paid TEST Extra, free note, required portion, min/max modifier groups, unavailable/archived variants, long English names and invalid printable characters. Stable source revisions R1/R2; accepted order retains R1 snapshot.
- Fixed UTC clock straddling Asia/Kolkata midnight; explicit day spans midnight; separate financial-year boundary fixture. Clock movement must not reset sequences or business association.
- Print simulator modes: success-before-ack, definite pre-send failure, timeout after possible send, unknown paper state; backup destinations writable/disconnected/full/corrupt; Sanity fixture valid/malformed/partial/conflicting revision.
- Performance dataset: proposed 4 simultaneous sessions including KDS, 50 open orders, 100,000 lines; confirm final load with client later. Do not treat 12 tables as an upper schema limit.

## Exact monetary fixtures

Amounts in INR below are display equivalents of stored paise. Chosen test rules: half-up at stated line/component boundary; deterministic largest-remainder allocation ties broken by stable line ID. Accountant may select another validated profile later; historical fixtures remain reproducible.

| ID | Inputs and explicit profile | Expected result |
| --- | --- | --- |
| F01 | Two ×100.00, 10% eligible discount, 5% exclusive single-component tax, no final rounding | Base 200.00; discount 20.00; taxable 180.00; tax 9.00; total 189.00 |
| F02 | One 105.00 inclusive of 5%, no discount | Taxable 100.00, tax 5.00, total 105.00; do not add another 5.25 |
| F03 | Inclusive 105.00; 10% discount applied to gross before extraction | Gross payable 94.50; taxable 90.00; tax 4.50 |
| F04 | Three equal 1.00 lines, fixed discount 0.01, zero tax | Stable-first line discount 0.01; remaining discounts 0; totals 0.99/1.00/1.00 =2.99 |
| F05 | 100.00 base +10.00 paid extra +5.00 explicit packaging; all 5% exclusive | Taxable 115.00; tax 5.75; total 120.75 |
| F06 | 100.10 taxable; two 2.5% components, each half-up to paise | Each component 2.50; total tax 5.00; payable 105.10; profile rounding stage explicit |
| F07 | One line of three 1.00 zero-tax units; 0.01 bill discount; split 1 unit/2 units | Allocate discount shares deterministically: 0 to first child, 0.01 to second by largest remainder; child totals 1.00 +1.99 =2.99 |
| F08 | Confirm cash for invoice 189.00, tender 200.00 | Change 11.00, collection/allocation 189.00 |
| F09 | Invoice 200.00; cash 80.00 confirmed; UPI 120.00 pending then confirmed | Initially confirmed 80/outstanding 120; after verification confirmed 200/outstanding 0; retry does not add another 120 |
| F10 | Invoice 100.00, equal payment shares 3, zero tax | 33.34/33.33/33.33 in stable share order; sum 100.00 |
| F11 | Original confirmed 100.00; approved refund 30.00 fails then completes | Failure: completed refund 0, obligation 30; success: completed refund 30, remaining refundable 70; retry success unchanged |
| F12 | Float 500; cash collections 189; paid-in 50; completed cash refund 20; paid-out 30; counted 680 | Expected cash 689; variance -9; pending/failed refund excluded |
| F13 | Two quantity units at 50.00 zero tax; credit one then attempt credit two more | First eligible credit 50; remaining 1 unit/50; excess request rejected atomically |
| F14 | Unrounded total 189.49; explicit nearest-whole-INR final rounding profile | Rounding -0.49; final 189.00; original line/tax amounts unchanged |

Allocation hierarchy: allocate bill discount to original lines first by eligible value; when splitting an original line, allocate its fixed discount to child quantities by largest remainder. F04 has three original lines, while F07 has one original line divided into two children. Preserve these allocations after issue; splitting does not rerun the original bill-level allocation. Split repeated after reload must be deterministic. Adjustments reference original allocated paise, not recalculate using current profiles. Add accountant cases and additional edge cases before finance release.

## Failure, role and concurrency matrix

| Test group | Procedure / expected invariant | SRS acceptance |
| --- | --- | --- |
| T01 Auth | Race bootstrap, 5 bad attempts, disabled user, revoked HTTP/socket, operator direct owner route, approval replay on different amount | AT-02/21 |
| T02 Catalogue | Import invalid whole batch; unavailable during selection; modify R2 after R1 acceptance; archive referenced item | AT-03/16 |
| T03 Tables/orders | Two clients open one table; simultaneous stale edit; failed merge; prepaid table release denied until fulfilment/departure | AT-04/11 |
| T04 Kitchen | Dispatch 2 then add 1; original-key retry; partial ready/cancel; disconnect while amendment arrives | AT-05/06/07 |
| T05 Finance | F01–F14; concurrent invoice sequence allocation, split allocation, payment and refund reservations | AT-08/09/10/12/14 |
| T06 Independent lifecycle | Pay before ready, later addition on new document, collected order with unresolved money cannot complete | AT-11/12 |
| T07 Print | Fault before send vs after potential send; worker restart; duplicate reprint retains number and creates no new preparation | AT-13 |
| T08 Crash/retry | Kill before transaction, during writes, after commit/before HTTP response, after external send/before result | AT-17; exactly one DB outcome, external uncertainty retained |
| T09 Sync | Offline local sale/availability; remote content edit; expired credentials/malformed catalogue; same publication replay | AT-16 |
| T10 Backup/restore | Concurrent-write snapshot, checksum corruption, external drive loss, restore with issued numbers beyond snapshot | AT-18/19; no issuance until reconciliation, no automatic reprints |
| T11 Reports/privacy | Same filters across screen/CSV/PDF; formula-like contact/name input; role denial; redacted logs/exports | AT-15/21 |
| T12 Close | Midnight, pending UPI/refund, variance explanation, authorised carry-forward, post-close backup failure | AT-14 |
| T13 Package | Clean install, restart/crash, offline startup, failed upgrade, developer laptop disconnected | AT-01/22 |
| T14 Usability/load | Required breakpoints/zoom/focus/long content, 100 measured actions each, representative dataset | AT-20 |

## Evidence and test layers

Pure domain unit tests cover exact arithmetic/transitions/validation. SQLite integration tests cover actual migrations, FKs, sequences, reservations and commit/replay boundaries, not mocked success. HTTP/socket tests assert role-filtered payloads, session expiry, idempotency/error shapes and reconnect resync. Browser tests verify interaction states and real rendered design at specified sizes; native keyboard/focus checks supplement screenshots.

Hardware UAT uses actual printers/client network and cannot be replaced by simulator passes. Restore drills use a separate installation and compare exact records/totals. Performance reports record runtime/machine/network, dataset, operation count, p95 and outliers; target SRS thresholds, not only averages. Security checks include logs/bundles/download paths, CSRF and source/account rate limits.

For every result record requirement/AT IDs, app/schema/config versions, dataset, expected/actual, tester/date and evidence path using the [delivery template](../planning/delivery-responsibilities.md). Mark pass/fail/not-run explicitly. None of F01–F14/T01–T14 has been executed by this document. Test implementation follows its feature; do not delay all negative cases to P19.
