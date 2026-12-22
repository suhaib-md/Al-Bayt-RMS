# M2 review record

Prepared 22 December 2026 at the end of Phase 14. **Status: ready for user review. M2 is not accepted.** M0 and M1 were never formally accepted either. No client, accountant or hardware sign-off exists; development proceeded under the pre-opening exception in AGENTS Section 1.5.

M2 covers exact calculation, bills, payments, corrections and the business-day close (P10–P14).

## The demonstrated trading day

`tests/m2-scenario.test.ts` runs one TEST day against figures worked out by hand first. One biryani with egg is INR 205.00 plus 2.5% + 2.5% tax, so one bills at 215.26 and two at 430.50. All amounts are INR.

| Step | Invoiced | Cash | UPI |
| --- | ---: | ---: | ---: |
| Takeaway for two: sent, draft printed, billed; 200.00 cash from a 500.00 note, the rest by verified UPI | 430.50 | 200.00 | 230.50 |
| Dine-in, paid before eating | 430.50 | 430.50 | |
| The same table orders one more item on a second invoice; its UPI cannot be verified that night | 215.26 | | 215.26 not verified |
| One order split into two bills, each paid in cash | 430.50 | 430.50 | |
| Takeaway paid in cash, then one item credited (215.24) and refunded in cash | 430.50 | 430.50 | |
| **Day total** | **1937.26** | **1491.50** | **230.50** |

| Drawer | INR |
| --- | ---: |
| Opening cash | 1000.00 |
| Cash from bills | 1491.50 |
| Cash put in | 100.00 |
| Cash refund handed over | −215.24 |
| Cash taken out | −50.00 |
| **Should be in the drawer** | **2326.26** |
| Counted | 2326.00 |
| **Difference** | **short by 0.26** |

Check: 1937.26 invoiced − 215.24 credited = 1722.02. Cash kept 1276.26 + UPI 230.50 + still owed 215.26 = 1722.02. **There is no unexplained money.** The 0.26 is a planned miscount, explained and approved by the owner.

The table could not be cleared while its bill was unpaid. The unverified UPI, its order and the table were carried over to a named person, stayed visible the next day, and were settled there. The table then needed the owner's approval, because food handover is not recorded until P15. The next day closed exactly, did not count the earlier sale again, and left the first close unchanged.

## Acceptance scenarios

Development results with TEST data. None was run by the client (P21).

| Scenario | Development result | Still missing |
| --- | --- | --- |
| AT-08 Calculation and numbering | Passes for the TEST cases | Accountant-approved tax settings, cases and number series (DEC-04) |
| AT-09 Splits and mixed payment | Passes | Client run |
| AT-10 Cash change and UPI | Passes | Who verifies UPI, and where (Q11, Q34) |
| AT-11 Prepaid and later additions | Passes, with table and close | Completion after handover (P15) |
| AT-12 Cancellation, credit and refund | Passes | Accountant-approved correction process (DEC-04, Q32); reports (P17) |
| AT-13 Print failure and reprint | Simulator only | A real printer and P15 |
| AT-14 Business day and close | Passes | Close policy (DEC-07) |

## For the accountant

No accountant has seen any of this. These need an answer before real trading:

1. Registration, tax rates, rounding and the 26 worked cases in [financial cases](financial-cases.md).
2. Invoice and credit-note numbering, wording and the first number of the first year.
3. Whether a credit note is the right correction, and how one in a later month or year is reported.
4. Whether a correction should count on the day it is made, as it does now.
5. What must be kept for a cash difference and for cash taken out of the drawer.

## Simulated versus actual

| Area | Development only | Actual client evidence |
| --- | --- | --- |
| Money | TEST payments and counts | None |
| Cash drawer, UPI and bank | A TEST drawer simulation; UPI confirmed by typing what the bank shows | None (DEC-02, DEC-06) |
| Printing | Labelled simulator | None |
| Backup after close | Verified copy on the developer disk; failure and repair shown | No separate destination (DEC-08) |
| Policies | TEST limits and permissions | None (DEC-05, DEC-07) |

## Checks the reviewer may want to repeat

1. `npm run check` — expect 245 tests and a successful build.
2. `npm run test:browser:day-close` — expect 5 scenarios.
3. Work out the day above by hand and compare it.

## Review outcome

To be recorded by the user. Until then M2 remains unaccepted.

| Reviewer | Date | Outcome | Notes |
| --- | --- | --- | --- |
|  |  |  |  |
