# Cancellations, credit notes and refunds

22 December 2026. P13 contract. **Status: development implementation with TEST configuration, ready for review. Not client- or accountant-approved.** The credit-note process, its numbering and wording (DEC-04, Q32), who may approve (DEC-05, Q26) and when money is returned (Q34–Q36) are open. The values below are development proposals. No real money is handled.

## Five separate actions

| Action | When | What it changes | Approval |
| --- | --- | --- | --- |
| Cancel unsent items | Nothing sent or billed | Order quantity ([orders](orders.md)) | By Settings |
| Kitchen amendment | Items were sent, and are not billed | Sent quantity; keeps a loss reason if prepared ([kitchen](kitchen-printing.md)) | Fresh owner approval |
| Credit note | An issued invoice charges too much | What the invoice charges | Fresh owner approval |
| Payment correction | A payment was typed in wrongly and no money moved | The payment entry ([payments](payments.md)) | Fresh owner approval |
| Refund | Money goes back to the customer | Money held | Fresh owner approval |

None of these edits or deletes an earlier record. A credit note does not return money, and a refund does not lower the invoice.

## Records (schema 15)

| Record | Holds | Protection |
| --- | --- | --- |
| `credit_notes` | Number, series, financial year, invoice, order, business day, total, reason, who issued and approved it | Update and delete refused; the database refuses credits above the invoice amount |
| `credit_lines` | Invoice line, quantity, what happens next, amount | Update and delete refused; the database refuses more units than were billed |
| `refunds` | Original payment, invoice, order, business day, method, destination, amount, reason, who asked | Update and delete refused; only confirmed payments; requests that are not withdrawn cannot exceed the payment |
| `refund_events` | State, business day, actor, time, note, where it was checked, reference, approver | Update and delete refused; only the allowed next state; one completion |

The printed credit note is stored with the kitchen and bill documents, so it uses the same print queue.

## The figures

- Invoice after credits = invoice total − credit notes.
- Money held = confirmed payments − completed refunds.
- Amount due = invoice after credits − money held, never below zero.
- Owed back = money held − invoice after credits, never below zero.
- A refund that is asked for, approved, sent or failed is not money returned. It keeps its amount reserved until it is completed or withdrawn.

They are worked out from the records and never typed in. Every new credit or refund request names the invoice's ledger version; if something else was recorded first it is refused with `VERSION_CONFLICT`.

## Credit notes

Staff choose whole items or charges, or reduce the price of one line. The service previews the lines, tax and total. The owner approves exactly that preview, and the preview is checked again when the credit note is issued.

- **Tax** comes from the issued invoice, not from today's menu or settings. One unit of a line is its share, rounded down; the last unit returns everything left. INR 430.50 for two is credited as 215.24, then 215.26. A price reduction is divided over the line's taxable amount and taxes in proportion.
- **Final rounding** on the invoice is returned by the credit note that uses up its last value, so a full credit equals the invoice exactly.
- **What happens next** is chosen for whole items. "Return them to the order" lets them be billed again or cancelled. "Do not charge for them" leaves them on the order as served, and they are not billed again. A charge can return to the order only with items to bill it with.
- **Number**: a separate series (`invoicing.creditPrefix`), `PREFIX/YEAR/NNNNNN`, starting at 1 in each financial year. It must differ from the invoice series. Without it, credit notes are unavailable.
- **Date**: a credit note counts on the business day it is issued, even when the invoice is from an earlier day or year.
- A credit note is refused while a UPI payment on the invoice is not verified, because the amount owed back would be unknown.

## Refunds

States: `requested` → `approved` → `completed`, `failed` or `withdrawn`. UPI adds `executing` between approval and the result. `failed` can be tried again or withdrawn.

1. **Request.** Any billing user. Names the original payment, the amount, how it is returned and why. The limit is that payment less its other refunds that were not withdrawn.
2. **Approval.** Fresh owner approval for that exact request, used once. Nothing is returned yet.
3. **Return.** Cash: staff confirm they handed it over (a TEST drawer opening is recorded). UPI: staff send it in the restaurant's own app and mark it as sent.
4. **Evidence for UPI.** Whoever may verify UPI confirms where they saw the refund and its reference. A reference already used by a payment or another completed refund is refused.
5. **Failure.** Kept with its reason. The money is still owed, and the same refund can be tried again. However many attempts there are, a refund completes once.

A refund for more than is owed back makes the invoice due again, so it needs a separate confirmation. Withdrawing after approval needs the owner again. A payment with a refund that was not withdrawn cannot be reversed as a mistake.

No account numbers or UPI IDs are asked for, and the screen tells staff not to enter them.

## Cancelling a whole order

The preview shows three things: what is still billed, what was sent, and what money is held. Cancelling is refused until all are settled:

1. Credit the invoice and return its items to the order. This comes first because billed items cannot be reduced in the kitchen.
2. Amend the sent items in the kitchen, with a loss reason if they were prepared. The loss reason is a record only; there is no stock accounting.
3. Complete the refund of any money held, and decide any unverified UPI payment.

The invoice, credit note, payment, refund and kitchen tickets all stay linked to the cancelled order.

## Operations

`POST /api/v1/corrections/{operation}` with a request key, CSRF token and trusted origin.

| Operation | Who |
| --- | --- |
| `credit-preview` | Billing access; changes nothing |
| `credit` | Billing access plus fresh owner approval |
| `request-refund`, `start-refund`, `fail-refund` | Billing access |
| `approve-refund` | Billing access plus fresh owner approval |
| `complete-refund` | Billing access for cash; the UPI verifier for UPI |
| `withdraw-refund` | Billing access; fresh owner approval once approved |

Reads: `GET /corrections/invoice/{id}` and `GET /corrections/operations/{key}` (own requests only). New records need an open business day. Production refuses them all. An order holds at most 200 credit notes and 200 refunds. Each write is one transaction with its audit entry, order and table balances and stored result; repeating a request with the same key returns the original result.

## Screens

Credits and refunds opens from an invoice in Bills, from the Payment dialog, and from the cancellation preview. Bills › Payments to check lists refunds that are not finished and money owed that nobody has asked for yet. Bills can be filtered by credit notes and unfinished refunds. Owed money uses the notice style, never the success style. An unconfirmed request is held unchanged, shared with payments, so no other money request can be sent until it is settled.

## Known limits

- A finished order from a closed day can be credited and refunded. It can be amended or cancelled only when it was carried over, or after a credit note made today returns its items ([day close](business-day-close.md)).
- A credit note issued without printing can be read on screen but not printed later.
- Approval is always the owner's. Other approvers depend on DEC-05.
- Day totals list credit notes and refunds; the drawer uses only completed cash refunds. See [day close](business-day-close.md).
