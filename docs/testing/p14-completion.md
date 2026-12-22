# Phase 14 development evidence

22 December 2026. User scope: “push to github and start tge nex5t phase”. This covers P14.1–P14.5 only. **P14 asks for an approved DEC-07 cash and close policy. It does not exist, so this was built under the pre-opening exception with TEST data. DEC-02, DEC-04, DEC-05, DEC-07 and Q11/Q13/Q26/Q28/Q32/Q34–Q36 stay open.** No M2 acceptance, client or accountant sign-off, production activation or Phase 15 work is claimed.

| Gate | Actual result, 22 December 2026 |
| --- | --- |
| `npm test` files, run in two parallel halves | 245 backend/domain/HTTP tests pass (27 new: 7 cash, 9 open work, 7 close, 1 each for backup, HTTP, migration and the M2 scenario) |
| `npm run build` | TypeScript, client/server build and manifest pass; schema 16 |
| Browser suites | 141/141 scenarios pass across twelve suites (5 new), run in parallel groups. In the full run 3 payment scenarios failed because their lookups also matched the new drawer panel. The lookups were narrowed without changing the application, and that suite then passed 13/13 |
| Rule-breakage check | Twenty-one deliberate breakages in scratch copies; all are caught |
| Calculation report | 26/26 hand-derived cases match |
| Docs/mappings/whitespace | Local links, 208 mapped SRS IDs and `git diff --check` pass; migrations 1–15 unchanged |

Developer Windows, Node 24, pinned dependencies, Microsoft Edge and TEST data only. No real money, bank, UPI app, drawer, printer or customer data was used. The [summary](evidence/p14/verification-summary.json) records the gates.

## Found and fixed

| Finding | Consequence | Fix |
| --- | --- | --- |
| When the reply to a close was lost, the close dialog disappeared and took the unconfirmed request with it. | Staff would not have known that a request was still held, and other money actions would have looked blocked for no reason. | The request stays on the Business day panel until its outcome is known. A browser check covers it. |
| Results and the failed-backup warning were below the opening form after a close. | On a phone the warning could be missed. | They now come before the form; a check measures the position of the result. |
| “Day is closed” and “Day saved” stayed on screen after the day changed. | Contradicting messages. | Each is removed when the day opens or closes. |
| A device counting cash while another closed the day lost its dialog without a word. | Confusing. | It now says that the day was closed on another device. |
| Three payment browser checks matched the new drawer panel as well. | Test setup only. | Their lookups name the screen they mean. |

## Rule-breakage check

| Area | Deliberate changes | Result |
| --- | --- | --- |
| Cash movements | Remove the approval, the drawer limit, the correct-once rule or the open-day rule | 4 of 4 caught |
| Expected cash | Ignore refunds; count corrections of earlier days | 2 of 2 caught |
| Closing | Remove the approval, limit edge, explanation, changed-figures check, blocking policy, responsible person, carry reason, closer permission or cash privacy | 9 of 9 caught |
| Open work | Leave out unverified UPI or failed prints; forget the first date | 3 of 3 caught |
| Database | Allow ending a day without a close, a mismatched correction, or reopening a closed day | 3 of 3 caught |

## Checks required by the plan

| Subphase | Required check | Result |
| --- | --- | --- |
| P14.1 | Movements change expected drawer cash without changing invoiced sales | Passes in the backend and browser. [Cash in and out](evidence/p14/cash-movement-1366.png), [held request](evidence/p14/cash-held.png) |
| P14.2 | Hand-calculated scenarios match exactly, including days that cross midnight | F12 and the M2 scenario match to the paisa; a day that runs past midnight stays one day. [Review](evidence/p14/close-review-1366.png) |
| P14.3 | An ordinary operator cannot bypass unresolved financial work; approved exceptions remain visible next day | Refused without the owner's approval of that exact close. [Blocked](evidence/p14/close-blocked.png), [open work](evidence/p14/close-open-work-1366.png), [next day](evidence/p14/day-carried-1366.png) |
| P14.4 | A close retry creates one record; backup failure cannot erase the close or silently appear successful | Three devices at once give one close and two conflicts; the retry after a restart returns the same close. [Failed backup](evidence/p14/backup-failed-1366.png), [figures changed](evidence/p14/close-changed.png) |
| P14.5 | M2 review and AT-08–14 results; no unexplained money discrepancy | [M2 review record](m2-review.md), ready for review and not accepted. Net sales equal money held plus money still owed |

F12 and T12 pass as written. AT-14 passes as a development scenario; the client has not run it (P21).

## Design verification

Checked against the design-system README and the RMS handoff guidance for panels, dialogs, fields, amounts, statuses and accessibility. The browser scenarios check 44 px targets, text contrast, page overflow and focus at 1366, 1024, 768, 683 and 390 px: close review ([1366](evidence/p14/close-review-1366.png), [1024](evidence/p14/close-review-1024.png), [768](evidence/p14/close-review-768.png), [683](evidence/p14/close-review-683.png), [390](evidence/p14/close-review-390.png)). The drawer, carried work, closed day, close record and failed backup were also looked at directly in a sample of widths. No design exception.

## Limits and next step

- The owner has not decided who closes, the difference limit, the movement limit, or whether open work may be carried over (DEC-07, Q13, Q28).
- The RMS cannot see the drawer or the bank. A wrong count or a movement nobody records shows only as a difference.
- The count is one total, not by note or coin, and not per person or shift.
- Food handover is not recorded until P15, so sent orders are shown but do not block.
- The backup after closing is on this computer only until a separate destination is chosen (DEC-08).

Next eligible after Phase 14 review: P15.1 only.
