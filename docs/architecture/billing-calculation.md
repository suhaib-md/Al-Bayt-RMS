# Phase 10 — Exact money and tax calculation

25 October 2026. Scope: P10.1–P10.5 after Phase 9 checkpoints `fcab812` and review `82e99a4`. MEN-04/07–09, BIL-07–10, the BIL-11/12/14 arithmetic and DAT-02 for read-only calculation; AT-08/09 development subsets. DEC-04 is open, so the engine runs on labelled TEST profiles only and refuses pending configuration. No invoice, number, payment or stored financial document exists yet; those are P11–P13.

## Money primitives

`src/shared/money.ts` holds the only rounding and sharing code:

- integer paise everywhere, with BigInt for intermediate products, and a ceiling of INR 1,00,00,000.00 per line, charge, bill or share;
- `roundDivide` with the configured tie rule (halves up, or halves to even);
- `allocateLargestRemainder` for proportional shares, ties to the earlier entry;
- `cumulativeShare` for successive partial credits;
- `equalShares` for 1–100 equal payment shares;
- `parsePaise` and `formatPaise` for exact text conversion.

No floating-point value takes part in a money decision.

## Engine

`src/server/calculation.ts` implements rule set **AB-CALC-1**, documented with its open accountant questions in [financial cases](../testing/financial-cases.md).

- `calculateBill(input)` returns every line part, its share of the discount, per-line and per-profile tax components, a tax summary and the totals: amount, discount, taxable, tax, before rounding, rounding and payable. Each view reconciles exactly with the others. A 64-character token identifies the inputs that affect money.
- `splitBill(calculation, plan)` divides a draft by whole item quantities into 2–20 bills. It keeps the original allocations and fails unless every quantity is placed exactly once.
- `creditLine(calculation, lineId, alreadyCredited, quantity)` gives the amounts for crediting more units of an issued line, bounded by what remains.

The engine refuses pending configuration, lines accepted under different tax or rounding settings, invalid profiles (including any rate under unregistered billing), discounts above the discountable amount or without a reason, and amounts beyond the ceiling. Every refusal is a plain English message with a stable code.

Results are labelled `origin: test` unless the financial status is approved. Approved status can only be saved with recorded accountant evidence in Settings, which does not yet exist for this restaurant.

## Saved orders and discount authority

`src/server/billing.ts` reads a saved order and builds calculation input only from what was accepted: snapshotted unit prices, extras, item and order charges, and their tax profiles. The browser names the order, its expected version and an optional discount; any price, rate, line or total in the request is rejected.

Discount authority follows the current Settings limits (proposal pending Q26/DEC-05):

- within every configured operator limit (amount, and percentage of the discountable amount): no further approval;
- above a limit, or any discount while both limits are unset: fresh owner approval, with the owner held to the same limits.

An approval is bound to the action `billing.discount`, the order and calculation token, the order version, the discount amount and the reason. `authorizeDiscountInTransaction` consumes it once inside the transaction that applies the discount. That transaction is the P11 draft or issue; Phase 10 only tests the binding.

## API

- POST `/api/v1/billing/preview` — owner or operator (`billing.manage`), signed in, CSRF and trusted origin. Body `{ orderId, expectedVersion, discount: null | { kind: "fixed", amountPaise, reason } | { kind: "percent", basisPoints, reason } }`. Returns the calculation and the discount authority with `previewOnly: true`. It stores nothing, consumes nothing, allocates no number and returns the same result for the same inputs. A stale version is refused with 409, a missing session with 401 and kitchen staff with 403.

## Design impact

No screen changes in this phase. Draft bill and discount screens arrive with P11 and will follow the design-system handoff for bills and payments. The API provides English labels, plain refusal messages, TEST origin labelling and separate rounding amounts so those screens can show them without recalculating.

## Evidence and limits

[Completion evidence](../testing/p10-completion.md) and the [calculation report](../testing/evidence/p10/calculation-report.md). Not accountant-approved; not used for any issued document; no invoice series, financial year or receipt exists yet. Next eligible after Phase 10 review: P11.1 only.
