# P01.2 — Baseline scope and exclusions

Version 1.0 · 17 September 2026 · Status: **Development scope recorded; ready for review.**

Authority: [SRS AB-RMS-SRS-002 v2.0](../requirements/source/Al%20Bayt%20RMS%20SRS.md), [recorded user decisions](decisions.md), and the pre-opening exception in [AGENTS.md Section 1.5](../../AGENTS.md). The user selected baseline-only scope, cash/manual UPI and configurable development before client answers are available. This records that direction; it is not a signed commercial agreement, completed implementation or production acceptance.

## 1. Included baseline

All rows are planned, not claimed implemented. Detailed acceptance remains in the SRS and [individual traceability](requirements-traceability.md).

| Area | Included deliverable | Principal requirements / phases |
| --- | --- | --- |
| Local installation | Single restaurant hosted on its Windows 11 laptop; compiled service, SQLite, private-LAN staff devices, local dashboard, restart and independent operation | ENV, DEP; P03/P20–P22 |
| Staff access | Named owner/operator/kitchen users, protected credentials/sessions, roles, lockout, revocation, approval reauthentication and audit | ACC, SEC; P04 |
| Configuration | Versioned restaurant identity and financial settings; adjustable policy limits, trading-day settings, tables and peripherals | MEN-07, DAY, PRN; P05/P06 |
| Catalogue | Validated import, English names, categories, portions, paid/free modifiers, explicit charges, availability, archive and immutable accepted-line snapshots | MEN; P05/P07 |
| Seating | Configurable table grid, capacity/guest count, sessions, transfer/group/merge, conflict protection and release/clearance rules | TBL; P06 |
| Orders | Dine-in/takeaway, optional customer details, search/quantities/notes, saved/held orders, manual WhatsApp source, durable acknowledgements, concurrency and idempotency | ORD; P07 |
| Kitchen | Incremental KOTs, immutable original tickets, amendments, partial readiness, kitchen timestamps, one queue, KDS and reconnect recovery | KIT; P08/P15 |
| Printing | English kitchen tickets/amendments, drafts/final/duplicate bills; counter/kitchen roles, durable queue, visible failures and reviewed uncertain reprints | PRN, BIL; P08/P11/P15 |
| Billing | Exact calculation engine, configurable approved tax profiles, fixed/percentage discounts, explicit charges/rounding, immutable numbered invoices and required B2B particulars | BIL; P10/P11 |
| Splitting | Item-quantity draft splits before issue; multiple/equal-share payments against one invoice with exact allocation | BIL-11/12, PAY-05; P10–P12 |
| Collections | Cash tender/change and manually verified direct UPI, pending/confirmed distinctions, references, duplicate review and linked payment corrections | PAY; P12 |
| Corrections/refunds | Distinct draft cancellation, invoice credit/correction, payment reversal and approved full/partial refund with execution status/evidence | BIL-13/14, PAY-06/07; P13 |
| Day close | Explicit opening date/float, cash movements/count/variance, unresolved-work exceptions, durable close snapshot and backup trigger | DAY, PAY-09; P06/P14 |
| Reports | Sales/collections/balances/alerts, required operational and trend reports, timing, staff history and matching CSV/English PDF exports | REP, SCP-03; P17 |
| Sanity | Approved master-field mapping/import, outbound polling, last-valid offline catalogue, locally authoritative availability queue and visible conflicts | SYN; P16 |
| Recovery | Consistent manual/hourly/close backups, manifest/integrity verification, approved external destination, retention, controlled restore and manual fallback/reconciliation | BKP; P09/P18 |
| Delivery | Security/concurrency/performance checks, runtime package, actual-hardware UAT, staff training, guides, first-service support and handover under separately agreed terms | NFR, SEC, DEP, UAT, SUP; P19–P23 |

Both prepayment and payment after service are supported. Fulfilment, financial documents and payment settlement remain independent. One configurable policy must not erase these baseline capabilities or weaken integrity requirements.

## 2. Explicitly unselected options

| ID | Not included in current baseline | Selection would require |
| --- | --- | --- |
| OPT-01 | Payment gateway and automatic provider collection/refund/settlement integration | Provider onboarding, public verified-webhook service, reconciliation and separate acceptance |
| OPT-02 | Owner reporting/access over the public internet | Reviewed secure remote connectivity, access policy and hosting |
| OPT-03 | Cloud backup upload | Client-owned destination, encryption/key custody, costs and restore proof |
| OPT-04 | Tally/other accounting connector | Actual target/version, approved mapping and accountant import tests |
| OPT-05 | Automated email/messaging notifications | Provider accounts/templates, recipient/privacy policy and delivery tests |
| OPT-06 | Automatic/direct website order ingestion | Public intake, acceptance/rejection, offline-store behaviour and abuse controls |
| OPT-07 | Customer table self-ordering | Secure session links, customer network boundary and staff acceptance |
| OPT-08 | Inventory, recipes, purchasing and costing | Units/yields/movements/counts/valuation requirements and dedicated tests |
| OPT-09 | Loyalty, attendance, reservations, delivery dispatch, aggregators or multiple branches | Separate scope and architecture/acceptance for each selected operation |

OPT-PAY-01–03 are conditional gateway requirements and remain inactive with OPT-01. Their presence in the SRS does not authorise implementation.

Other exclusions or conditional items:

- Manual external card-terminal recording is not selected; initial methods are cash/manual UPI only.
- Graphical floor-plan design and station-based kitchen routing are not selected. A simple adjustable table grid and one kitchen queue are included.
- Cash-drawer hardware is not selected; maintain an appropriate adapter boundary, but do not claim tested drawer support before model selection and verification.
- Historical-sales migration is excluded. Approved menu/opening configuration and an explicit cutover reconciliation list are included where relevant.
- Equal monetary sharing uses payment allocations on one invoice. Arbitrary equal-value separate invoices unrelated to item quantities are excluded unless approved separately.
- A website redesign, website customer accounts and automatic WhatsApp parsing are excluded.
- A full accounting ledger, profit-and-loss statement, automatic statutory filing, guaranteed filing-ready exports and automatic bank reconciliation are excluded.
- Multi-server/multi-branch operation and authoritative offline browser writes are excluded. Server-disconnected browsers must not claim writes succeeded.
- Additional print languages are excluded; baseline operational printing is English.

## 3. Public website, Sanity and local RMS boundaries

| Boundary | Included interaction | Required separation |
| --- | --- | --- |
| Branding | Reuse design-system identity/assets/components according to their documented RMS adaptations | Website source snapshots remain reference material, not editable RMS runtime code |
| Menu master | Sanity names/descriptions/images/categories and approved base-price/variant mapping; schema extension only as needed | Tax, printer/cash settings and transactional data stay local, not public CMS documents |
| Availability | RMS records operational availability locally and publishes through a durable outgoing queue | Remote content must not overwrite newer local availability; stale website data during outages is acknowledged |
| WhatsApp | Staff reviews request, current prices/availability, source/reference, and manually creates/accepts takeaway | Opening WhatsApp is not restaurant acceptance or a confirmed payment |
| Website wording/QR | Correct misleading handoff confirmation where required; validate absolute HTTPS QR links before reprint | No redesign, automated order ingestion or customer accounts included |
| Credentials/network | Server-only protected credentials and outbound polling | No public inbound port forwarding or expectation that Sanity reaches a private laptop webhook |

The sibling `../albayt/` repository stays separate. Any required external repository or live CMS mutation is scoped and authorised at the relevant implementation step; this scope document performs or authorises no live publication. Use fixtures until access/mapping is available.

## 4. Development flexibility and final configuration

The restaurant has not opened. Use [pre-opening workflows](preopening-workflows.md) and the [deferred questionnaire](client-questionnaire.md) to avoid inventing current practice. Windows 11 is selected; 10–12 four-seat tables are an adjustable estimate. Printer models, tax rules and external backup destination remain unresolved.

Build typed settings, role/capability policy, data-driven catalogue/tables and replaceable printer/backup/Sanity adapters. Version financial settings, preserve historical snapshots and test alternate configurations. Do not build a speculative universal rules/plugin engine or enable excluded modules under the name of flexibility.

Development may use labelled synthetic financial profiles, catalogue, test series, simulated printers and temporary backup destinations. Before live activation, verify real tax/identity/series, roles/policies, devices/network, external recovery and opening records. Development evidence and final client acceptance are separate; deferred answers are not implicit defaults.

## 5. Scope change procedure

For a new request record: requirement IDs, reason, baseline/optional classification, data/migration implications, security/recovery impact, dependencies, acceptance tests and effort/schedule impact. Obtain the applicable direction/agreement before implementing expanded scope. Routine configuration within the approved baseline is not automatically a new paid feature or a reason to ask the same question again.

No price, delivery date, unlimited support, equipment purchase or source licence is created by this document. Commercial terms and final client sign-off remain deferred records under DEC-12 and Section 1.5.

## 6. SCP checklist and evidence

| Requirement | Scope decision recorded here | Remaining implementation/acceptance |
| --- | --- | --- |
| SCP-01 | Full operational baseline retained in Section 1 | P04–P18 workflows and actual-client UAT |
| SCP-02 | Sanity offline copy/sync and manual WhatsApp retained | P16 integration/outage tests |
| SCP-03 | Local owner dashboard and matching CSV/PDF accountant-review exports | P17 reconciliation/access tests |
| SCP-04 | All optional modules unselected; explicit change procedure | Enforce scope throughout later phases |
| SCP-05 | No P&L or profit claim | Verify report definitions/copy in P17 |
| SCP-06 | Website/studio remain separate; RMS owns transactions/security | P02 architecture and P16 boundaries |
| SCP-07 | WhatsApp is manually reviewed/accepted with source reference | P07/P16 workflow tests |
| SCP-08 | Mapping/availability/necessary wording/valid QR boundary retained; redesign/accounts/parsing excluded | Authorised P16 website integration and QR checks |

Verification: all SCP-01–08 and OPT-01–09 accounted for against source; no optional item promoted to baseline. Scope selection evidence is the user's prior baseline-only/cash-UPI answers and current request to proceed. Client signatures are not available and are not fabricated.

Design applicability: `design-system/README.md` distinguishes proposed RMS patterns from working functionality; all future included screens must follow AGENTS.md Section 1.4. No UI, source, schema, dependency, network, database or design-system change is made in P01.2. No visual/app test pass is claimed for documentation work.

Next: P01.3 hardware/network feasibility planning under the pre-opening exception. Prepare requirements and a future verification checklist with unknowns explicit; do not ask again for unpurchased printer details or claim an actual inspection occurred.
