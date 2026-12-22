# Phase 13 development evidence

22 December 2026. User scope: “yes push it to github then complete the next phase”. This covers P13.1–P13.5 only. **P13 asks for approved DEC-04/05 correction and refund rules. They do not exist, so this was built under the pre-opening exception with TEST data. DEC-02, DEC-04, DEC-05, DEC-07 and Q11/Q26/Q32/Q34–Q36 stay open.** The credit-note process, its numbering and who approves are development proposals. No day close or report exists. No client milestone, M1 acceptance, production activation or Phase 14 work is claimed.

| Gate | Actual result, 22 December 2026 |
| --- | --- |
| `npm test` | 218 backend/domain/HTTP tests pass (23 new: 14 credit and cancellation, 7 refund, 1 HTTP, 1 migration) |
| `npm run build` | TypeScript, client/server build and manifest pass; schema 15 |
| Browser suites | 136/136 scenarios pass across eleven suites (10 new), run in parallel groups. One spacing rule for the cancellation dialog changed after that run; the two suites that open the dialog (orders and corrections, 26 scenarios) were run again on the final build and pass |
| Rule-breakage check | Eighteen deliberate breakages in scratch copies; all are caught, two only after missing tests were added |
| Calculation report | 26/26 hand-derived cases still match after the credit calculation was extended |
| Docs/mappings/whitespace | Local links, 208 mapped SRS IDs and `git diff --check` pass; migrations 1–14 unchanged |

Developer Windows, Node 24, pinned dependencies, Microsoft Edge and TEST data only. No real money, bank, UPI app, drawer, printer or customer data was used. The [summary](evidence/p13/verification-summary.json) records the gates.

## Found and fixed

| Finding | Consequence | Fix |
| --- | --- | --- |
| Nothing tested that the last credit note also returns the invoice's final rounding. | A later change could have left up to 50 paise uncredited or credited too much, unnoticed. The code was correct. | Test added for rounding up and rounding down. |
| Nothing tested the reason shown when a paid order without a credit note is cancelled. | The cancellation was still refused, but the message naming the money could have disappeared. | The AT-12 test now requires it. |
| The POS order list said “Paid” for any invoice with nothing due. | A fully credited invoice that nobody paid would have looked paid. | It now says “Nothing due”; Bills shows Credited. |
| Notices in the cancellation dialog touched each other and its steps had no numbers. | Hard to read. The first two attempts at the fix did not reach the right element. | Spacing and numbering added, with a browser check that measures the gaps. |
| The general browser suite also picked up the new refund tests and ran them against the wrong server. | Test setup only: 28 scenarios of that suite failed. | The new file is excluded there; the suite then passed 21/21. |
| Two older order tests used a database from before payments existed. | Test setup only; an installed system always has the current schema. | They now use the current schema. |

## Rule-breakage check

| Area | Deliberate changes | Result |
| --- | --- | --- |
| Credit notes | Remove the quantity limit, the amount limit, the version check, the preview check, the unverified-UPI check, the final rounding, or the rule that a charge needs items | 7 of 7 caught |
| Refunds | Remove the payment limit, the balance-reopening check, the completed-once check, the evidence, the reference check, or the block on reversing a refunded payment | 6 of 6 caught |
| Approval | Accept no approval | Caught by 3 tests |
| Cancellation | Do not name money that is still held | Caught |
| Database | Remove the credit limit, the refund limit, or the refund order rule | 3 of 3 caught |

## Checks required by the plan

| Subphase | Required check | Result |
| --- | --- | --- |
| P13.1 | A cancelled order with received money cannot disappear without an authorised financial disposition | Refused at every step until the refund is completed. [What cancelling needs](evidence/p13/cancel-consequences.png), [ready to cancel](evidence/p13/cancel-ready.png) |
| P13.2 | No over-credit under concurrent requests; a credit does not falsely state that money was returned | Three devices at once give one credit note and two conflicts. [Preview](evidence/p13/credit-preview-1366.png), [money still owed](evidence/p13/refund-owed-1366.png), [held request](evidence/p13/credit-held.png) |
| P13.3 | Unapproved or replayed approvals fail; parallel requests cannot exceed the refundable value | Missing, reused and changed approvals are refused; the payment limit holds in the service and the database. [Refund that reopens the balance](evidence/p13/refund-reopens-balance.png) |
| P13.4 | Failure, retry and completion give one completed refund and an accurate remaining obligation | One completed refund, one failed attempt kept, nothing left owing. [Failed](evidence/p13/refund-failed.png), [Refunds to finish](evidence/p13/refunds-to-finish.png) |
| P13.5 | AT-12 complete; a prepared cancellation keeps its waste/loss reason without suggesting inventory accounting | Passes in the backend and in the browser with separate kitchen, credit, payment and refund histories |

Financial cases F11 and F13 pass as written; F28 passes through the calculation report. AT-12 and the correction part of AT-06 pass as development scenarios. The client has not run them (P21).

## Design verification

Checked against the design-system README and the RMS handoff billing, dialog, field, status, table and accessibility guidance. The browser scenarios check focus, 44 px targets, text contrast, page overflow and reduced motion at 1366, 1024, 768, 683 and 390 px: refund owed ([1366](evidence/p13/refund-owed-1366.png), [1024](evidence/p13/refund-owed-1024.png), [768](evidence/p13/refund-owed-768.png), [683](evidence/p13/refund-owed-683.png), [390](evidence/p13/refund-owed-390.png)). The credit preview, refund, returned, failed-refund list, balance-reopening, cancellation and Bills screens were also looked at directly in a sample of widths. No design exception.

## Limits and next step

- The accountant has not confirmed that a credit note is the right document, nor its numbering, wording or treatment in a later period (DEC-04, Q32).
- Confirming a refund is manual. The software cannot tell whether cash or UPI really reached the customer.
- Only the owner can approve. If the owner is away, credit notes and refunds wait (DEC-05).
- An order from an earlier business day can be credited and refunded, but not amended in the kitchen or cancelled, until P14.
- A credit note issued without printing can be read on screen but not printed later.
- Day totals list credit notes and refunds. Float, expected cash and day close are P14.

Next eligible after Phase 13 review: P14.1 only.
