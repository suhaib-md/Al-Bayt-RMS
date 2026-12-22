# Phase 12 development evidence

22 December 2026. User scope: “yes push it to github then complete the next phase”. This covers P12.1–P12.6 only. **DEC-02, DEC-04, DEC-05 and Q11/Q34–Q36 are open: who verifies UPI, how corrections are approved, what prints about a payment and which drawer is used are TEST development proposals.** No refund, credit document, day close or report exists. No client milestone, M1 acceptance, production activation or Phase 13 work is claimed.

| Gate | Actual result, 22 December 2026 |
| --- | --- |
| `npm test` | 195 backend/domain/HTTP tests pass (23 new: 21 payment, 1 HTTP, 1 migration) |
| `npm run build` | TypeScript, client/server build and manifest pass; schema 14 |
| Browser suites | 126/126 scenarios pass across ten suites on the final build (13 new for payments); suites were run in parallel groups |
| Rule-breakage check | Six deliberate breakages in scratch copies each made payment tests fail; the unchanged copy passed 22/22 |
| Docs/mappings/whitespace | Local links, 208 mapped SRS IDs and `git diff --check` pass; migrations 1–13 unchanged |

Developer Windows, Node 24, pinned dependencies, Microsoft Edge and TEST data only. No real money, bank, UPI app, drawer or customer data was used. The [summary](evidence/p12/verification-summary.json) records the gates.

## Found and fixed

| Finding | Consequence | Fix |
| --- | --- | --- |
| The success message style was used for “UPI recorded and awaiting verification”. | Staff could read unverified money as received. | Waiting messages now use the notice style, and the browser test requires it. |
| Closing the payment dialog left hidden text in the page, so a held request appeared twice to assistive technology. | A screen reader could announce it twice. | A closed dialog now has no content. |
| Workspace banners still said payments were unavailable. | Wrong instruction on the POS and Bills screens. | Wording corrected. |
| One 1024 px scenario timed out once when suites ran in parallel: the test measured a button while the form was being replaced. | Test only; the screen was correct. | The test waits for the new state and measures in one step. |
| The catalogue suite failed once in the final parallel run (3 of 10; two followed from the first). The test put a menu file into a control that is still disabled while the menu loads, so it was sent against version 0 and the server refused it. | Test only; staff cannot use the disabled control, and nothing was saved. | The test waits for the control to be enabled. The suite then passed twice in a row. |

## Rule-breakage check

| Deliberate change | Failing tests |
| --- | --- |
| Count pending UPI as paid | 4 |
| Remove the amount limit in the service and the database | 3 |
| Confirm a reused reference without review | 2 |
| Skip owner approval | 3 |
| Count change as takings | 2 |
| Let anyone verify UPI | 1 |

## Checks required by the plan

| Subphase | Required check | Result |
| --- | --- | --- |
| P12.1 | Simultaneous settlement cannot over-allocate or close an underpaid invoice; crash or retry cannot duplicate a collection | Two HTTP settlements at once give one payment and one conflict. An interruption leaves nothing behind, records survive a restart, and a lost response is found or repeated without a second payment. [Held request](evidence/p12/payment-held.png) |
| P12.2 | Tender, allocation and change reconcile; short tender is clear; repeated confirmation does not post again | INR 230.50 from INR 500 collects 230.50 and gives 269.50. [1366](evidence/p12/payment-cash-1366.png), [1024](evidence/p12/payment-cash-1024.png), [768](evidence/p12/payment-cash-768.png), [683](evidence/p12/payment-cash-683.png), [390](evidence/p12/payment-cash-390.png) |
| P12.3 | Pending entries do not settle balances or inflate collections; duplicate-reference review is visible | [Awaiting verification](evidence/p12/payment-pending-1366.png), [verification](evidence/p12/payment-verify-1366.png), [reused reference](evidence/p12/payment-reused-reference.png) |
| P12.4 | Mixed cash/UPI, partial confirmation, last-share remainder and repeats reconcile exactly | Four equal shares of INR 430.50 in cash and UPI add up exactly. [Shares](evidence/p12/payment-shares.png) |
| P12.5 | Prepaid takeaway continues in the kitchen; prepaid dine-in stays occupied until clearance; later additions get a new bill | All three verified. [Correction](evidence/p12/payment-correction.png) |
| P12.6 | Retries before and after commit, mixed methods, stale balances and partial failure; exceptions stay visible | [Payments to check](evidence/p12/payments-to-check-1366.png), [statement difference](evidence/p12/payment-exception.png) |

AT-09, AT-10, AT-11 and the payment part of AT-17 pass as development scenarios. The client has not run them (P21).

## Design verification

Checked against the design-system README and the RMS handoff billing, dialog, field, status, table and accessibility guidance. The browser scenarios check focus, 44 px targets, text contrast, page overflow and reduced motion at 1366, 1024, 768, 683 and 390 px. The amount due is at least 24 px. The cash, waiting, verification, correction, reused-reference, held-request, exception and paid-list screens were also looked at directly in a sample of widths. No design exception.

## Limits and next step

- Checking UPI is manual. The software cannot tell whether staff really looked at the account.
- Printed invoices do not show payments; the wording is Q36.
- The drawer is a TEST simulation. No hardware is chosen or tested (DEC-02).
- The order list of what is left to finish is information only; completing an order needs kitchen fulfilment (P15).
- Money cannot be returned until refunds exist (P13). Float, expected cash and day close are P14.

Next eligible after Phase 12 review: P13.1 only.
