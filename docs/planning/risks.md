# Risk and blocker register

Established in P00.3, 16 September 2026. All rows are open unless explicitly updated. A risk is not proof that a failure has occurred. An unknown decision blocks its affected work, not unrelated preparation. See [decisions](decisions.md), [traceability](requirements-traceability.md) and [phase plan](../../AGENTS.md).

**17 September gate update:** the user authorised pre-opening development using configurable assumptions. References below to client answers “before implementation” now mean before client-specific activation/acceptance; they do not block generic engines, settings or simulated adapters. See AGENTS.md Section 1.5. Actual-device proof, accountant confirmation and recovery/go-live evidence remain required before production use. No risk is closed merely by deferring its answer.

| ID | Risk / trigger | Consequence | Mitigation / required evidence | Owner / affected gate |
| --- | --- | --- | --- | --- |
| R01 | Windows 11 selected but actual laptop uninspected (DEC-01) | Packaging/performance assumptions may not fit the machine | Record hardware/browser/permissions/storage; test actual client installation | Developer + owner; P01.3, P20–P21 |
| R02 | Printers not selected or purchased (DEC-02) | Unproven interface, encoding and recovery behaviour | Use labelled simulator for development; actual-model proof before hardware commitment/acceptance | Developer + supplier + owner; P01.3/P08/P15 |
| R03 | Table estimate and workload provisional (DEC-03) | Fixed UI/data or unrepresentative load testing | Configurable tables/capacity; confirm devices/peak volume before workload sign-off | Owner + developer; P01.3/P06/P19.4 |
| R04 | Tax/registration/series unconfirmed (DEC-04) | Incorrect invoices and financial reporting | Block affected finance implementation until accountant-approved rules/examples; never infer GST | Accountant + owner; P10/P11 |
| R05 | Permissions/discount limits unresolved (DEC-05) | Unauthorised or inconsistent staff actions | Approve capability/limit matrix; enforce API roles and bound approvals | Owner + developer; P04/P05/P07 |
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
| R17 | LAN enabled before auth/HTTPS/guest isolation | Unauthorised staff-service access | Preserve localhost boundary until access controls/network trust are validated | Developer + owner; P04/P20/P21 |
| R18 | Source recovery confused with database recovery | Lost transactions after Git/reset/rollback | Git only protects committed source; never restore live data via Git; use verified backup/reconciliation | Developer + owner; P00.4/P18/P20 |
| R19 | Source checksums/driver compatibility untested beyond scaffold | Failed updates or inaccessible restored records | Preserve applied migrations, verify future-schema/failure cases and runtime compatibility | Developer; P02/P03/P20 |
| R20 | Scope expands while initial baseline is unfinished | Unreviewed dependencies and delayed core delivery | Baseline-only direction; optional modules require separate change/acceptance | User + developer; P01/P23 |

## Update template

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

- DS-01 / open: handoff page-title weight 400 and panel heading 16px conflict with reusable CSS 500/18px. Owner: developer/user design direction. Gate: affected P03.6 visual implementation. Mitigation: preserve sources and obtain a recorded resolution; [screen specification](../design/rms-screen-spec.md). No visual acceptance claimed.
- P02 runtime feasibility / unverified: the proposed database executor, bounded lock retries and live-backup API need verification on the pinned runtime and actual Windows hardware. Owner: developer; gates P03/P09/P19. Retain adapter boundaries and measure rather than certify performance from design.
