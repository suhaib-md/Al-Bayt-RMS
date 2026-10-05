# Implementation plan and decision register

**The detailed, authoritative working plan is now [AGENTS.md](../AGENTS.md).** It contains P00–P23, optional O01–O09, subphases, dependencies, review gates and acceptance-test mapping. This document is a short background summary only; follow [current progress](planning/progress.md) for the active phase rather than treating this summary as a status record.

Authority: AB-RMS-SRS-002 v2.0. Current delivery: **P03/P04 development foundations plus complete P05 restaurant configuration/local catalogue ready for phase review**, not M1 completion. Client approval, production activation or commercial terms are not inferred from technical implementation. [P05 evidence](testing/p05-completion.md) records the verified scope; P06 has not started.

| Milestone / requirements | Foundation coverage | Remaining work |
| --- | --- | --- |
| M0 / ENV, Section 19 | Proposed stack and local configuration | Approvals, hardware, printer proof, commercial agreement |
| M1 / ACC, MEN, TBL, ORD, KIT | Foundation, staff identity/session/approval, versioned settings and local catalogue using synthetic configurations | Final owner/catalogue/tax configuration/recovery, business day/tables, saved orders, idempotent KOTs, consistent backup and client acceptance |
| M2 / BIL, PAY, DAY | Integer paise variant prices only | Tax, invoices, sequences, splits, payments, refunds, close |
| M3 / KIT, PRN, REP, SYN | Explicit unconfigured health states | KDS, print recovery, reports, exports, Sanity polling |
| M4 / DAT, SEC, NFR, BKP, DEP | Migration checksums, FK/WAL, rollback tests, isolated environments, build manifest and P04 session/permission controls | Integrated security, concurrency/performance, restore, installer and guides |
| M5–M6 / UAT, SUP | Acceptance source retained | Client UAT, training, go-live and handover |

No optional OPT-01–09 modules are enabled. The public website is unchanged. WhatsApp remains a manual handoff. Fulfilment, invoices and payments must have separate lifecycles. Printing must be English. No tax assumption or invented halal certification is included.

The table below is a topic summary. Current answers and open portions are recorded in the [decision register](planning/decisions.md); proposed defaults are not approvals.

| ID | Decision | Gate |
| --- | --- | --- |
| DEC-01 | Laptop, OS, permissions and storage | M0 |
| DEC-02 | Printers, drawer, KDS and network | M0 |
| DEC-03 | Tables, concurrent sessions and workload | M0 |
| DEC-04 | Accountant-approved taxes, prices, series and adjustments | Before financial implementation |
| DEC-05 | Discounts, cancellation/refund and availability permissions | Before workflow implementation |
| DEC-06 | Cash/UPI and optional payment methods | M0 |
| DEC-07 | Business day, carry-forward, cash and table clearance | Before close implementation |
| DEC-08 | Backup destination, retention, encryption and ownership | Before backup implementation |
| DEC-09 | Optional modules selected in writing | M0 |
| DEC-10 | Menu, modifiers, charges and Sanity ownership | Before catalogue integration |
| DEC-11 | Customer data, retention and export | Before go-live |
| DEC-12 | Budget, milestones, source terms and support | Before development starts |
| DEC-13 | English UI and receipt wording | Before UI/print approval |

The current P04 slice implements one-time development bootstrap, staff sessions, lock/failure interfaces and server-enforced capabilities with synthetic accounts. Its [development evidence](testing/p04-development-evidence.md) is ready for user review. Real owner setup, recovery identity, final DEC-05 limits and activation are suspended while the owner is unavailable. Later phases add menu settings, table sessions, atomic saved-order changes, incremental KOT/print jobs and consistent backup. Use simulated printer adapters during development until actual hardware is tested.

Expand SRS Appendix A to individual requirement IDs and negative-case tests during each slice. AT-01–22 remains pending; scaffold tests do not substitute for UAT.
