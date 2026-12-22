# Cash control and business-day close

22 December 2026. Development implementation of P14 for DAY-03–06, PAY-09, TBL-05 and the close part of ORD-06/10. **DEC-07 (cash, close and carry-forward policy) is open.** Every limit and permission below is a labelled TEST proposal built under AGENTS Section 1.5, and production refuses all of these writes.

## Cash put in and taken out

A movement records direction, purpose, amount, reason, person, time and business day. It changes the expected drawer cash only. It is never a sale, a payment or a refund.

- Purposes: extra change or other cash put in; supplies, staff expense, taken to the bank or other cash taken out.
- Above `day.cashMovementApprovalPaise` a movement needs a fresh owner approval, also when the owner is signed in. While that limit is not set, every movement does.
- Cash taken out cannot be more than the drawer should hold.
- A saved movement cannot be edited. A mistake is cancelled in full by one linked entry with a reason and owner approval, while its day is open. After the close the count already includes it, so the difference recorded there is where the mistake shows.

## Expected cash

`opening cash + cash from bills − corrections to earlier days + cash put in − cash refunds handed over − cash taken out`

- Cash from bills is the amount applied to invoices. Change given back is never included. Unverified UPI, UPI refunds and failed or unfinished refunds do not count.
- Correcting a cash payment that was first confirmed on an earlier day is taken out again. That cash was counted on the earlier day, so today's drawer did not change.
- Difference = counted − expected, shown as short, over or exact. A difference of exactly `day.varianceLimitPaise` is allowed. A larger one needs an explanation and owner approval. While no limit is set, any difference does.

## What is checked before closing

| Listed as open work | Shown as a notice only |
| --- | --- |
| Orders on hold, not sent, not billed or not paid | Orders sent to the kitchen, because handover is not recorded until P15 |
| Tables still seated | Prints still waiting |
| UPI not verified | Backup health |
| Refunds not finished, and money owed that nobody asked to refund | |
| Payment exceptions | |
| Prints that failed or may not have printed | |

`day.carryForward` decides what happens to open work. `block`, or no decision yet, stops everyone from closing. `approved-exceptions` lets the owner approve it with a reason and one active owner or operator who takes it over.

The check returns a token over the counted cash, every figure, every open item and that person. Closing recomputes it. If a payment arrives in between, the close is refused and the new figures are shown. An approval fits only that exact close.

## Closing

`limits.businessDayCloser` decides who may close; the owner only while it is not set. One transaction saves the figures, difference, reasons, open items, people and time, requests a backup, ends the open day and writes the audit entry. Repeating the same request returns the same close.

- A close is never recalculated, changed or deleted. The record shows later resolution of each item next to the saved figures.
- A closed day is never opened again. Nothing closes a day automatically, not midnight and not the cutoff reminder.
- The next day starts only when somebody opens it. Its date cannot be before the last closed date. The same date may be used again for a separate day, with new order and kitchen numbers.

## The next day

Work carried over stays on the Overview with the first date it was open, who is responsible and why. It is listed again at each close until it is settled, and keeps its original date.

- Carried orders and seated tables can be used normally. New kitchen tickets use the open day's numbers; the order keeps its own number and date.
- Finished orders of a closed day stay closed. A later credit note that returns items reopens only that order. A party that is still seated can keep ordering.
- Payments, credits and refunds count on the day they are made.

## Backup after closing

| State | Meaning |
| --- | --- |
| Backup not finished | Requested or running |
| Backed up | A verified copy on this computer contains the close |
| Backup failed | The close is saved; a warning stays on the Overview with a way to the backup screen |
| Backed up later | The first copy failed, but a later verified copy was taken after the close |

A copy that started before the close never counts as containing it.

## Records and interface

Additive migration 16 adds `cash_movements`, `business_day_closes` and `business_day_close_items`. The database refuses edits and deletions, movements outside the open day, corrections that do not match, ending a day without a close, and reopening a closed day.

| Route under `/business-day` | Access |
| --- | --- |
| GET `/cash` | Billing access; expected cash only for people who may close or see reports |
| POST `/cash-movement`, `/correct-cash-movement` | Billing access, with owner approval as above |
| POST `/close-preview`, `/close` | Whoever may close; owner approval for open work or a larger difference |
| GET `/operations/{key}` | The account that sent the request |
| GET `/closes`, `/closes/{id}` | Billing access; operators see cash only for closes they recorded |

Other signed-in devices get a `day.changed` message, which carries no amounts, and read the day again.

## Screens

Overview › Business day shows the drawer, cash in and out, carried work, the last close and earlier closes. Closing is a dialog with three steps: still open, count, review. A request whose reply is lost is held unchanged and shared with payments, credits and refunds, so nothing else about money can be sent until its outcome is known.

## Known limits

- The count is one total. There is no count by note or coin, and no separate drawer per person or shift.
- One person takes over all open work of a close.
- Handover of food is not recorded yet, so sent orders are a notice, not a blocker.
- Reports and export of closes are P17.
