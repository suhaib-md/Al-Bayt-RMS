# Payments and settlement

22 December 2026. P12 contract. **Status: development implementation with TEST configuration, ready for review. Not client- or accountant-approved.** DEC-06 is decided: cash and manually checked direct UPI only, with no card terminal and no payment gateway. Who may verify UPI, how corrections are approved, which payment details print on a receipt and which cash drawer is used are open (Q11, Q34–Q36, DEC-02, DEC-05). The values below are development proposals. No real money is handled.

## Records

A payment is one stored row plus a list of events. Neither is ever changed or deleted.

| Record (schema 14) | Holds | Protection |
| --- | --- | --- |
| `payments` | Invoice, order, business day, method, amount, cash tender and change, UPI reference, the entry it replaces, recorder and time | Update and delete refused; the database refuses an amount that takes pending plus confirmed above the invoice |
| `payment_events` | State, business day, actor, time, note, verification channel, reference typed at verification, approver | Update and delete refused; only the allowed next state is accepted |
| `payment_exceptions`, `payment_exception_events` | Reused references and statement differences, with their investigation history | Update and delete refused |
| `drawer_events` | TEST drawer openings, with the payment or the reason | Update and delete refused; at most one opening per payment |

States: `pending` → `confirmed` or `rejected`; `confirmed` → `reversed`. Cash starts confirmed. UPI starts pending.

## Balance

- Balance = invoice amount − confirmed payments that were not reversed. It is worked out from the records and never typed in.
- A pending UPI payment does not reduce the balance and does not count as collected. It does reserve its amount, so the same money cannot be recorded twice. "Left to record" is the balance less pending UPI.
- An invoice is shown as Paid only at a zero balance. Otherwise it is Unpaid, UPI pending or Part paid.
- A new payment must name the payment version it was based on. If another device recorded something first, it is refused with `VERSION_CONFLICT` and the screen shows the new balance.

Each write is one transaction: payment, event, any exception, order and table balances, drawer record, approval use, audit and stored result commit together or not at all. Repeating a request with the same key returns the original result.

## Operations

`POST /api/v1/payments/{operation}` with a request key, CSRF token and trusted origin.

| Operation | Who | Effect |
| --- | --- | --- |
| `cash` | Billing access | Tender must cover the amount. Only the amount is collected; the rest is change. Staff confirm they hold the cash |
| `upi` | Billing access | Records amount and optional reference as pending |
| `confirm` | Owner, or operators when Settings allows it | Needs the place the money was seen (merchant app, bank app or statement). A different reference is refused |
| `reject` | Billing access | Marks a pending payment not received, with a reason; frees the balance |
| `reverse` | Billing access plus fresh owner approval | Reverses a mistaken confirmed entry, with an optional linked replacement in the same transaction |
| `report-difference`, `investigate` | Billing access | Records and follows a statement difference |
| `resolve` | Same as `confirm` | Closes a statement difference with a note |
| `open-drawer` | Billing access plus fresh owner approval | Drawer-only opening with a reason (TEST simulation) |

Reads: `GET /payments/invoice/{id}`, `GET /payments/review` and `GET /payments/operations/{key}` (own requests only). New postings need an open business day. Production refuses all payment writes. An order holds at most 200 payment records.

## UPI

The RMS does not connect to a bank or UPI app and does not reconcile automatically. Staff look for the money in the restaurant's own account; a customer's screenshot is not enough, and the screen says so.

References are stored in capitals without spaces. If one is already on another payment, including a rejected or reversed one, an exception opens by itself. Confirming then needs an explanation and a fresh owner approval bound to that payment. The check runs again when a reference is first typed at verification. An entry and its own correction are the same transfer, so they are not treated as reuse. A reused-reference exception closes only when the payment is confirmed or marked not received.

## Splits

One invoice takes any mix of cash and UPI. Equal shares are worked out from the amount left and the number of people still paying, with the extra paise on the first shares: INR 430.50 for four is 107.63, 107.63, 107.62, 107.62. Shares are a calculation, not a stored plan, so they are right again after any payment. Item splits are separate invoices (P11) and settle separately.

## Corrections, credits and refunds

A reversal says that a payment entry was wrong and no money moved. The original, its reversal and any replacement stay linked and visible. It does not change the invoice. Giving money back is a refund and reducing an invoice is a credit note; both are separate records in the [corrections contract](corrections.md). Since P13 the balance is the invoice less credit notes, less confirmed payments, plus completed refunds, and a payment with a refund cannot be reversed.

Day totals use the day each posting was made, so a later correction counts in the day it was made. Accounts without report access do not see them. Cash float, other cash movements and the drawer are in the [close contract](business-day-close.md).

## Orders, tables and kitchen

- Payment does not change kitchen work or release a table. A paid table becomes releasable only through the P06 clearance steps.
- Items added after payment are billed on a new invoice.
- An order with payments cannot be cancelled as if nothing had been paid.
- The order completion list names what is left: unbilled items, balances, unverified UPI, open exceptions, refunds and kitchen work. It is information only. Completing an order needs the kitchen fulfilment tracking of P15.
- Unresolved UPI and exceptions stay in Bills › Payments to check, whichever day they came from, and are listed by the check before the [day close](business-day-close.md).

## Screens

The Payment button in POS and Take payment in Bills open the same dialog. If a response is lost, the request is held unchanged for that staff member, with Retry same request and Check outcome; no other payment can be sent until it is settled. A clear refusal releases it. Nothing is queued while disconnected.

## Settings

`limits.upiVerifier` (pending, owner, operator; pending means owner only) and `printing.cashDrawer` (none, simulated). Settings saved before these existed still read and stay restrictive.

## Not included

Reports and card payments. A reprinted invoice still says that payment is not recorded on that copy; showing payments on receipts depends on Q36.
