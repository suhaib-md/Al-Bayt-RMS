# P01.5 — Delivery, responsibilities and acceptance preparation

17 September 2026. **Development responsibility framework complete; client nominees and commercial agreement deferred.** No budget, calendar deadline, warranty, source licence or unlimited support commitment is created here.

## Responsibility framework

| Role | Responsibilities to confirm | Required input/evidence |
| --- | --- | --- |
| Client owner/authorised representative | Final scope/configuration, equipment access, staff nominees, payment verification process, backup custody, acceptance/go-live | Q01/Q26–Q28/Q34–Q45; actual names/approval authority pending |
| Client accountant | Registration/tax, document fields/series/corrections, rounding examples, export and retention requirements | Q30–Q33/Q36/Q40/Q43; approved exact cases pending |
| Developer | Configurable baseline implementation, security, tests, packaging, documentation, training and agreed defect correction | Versioned deliverables, traceability and test evidence |
| Hardware supplier/network maintainer | Compatibility information, drivers, installation access, network separation, hardware warranty/repairs | Q16–Q20/Q42; exact supplier/maintainer not appointed |
| Staff/training nominees | Use individual credentials, verify authorised payments, follow close/fallback procedures and report failures | Q01/Q11/Q13/Q15/Q42; training attendance and demonstrated tasks |

## Commercial and ownership items deliberately unresolved

- Budget, payment terms, delivery estimates and milestone dates; estimate after dependencies are better known, not from this planning table.
- Source ownership/licensing, reusable developer components and third-party licences.
- Warranty/defect period, support hours, severity/response targets, remote/on-site access, travel, maintenance pricing and operating-system support.
- Hardware purchase/repair responsibility, recurring provider/storage expenses where ever selected, and client account/key custody.
- Staff/client/accountant nominees, training dates and actual installation window.

These remain Q41/Q42 and DEC-12; generic development may proceed under the user's exception. Remote access, public publication, client signatures or purchases are not implicitly authorised.

## Delivery gates and expected evidence

| Gate | Development evidence | Final client evidence still required |
| --- | --- | --- |
| M0 | P01 scope, assumptions, deferred decisions and risk pack | Formal scope/commercial approval and hardware/financial feasibility confirmation |
| M1 | Auth/menu/tables/orders/basic KOT/consistent backup demonstrated with synthetic data/adapters | Actual configured operation where hardware-dependent |
| M2 | Exact finance/splits/payment/refund/close test cases | Accountant-approved live configuration and expected values |
| M3 | KDS, reports, recovery handling and Sanity integration with appropriate fixtures/test access | Real devices, authorised mappings and connection evidence |
| M4 | Security/performance/recovery verification, versioned runtime package and guides | Target-environment compatibility and completed required site checks |
| M5 | Installation/UAT/training preparation | Actual AT-01–22 evidence, approved opening settings and explicit go-live |
| M6 | Handover pack and supervised-service procedure | Independent operation demonstration, first-service reconciliation and acknowledgement |

Development evidence is never represented as actual client hardware acceptance. No dates are promised. Optional modules remain excluded; changed scope follows the procedure in [scope-baseline.md](scope-baseline.md).

## Acceptance evidence template

```text
Requirement / AT IDs:
App release / schema / configuration version:
Environment: synthetic / training / actual-client
Machine, browser, printer and network identifiers (protected where needed):
Dataset and prerequisite decisions:
Tester and date:
Steps and exact expected result:
Actual result and evidence reference:
Pass / fail / not run:
Limitations, defect ID and retest result:
Required reviewer / actual review status:
```

For monetary cases include exact paise totals/allocations; for concurrency record the competing requests and final records; for hardware record actual output/failure behaviour; for recovery record surviving recovery point and measured restoration. Use synthetic/redacted evidence in source control, protected references for private client records.

Block go-live for lost/duplicate money records, wrong totals, unauthorised access, failed core orders or unusable restore. Nonblocking exceptions require actual owner approval, workaround, responsible person and correction plan. Do not fill signature fields or mark tests passed because a template exists.

## Handover contents and support boundary

Versioned package/manifest, install/start/update guides, operator quick reference, approved configuration record, backup/restore/manual fallback guide, key/account custody, export instructions, UAT/defect evidence, training and support contacts. Demonstrate operation with the developer laptop disconnected. Support access after handover follows the agreed client-authorised procedure, not a permanent developer account.

Design scope: later staff guides/screens and English outputs follow design-system conventions. This responsibility document changes no UI; no visual verification required. Related requirements: SUP-01–04, DEP-02/09/10, UAT-01–03, AT-22; DEC-09/12/13 remain as recorded rather than newly signed.
