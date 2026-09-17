# P01.4 — Financial and operating configuration contract

17 September 2026. **Development assumptions defined; final client/accountant values deferred.** This is a design input for P02, not a implemented settings API/schema or an approved financial configuration.

## Policy matrix

Names below describe settings domains; exact field/schema design belongs to P02/P03. “Test profile” means explicit synthetic fixtures, not production defaults.

| Domain | Configurable inputs | Development approach | Production activation evidence |
| --- | --- | --- | --- |
| Restaurant identity | English legal/receipt name, address/contact, verified registration | TEST identity; no inferred registration | Q30/Q36; verified owner/accountant particulars |
| Tax | Registered/unregistered mode, components/rates, inclusive/exclusive basis, eligible charges/discounts, precision/rounding | Exact generic engine with labelled profiles, including zero and inclusive/exclusive cases; no live rate assumed | Q31/Q33; accountant-approved expected examples |
| Numbering/documents | Series, financial-year policy, starting point, B2B fields, approved correction document type | Distinct TEST series; immutable IDs/snapshots and sequence races tested | Q32/Q43; accountant/owner series and opening reconciliation |
| Discounts/approvals | Amount/percentage limits, role capabilities, reason requirements | Conservative named-role fixture; restricted action requires fresh owner approval | Q06/Q25/Q26; approved capability/limit matrix |
| Staff/session policy | Named accounts, PIN context, idle lock, KDS persistence, revocation/recovery | SRS proposed 10-minute operator idle/15-minute lockout may be labelled fixtures; 5 failed attempts triggers lockout | Q01/Q02/Q27; final settings and named owner |
| Payment | Cash/manual UPI, verifier capabilities, reference-review procedure | Confirmed methods only; pending UPI and partial/split settlement tested | Q11/Q34; trusted merchant-channel verification procedure |
| Corrections/refunds | Approver capabilities, method/destination, execution evidence | Linked reversals/credits/refunds; pending/failed/completed tested separately | Q26/Q32/Q35; final owner/accountant process |
| Tables/seating | Labels/count/zones/capacity, guest-count entry, clearance preference | Adjustable 12×4 test layout; transfers/merges and alternate layouts | Q03/Q12/Q21; final inventory and release policy |
| Day/cash | Trading date, cutoff reminder, opening float, movement approval, variance, carry-forward | Explicit day lifecycle; proposed 04:00 reminder only as test policy; configurable synthetic float/thresholds | Q13/Q28; final owner policy |
| Catalogue/charges | Source IDs, English names, variants/modifiers, explicit packaging, availability permissions, override expiry | Validated synthetic catalogue; no unexpected charge auto-enabled | Q22–Q25; approved menu/mapping/tax treatment |
| Operational limits | Quantity/note limits, pickup estimates, KDS attention thresholds | SRS proposed 99 quantity/200 characters/10–20 minute attention thresholds as labelled fixtures | Q29; operator approval and usability test |
| Backup | Destination, retention tiers, schedule, encryption/key custody, responsibility | Live-snapshot tests; proposed 24 hourly/30 daily/12 monthly tiers as test configuration; hourly/manual/close triggers retained | Q37/Q38; verified separate copy and restore drill |
| Recovery targets | RPO/RTO, manual fallback/reconciliation | Measure test restoration; SRS 1-hour RPO/2-hour RTO remain conditional proposals | Q38/Q39; actual recovery proof and accepted operating procedure |
| Privacy/export | Necessary optional contacts, authorised access, retention/anonymisation | Anonymous sale supported; synthetic data; no automatic deletion rule until specified | Q07/Q40; approved retention distinguishes optional contacts from mandatory records |

## Rules for future implementation

1. Use typed, validated settings with explicit unset/test/configured states; reject unsupported values and contradictory combinations. Do not use a zero tax rate or blank registration as an implicit answer to “unknown.”
2. Separate development/test/training configuration from production. Client-specific invoicing must require completed approved setup; simulator output is never labelled physical printer success.
3. Record actor, reason, effective time and version for sensitive settings. Snapshot financial inputs on accepted lines/issued documents; later settings must not rewrite history.
4. Treat active-order repricing, invoice adjustments and payment reversals as explicit authorised operations, not incidental consequences of settings edits.
5. Preserve SRS invariants regardless of selected policy: exact monetary arithmetic, no duplicate allocations, immutable invoices, durable acknowledgement, permission enforcement, append-only audit and UPI verification.
6. Exercise alternate policy settings, changed versions and historical records in automated tests. Where exact domain constraints are unresolved, expose a narrow reviewed setting instead of a universal rules engine.
7. Keep secrets server-side outside exported configuration. Administrative settings UI follows design-system forms, visible validation and pending/saved/rejected feedback.
8. Do not expand baseline scope: no gateway/card recording, inventory, automatic filing or profit claim without separate selection.

## Later answer intake

For each response to [Q01–Q45](client-questionnaire.md), record the linked DEC/SRS/settings domain, prior assumption, approver/evidence, effective date and affected test cases. Validate imports in isolation; run exact accountant cases, migration/history checks and relevant hardware/UAT. Keep unset production requirements visible until resolved. Client answers are collected near final setup, not repeatedly requested during generic implementation.

DEC-04/05/07/08/10/11 remain open/partial; DEC-06 cash/manual UPI remains confirmed. No tax profile, retention destruction, production credential or live policy is activated by this document. Design references: design-system README and RMS handoff settings/financial/persistent-state guidance; no visual change or app tests in this planning slice.
