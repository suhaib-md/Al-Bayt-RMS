# P02 architecture and design pack

17 September 2026. Status: **Development design complete, ready for review; not implemented or client-accepted.** Applies to the selected single-restaurant baseline and the pre-opening exception in AGENTS.md Section 1.5.

| Subphase | Deliverable |
| --- | --- |
| P02.1 | [Deployment decisions](deployment-decisions.md) |
| P02.2 | [Lifecycles and invariants](lifecycles.md) |
| P02.3 | [Records and transactions](data-transactions.md) |
| P02.4 | [HTTP and realtime contracts](api-contracts.md) |
| P02.5 | [Screen and print specification](../design/rms-screen-spec.md) |
| P02.6 | [Datasets and verification scenarios](../testing/design-test-plan.md) |

Inputs: [scope baseline](../planning/scope-baseline.md), [configuration contract](../planning/configuration-contract.md), [questionnaire](../planning/client-questionnaire.md), [SRS](../requirements/source/Al%20Bayt%20RMS%20SRS.md), existing source and `design-system/`. At P02 review these documents prescribed future work rather than implemented endpoints or tables, and schema version 1 remained unchanged. The P03 implementation update below records the subsequent foundation work. No original SRS, extracted design snapshots or production data were modified.

Review limits: real hardware/network, accountant profiles and client policies remain deferred. The design-system typography discrepancy was open at P02 review and has since been resolved by user direction in P03. Architecture review is not a promise of measured performance or actual-device support.

Historical P02 next step: reproduce the setup in P03.1, then implement reviewed foundations in bounded subphases. That work is now complete as recorded below; the same bounded-slice rule remains in force.

P03 implementation update (18 September 2026): schema 2 and the worker/command/shell foundations are implemented; [P03 evidence](../testing/p03-completion.md) distinguishes completed foundations from the future architecture above. DS-01 was resolved by the user and applied.

P04 development update (2 October 2026): schema 4 and the generic staff identity/session/authorisation boundary, access UI and failure states are implemented with synthetic accounts and ready for review; see the [P04 evidence](../testing/p04-development-evidence.md), [access-control boundary](../security/access-control.md) and [current progress](../planning/progress.md). Owner recovery identity, final DEC-05 policy, production bootstrap, LAN activation and client acceptance remain open.

P05.1 development update (2 October 2026): schema 5 and the [restaurant settings contract](restaurant-settings.md) implement immutable, effective-dated snapshots and owner-confirmed durable writes with a responsive settings/history UI. [Evidence](../testing/p05-1-configuration-evidence.md) records the development verification; financial execution, actual client values, equipment and production activation remain pending.

P05 completion update (3 October 2026): schema 6 and the [local catalogue contract](local-catalogue.md) add stable items/portions, validated modifiers/explicit charges, atomic import, local override/availability authority, menu maintenance/browsing and the P07 snapshot boundary. [Phase evidence](../testing/p05-completion.md) distinguishes development completion from client acceptance, live Sanity and financial/order execution.

P06.1 development update (5 October 2026): additive schema 7 and [explicit business-day opening](business-day-opening.md) add exact counted cash, one active day, durable retry/conflict handling and reminder-only cutoff. Table sessions, cash movements/close and production activation remain pending.

P06.2 update (9 October 2026): P06.1 is reviewed and committed as `4a99b7d`. [Table configuration/grid](table-grid.md) reuses versioned settings, adds persisted row order and stable-ID retention, protected owner/operator reads and state presentation. Schema remains 7; real sessions and billing/clearance integration are later dependencies.

P09 update (11 October 2026): additive schema 11 and the [backup and recovery contract](backup-recovery.md) add verified live snapshots with manifests, scheduled/manual runs and a close-trigger interface, policy retention, checksum-verified separate copies and an isolated restore tool. [Evidence](../testing/p09-completion.md) and the [M1 review record](../testing/m1-review.md) record verification and limits; DEC-08 and in-place restore (P18) remain open.

P10 update (25 October 2026): the [calculation contract](billing-calculation.md) adds exact integer-paise primitives, rule set AB-CALC-1 for discounts, inclusive/exclusive tax and final rounding, item-quantity split and partial-credit arithmetic, discount authority with exact approval binding and a read-only bill preview. Rules and fixtures are development proposals pending DEC-04; see [financial cases](../testing/financial-cases.md) and [evidence](../testing/p10-completion.md).

P11 update (22 December 2026): additive schema 13 and the [invoicing contract](invoicing.md) add read-only and printed drafts, one-transaction final issue with a TEST number series, item-quantity splits, business particulars, immutable invoices with per-line allocations, and final/DUPLICATE receipts through the existing print queue. The series, wording and particulars are development proposals pending DEC-04/13; see [evidence](../testing/p11-completion.md).

P12 update (22 December 2026): additive schema 14 and the [payments contract](payments.md) add immutable cash and manual UPI payments with append-only states, balances worked out from confirmed postings, equal shares, approved linked corrections, payment exceptions and a TEST drawer simulation. Verifier policy, receipt wording and hardware are pending Q11/Q34–Q36 and DEC-02; see [evidence](../testing/p12-completion.md).

P13 update (22 December 2026): additive schema 15 and the [corrections contract](corrections.md) add credit notes in their own series, refunds with approval, evidence and retries, and whole-order cancellation that first settles kitchen, invoice and money. The credit process, numbering and approval policy are pending DEC-04/05 and Q26/Q32/Q34–Q36; see [evidence](../testing/p13-completion.md).

P14 update (22 December 2026): additive schema 16 and the [close contract](business-day-close.md) add cash movements, expected and counted cash, the check before closing, approved carry-forward and one immutable close that requests a backup. Limits and permissions are pending DEC-07; see [evidence](../testing/p14-completion.md) and the [M2 review record](../testing/m2-review.md).
