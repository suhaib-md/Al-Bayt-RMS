# P01.6 — Pre-opening development-readiness review

17 September 2026. **P01 planning is complete under the user's pre-opening exception. P02.1 is the next development-planning step. Formal client M0 acceptance remains pending.**

This distinction is deliberate: the user authorised adjustable development despite unavailable client answers. No operational feature, client inspection, tax approval or commercial agreement is fabricated to close the phase.

## Evidence pack

| Subphase | Deliverable | Result / limit |
| --- | --- | --- |
| P01.1 | [Pre-opening workflow model](preopening-workflows.md) and [Q01–Q45](client-questionnaire.md) | Proposed workflows and synthetic scenarios recorded; no current restaurant practice to observe |
| P01.2 | [Baseline and exclusions](scope-baseline.md) | All SCP-01–08/OPT-01–09 accounted for; cash/manual UPI and baseline-only user selection retained |
| P01.3 | [Hardware/network feasibility plan](hardware-feasibility.md) | Planning envelope, simulated interfaces and actual-device checklist; no equipment inspection/test claimed |
| P01.4 | [Configuration contract](configuration-contract.md) | Configurable domains, history/integrity rules and later answer intake; no live tax/policy settings activated |
| P01.5 | [Delivery and responsibilities](delivery-responsibilities.md) | Roles, evidence format and commercial unknowns; no actual signatures or invented dates |
| P01.6 | This review, [decisions](decisions.md), [risks](risks.md), [traceability](requirements-traceability.md) | Development readiness documented; client acceptance separate |

## Confirmed direction and assumptions

- Keep React/TypeScript/Tailwind, Node/HTTP/Socket.IO and local SQLite; architecture decisions follow in P02, not a framework rewrite.
- Follow `design-system/` across all phases. Existing scaffold visual corrections remain P03.6.
- Windows 11 selected; actual machine details unverified. Adjustable 10–12 tables × 4 seats is a planning estimate.
- Cash/manual UPI only; baseline Sanity, reports, KDS and recovery are included. All optional modules remain unselected.
- Use synthetic fixture/configuration profiles and simulated adapters; generic workflows must support later settings without destructive resets.
- No production defaults inferred from unknown tax, hardware, permissions, menu, recovery or commercial answers.

## Deferred decision review

| Decisions | Development can proceed with | Required before affected live use |
| --- | --- | --- |
| DEC-01–03 | Proposed machine/workload envelope, responsive targets and printer simulator | Actual supported laptop/devices/network and performance/print compatibility evidence |
| DEC-04 | Exact generic calculation/numbering/correction engine with labelled test cases | Accountant-approved registration/profiles/series/examples |
| DEC-05/07 | Validated role/approval/day/clearance settings and conservative test policies | Owner-approved policy and trained named staff |
| DEC-06/09 | Confirmed cash/manual UPI and baseline scope | Final merchant verification procedure; separate approval for any scope expansion |
| DEC-08 | Consistent snapshot/adapter/restore implementations against test destinations | Physically separate verified destination, key custody, retention and recovery drill |
| DEC-10 | Synthetic catalogue and mapping contracts | Approved production menu, authorised Sanity ownership/mapping |
| DEC-11 | Minimal optional contacts and protected export/retention interfaces | Approved retention/anonymisation policy before destructive/live policy activation |
| DEC-12 | Explicit user-authorised development; documented responsibility framework | Actual commercial/source/support terms; no commitment inferred here |
| DEC-13 | English design-system baseline and TEST output | Approved identity/receipt text and actual printer output |

## Exit checks

- Every P01 subphase has a concrete planning artifact, with limits stated.
- All 45 deferred questions retained; all 13 DEC records remain linked rather than replaced by assumptions.
- All 208 source identifiers retain implementation ownership and verification routes; planning evidence does not promote functional test status.
- No new optional scope, public website changes, hardware purchase, production deployment or source/database reset.
- Design applicability reviewed at documentation level; no new user-facing change or rendered acceptance claim.
- No development blocker requires another client interview now. The next task is **P02.1 — confirm local deployment architecture**, following the recorded assumptions.

Formal M0/client and go-live approvals remain pending. Proceeding to P02 is permitted by AGENTS.md Section 1.5, not by pretending those approvals have occurred. Stop at P01's boundary after presenting this review; do not execute P02 in the same batch.
