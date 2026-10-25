# Phase 10 development evidence

25 October 2026. User scope: “review and commit this then complete the next phase”. The Phase 9 review was committed separately as `82e99a4` ([review record](p09-review.md)); this authorises P10.1–P10.5. The exact money primitives, the AB-CALC-1 calculation engine, discount authority with exact approval binding, split and credit arithmetic and a read-only server-side bill preview are implemented. **DEC-04 is open: every rule, profile and figure is a TEST development proposal and nothing is accountant-approved.** No invoice, number, receipt, payment or stored financial document exists; those are P11–P13. No client milestone, M1 acceptance, production activation or Phase 11 implementation is claimed.

| Gate | Actual result |
| --- | --- |
| Final `npm run check` | 150 backend/domain/HTTP tests pass (39 new: 32 calculation, 6 billing, 1 HTTP); TypeScript/client/server build and manifest pass; schema 12 unchanged by this phase |
| `npm run report:calculations` | 26 of 26 hand-derived cases match; [calculation report](evidence/p10/calculation-report.md) |
| Final full `npm run test:browser` | 102/102 scenarios pass across eight suites on the final build; no screen changed in this phase |
| Rule-breakage check | Four deliberate breakages (ties to the later share, exclusive tax before discount, inclusive tax added again, half-even ignored) each made the suite fail (4, 3, 5 and 1 failures); the code was restored and re-verified |
| Docs/mappings/whitespace | Local links, 208 mapped SRS IDs and `git diff --check` pass; applied migrations unchanged |

Developer Windows, pinned Node 24.18.0/dependencies, Microsoft Edge and TEST data only. No real tax registration, rate, invoice series or customer data was used. A [sanitized summary](evidence/p10/verification-summary.json) records the gates.

How the work was done: the fixture expectations were derived by hand from the written rules before the engine existed; the calculation, billing and HTTP tests were written first and seen to fail (missing modules, then a 404 for the route and a 403 where a missing sign-in should give 401). The 401 finding changed the preview to check the session before the CSRF token.

## P10.1 — Rules and examples

- [Financial cases](financial-cases.md) states the settings read, nine development rules and seven specific questions for the accountant.
- The fixture file holds 26 cases: the P02 cases F01–F07, F10, F13 and F14, plus tie rules, inclusive multi-component remainders, unregistered billing, mixed profiles, percentage rounding, charges that cannot be discounted, rounding stage, inclusive discounts, quantities, refusals, a taxed split and successive taxed credits.
- SRS BIL-10's hypothetical case gives 180.00 taxable, 9.00 tax and 189.00 payable, as stated.

## P10.2 — Exact money

- All money is integer paise with exact intermediates; one module performs every rounding and sharing step.
- Ties round up or to even as configured; shares use largest remainder with ties to the earlier entry; successive credits use cumulative shares; equal shares differ by at most a paisa.
- Amounts above INR 1,00,00,000.00 and malformed text amounts are refused.

## P10.3 — Lines, tax and charges

- Each bill reconciles exactly across parts, lines, tax summary and totals. Tax-inclusive prices are never taxed again. Final rounding is a separate amount that never changes a line or a tax figure.
- A saved order is calculated only from what was accepted on it. The request may name the order, its expected version and an optional discount; prices, rates, lines or totals in the request are rejected. A stale version, an unknown order, a missing sign-in, a wrong CSRF token, an untrusted origin and kitchen staff are each refused.
- Pending configuration, lines accepted under different tax or rounding settings, invalid profiles (including any rate under unregistered billing) and over-limit amounts are refused with plain messages.
- The preview stores nothing, consumes nothing and returns the same result for the same inputs.

## P10.4 — Discounts and authority

- One bill discount, fixed or percentage, with a reason, never larger than the discountable amount and never applied to explicit charges.
- Within every configured operator limit no further approval is needed; above a limit, or with both limits unset, fresh owner approval is required. Boundaries were tested exactly (10.00% passes, 10.01% does not).
- An approval is bound to the order, calculation, version, amount and reason; it is refused for a different amount or a changed order and can be used once.

## P10.5 — Splits and credits

- Item-quantity splits place every quantity exactly once and conserve amount, discount, taxable and tax; final rounding is applied per bill. Invalid plans are refused.
- Successive credits of part of a line add up exactly to the original line; over-credit is refused.
- Forty-line generated bills reconcile, and split back exactly, under every combination of price basis, tie rule and final rounding.

## Design verification

No user-facing design change: Phase 10 adds no screen, and the existing screens are unchanged (all 102 browser scenarios pass). The API returns English labels, plain refusal messages, TEST origin labelling and separate rounding amounts for the P11 bill screens, which will be checked against the design-system bill and payment handoff when built. No design exception.

## Self-review

Before the final gates the new code was re-read. Two changes followed: the preview now reports a missing order as not found without hiding other errors while loading an order, and split tax is matched to its profile by its full identity rather than by id and label. Both are covered by the existing tests, which still pass.

## Limits and next step

- Nothing is accountant-approved. The rounding stage, inclusive extraction, charge discountability and final rounding are open questions (Q31).
- Discount approvals are not yet consumed by any stored document; P11 must apply the binding inside its issue transaction.
- An order whose lines were accepted under different settings cannot be billed until P11 provides an explicit, audited review path.
- Line-level discounts, value-based credits and credit documents are not part of this phase.

DEC-04, DEC-05 and Q26/Q31–Q33 remain open. Next eligible after Phase 10 review: P11.1 only.
