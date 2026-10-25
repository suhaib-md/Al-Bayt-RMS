# Phase 10 review

25 October 2026. The user asked for a review and commit of Phase 10 (checkpoint `e0fe4b4`) before Phase 11. This is a fresh correctness review of that commit by reading the code against the SRS and the existing settings rules, not only re-running its tests.

## Finding and fix

| Finding | Consequence before the fix | Fix | Evidence |
| --- | --- | --- | --- |
| The engine refused any tax profile without components. Settings allow an unregistered restaurant to save a "no tax" profile with no components; only registered profiles must name their components. | An unregistered restaurant that set up its profiles this way could never have a bill calculated. | Unregistered billing may use a profile with no components, which carries no tax under either price basis. Registered billing still refuses such a profile, matching Settings. | `tests/calculation.test.ts`: new test failed before the fix and passes after; all 40 calculation, billing and HTTP tests pass. |

## Reviewed without change

- Exact arithmetic: every share of a discount is at most the part's own amount, so no taxable amount can go negative; inclusive extraction never exceeds the discounted price.
- Sent-quantity amendments from the kitchen already reduce the accepted line quantity, so cancelled sent items are not billed.
- Approval binding covers the order version, calculation token (which includes the discount and its reason), amount and reason.
- The preview reads only accepted snapshots and stores nothing.

Two modelling points are recorded rather than changed, because they are accountant decisions already listed in [financial cases](financial-cases.md): price basis and final rounding are restaurant-wide settings rather than per tax profile as BIL-07 suggests, and the engine bills the whole remaining quantity because nothing has been invoiced yet. P11 must bill only quantities not already allocated to an invoice.

## Gates after the fix

`npm run check`: 151/151 backend tests pass; build and manifest pass. `npm run report:calculations`: 26 of 26 cases match. No screen changed, so the browser suite is rerun with the Phase 11 gates.
