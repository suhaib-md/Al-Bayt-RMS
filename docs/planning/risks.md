# Risk and blocker register

Established in P00.3, 16 September 2026. All rows are open unless explicitly updated. A risk is not proof that a failure has occurred. An unknown decision blocks its affected work, not unrelated preparation. See [decisions](decisions.md), [traceability](requirements-traceability.md) and [phase plan](../../AGENTS.md).

**17 September gate update:** the user authorised pre-opening development using configurable assumptions. References below to client answers “before implementation” now mean before client-specific activation/acceptance; they do not block generic engines, settings or simulated adapters. See AGENTS.md Section 1.5. Actual-device proof, accountant confirmation and recovery/go-live evidence remain required before production use. No risk is closed merely by deferring its answer.

| ID | Risk / trigger | Consequence | Mitigation / required evidence | Owner / affected gate |
| --- | --- | --- | --- | --- |
| R01 | Windows 11 selected but actual laptop uninspected (DEC-01) | Packaging/performance assumptions may not fit the machine | Record hardware/browser/permissions/storage; test actual client installation | Developer + owner; P01.3, P20–P21 |
| R02 | Printers not selected or purchased (DEC-02) | Unproven interface, encoding and recovery behaviour | Use labelled simulator for development; actual-model proof before hardware commitment/acceptance | Developer + supplier + owner; P01.3/P08/P15 |
| R03 | Table estimate and workload provisional (DEC-03) | Fixed UI/data or unrepresentative load testing | Configurable tables/capacity; confirm devices/peak volume before workload sign-off | Owner + developer; P01.3/P06/P19.4 |
| R04 | Tax/registration/series unconfirmed (DEC-04) | Incorrect invoices and financial reporting | Block affected finance implementation until accountant-approved rules/examples; never infer GST | Accountant + owner; P10/P11 |
| R05 | Final permissions/discount limits unresolved while owner is unavailable (DEC-05) | A development role fixture could be mistaken for approved operating authority | Keep conservative server capabilities and exact bound approvals; block production activation until the owner approves the action/limit matrix | Owner + developer; P04/P05/P07; production blocker |
| R06 | Day/clearance/cash policy unresolved (DEC-07) | Incorrect close or premature table release | Approve policy before dependent flows; test midnight and prepaid service | Owner + accountant; P06/P14 |
| R07 | Backup destination/retention unknown (DEC-08) | Same-machine loss or unsupported recovery claims | Confirm separate destination/key custody; verify integrity and isolated restoration | Owner + developer; P09/P18; go-live blocker if recovery unusable |
| R08 | Catalogue/Sanity ownership unresolved (DEC-10) | Bad imports or competing availability writers | Agreed source IDs, field ownership, atomic staging and versioned outgoing queue | Owner + website maintainer; P05/P16 |
| R09 | Customer-data/retention rules unresolved (DEC-11) | Excess data collection or loss of required records | Minimal data; approved export/anonymisation policy; preserve financial links | Owner + accountant; P18.5/go-live |
| R10 | Commercial/support/source terms not recorded (DEC-12) | Implied scope, deadlines or unlimited support | Separate agreement; record exceptions and support ownership without invented approval | Client + developer; applicable development/commercial gate |
| R11 | Existing scaffold differs from design system (D01–D08) | Inconsistent UI and unusable density/states | Correct through P02.5/P03.6; rendered verification against current specs | Developer + user; affected UI acceptance |
| R12 | Training mode absent from current configuration | Demonstration data may contaminate production | Add and test explicit environment isolation before training/cutover | Developer; P03.2/P21.4/P22.1 |
| R13 | Operational concurrency/idempotency not yet implemented | Duplicate/lost orders, KOTs or money | Transaction boundaries, request replay and version conflicts; crash/race tests | Developer; P03/P07–P14/P19; release blocker if broken |
| R14 | Physical print outcome can be uncertain | Duplicate food/paper after blind retries | Durable states, bounded definite-failure retry, reviewed duplicate marking | Developer + operator; P08/P15 |
| R15 | Scaffold checks mistaken for complete verification | False release/acceptance claims | Individual traceability, exact tests and actual-client evidence; keep not-run explicit | Developer + client; every gate |
| R16 | Development build mistaken for installer | Startup depends on developer tooling or paths | Package runtime/service, separate data, test clean independent install | Developer; P20/P21/P22 |
| R17 | LAN enabled before authenticated transport/HTTPS/guest isolation | Session theft or unauthorised staff-service access | P04 adds protected HTTP/staff-socket sessions but preserves localhost binding; require HTTPS trust, firewall/private-network scope and actual-device validation before LAN enablement | Developer + owner; P04/P20/P21 |
| R18 | Source recovery confused with database recovery | Lost transactions after Git/reset/rollback | Git only protects committed source; never restore live data via Git; use verified backup/reconciliation | Developer + owner; P00.4/P18/P20 |
| R19 | Source checksums/driver compatibility untested beyond scaffold | Failed updates or inaccessible restored records | Preserve applied migrations, verify future-schema/failure cases and runtime compatibility | Developer; P02/P03/P20 |
| R20 | Scope expands while initial baseline is unfinished | Unreviewed dependencies and delayed core delivery | Baseline-only direction; optional modules require separate change/acceptance | User + developer; P01/P23 |

## Update template

P05.1 update, 2 October 2026: R03/R04/R05/R06 now have typed configuration boundaries, immutable historical revisions, explicit pending/test values and owner-confirmed audited writes. Test settings are rejected in production and live invoicing stays disabled. This reduces hardcoding risk without closing DEC-02/03/04/05/07/10/13. Accountant evidence is recorded as a reference for later verification, not authenticated by this development slice. Table/day/print/policy execution, actual equipment, owner recovery and production readiness remain with their later gates. Evidence: [P05.1](../testing/p05-1-configuration-evidence.md).

```text
Risk ID / status:
Observed trigger or supporting evidence:
Impact and affected requirement IDs:
Owner / decision needed:
Mitigation and next action:
Blocking gate (if any):
Verification/evidence path:
Residual risk / accepted exception and approver:
Date reviewed:
```

Close a row only after evidence resolves it or an authorised, permissible exception is recorded. Never waive lost/duplicate financial records, incorrect totals, unauthorised access, failed core orders or unusable restore as ordinary nonblocking go-live defects.

## P02 design risks - 17 September 2026

- DS-01 / resolved: user explicitly selected handoff 400/16px. Reusable RMS CSS and rendered shell checks now agree; see [P03 evidence](../testing/p03-completion.md).
- P02 runtime feasibility / partially verified: executor ownership, bounded queue/retry and Node 24.18.0 compatibility passed in P03. Live backup API/actual hardware and workload remain P09/P19 gates.

- P03 Windows shutdown / tracked: npm/concurrently/tsx Ctrl+C may leave a fail-closed owner lock. Developer verifies owner termination and follows the [stale-lock procedure](../development-foundation.md); P20 must verify the final service supervisor and recovery lifecycle.

## P03 close-out review - 30 September 2026

- R11 / mitigated for the implemented shell: the current shell uses the approved RMS tokens, typography, responsive navigation and state patterns with recorded browser evidence. The risk remains applicable to every future feature screen.
- R12 / mitigated at P03.2: explicit training identity, separate database validation, seed guards and production exclusion tests passed. Later training/cutover phases must retain these controls.
- R13 / foundation partially mitigated: durable command replay, version conflicts and audit helpers passed, but operational order and financial integrations remain P07–P14/P19 work.
- R19 / foundation partially mitigated: migration checksums, future-schema rejection, version-1 preservation and Node 24.18.0 compatibility passed. Packaged-runtime upgrade/restore compatibility remains P20 work.

## P04 development update - 2 October 2026

- R05 / partially mitigated for generic development: server-side role checks and short-lived approval grants are implemented and tested against synthetic accounts. The grant is bound to the requester, exact action/entity/version/optional amount and reason, and cannot be replayed. DEC-05 remains open, so no development capability fixture or proposed threshold is an approved production policy.
- R17 / partially mitigated at the application boundary: staff HTTP operations use revocable sessions, allowed-origin and CSRF checks; the authenticated staff socket namespace uses a fresh post-login transport, rejects another origin and disconnects a live workspace after session revocation in browser tests. The service remains bound to localhost. HTTPS/device trust, network isolation, restricted installation permissions and LAN testing are still P20/P21 gates.
- Owner recovery / open production blocker: there is no anonymous owner reset, permanent master password or developer bypass. Because the owner and recovery identity are unavailable, the verified maintenance recovery procedure and production owner bootstrap are deliberately suspended. See the [access-control boundary](../security/access-control.md).
- Synthetic-fixture handling / mitigated for this slice: tests use isolated TEST accounts and the browser fixture creates a random password outside source control. This does not provide or imply live credentials.

## P05 development update — 3 October 2026

- Catalogue loss/history / partially mitigated: complete validation, stable-ID/archive retention, immutable revisions, migration/reopen and atomic-failure tests preserve the last valid catalogue and detached snapshots. Actual order integration remains P07 and full recovery remains P09/P18.
- Source/local competing writers / locally mitigated: imports retain local availability and overrides; approved overrides preserve master price and expire by server time with audit. Live Sanity adaptation, outgoing queue, publication conflicts and website staleness remain P16; no successful publication is claimed.
- Unconfirmed writes / mitigated for P05: UUID replay, optimistic versions and atomic grant/revision/audit/result are verified; browser freezes and retries the identical submitted save after a lost response.
- Unapproved menu/tax/permissions / open final-configuration obligation: TEST/pending values stay explicit, invalid tax references block selection review and production rejects test configurations. Final Q22–Q26/Q29/Q31, DEC-04/05/10/13 and accountant/client acceptance remain required before activation.

## P06.1 development update — 5 October 2026

- DEC-05/07 policy risk remains: owner-only and today/yesterday are labelled development fallbacks, not final operating rules. Q26/Q28 record the configuration obligation; production opening rejects until activation.
- R13 / opening subset mitigated: one active marker, exact float, atomic audit/result, conflict/replay, restart and cutoff/midnight tests cover P06.1. Table sessions, orders, cash movements and close remain later slices.
- Migration 7 preserves immutable opening facts and old settings/catalogue/results. The current active marker has no close/reset API; P14 must add the audited close transition by a new migration, and P20 must implement the production activation/schema gate. No reopening demo justifies deleting operational data.

## P06.2 development update - 9 October 2026

- Table configuration/history subset: versioned effective settings and stable IDs preserve rename/reorder/archive history, with durable approved writes and restart checks. Legacy scaffold rows do not supply the count. Q21/DEC-03/13 still governs final inventory and usability.
- TBL-02/04/05 remains conditional: only the internal state projection/renderer is evidenced against synthetic assignments. P06.3 must feed committed unique occupancy and save immutable session snapshots; P11/P12/P06.5 must provide authoritative billing/settlement/clearance facts. The actual grid exposes seating unavailable and has no fake-state write endpoint. No full operational acceptance from previews.

## Phase 6 development update — 9 October 2026

- Seating concurrency/history risk is mitigated for generic development: unique current pointers, atomic commands, grid/session/settings conflicts, immutable snapshots, actual two-device races, replay/restart and migration-preservation evidence now pass. Committed version hints require fresh read permission and never replace an API acknowledgement.
- Transfer/merge corruption is locally mitigated: both participants/pointers/lineage/audit/result roll back together; original order/session and invoice reference identities remain. Chained lineage, conflicting invoice evidence and oversized merged parties have regressions. Actual issued-document/payment allocation tests remain P11/P12.
- Premature release remains conditional on later producers: explicit departure/clearance, complete internal verification and fresh allowed owner exception are implemented. Unknown work cannot be overridden; exceptions retain tasks/balances. P07/P08/P11/P12/P13 must link/derive every actual producer transaction; P12/P14 must finish prepaid/settlement/carry-forward regressions before integrated acceptance.
- Settings scheduling/scale need final review: a pre-scheduled archive becoming effective while occupied retains a visible review warning and safe transfer/release. The 1000-party/100-definition/500-staff-choice technical bounds and conservative global conflicts need Q03/21/26/29 validation. No new client value is inferred.
- Production activation, real owner recovery, hardware/network, backup/restore and accountant/client acceptance remain open. No phase-6 development checkpoint authorises live trading or completes M1. [Phase report](../testing/p06-completion.md) tracks the conditional gates.

## Phase 7 development update — 11 October 2026

- Durable order loss/duplicate/history risks are mitigated for generic development: immutable accepted snapshots, transactional reference/session linkage, atomic rollback/audit/approval/result, actual two-device conflicts, replay/restart and populated version-8→9 preservation pass. Browser uncertainty keeps the exact actor/key/intent through lock and later denied retries; actor-scoped outcome lookup verifies an original commit. [Evidence](../testing/p07-completion.md) records 76 backend tests and 82 distinct browser scenarios.
- Premature release/cancellation remains conditional: actual unsent/unbilled dine-in work now blocks release and survives merge. Sent/allocated/linked financial guards are tested against visibly labelled internal TEST simulations. P08/P11–P14 must supply actual audited producers/corrections before full ORD-06/08–10, AT-05/11, settlement/completion or client acceptance.
- Privacy and policy remain final-configuration obligations: optional customer fields allow anonymous sales, list/hints omit contacts and no personal data/grant secrets enter browser storage or retained evidence. Server TEST revisions retain metadata; production retention/anonymisation/export remains Q40/DEC-11 and P18. Missing writer is owner-only and missing cancellation policy requires fresh owner approval; Q26/DEC-05 is still open.
- Technical bounds and historic-query performance require final workload review: 99 default/1–999 configured quantity, 100 lines/charges, snapshot/order size bounds, list/history cursors and conservative root conflicts are development constraints. Q29/DEC-03/10/13 and P19 must validate real peak menu/order/history volumes. No performance/client-device sign-off is claimed.
- Production activation, accountant/tax policy, owner recovery, real printers/network, verified external backup/recovery and M1 remain open. P07 introduces no deployment or permission to trade.

## Phase 8 development update — 11 October 2026

- R13 duplicate/lost kitchen work is mitigated for generic development: ticket, sent quantity, session work, print request, audit and replay commit together; competing dispatches and exact retries yield one KOT; mid-transaction failure leaves nothing partial. [Evidence](../testing/p08-completion.md) records 85 backend tests and 92 browser scenarios. Load and full crash matrices remain P19.
- R14 uncertain printing is mitigated in software only: durable states, at most three definite pre-send retries, uncertainty after any possible transmission, owner review and DUPLICATE marking are verified against the labelled simulator. Blind retransmission is not possible, but no real device behaviour is proven.
- R02 remains open and now carries the Phase 8 hardware debt: no printer model, interface, encoding, width, cut or drawer is verified, and P08.4 has no hardware adapter. Simulator acceptance must not be read as printer compatibility; DEC-02/13 and P15/P21 hold the actual-equipment tests.
- A restored or copied installation could replay pending print work. Automatic delivery is suppressed by the print pause flag, production and maintenance modes, but the full restore procedure must prove this in P09/P18 before any recovery claim.
- Sent-change authority and loss wording are development proposals: fresh owner approval for every sent amendment and an explicit prepared loss/waste reason. Q26/DEC-05 must confirm them; no stock or cost effect is recorded.
- Production activation, accountant/tax policy, owner recovery, real printers/network, verified backup/recovery and M1 remain open. P08 introduces no deployment or permission to trade.

## Phase 9 development update — 11 October 2026

- R07 is reduced in software but remains open: verified hourly/manual backups, retention, checksum-verified separate copies and truthful disconnect/same-drive reporting pass 109 backend tests and 102 browser scenarios. [Evidence](../testing/p09-completion.md). No separate destination exists yet, so every current copy would be lost with the computer. DEC-08 is a go-live blocker.
- R18 is addressed by a distinct mechanism: application backups and the recovery command are independent of Git, and the runbook says so. Source checkpoints still protect code only.
- A backup pauses other requests while it is copied. This is immaterial at development volumes and unmeasured at the agreed workload; P19 must measure it against the latency targets before any claim.
- Usable copies are judged by presence and recorded size between full checks; full checksum and integrity verification happens at creation, at each separate copy and at restore. Silent corruption of an old copy at rest would be detected only then. Periodic re-verification belongs to P18.1/P23.2.
- Restored copies cannot replay printing: unfinished requests are marked for review and sessions are signed out. Financial sequence reuse after restore is not yet guarded because no invoices exist; P18.3 must block issuance until numbers are reconciled.
- Backups are not encrypted. They contain staff credential hashes and any saved customer contact fields. Destination custody and encryption remain Q38/DEC-08 and must be settled before real data is stored.
- Production activation, accountant/tax policy, owner recovery, real printers/network, the client recovery drill and M1 acceptance remain open. P09 introduces no deployment or permission to trade.

## Phase 10 development update — 25 October 2026

- Wrong totals from floating-point or inconsistent rounding are mitigated in software: integer paise, one rounding module, reconciliation checks in every test and 26 hand-derived cases pass (150 backend tests). Four deliberate rule breakages were each caught by the tests.
- The tax rules themselves are unapproved. The rounding stage, inclusive extraction, charge discountability and final rounding could all differ from the accountant’s requirements. Pending configuration is refused and every result is labelled TEST, so no figure can pass as approved; DEC-04 remains a blocker for P11 issue and go-live.
- Mixing lines priced under different tax or rounding settings is refused rather than silently combined; P11 needs an explicit, audited way to re-price or bill such orders.
- Discount approvals are bound to the exact order version, calculation, amount and reason and are used once. They are not yet consumed by any stored document; P11 must call the binding inside its issue transaction.
- Production activation, accountant/tax policy, invoice series, payments, real printers/network, the separate backup destination and M1 acceptance remain open. P10 introduces no deployment or permission to trade.

## Phase 11 development update — 25 October 2026

- Duplicate or reused invoice numbers are mitigated in software: the number, invoice, allocations, documents, approval and order link commit in one transaction; numbers and series/year/sequence are unique; a refused issue consumes nothing; two simultaneous issues give one invoice; a lost response is recovered with the same request. Four deliberate breakages (reused number, missing DUPLICATE mark, re-billing an invoiced quantity, skipped approval) were each caught by the tests.
- Issued invoices cannot be updated or deleted in the database, and duplicates reprint the stored snapshot, so later menu, settings or identity changes never alter an issued invoice.
- After a database restore, issuing could reuse a number that exists on paper but not in the restored copy. P18.3 must block issuing until numbers are reconciled; until then restore is limited to the isolated P09 tool.
- The series, financial-year rule, wording and required particulars are unapproved (Q30–Q33/Q36). Every invoice now is TEST; production refuses billing writes.
- Balances equal the payable amount until P12, so an invoiced dine-in table cannot be released; this is intended but blocks the full service journey until payments exist.
- An order whose lines were accepted under different tax settings still cannot be billed; an audited re-pricing path remains open.

## Phase 12 development update — 22 December 2026

- Double payment is mitigated in software: request keys, a payment version on every new posting, an exact limit checked again by the database, and a held request with retry after a lost response. Six deliberate breakages (pending counted as paid, no limit, no reuse check, skipped approval, change counted as takings, anyone verifying) were each caught by the tests.
- Unverified UPI treated as paid is mitigated by keeping it out of the balance and takings and by a separate style and list. The check itself is manual: a staff member who confirms without looking at the account will still be believed (Q11/Q34).
- Mistakes stay visible: payments and their history cannot be changed or deleted in the database.
- Refunds do not exist until P13. Staff must not use a correction to hand money back; the screen says this and approval is needed, but the software cannot see cash leaving the drawer.
- Printed invoices do not show payments, so a customer has no printed proof of payment yet (Q36).
- Drawer opening is unproven until hardware is chosen (DEC-02). Cash float, expected cash and day close are P14.

## Phase 13 development update — 22 December 2026

- Returning too much money is mitigated in software: each refund is limited by its original payment, and each credit note by the invoice, checked by the service and again by the database. Simultaneous requests give one result. Eighteen deliberate breakages were each caught by the tests, two of them only after missing tests were added.
- A credit note mistaken for a refund is mitigated by separate records and wording: the screen says no money was returned and keeps the amount listed until a refund is completed.
- Evidence is still manual. Staff who confirm a cash or UPI refund without returning the money will be believed; the drawer and bank are not connected (DEC-02, Q34).
- The credit-note process, number series, wording and later-period treatment are not accountant-approved (DEC-04, Q32). They must be confirmed before real invoices are corrected.
- An order from an earlier business day cannot be amended in the kitchen or cancelled until carried-forward orders exist (P14). It can be credited and refunded.
- A credit note issued without printing cannot be printed later.
- If the owner is away, no credit note or refund can be approved (DEC-05).

## Phase 14 development update — 22 December 2026

- R06 is reduced but open: closing, carry-forward and cash limits work and are adjustable, but the owner has not decided them (DEC-07, Q13, Q28). The restrictive choice applies until then.
- A day closed with hidden problems is mitigated in software: open orders, tables, refunds, UPI and prints are listed, and the owner approves that exact list and count. Twenty-one deliberate breakages were each caught by the tests.
- Losing the day's records after closing is only partly mitigated: a backup is requested with every close and a failure stays visible, but the copy is on the same computer until a separate destination is chosen (R07/DEC-08).
- Cash that is taken and not recorded shows only as a difference. The drawer is not connected and there is no count per person or shift.
- If the owner is away, a day with open work or a larger difference cannot be closed. It stays open, also past midnight, and trading can continue.
- Whether sent food was handed over is not known at close until P15.
