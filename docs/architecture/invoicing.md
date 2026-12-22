# Draft bills, invoices and receipts

25 October 2026. P11 contract. **Status: development implementation with TEST configuration, ready for review. Not accountant-approved.** DEC-04, DEC-13 and Q30–Q33/Q36 are open. The invoice series, financial-year rule, document wording and business particulars below are development proposals that the owner and accountant must confirm or replace before any invoice is issued for trading. Calculation rules are in the [calculation contract](billing-calculation.md).

## What can be billed

A bill covers what is on a saved order and not yet invoiced: the remaining quantity of each item line (accepted quantity less quantity already invoiced) and any order charge not yet on an invoice. The amounts come only from the accepted order snapshots (P07) through rule set AB-CALC-1 (P10). The browser names the order, its version and an optional discount and split; it never supplies prices, rates or totals.

- Items added after an invoice are billed on a new invoice. Earlier invoices never change.
- An order charge is billed once, with the first invoice issued after it was accepted. A charge cannot be added to an order whose items are all invoiced (`CHARGE_NEEDS_ITEMS`), because it could never be billed on its own.
- Invoiced quantities cannot be cancelled or reduced by a kitchen amendment; both are refused until a credit note returns them to the order ([corrections](corrections.md)).
- A cancelled order cannot be billed. An order with nothing left to bill is refused (`ORDER_NOT_BILLABLE`).

## Draft bills

`POST /api/v1/billing/preview` calculates and returns the draft without storing anything: the bill, any split bills, discount authority, invoices already issued for the order, the table or takeaway destination and whether final issue is available now (with the plain reason when not).

Printing a draft (`print-draft`) stores a printable document `DRAFT/<order reference>/<n>` per bill and queues it on the counter printer. It allocates no invoice number, does not change the order and consumes no approval. A discount still awaiting approval prints as such. The document is headed `DRAFT BILL - NOT AN INVOICE`.

## Final issue

`issue` is one transaction. Either all of the following commit or none do:

1. Check the session, CSRF token, trusted origin, `billing.manage` and that the installation is not production.
2. Check the order version, that final issue is available (invoice series set, restaurant name and address set, a business day open) and that a business invoice is allowed (registered billing only).
3. Recalculate the bill and compare it with the previewed token (`PREVIEW_CONFLICT` if anything changed).
4. If the discount needs approval, consume the fresh owner approval bound to this order version, calculation, amount and reason.
5. For each bill (one, or one per split bill): take the next number, render the receipt to prove it is printable, store the immutable document, the invoice row and its allocations, and optionally queue the receipt.
6. Audit `billing.issue` per invoice (with the approver when a discount was approved) and record the order's linked work: invoiced quantities, invoice identities and balances, and whether order charges are invoiced. The order version advances and the table session's unbilled count and balance follow.

Repeating a request with the same key returns the original result; the same key with different content is refused. `GET /api/v1/billing/operations/:key` returns the committed result of a lost response, for the account that sent it only.

### Numbers

Development proposal (Q32): `PREFIX/YEAR/NNNNNN`, for example `TEST/2627/000001`, at most 16 characters (BIL-02).

- Prefix: 1–4 capital letters or digits, from Settings › Tax. Each prefix is its own series.
- Year: the financial year of the issue time in India time (UTC+05:30). With the default April start it is written as the two-digit start and end years (`2627` for April 2026 to March 2027); a January start is written as the full year.
- Number: six digits. Each series starts each year at the configured first number. The next number is the larger of (highest issued in that series and year + 1) and the first number, so raising the first number moves the series forward and lowering it never reuses a number. Gaps arise only from such a deliberate change, which is kept in the settings history.
- A refused or failed issue rolls back completely and consumes no number. Numbers and `(series, year, sequence)` are unique in the database.
- After a database restore, issuing must be blocked until numbers are reconciled with surviving paper and external records (P18.3; not yet implemented).

### Stored records (schema 13)

| Record | Holds | Protection |
| --- | --- | --- |
| `kitchen_documents` (kind `invoice` or `draft-bill`) | The full printable snapshot: identity, registration, particulars, destination, lines, discount, tax summary, totals, calculation token and rules, settings version | Update and delete refused by triggers |
| `invoices` | Number, series, year, sequence, order, posting business day, document, issuer, payable, TEST/configured origin | Update and delete refused; number and series/year/sequence unique |
| `invoice_allocations` | Quantity of each line (`charge:<id>` for order charges) on each invoice | Update and delete refused |

Migration 13 widens the document kinds by SQLite's documented table rebuild. The migration runner turns record-link enforcement off only for that step, checks every link before committing and rolls back completely on any failure.

## Business invoices

Standard invoices may carry an optional customer name. Business invoices need the customer's legal name, address and a 15-character registration number (GSTIN) in capitals, and are allowed only under registered billing. The format is checked; the number is not verified with any authority. Which particulars and transaction types are required is Q33.

## Receipts and duplicates

Receipts are plain English text for 32, 42 or 48 columns, printable ASCII only, with amounts right-aligned and INR instead of a currency symbol. In order: TEST label (any TEST origin or non-production installation), DUPLICATE marker when reprinted, document type, restaurant name, address, phone, email and registration number, invoice number, date and time in IST, order reference, table or takeaway, staff login, split position, customer particulars, each line with its extras, amount, discount and reason, taxable value, each tax component with its rate, rounding, total, amount due with "Payment not recorded on this copy", receipt and halal wording. Wording is Q36.

`duplicate` reprints the stored snapshot (later changes to the menu, settings or identity never alter it) on the current counter route, marked `*** DUPLICATE - NOT A NEW SALE ***`, with a required reason recorded in the audit. It creates no new sale. Owners can also review and reprint bill print requests in Kitchen › Print recovery, which uses the same rendering.

Receipt printing never decides whether the sale is invoiced: an invoice is issued even when printing is skipped or the counter route is unconfigured, and paper status is always unknown.

## Reading invoices

`GET /api/v1/billing/invoices` lists invoices newest first, 50 at a time (`beforeOrdinal`), with optional `q` (invoice number or order reference) and `tradingDate` (business day of issue). `GET /api/v1/billing/invoices/:id` returns the summary, the snapshot, its as-issued and duplicate text, and up to 20 print requests. Both need `billing.manage`; kitchen staff are refused.

The balance shown is the order's recorded balance for that invoice. Until payments exist (P12) it equals the payable amount, shown as "Payment not recorded", and an invoiced dine-in table cannot be released.

## Refusals

| Code | When |
| --- | --- |
| `INVOICING_UNCONFIGURED` | No invoice series in Settings › Tax |
| `IDENTITY_UNCONFIGURED` | Restaurant name or address not set |
| `DAY_REQUIRED` | No business day open |
| `B2B_UNAVAILABLE` | Business invoice while billing is not registered |
| `PREVIEW_CONFLICT` | The bill changed since it was previewed |
| `VERSION_CONFLICT` | The order changed since it was loaded |
| `APPROVAL_REQUIRED` | The discount needs fresh owner approval |
| `ALLOCATION_INVALID` | A split does not place every quantity exactly once |
| `ORDER_NOT_BILLABLE` | Nothing left to bill, or the order is cancelled |
| `CHARGE_NEEDS_ITEMS` | A charge added when no items are left to bill |
| `INVOICE_LIMIT` | The series reached 999999 for the year |
| `PRINT_CHARACTERS` | Text that the printer contract cannot print |
| `ACTIVATION_REQUIRED` | Production installation (TEST billing writes are refused) |
| `IDEMPOTENCY_CONFLICT` | A request key reused for different content |

## Screens

POS › Preview bill opens the bill review: the draft (labelled DRAFT BILL · not an invoice) beside its controls on wide screens, stacked on narrow ones; discount with reason; split by item with a running count of unplaced quantities; owner approval when needed; invoice type and particulars; print draft; and issue with an explicit confirmation. An unconfirmed issue is held unchanged with retry and outcome check. Bills lists invoices with search, business-day filter, row count, empty and error states, and opens an invoice as issued with its print history and a reasoned, confirmed duplicate. Settings › Tax holds the invoice numbering.

## Not in this phase

Payments and balances are in [payments](payments.md) and credit notes in [corrections](corrections.md). The day close is in [its own contract](business-day-close.md). Still open: restore sequence reconciliation (P18.3), an audited re-pricing path for orders accepted under different tax settings, accountant-approved series and wording, and actual printer output. Customer names and business particulars on invoices are retained in the snapshot; their retention is DEC-11.
