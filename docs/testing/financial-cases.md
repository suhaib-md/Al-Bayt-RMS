# Financial cases — AB-CALC-1

25 October 2026. P10.1 artifact. **Status: development rules and hand-derived fixtures. Not accountant-approved.** DEC-04 and Q31–Q33 are open. Every profile, rate and figure here is TEST data. Nothing in this file is restaurant tax advice or approved configuration, and none of it may be activated for live billing.

The machine-readable cases are in [`tests/fixtures/financial-cases.json`](../../tests/fixtures/financial-cases.json). Every case is checked by the automated tests and listed with the engine's actual figures in the [calculation report](evidence/p10/calculation-report.md) (`npm run report:calculations`). Expected figures were worked out by hand from the rules below, before the engine was run.

## Settings the calculation reads

| Setting | Values | Source |
| --- | --- | --- |
| Financial status | pending, test, approved | Settings › Tax. **Pending refuses calculation.** Test produces TEST-labelled results; only approved is client configuration. |
| Registration | registered, unregistered | Unregistered billing may not carry a non-zero rate. |
| Price basis | tax-exclusive, tax-inclusive | Applies to every price on the bill. |
| Final rounding | nearest paisa, nearest rupee | Shown as its own amount. |
| Ties | round halves up, round halves to even | Used at every rounding step. |
| Tax profiles | up to four named components, each a rate in basis points; an unregistered restaurant may use a profile with no components | Snapshotted on each accepted line. |
| Operator discount limits | amount in paise, percentage in basis points, either or both | Settings › Permissions. Both unset means every discount needs fresh owner approval. |

Lines accepted under different values of the first five settings are not combined: the bill is refused until the order is reviewed.

## Rules (development proposal)

1. **Amounts.** All money is integer paise. Intermediate products use exact integer arithmetic. The largest amount accepted for a line, charge or bill is INR 1,00,00,000.00.
2. **Parts.** A line is the item price plus each paid extra plus each item-level charge, each multiplied by the line quantity. Order-level charges are separate one-off lines.
3. **Discount.** One bill discount: a fixed amount, or a percentage of the discountable amount rounded with the tie rule. Items and paid extras are discountable; **explicit charges are not**. The discount may not exceed the discountable amount and needs a reason. It is shared over discountable parts in proportion to their amount; leftover paise go to the largest remainders, and ties go to the earlier part.
4. **Tax-exclusive prices.** Per line and tax profile, each component is (amount − discount) × rate, rounded on its own. Tax is added.
5. **Tax-inclusive prices.** Per line and tax profile, the taxable amount is (amount − discount) ÷ (1 + total rate), rounded; the tax inside is the difference, shared between components in proportion to their rates. The price is never taxed again.
6. **Bill total.** The sum of line totals. Final rounding is a separate visible amount and never alters a line or tax figure.
7. **Split by item quantity.** Each line's amount, discount and tax are shared between the new bills by quantity (largest remainder, ties to the earlier bill). The original discount is not recalculated. The bills add up to the original exactly; only final rounding is applied again per bill.
8. **Credit of part of a line.** Each credit is the difference between cumulative shares of the original line, so crediting every unit returns exactly the original line and never more.
9. **Equal payment shares.** Shares differ by at most one paisa; earlier shares carry the extra paise.

## Questions for the accountant

These are recorded against Q31 in the [client questionnaire](../planning/client-questionnaire.md). Each one changes figures, so each rule above may be replaced by an approved, versioned alternative without changing earlier documents.

1. Should packaging and other explicit charges be discountable?
2. Is tax rounded per line and component (as above), per bill and component, or another way?
3. For tax-inclusive prices, is the taxable amount extracted per line (as above) or per bill?
4. Is a percentage discount rounded before sharing (as above), and with which tie rule?
5. Is final rounding to the nearest rupee required, and how is it shown on the invoice?
6. Which registration, profiles, component names and rates apply, and which items carry which profile?
7. Please supply worked examples for normal, discounted, inclusive, multi-component, packaging and rounding cases, including any you consider tricky.

## Cases

| ID | What it checks | Expected payable (INR) |
| --- | --- | --- |
| F01 | SRS BIL-10 hypothetical: 2 × 100.00, 10% discount, 5% exclusive | 189.00 (taxable 180.00, tax 9.00) |
| F02 | 105.00 inclusive of 5% | 105.00 (taxable 100.00, tax 5.00) |
| F03 | Inclusive 105.00 with 10% discount | 94.50 (taxable 90.00, tax 4.50) |
| F04 | Fixed 0.01 discount over three equal lines | 2.99 (first line 0.99) |
| F05 | Item, paid extra and packaging at 5% exclusive | 120.75 |
| F06 | Two 2.5% components on 100.10 | 105.10 (2.50 + 2.50) |
| F07 | Split 1 + 2 units of a discounted line | 1.00 and 1.99 |
| F10 | 100.00 in three equal shares | 33.34, 33.33, 33.33 |
| F13 | Credit 1 of 2 units, then refuse 2 more | 50.00, refused, 50.00 |
| F14 | Nearest-rupee rounding of 189.49 | 189.00 (rounding −0.49) |
| F15a / F15b | 188.50 rounded with ties up / to even | 189.00 / 188.00 |
| F16 | Inclusive two-component tax with an odd paisa | 105.11 (2.51 + 2.50) |
| F17 | Unregistered billing with an order charge | 260.00, no tax |
| F18 | 5% item with 18% packaging | 116.80 |
| F19 | 10% of 10.05 shared by largest remainder | 9.04 (discount 1.01) |
| F20 | Discount cannot reduce charges | 10.00 |
| F24 | Per-line rounding of two components on two lines | 210.20 (tax 10.00) |
| F25 | Inclusive lines with a shared fixed discount | 147.50 (tax 7.02) |
| F26 | Taxed split with an order charge | 105.00 and 189.00 |
| F27 | Quantity × unit price before tax | 108.14 |
| F28 | Three successive credits of a taxed, discounted line | 101.50 each, 304.50 in all |
| R01–R04 | Refusals: discount above discountable amount, pending configuration, amount limit, percentage above 100% | Refused with a plain message |

The P02 payment and cash cases F08, F09, F11 and F12 belong to P12–P14 and are not part of this engine.
