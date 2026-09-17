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

Inputs: [scope baseline](../planning/scope-baseline.md), [configuration contract](../planning/configuration-contract.md), [questionnaire](../planning/client-questionnaire.md), [SRS](../requirements/source/Al%20Bayt%20RMS%20SRS.md), existing source and `design-system/`. These documents prescribe future work, not endpoints or tables already implemented. Initial schema version 1 remains unchanged. No original SRS, extracted design snapshots, production data or dependency versions were modified.

Review limits: real hardware/network, accountant profiles and client policies remain deferred. The design-system typography discrepancy identified in the screen specification is explicitly unresolved; it does not block nonvisual architecture work. Architecture review is not a promise of measured performance or actual-device support.

Next: P03.1 reproduce the existing setup, then implement reviewed foundations in bounded subphases. Do not scaffold every proposed table/endpoint at once.
