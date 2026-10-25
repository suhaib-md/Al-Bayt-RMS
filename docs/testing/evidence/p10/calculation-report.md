# Calculation report — AB-CALC-1

Prepared 2026-10-25 with `npm run report:calculations` from `tests/fixtures/financial-cases.json`. Amounts are INR.

> Development fixtures derived by hand from the stated rules. Not accountant-approved (DEC-04, Q31). Amounts are integer paise. Every tax rate and profile below is a TEST profile. None of these rules or figures is restaurant tax advice or approved configuration. The accountant is asked to confirm or correct each rule and to supply real cases (Q31, DEC-04).

**26 of 26 cases match their hand-derived expected figures.**

## Rules applied

1. Each line part (item, paid extra, item charge) is the unit price multiplied by the quantity, in paise. Order charges are separate lines.
2. One bill discount — a fixed amount, or a percentage of the discountable amount rounded with the tie rule — is shared over items and paid extras in proportion to their amount. Explicit charges are never discounted. Leftover paise go to the largest remainders, ties to the earlier line.
3. Tax is worked out per line for each tax profile. Exclusive prices: each component is the taxable amount times its rate, rounded on its own. Inclusive prices: the taxable amount is the discounted price divided by one plus the total rate, rounded; the tax inside is shared between components by rate. Inclusive prices are never taxed again.
4. The bill total is the sum of line totals. Final rounding to the nearest paisa or rupee is shown as its own amount and never changes a line or tax figure.
5. Splitting a draft by item quantities shares each line's amounts, discount and tax between the new bills by quantity, so they add up to the original exactly; only final rounding is applied again per bill. Credits of part of a line use cumulative shares so that crediting every unit returns exactly the original line.

## F01 — SRS BIL-10 hypothetical: two items at 100.00, 10% eligible discount, 5% exclusive

Source: SRS BIL-10; P02 F01

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up · bill discount 10.00%

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 100.00 | 10.00 | 90.00 | 4.50 | 94.50 |
| b | 1 | 100.00 | 10.00 | 90.00 | 4.50 | 94.50 |

- TEST tax 5.00% on 180.00 = 9.00

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 200.00 | 20.00 | 180.00 | 9.00 | 189.00 | 0.00 | 189.00 |

Expected: 200.00 / 20.00 / 180.00 / 9.00 / 189.00 / 0.00 / 189.00 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F02 — 105.00 inclusive of 5% is not taxed again

Source: P02 F02

Settings: Tax-inclusive prices · registered · final rounding to the nearest paisa · ties rounded up

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 105.00 | 0.00 | 100.00 | 5.00 | 105.00 |

- TEST tax 5.00% on 100.00 = 5.00

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 105.00 | 0.00 | 100.00 | 5.00 | 105.00 | 0.00 | 105.00 |

Expected: 105.00 / 0.00 / 100.00 / 5.00 / 105.00 / 0.00 / 105.00 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F03 — Inclusive 105.00 with a 10% discount applied to the gross before tax is extracted

Source: P02 F03

Settings: Tax-inclusive prices · registered · final rounding to the nearest paisa · ties rounded up · bill discount 10.00%

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 105.00 | 10.50 | 90.00 | 4.50 | 94.50 |

- TEST tax 5.00% on 90.00 = 4.50

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 105.00 | 10.50 | 90.00 | 4.50 | 94.50 | 0.00 | 94.50 |

Expected: 105.00 / 10.50 / 90.00 / 4.50 / 94.50 / 0.00 / 94.50 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F04 — Fixed 0.01 discount over three equal 1.00 lines goes to the first line

Source: P02 F04

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up · bill discount 0.01

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 1.00 | 0.01 | 0.99 | 0.00 | 0.99 |
| b | 1 | 1.00 | 0.00 | 1.00 | 0.00 | 1.00 |
| c | 1 | 1.00 | 0.00 | 1.00 | 0.00 | 1.00 |

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3.00 | 0.01 | 2.99 | 0.00 | 2.99 | 0.00 | 2.99 |

Expected: 3.00 / 0.01 / 2.99 / 0.00 / 2.99 / 0.00 / 2.99 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F05 — Item, paid extra and explicit packaging all at 5% exclusive

Source: P02 F05

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a (item 100.00 + modifier 10.00 + charge 5.00) | 1 | 115.00 | 0.00 | 115.00 | 5.75 | 120.75 |

- TEST tax 5.00% on 115.00 = 5.75

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 115.00 | 0.00 | 115.00 | 5.75 | 120.75 | 0.00 | 120.75 |

Expected: 115.00 / 0.00 / 115.00 / 5.75 / 120.75 / 0.00 / 120.75 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F06 — Two 2.5% components on 100.10, each rounded to paise

Source: P02 F06

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 100.10 | 0.00 | 100.10 | 5.00 | 105.10 |

- TEST central 2.50% on 100.10 = 2.50
- TEST state 2.50% on 100.10 = 2.50

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100.10 | 0.00 | 100.10 | 5.00 | 105.10 | 0.00 | 105.10 |

Expected: 100.10 / 0.00 / 100.10 / 5.00 / 105.10 / 0.00 / 105.10 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F14 — Nearest-rupee final rounding shown as its own amount

Source: P02 F14

Settings: Tax-exclusive prices · registered · final rounding to the nearest rupee · ties rounded up

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 189.49 | 0.00 | 189.49 | 0.00 | 189.49 |

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 189.49 | 0.00 | 189.49 | 0.00 | 189.49 | -0.49 | 189.00 |

Expected: 189.49 / 0.00 / 189.49 / 0.00 / 189.49 / -0.49 / 189.00 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F15a — Rounding a half rupee up

Source: New: tie rule

Settings: Tax-exclusive prices · registered · final rounding to the nearest rupee · ties rounded up

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 188.50 | 0.00 | 188.50 | 0.00 | 188.50 |

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 188.50 | 0.00 | 188.50 | 0.00 | 188.50 | 0.50 | 189.00 |

Expected: 188.50 / 0.00 / 188.50 / 0.00 / 188.50 / 0.50 / 189.00 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F15b — Rounding a half rupee to the even rupee

Source: New: tie rule

Settings: Tax-exclusive prices · registered · final rounding to the nearest rupee · ties to even

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 188.50 | 0.00 | 188.50 | 0.00 | 188.50 |

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 188.50 | 0.00 | 188.50 | 0.00 | 188.50 | -0.50 | 188.00 |

Expected: 188.50 / 0.00 / 188.50 / 0.00 / 188.50 / -0.50 / 188.00 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F16 — Inclusive two-component tax with an odd paise remainder

Source: New: inclusive components

Settings: Tax-inclusive prices · registered · final rounding to the nearest paisa · ties rounded up

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 105.11 | 0.00 | 100.10 | 5.01 | 105.11 |

- TEST central 2.50% on 100.10 = 2.51
- TEST state 2.50% on 100.10 = 2.50

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 105.11 | 0.00 | 100.10 | 5.01 | 105.11 | 0.00 | 105.11 |

Expected: 105.11 / 0.00 / 100.10 / 5.01 / 105.11 / 0.00 / 105.11 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F17 — Unregistered billing collects no tax, including on an order charge

Source: New: MEN-08

Settings: Tax-exclusive prices · unregistered · final rounding to the nearest paisa · ties rounded up

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 250.00 | 0.00 | 250.00 | 0.00 | 250.00 |
| charge:pack | 1 | 10.00 | 0.00 | 10.00 | 0.00 | 10.00 |

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 260.00 | 0.00 | 260.00 | 0.00 | 260.00 | 0.00 | 260.00 |

Expected: 260.00 / 0.00 / 260.00 / 0.00 / 260.00 / 0.00 / 260.00 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F18 — Item at 5% with packaging at 18% on the same line

Source: New: mixed profiles

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a (item 100.00 + charge 10.00) | 1 | 110.00 | 0.00 | 110.00 | 6.80 | 116.80 |

- TEST tax 5.00% on 100.00 = 5.00
- TEST tax 18.00% on 10.00 = 1.80

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 110.00 | 0.00 | 110.00 | 6.80 | 116.80 | 0.00 | 116.80 |

Expected: 110.00 / 0.00 / 110.00 / 6.80 / 116.80 / 0.00 / 116.80 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F19 — 10% of 10.05 rounds to 1.01 and is shared by largest remainder

Source: New: percentage rounding

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up · bill discount 10.00%

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 3.35 | 0.34 | 3.01 | 0.00 | 3.01 |
| b | 1 | 6.70 | 0.67 | 6.03 | 0.00 | 6.03 |

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10.05 | 1.01 | 9.04 | 0.00 | 9.04 | 0.00 | 9.04 |

Expected: 10.05 / 1.01 / 9.04 / 0.00 / 9.04 / 0.00 / 9.04 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F20 — A discount cannot reduce explicit charges

Source: New: BIL-08

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up · bill discount 100.00

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a (item 100.00 + charge 10.00) | 1 | 110.00 | 100.00 | 10.00 | 0.00 | 10.00 |

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 110.00 | 100.00 | 10.00 | 0.00 | 10.00 | 0.00 | 10.00 |

Expected: 110.00 / 100.00 / 10.00 / 0.00 / 10.00 / 0.00 / 10.00 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F24 — Tax is rounded per line and component, then added

Source: New: rounding stage

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 100.10 | 0.00 | 100.10 | 5.00 | 105.10 |
| b | 1 | 100.10 | 0.00 | 100.10 | 5.00 | 105.10 |

- TEST central 2.50% on 200.20 = 5.00
- TEST state 2.50% on 200.20 = 5.00

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 200.20 | 0.00 | 200.20 | 10.00 | 210.20 | 0.00 | 210.20 |

Expected: 200.20 / 0.00 / 200.20 / 10.00 / 210.20 / 0.00 / 210.20 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F25 — Inclusive lines: discount shared first, then tax extracted per line

Source: New: inclusive discount

Settings: Tax-inclusive prices · registered · final rounding to the nearest paisa · ties rounded up · bill discount 10.00

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 1 | 105.00 | 6.67 | 93.65 | 4.68 | 98.33 |
| b | 1 | 52.50 | 3.33 | 46.83 | 2.34 | 49.17 |

- TEST tax 5.00% on 140.48 = 7.02

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 157.50 | 10.00 | 140.48 | 7.02 | 147.50 | 0.00 | 147.50 |

Expected: 157.50 / 10.00 / 140.48 / 7.02 / 147.50 / 0.00 / 147.50 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## F27 — Quantities multiply unit prices before discount and tax

Source: New: quantity

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a (item 33.33 + modifier 1.00) | 3 | 102.99 | 0.00 | 102.99 | 5.15 | 108.14 |

- TEST tax 5.00% on 102.99 = 5.15

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 102.99 | 0.00 | 102.99 | 5.15 | 108.14 | 0.00 | 108.14 |

Expected: 102.99 / 0.00 / 102.99 / 5.15 / 108.14 / 0.00 / 108.14 (amount / discount / taxable / tax / before rounding / rounding / payable).

**Matches the expected figures.**

## R01 — A discount larger than the discountable amount is refused

Source: New: BIL-08

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up · bill discount 100.01

Refused: “The discount is larger than the discountable amount. Explicit charges cannot be discounted.” (DISCOUNT_EXCEEDS_ELIGIBLE).

**Matches the expected figures.**

## R02 — Pending tax configuration cannot be calculated

Source: New: MEN-08

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up

Refused: “Complete the tax and rounding configuration before bills can be calculated.” (TAX_UNCONFIGURED).

**Matches the expected figures.**

## R03 — Amounts beyond INR 1,00,00,000.00 are refused

Source: New: limits

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up

Refused: “This amount is larger than INR 1,00,00,000.00, the most the system supports.” (AMOUNT_LIMIT).

**Matches the expected figures.**

## R04 — A percentage above 100% is refused

Source: New: BIL-08

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up · bill discount 100.01%

Refused: “Enter a fixed discount of at least 0.01, or a percentage between 0.01% and 100%.” (INVALID_DISCOUNT).

**Matches the expected figures.**

## F07 — One line of three 1.00 units with a 0.01 discount, split 1 unit and 2 units

Source: P02 F07

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up · bill discount 0.01

Original draft:

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 3 | 3.00 | 0.01 | 2.99 | 0.00 | 2.99 |

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3.00 | 0.01 | 2.99 | 0.00 | 2.99 | 0.00 | 2.99 |

Bill “first”: a × 1

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.00 | 0.00 | 1.00 | 0.00 | 1.00 | 0.00 | 1.00 |

Bill “second”: a × 2

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.00 | 0.01 | 1.99 | 0.00 | 1.99 | 0.00 | 1.99 |

The bills add up to the original draft: yes.

**Matches the expected figures.**

## F26 — Taxed line with an order charge, split by quantity with the charge on the first bill

Source: New: BIL-11

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up · bill discount 10.00%

Original draft:

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 3 | 300.00 | 30.00 | 270.00 | 13.50 | 283.50 |
| charge:pack | 1 | 10.00 | 0.00 | 10.00 | 0.50 | 10.50 |

- TEST tax 5.00% on 280.00 = 14.00

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 310.00 | 30.00 | 280.00 | 14.00 | 294.00 | 0.00 | 294.00 |

Bill “first”: a × 1, charge:pack × 1

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 110.00 | 10.00 | 100.00 | 5.00 | 105.00 | 0.00 | 105.00 |

Bill “second”: a × 2

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 200.00 | 20.00 | 180.00 | 9.00 | 189.00 | 0.00 | 189.00 |

The bills add up to the original draft: yes.

**Matches the expected figures.**

## F10 — 100.00 shared equally by three

Source: P02 F10

100.00 shared by 3: 33.34 + 33.33 + 33.33 = 100.00.

**Matches the expected figures.**

## F13 — Credit one of two 50.00 units, then refuse two more

Source: P02 F13

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up

Original line:

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 2 | 100.00 | 0.00 | 100.00 | 0.00 | 100.00 |

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100.00 | 0.00 | 100.00 | 0.00 | 100.00 | 0.00 | 100.00 |

- Credit 1 unit(s): amount 50.00, discount 0.00, tax 0.00, total 50.00.
- Credit 2 unit(s): refused — Credit only quantities that remain on the original line.
- Credit 1 unit(s): amount 50.00, discount 0.00, tax 0.00, total 50.00.

**Matches the expected figures.**

## F28 — Credits of a taxed, discounted line add up exactly to the original

Source: New: BIL-14

Settings: Tax-exclusive prices · registered · final rounding to the nearest paisa · ties rounded up · bill discount 10.00

Original line:

| Line | Qty | Amount | Discount | Taxable | Tax | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a | 3 | 300.00 | 10.00 | 290.00 | 14.50 | 304.50 |

- TEST tax 5.00% on 290.00 = 14.50

| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 300.00 | 10.00 | 290.00 | 14.50 | 304.50 | 0.00 | 304.50 |

- Credit 1 unit(s): amount 100.00, discount 3.33, tax 4.83, total 101.50.
- Credit 1 unit(s): amount 100.00, discount 3.33, tax 4.83, total 101.50.
- Credit 1 unit(s): amount 100.00, discount 3.34, tax 4.84, total 101.50.

**Matches the expected figures.**

