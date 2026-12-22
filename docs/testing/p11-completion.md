# Phase 11 development evidence

22 December 2026. User scope: “review and commit this then complete phase 11”, then “finish and commit to the repo”. The code, tests and planning records were written on 25 October 2026 and left uncommitted without this report. On 22 December the server code was re-read, every gate was run again, and two problems found on the way were fixed (below). This covers P11.1–P11.6 only. **DEC-04, DEC-13 and Q30–Q33/Q36 are open: the invoice series, financial-year rule, wording and business particulars are TEST development proposals and nothing is accountant-approved.** No payment, refund, credit document or day close exists. No client milestone, M1 acceptance, production activation or Phase 12 work is claimed.

| Gate | Actual result, 22 December 2026 |
| --- | --- |
| `npm test` | 172 backend/domain/HTTP tests pass (21 new: 18 invoice, 1 HTTP, 2 migration) |
| `npm run build` | TypeScript, client/server build and manifest pass; schema 13 |
| Browser suites | 113/113 scenarios pass across nine suites on the final build (11 new for bills); suites were run in parallel groups |
| Rule-breakage check | Four deliberate breakages in a scratch copy each made the invoice and billing tests fail; the unchanged copy passed 25/25 |
| Docs/mappings/whitespace | Local links, 208 mapped SRS IDs and `git diff --check` pass; migrations 1–12 unchanged |

Developer Windows, Node 24, pinned dependencies, Microsoft Edge and TEST data only. No real registration, rate, invoice series or customer data was used. The [summary](evidence/p11/verification-summary.json) records the gates.

## Found and fixed while finishing

| Finding | Consequence | Fix | Evidence |
| --- | --- | --- | --- |
| When an invoice issue was not confirmed, the explanation, **Retry same issue** and **Check issue outcome** appeared at the top of the bill dialog while staff were at the bottom, where they had pressed Issue. | On a money action, staff would see only greyed-out buttons and no reason. | Every failure in the bill dialog now moves focus to its message, which brings it and the retry into view. | The lost-acknowledgement scenario now requires both to be visible; it failed before the fix and passes after. [Screenshot](evidence/p11/bill-unconfirmed.png) |
| The 390 px bill scenario failed once when suites ran in parallel. The test clicked the summary toggle in the moment before the app switches to the summary by itself. | Test only; the screen was correct. | The test waits for the app's own switch. | Passed 6 of 6 repeats under load, then in the full suite |

## Rule-breakage check

| Deliberate change | Failing tests |
| --- | --- |
| Take the highest issued number instead of the next one | 6 |
| Leave out the DUPLICATE mark on receipts | 2 |
| Bill the full line quantity, ignoring what is invoiced | 1 |
| Skip owner approval for discounts above the limit | 3 |

## P11.1 — Draft bills

- The draft covers only what is not yet invoiced and stores nothing. A printed draft is headed DRAFT BILL, uses no invoice number, consumes no approval and leaves the order version unchanged.
- A stale preview is refused. Screens: [1366](evidence/p11/bill-review-1366.png), [1024](evidence/p11/bill-review-1024.png), [768](evidence/p11/bill-review-768.png), [683](evidence/p11/bill-review-683.png), [390](evidence/p11/bill-review-390.png).

## P11.2 — Final issue and numbers

- Number, invoice, allocations, documents, approval, audit and order link commit together or not at all. A refused attempt uses no number; two simultaneous issues give one invoice and one conflict; a lost response is recovered with the same request.
- TEST numbers follow `TEST/2627/000001` and change year at 00:00 IST on 1 April. Numbers survive a restart and are never reused.
- Invoices and allocations cannot be updated or deleted in the database. Migration 13 preserves earlier records and rolls back completely on failure.

## P11.3 — Splits

- A split must place every quantity exactly once, then issues one numbered invoice per bill in one transaction. The split bills add up to the whole bill. [Screenshot](evidence/p11/bill-split.png).

## P11.4 — Customer particulars

- Anonymous standard invoices work. Business invoices need legal name, address and a GSTIN in the right format, and are refused under unregistered billing. The GSTIN is not verified with any authority.

## P11.5 — Receipts and duplicates

- Receipts carry identity, registration, number, date, destination, lines, discount, tax, rounding, total and amount due. A duplicate reprints the stored invoice even after settings change, is marked DUPLICATE, needs a reason and creates no sale. [Duplicate](evidence/p11/invoice-duplicate.png), [Bills](evidence/p11/bills-1366.png), [invoice](evidence/p11/invoice-detail-1366.png).
- An invoice is issued even when printing is skipped or no counter printer is set up. Kitchen staff cannot see bills.

## P11.6 — Later additions

- Items added after an invoice go on a new invoice and the first is unchanged. Order charges are billed once. Invoiced quantities cannot be cancelled, and an unpaid invoice keeps the table occupied.

## Design verification

Checked against the design-system README and the RMS handoff billing, dialog, field, table, accessibility and printing guidance. The browser scenarios check focus, 44 px targets, text contrast, page overflow and reduced motion at 1366, 1024, 768, 683 and 390 px. The 390 px bill, the Bills list, split, discount approval, duplicate and unconfirmed screens were also looked at directly. Loading, error, empty-filter and disconnected states are in the [evidence folder](evidence/p11/). No design exception.

## Limits and next step

- Nothing is accountant-approved, and production refuses billing writes.
- Printing is the TEST simulator; actual output, width and encoding are unproven (DEC-02/13).
- After a restore, numbers could repeat ones already on paper. P18.3 must block issuing until they are reconciled; until then restore stays isolated.
- An order whose lines were accepted under different tax settings still cannot be billed.
- Until payments exist (P12), an invoiced dine-in table cannot be released, so the full service journey cannot be completed.

Next eligible after Phase 11 review: P12.1 only.
