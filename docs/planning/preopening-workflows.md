# P01.1 — Pre-opening workflow model and configurable assumptions

Date: 17 September 2026. The restaurant **has not opened**; no current staff practice, peak-load history or outage procedure is asserted. The user directed development to proceed without those answers, with adjustable behaviour and final client confirmation later. This replaces the requirement to obtain an observed-service walkthrough now.

Status: **Development workflow model complete; client answers deferred.** This is not client UAT, accountant approval or implemented functionality. The 15 original questions plus related setup questions are retained in [client questionnaire](client-questionnaire.md).

## Development workflow

1. A named staff member opens the configured business day and seats a party or creates a takeaway order. Table count/capacity/labels and permitted staff capabilities are configurable.
2. Staff select catalogue items, required portions/modifiers and optional notes. Server validation/snapshots protect accepted records. Hold/save does not send food to the kitchen.
3. Explicit Send KOT dispatches only new unsent quantities. A durable job targets a configured printer adapter; KDS displays authoritative tickets when enabled. Development uses simulated adapters until devices are selected.
4. Staff record additions separately; sent-item changes produce amendments and required approval under policy. Kitchen preparing/ready and counter served/collected are separate transitions.
5. Staff preview/split draft quantities, issue a financial snapshot and record cash/manual UPI. Both payment-before-fulfilment and payment-after-service are supported. Unverified UPI never settles a balance.
6. Later additions use additional bills. Invoice corrections, payment reversals and actual refunds are separate linked actions; issued history is preserved.
7. A table is released only when fulfilment and financial obligations are resolved, under the configured departure/clearance policy. Cash close records exceptions and triggers backup.

WhatsApp remains a manual review/source reference, not automatic online acceptance. Required operational documents are English KOT, amendment, draft bill, final/duplicate receipt and agreed reports/exports. Their final text, printer layout and accountant fields remain questionnaire items.

## Adjustable policy versus fixed integrity rules

| Area | Development assumption / configurable boundary | Never loosen through configuration |
| --- | --- | --- |
| Accounts/devices | Owner/operator/kitchen capability matrix; cashier or waiter entry over approved LAN; development fixtures use named synthetic staff | No shared backdoor, client-only role checks or kitchen financial/contact leakage |
| Tables | Seeded test layout may use 12 tables × 4 seats; labels/count/zones/capacity editable | No conflicting active occupancy or orphan sessions |
| Seating | Guest-count requirement and clearance preference adjustable within SRS | Payment alone cannot release a table while food remains unresolved |
| Dispatch | Paper, KDS or both via selected operational configuration; explicit incremental dispatch | No duplicate KOT/preparation from retry; no false physical print success |
| Approvals | Default test profile conservatively requires owner approval for sent cancellations, refunds and restricted discounts; limits remain settings | Audit, approval identity and retained original financial documents are mandatory |
| Takeaway | Both prepay/pay-at-collection; optional name/phone; adjustable estimates/packing notes | Anonymous counter sale remains possible; no assumed payment confirmation |
| Menu | Data-driven portions/modifiers/charges, quantity/note limits and source mappings | Exact money, validated inputs, immutable accepted snapshots |
| Tax/invoices | Generic inclusive/exclusive/registered/unregistered profile engine with labelled synthetic fixtures; production setup must require explicit approved configuration | Never infer actual GST, silently use a test rate/series, rewrite issued snapshots or reuse numbering |
| Business day | Explicit opening/close; configurable reminder, float, variance and carry-forward authority | Midnight cannot silently rewrite existing business-date associations |
| Recovery | Pluggable destination, validated retention settings and synthetic restore drills; separate-destination status remains truthful | Copying open SQLite main file is not a verified backup; no blind queue replay after restore |
| Privacy | Optional customer fields, role-restricted export and retention policy | No deleting mandatory financial/audit relationships through a convenience setting |

These are authorised **development assumptions**, not final production defaults. Each implementation slice must name its assumptions, distinguish synthetic configuration from production activation, and test at least two meaningful settings where variability affects behaviour. Exact policy numbers come from documented SRS proposals or explicit synthetic fixtures, not invented client answers.

## Synthetic walkthroughs to carry into tests

| Scenario | Example sequence | Required outcome |
| --- | --- | --- |
| Prepaid takeaway | TEST order A issued/settled while TEST item X is preparing | Paid invoice remains unchanged; kitchen work continues |
| Later addition | Add TEST item Y after order A already has an issued bill | Additional financial document; only Y enters new KOT |
| Split settlement | TEST bill INR 200; confirm INR 80 cash and INR 120 UPI | Exact allocations; full settlement only after trusted UPI confirmation; no real tax assumption |
| Sent cancellation | Dispatch quantity 2; cancel 1 with policy-required approval | Original ticket preserved; amendment reduces relevant quantity; reason/actor recorded |
| Unresolved UPI | Record pending INR 120; trusted receipt unavailable | Pending/outstanding stays visible; close requires approved exception or resolution |
| Contention/outage | Two staff edit same table; then server disconnects | Conflict review; no browser-only success; manual fallback remains a draft for client review |

Peak workload remains provisional: configurable 10–12 four-seat tables, with the SRS's proposed 4 sessions/50 open orders used only as a labelled test target until confirmed. Potential training/error cases include missed additions, duplicate dispatch, stale prices, premature UPI confirmation and uncertain reprints; these are anticipated risks, not observed restaurant incidents.

## Implementation approach for flexibility

- Use typed, validated settings and capability checks with owner-authorised editing. Do not scatter magic numbers or make every invariant switchable.
- Separate domain rules from printer, backup and Sanity adapters; use local synthetic adapters/fixtures without provider credentials during development.
- Version/effective-date financial settings and snapshot operational records. A later answer affects new work unless an explicit audited correction/migration applies.
- Support catalogue/table expansion and additional configuration without destructive resets. Test changed settings, stale versions and retained historical records.
- Add options only when they are within baseline requirements; this instruction is not scope for a generic plugin engine, inventory, gateway or multi-branch architecture.
- Follow `design-system/` for settings screens, policy inputs, validation, persistent pending/connection/error states and all later visual work. Do not create a competing design system to expose configurability.

## Evidence and next step

Source: user's 17 September direction, SRS ORD/TBL/KIT/BIL/PAY/DAY requirements, existing decisions, design-system README and RMS handoff sections on workflow states and settings. No user-facing design change, code/schema modification or visual acceptance claim. Questionnaire IDs Q01–Q45 preserve unanswered questions and link them to DEC records.

P01.1 is ready for review as a pre-opening model. P01.2 can freeze the confirmed baseline and exclusions using this exception; discovery, hardware and accountant acceptance remain deferred rather than fabricated. Subsequent phases proceed one authorised subphase at a time with documented assumptions.
