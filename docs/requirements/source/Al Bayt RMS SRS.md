# Al Bayt Restaurant
# Software Requirements Specification

Version 2.0 | 16 September 2026 | Client review and approval

Prepared for Al Bayt Restaurant, Vellore. Prepared for implementation planning by the development team.

This document defines the proposed Restaurant Management System for Al Bayt, a Muslim halal restaurant. It describes the operating workflows, functional requirements, data controls, hardware dependencies, installation process and acceptance tests to be agreed before development starts. The system will be developed and tested on the developer's laptop, then installed and operated locally on the client's laptop at the restaurant.

The proposed baseline supports a single restaurant, local order entry, kitchen tickets, billing, payment recording, staff permissions, reporting and recoverable data storage. Every printed receipt, kitchen ticket, amendment, report and export intended for printing shall be in English. Online integrations are separately identified so that they do not become dependencies for core restaurant operations.

Approval of this specification establishes the scope and acceptance baseline. It does not approve a price, delivery date, hardware purchase or ongoing support agreement. Those commitments shall be recorded separately after the open decisions in Section 19 are resolved.

## Document control

| Field | Value |
| Document identifier | AB-RMS-SRS-002 |
| Version | 2.0 |
| Status | Proposed baseline for client approval |
| Supersedes | RMS Requirements Document version 1.0, April 2026, for the new RMS scope |
| Client | Al Bayt Restaurant |
| Deployment | One client laptop serving the restaurant over its private local network |
| Development | Separate developer laptop using test data and development credentials |
| Currency and location | Indian rupees; Vellore, Tamil Nadu; Asia/Kolkata time |
| Change authority | Client owner or authorised representative and development lead |

### Revision summary

Version 2.0 replaces the earlier feature brief with testable requirements. It separates fulfilment, invoice and payment lifecycles; clarifies local installation and recovery; establishes English printing; defines menu ownership and synchronisation; corrects tax configuration assumptions; and adds acceptance tests, responsibilities and scope control.

### Reading this document

Sections 1 to 4 establish scope and operating assumptions. Sections 5 to 11 define restaurant workflows. Sections 12 to 17 describe integration, data, quality, recovery and installation. Sections 18 to 20 provide acceptance tests, decisions and sign-off. Appendix A maps requirements to acceptance tests; Appendix B records reference material.

A requirement uses a unique identifier such as ORD-01. “Shall” means mandatory within the approved baseline. “Optional” means excluded unless selected in writing. Proposed defaults become binding only when approved. An unresolved decision is identified by a DEC identifier and must be closed at its stated gate.

## 1 Purpose and business objectives

### 1.1 Objectives

OBJ-01 The RMS shall provide one durable record of dine-in and takeaway orders, their kitchen tickets, invoices, payments and adjustments.

OBJ-02 Staff shall be able to operate core sales workflows without an internet connection while the client laptop, restaurant local network and required peripherals remain available.

OBJ-03 The owner shall be able to reconcile sales, cash and manually confirmed digital collections for each business day and trace discounts, cancellations and refunds to a staff member.

OBJ-04 The installation shall be maintainable on the client laptop without the developer's laptop remaining connected. The client shall receive operating instructions, backup and restore instructions, and a documented support route.

OBJ-05 All operational printing shall use English text. The restaurant's approved halal identity may appear in the receipt header; the software shall not imply independent certification or verification of ingredients or suppliers.

### 1.2 Definitions

| Term | Meaning |
| RMS | Restaurant Management System |
| POS | Point of sale interface used by counter staff |
| KOT | Kitchen order ticket containing one batch of items sent for preparation |
| KDS | Kitchen display screen showing ticket and preparation status |
| Table session | One customer party's use of one or more tables until the session is closed |
| Business day | An explicitly opened restaurant trading period that may continue after midnight |
| Invoice | Final numbered financial document; different from a draft bill preview |
| Fulfilment | Preparing, serving or handing over ordered food |
| Idempotency | Processing a repeated request once, without creating duplicate business records |
| RPO | Maximum intended amount of data loss measured in time since a usable backup |
| RTO | Target time to restore operation when the required machine and usable backup are available |

## 2 Scope and release boundaries

### 2.1 Baseline release

SCP-01 The baseline shall include local staff access, menu import and maintenance rules, portions and modifiers, table sessions, dine-in and takeaway orders, incremental KOTs, kitchen printing, KDS, English bill printing, cash and manually confirmed UPI recording, split payments, draft bill splitting, discounts, controlled corrections, refunds, cash reconciliation, operational reports, basic trends, audit history, backup and restore, installation, training and client acceptance testing.

SCP-02 The baseline shall include menu synchronisation with the existing Sanity project when internet is available, with a local operational copy for offline use. It shall retain manual entry of website WhatsApp takeaway requests.

SCP-03 The baseline shall provide accountant-reviewable sales, tax, payment and adjustment exports in CSV and printable PDF. The owner dashboard shall be available on the restaurant's private network. Automatic statutory filing and a full accounting ledger are outside this baseline.

### 2.2 Optional additions requiring separate selection

| Option | Additional scope and dependency |
| OPT-01 Payment gateway | Razorpay or another agreed provider, public webhook receiver, verified events, transaction reconciliation and provider onboarding |
| OPT-02 Remote owner access | Authenticated remote reporting, secure connectivity, hosting and explicit access policy |
| OPT-03 Cloud backup | Encrypted upload to a client-owned destination, recovery-key custody, storage costs and internet dependency |
| OPT-04 Accounting integration | Tally import format or other accounting connector validated against the client's actual software and sample records |
| OPT-05 Digital notifications | Automated email or approved messaging service for receipts, daily reports or order readiness |
| OPT-06 Direct online orders | Customer order API, availability checks, restaurant acceptance, abuse controls and disconnected-store behaviour |
| OPT-07 Customer self ordering | Secure table-session links, staff acceptance, customer-device connectivity and duplicate-order prevention |
| OPT-08 Inventory and costing | Recipes, ingredient purchases, units, yield, waste, stock counts, stock valuation and cost reporting |
| OPT-09 Additional operations | Loyalty, staff attendance, reservations, delivery dispatch, aggregator integration or multiple branches |

SCP-04 Optional additions shall not be assumed to be included because they are described in this document. Selecting an option requires an approved change covering detailed acceptance tests, dependencies, price and schedule. Core functionality shall remain usable when an optional online service is unavailable.

SCP-05 The baseline shall not claim to produce a profit and loss statement. It shall report sales, taxes, collections, recorded cash movements and refunds; accurate profit reporting requires cost and expense information beyond this scope.

### 2.3 Existing website boundary

SCP-06 The existing Next.js public website and Sanity content studio shall remain separate from the local RMS. Existing branding, menu identifiers and suitable components may be reused. Transaction processing, authorisation and financial records shall be implemented in the RMS backend.

SCP-07 Website WhatsApp handoff shall not be treated as an accepted RMS order. Staff shall manually create or accept the corresponding takeaway record. The RMS shall record “WhatsApp” as its source and offer a reference or note for matching the request.

SCP-08 The baseline website connection shall cover approved menu field mapping, operational availability publication and correction of misleading order-handoff confirmation if required. A website redesign, customer accounts and automatic WhatsApp parsing are excluded. Printed QR links shall use valid absolute HTTPS URLs; existing signs shall be checked before any reprint.

## 3 Operating environment and architecture

### 3.1 Deployment model

ENV-01 Development and automated testing shall run on the developer's laptop against a separate development database. Demonstrations shall use labelled test data. Production credentials, invoices and customer records shall not be committed to source control or copied into test fixtures.

ENV-02 Production shall run on the client's laptop using a packaged production build, a local application service and a local SQLite database. A desktop shortcut shall open the POS. Development servers and hot-reload tooling shall not be used for routine production operation.

ENV-03 The proposed production operating system is a supported 64-bit Windows 11 edition, subject to DEC-01. The exact operating system, browser version, account permissions, laptop condition and peripheral compatibility shall be recorded before implementation is finalised. A different operating system requires a validated installation plan.

ENV-04 The client laptop shall host the API, staff interface, KDS interface, print worker, backup scheduler and local database. Other approved devices shall access the service over the restaurant's private LAN. Only the server process shall open the database file; shared network folders and live cloud-sync folders shall not host it.

ENV-05 The proposed stack is React with TypeScript and Tailwind for staff screens, Node.js with an HTTP API and Socket.IO for local updates, SQLite with foreign keys and transactional writes, and a tested ESC/POS-compatible print adapter. Exact versions shall be locked and recorded in the release manifest. An equivalent implementation may be chosen before approval if it satisfies the requirements.

ENV-06 Multiple staff browsers may use the same local API. SQLite suitability shall be demonstrated under the agreed workload; adding a second browser alone shall not require a database migration. Multi-server or multi-branch operation requires a separate architecture decision. [R2]

### 3.2 Connectivity and availability

| Condition | Required behaviour |
| Internet unavailable | Local POS, KOT, KDS, bills, cash records and reports continue; online sync pauses visibly |
| Local Wi-Fi unavailable | Main laptop continues on its local interface where possible; remote displays disconnect visibly; USB printing remains available |
| Client laptop unavailable | All server-dependent devices stop accepting new operations; staff use the documented manual fallback |
| Printer unavailable | Order remains saved; print job becomes failed or uncertain with a visible alert and controlled recovery |
| Browser disconnected | Screen shows disconnected status; unacknowledged operations are not presented as successful |
| Router or peripheral loses power | Affected devices are identified; laptop battery alone is not described as whole-system power backup |

ENV-07 A stable local address or hostname shall be configured. Firewall access shall be limited to approved interfaces and the private network. No public port forwarding to the laptop shall be part of the baseline.

ENV-08 LAN access shall use HTTPS with device trust configured during installation. Localhost-only access may use HTTP on the client laptop. Guest Wi-Fi shall not allow access to staff services. If network separation is unavailable, the deployment design shall resolve this before LAN access is enabled.

ENV-09 Power and sleep settings shall keep the host available during trading. Service restart, sign-in behaviour, browser opening and lid-close behaviour shall be verified on the actual laptop. Updates and shutdowns shall be scheduled outside service hours.

### 3.3 Hardware planning

| Component | Proposed requirement |
| Client laptop | Supported 64-bit OS, 4 CPU cores or equivalent, 8 GB RAM minimum, SSD, at least 20 GB free application and backup space; verify actual workload |
| Counter display | Existing laptop screen, at least 1366 by 768 usable resolution; external display optional |
| Counter printer | Tested 80 mm thermal printer with agreed USB or LAN interface and English ESC/POS compatibility |
| Kitchen output | Tested 80 mm LAN or USB thermal printer; KDS on an existing or separately supplied device |
| KDS device | Browser-capable tablet or computer with reliable LAN access; second monitor requires a practical operator input arrangement |
| Network | Private router or access point with stable addressing and adequate kitchen coverage |
| Backup destination | Separate removable drive or another approved physically separate destination |
| Power | Working laptop battery; appropriate backup power for router and required peripherals if continuous operation is needed |
| Cash drawer | Optional printer-compatible drawer; model and connector verified before implementation |

ENV-10 Hardware shall be selected by compatibility testing, not by an assumed connector or printer brand alone. Procurement prices, warranties and responsibility for repairs shall be separately agreed. Existing usable hardware shall be recorded before proposing purchases.

## 4 Users and access control

### 4.1 Role permissions

| Capability | Owner or administrator | Operator | Kitchen |
| Create and update active orders | Yes | Yes | No |
| Send KOT and mark served or collected | Yes | Yes | Kitchen status only |
| Issue bill and record payment | Yes | Yes | No |
| Refund or post-issue correction | Yes | Request approval | No |
| Apply discount | Yes | Within approved limit | No |
| Change local availability | Yes | Yes if enabled | Yes if enabled |
| Edit master prices or tax settings | Yes | No | No |
| View detailed reports and export | Yes | Own session close summary | No |
| Manage staff or restore backup | Yes | No | No |

ACC-01 Each staff member shall have a unique user identifier and active or disabled status. Shared credentials shall not be the intended operating model. Historical actions shall continue to identify disabled users.

ACC-02 Owner access shall use a password or equivalent stronger credential. Staff PIN access shall be tied to an identified staff account or registered device context. PINs and passwords shall be stored as salted adaptive hashes, never plaintext. Logs shall contain user IDs and approval IDs, never entered credentials.

ACC-03 Authorisation shall be enforced by the API for every protected action, including direct requests that bypass the screen. Hiding a button shall not be the only control. Kitchen accounts shall not receive customer contact information or financial totals they do not need.

ACC-04 Five failed authentication attempts shall trigger a timed lockout with a visible recovery route; the proposed duration is 15 minutes. Rate limits shall apply per account and source. Owner-assisted unlock and credential reset shall be audited.

ACC-05 The proposed operator idle lock is 10 minutes. A configured KDS may remain signed in with restricted rights. Switching staff shall retain saved orders without exposing the prior user's privileges. The owner shall be able to revoke sessions after a device is lost or staff leave.

ACC-06 Restricted operations shall record both the requesting user and approving administrator, action, reason and affected record. The approver shall authenticate at the time of approval. The administrator's PIN or password shall not be written into the audit entry.

ACC-07 Initial owner setup shall require a new credential. Recovery shall use a documented owner-verification procedure without an undocumented master password or permanent developer backdoor.

## 5 Menu and operational configuration

MEN-01 Each sellable item shall have a stable identifier, English operational name, category, price configuration, active status, availability, applicable tax profile and optional description, image and dietary information. Archive shall replace deletion once an item appears in a transaction.

MEN-02 Items may have named portions such as half and full with distinct prices and stable variant identifiers. A staff member shall explicitly choose a portion where required. Paid extras shall have their own price and tax treatment; free preparation instructions shall not silently change the price.

MEN-03 Modifier groups shall support required or optional selection and minimum and maximum selections. Free-text preparation notes shall have a proposed 200-character limit. Unsupported characters shall be rejected with a clear English-printing message, or replaced only after staff confirmation.

MEN-04 Price, quantity, tax, discount and charge validation shall run on the server. Currency shall be stored and calculated using integer paise or an equivalent exact decimal representation. Floating-point arithmetic shall not determine final monetary values.

MEN-05 Unavailable items shall be disabled for new order lines. If availability changes during entry, the server shall reject or request reconfirmation before saving the affected line. Existing accepted lines shall remain visible and require an explicit cancellation or fulfilment decision.

MEN-06 Every accepted order line shall snapshot the English name, variant, modifiers, unit price, tax profile and relevant catalogue revision. Later catalogue edits shall not rewrite historical orders or issued invoices. Price changes to an open order require explicit authorised action and an audit record.

MEN-07 The owner shall configure restaurant name, address, contact details, approved receipt identity text, applicable registration information, trading hours, table list, business-day settings, printers, tax profile and discount limits. Financial configuration changes shall be versioned and effective-dated.

MEN-08 Tax profiles shall be approved by the client's accountant before live invoicing. The application shall not infer tax registration or tax rate from the premises' amenities. It shall support approved registered and unregistered billing configurations, with the correct document fields and no unauthorised tax collection.

MEN-09 Non-menu charges shall be explicit lines with labels, amounts and approved tax treatment. Packaging charges may be configured per applicable order or item. No discretionary charge shall be silently added to a bill.

## 6 Table sessions and order entry

### 6.1 Tables

TBL-01 The owner shall configure table labels, capacities and optional zones. A simple reorderable grid is in scope; a graphical floor-plan designer is optional. The final count shall be entered during setup rather than inferred from existing QR files.

TBL-02 Staff shall open a table session with guest count and optional staff attribution. Table indicators shall show free, occupied, bill requested or awaiting settlement, and awaiting clearance. The last state may be disabled if the client prefers immediate release after completion.

TBL-03 Staff shall transfer a session to a free table or group free tables into one session. Occupied sessions may be merged only after an explicit preview, conflict validation and confirmation. Existing issued invoices shall retain their original identity and shall not be silently merged or renumbered.

TBL-04 The server shall prevent two devices from simultaneously opening conflicting sessions on the same table. Version checks shall detect stale edits and ask the second operator to refresh and review the current state.

TBL-05 Closing a table session shall require no unresolved kitchen items and no unsettled invoices, except an administrator-approved documented exception. Paying before service shall not immediately release the table. Final guest departure or staff clearance shall release it.

### 6.2 Order capture

ORD-01 Staff shall create dine-in or takeaway orders with unique internal IDs, human-readable references, business-day association, source, staff actor and timestamps. “Parcel” shall be a takeaway packaging choice rather than an ambiguous separate accounting category.

ORD-02 The POS shall support category browsing, text search, portions, modifiers, quantities, preparation notes, running totals and saved held orders. Quantity controls shall not permit negative quantities; removal shall use the cancellation rules. The proposed maximum quantity per line is 99 and shall be configurable by the owner.

ORD-03 Takeaway shall support optional customer name, optional telephone number, pickup estimate and packing notes. The baseline shall not require personal details for an anonymous counter sale. A supplied phone number shall be validated without blocking an otherwise valid anonymous order.

ORD-04 Staff shall be able to hold and resume an order without sending unsent lines to the kitchen. Held state shall be visible and distinct from kitchen preparation. A saved draft shall survive a browser refresh; typed but unsaved changes shall be clearly identified.

ORD-05 The server shall save accepted mutations durably before acknowledging success. Repeated submission of the same operation ID shall return the original result. The screen shall show pending, saved, rejected or disconnected status instead of assuming a click succeeded.

ORD-06 Every order shall retain linked kitchen batches, issued invoices, payments, refunds and adjustments. The displayed outstanding amount shall derive from financial records and shall not be editable as a free number.

ORD-07 Staff shall cancel unsent lines with a recorded reason. Cancellation or quantity reduction after kitchen dispatch shall create an amendment ticket and audit entry; it shall not erase the original KOT. A prepared-item cancellation shall record the waste or loss reason without claiming inventory deduction.

ORD-08 Whole-order cancellation shall resolve sent kitchen items and any collected payment. An order with money received shall not be erased or closed without the corresponding approved financial disposition.

### 6.3 Independent lifecycles

| Record | States and governing rule |
| Order | Open, completed or cancelled; progress summary is derived from its child records |
| Kitchen item | Queued, preparing, ready, served or collected, cancelled; transitions are timestamped |
| KOT | Aggregate of its items; partially ready is valid; new batches do not reset older items |
| Draft bill | Editable preview, never represented as a final tax invoice |
| Invoice | Issued with immutable financial snapshot; later changes use linked adjustments |
| Payment | Recorded or confirmed according to method, reversed if corrected; invoice balance derived from allocations |
| Refund | Requested, approved, pending execution, completed or failed; completion requires method-specific evidence |

ORD-09 Preparation and settlement shall be independent. Prepayment shall be recorded against an issued invoice or supported financial record, while fulfilment continues. Later additions shall use an additional bill; staff shall not edit a paid issued invoice to insert new items.

ORD-10 Completion shall require all billable quantities assigned to invoices, all amounts settled or resolved by authorised adjustments, and all kitchen items fulfilled or cancelled. Outstanding or disputed collections shall remain visible until resolved.

## 7 Kitchen tickets and display

KIT-01 “Send KOT” shall include only new unsent quantities and their modifiers. Ticket creation, sent-quantity updates and the durable print request shall be committed atomically. Pressing the button again with the same request ID shall not create another ticket.

KIT-02 Each KOT shall have a permanent unique ID and a readable business-day sequence. It shall show English item names, variants, quantities, notes, table or takeaway reference, order reference, timestamp and responsible staff identifier. It shall omit selling prices and unnecessary customer contact details.

KIT-03 KOT sequences shall be unique within a business day and never reused within that day. A newly opened day may start a new display sequence, but historical IDs shall remain unambiguous. Reprinting shall preserve the original number.

KIT-04 Amendments shall identify the original ticket, changed quantity or note, reason, time and staff actor. The KDS shall visibly distinguish additions and cancellations. Staff shall acknowledge important amendments before they disappear from the active queue.

KIT-05 The KDS shall show active tickets ordered by dispatch time, elapsed time, order type and table or takeaway reference. Default attention thresholds are 10 and 20 minutes, configurable by the owner. Colour shall be accompanied by text so that urgency is not communicated by colour alone.

KIT-06 Kitchen staff shall mark items or complete tickets preparing and ready. Counter staff shall mark served or collected. Partial readiness shall be supported. Served or collected items may leave the active queue but shall remain available in history.

KIT-07 New tickets shall trigger a visual alert and an audible alert where the browser permits it. KDS setup shall include an explicit sound-enablement test and a visual fallback. A muted tab shall not be assumed to notify staff audibly.

KIT-08 On reconnect, the KDS shall load the authoritative active queue and any missed changes. Socket messages shall provide fast updates, but the database and API shall remain the source of truth. A visible connection indicator shall distinguish live, reconnecting and offline states.

KIT-09 Baseline routing shall use one kitchen queue and the configured kitchen printer. Routing by grill, beverage or other kitchen station is optional. The client may operate with paper tickets before actively using KDS, but the selected operational mode shall be tested at handover.

## 8 Billing tax and financial controls

### 8.1 Drafts and final invoices

BIL-01 Staff shall preview a draft bill containing accepted non-cancelled items, quantities, modifiers that affect price, discounts, explicit charges, applicable taxes, rounding and total. Printing a draft shall label it “DRAFT BILL” and shall not consume a final invoice number.

BIL-02 Final issue shall allocate a unique invoice number and save all financial fields in one transaction. The configured series shall meet the accountant-approved format and applicable invoice rules. A proposed series such as AB/2627/000001 is within the 16-character limit specified in Rule 46; final configuration shall be checked at go-live. [R1]

BIL-03 Financial-year boundaries shall use the approved India financial-year configuration. Numbers shall not be reused. Cancelled or otherwise accounted-for numbers shall remain traceable. Database restore and migration shall include a sequence check against the latest issued external records before invoicing resumes.

BIL-04 Issued invoice amounts, lines and numbering shall not be overwritten or hard-deleted. Reprints shall use the stored snapshot and visibly state “DUPLICATE”. Printing a duplicate shall not generate a new sale or payment.

BIL-05 English receipts shall include restaurant identity and address, invoice number and date, table or takeaway reference where applicable, item description, quantity, unit price or line amount, discount, charges, tax breakup where applicable, total and payment or balance details. Applicable registration fields shall be configured from verified client information.

BIL-06 B2B billing shall support customer name, address, GSTIN and other accountant-approved particulars. Invalid or missing required data shall block final issue when that document type requires it. The baseline is for the agreed restaurant transaction types; any unusual tax treatment requires a reviewed profile before use.

### 8.2 Calculation rules

BIL-07 Each tax profile shall specify inclusive or exclusive pricing, component rates, treatment of discounts and charges, calculation precision and final rounding. Monetary calculations shall use exact arithmetic. Rounding differences shall appear explicitly rather than being hidden in item prices.

BIL-08 Percentage and fixed discounts shall be supported with a reason. Discounts shall not exceed the permitted chargeable amount. Operator authority shall follow an owner-approved amount or percentage limit; exceeding it requires administrator approval.

BIL-09 A whole-bill discount shall be allocated deterministically across eligible lines so that line totals, tax bases and document totals reconcile exactly. The same rules shall apply to split invoices and adjustments. Tax-inclusive prices shall not have the same tax added a second time.

BIL-10 The following arithmetic test uses a hypothetical approved 5 percent profile only: two items at INR 100.00 each, a 10 percent eligible discount and exclusive pricing yield INR 180.00 taxable value, INR 9.00 tax and INR 189.00 payable before any configured final rounding. The accountant shall approve real profiles and additional inclusive-price cases before release.

### 8.3 Splitting and corrections

BIL-11 Before final issue, staff shall split a draft by selected whole-item quantities into multiple invoices. Every chargeable quantity shall be allocated exactly once. Split totals, taxes, charges and allocated discounts shall equal the original draft, subject only to explicit deterministic rounding adjustments.

BIL-12 Equal sharing shall be supported as split payment allocations against one invoice. Separate invoices for equal monetary shares that do not map to item quantities are outside the baseline unless explicitly approved. Issued invoices shall not be split through silent rewriting.

BIL-13 Draft cancellation, issued-document correction and payment refund shall be separate actions. The permitted issued-document cancellation or credit-note process shall be configured with the accountant. A refund record alone shall not rewrite tax reporting, and a credit note shall not falsely indicate that money was returned.

BIL-14 Adjustments shall reference the original invoice, affected lines or amounts, reason, authorising user and date. Full and partial credits shall be bounded by the remaining eligible original value and quantity. Their effect shall appear in reports for the correct posting period.

## 9 Payments refunds and reconciliation

PAY-01 The baseline shall record cash and manually confirmed direct UPI. An external card-terminal payment may be recorded if selected in DEC-06; it shall remain a manual record and shall not imply integration with the terminal or collection of card details.

PAY-02 For cash, staff shall enter amount tendered, view change due and confirm receipt. Only the amount applied to the invoice shall count as sales collection; change shall not be treated as revenue. A supported cash drawer may open after confirmation, with drawer-only opening restricted and logged.

PAY-03 A direct UPI payment shall remain pending until an authorised operator verifies receipt through the restaurant's trusted merchant or bank channel. A customer's screenshot alone shall not count as confirmation. The record shall contain amount, reference where available, confirmer and confirmation timestamp. The application shall detect reuse of a recorded reference and require review.

PAY-04 The RMS may record a UPI entry without its own internet connection, but shall not describe the external transfer as an offline payment service. If staff cannot verify receipt, the invoice shall retain an outstanding or pending balance.

PAY-05 Multiple payment allocations shall settle one invoice. Their sum shall not exceed the permitted balance, except explicit cash tender and change handling. Double taps, retries and simultaneous settlement attempts shall not duplicate a payment or close an underpaid invoice.

PAY-06 Manually entered payment mistakes shall be corrected through a linked reversal and replacement record with reason and authorisation. Confirmed payment records shall not be edited in place to conceal the original entry.

PAY-07 Refunds shall support full or partial amounts with an administrator approval, original invoice and payment links, reason, destination method and remaining refundable balance check. A manually executed UPI refund shall remain pending until the operator records reliable confirmation. Failed refunds shall remain actionable and shall not reduce the outstanding refund obligation as if successful.

PAY-08 The system shall distinguish invoiced sales, confirmed collections, pending payments, refunds and settlement information. The baseline shall not claim automatic bank reconciliation or gateway settlement tracking for manually recorded methods.

PAY-09 The close report shall list unverified digital receipts and possible duplicate references. Differences between recorded digital receipts and the merchant statement shall be recorded as reconciliation exceptions, with investigation and resolution history.

## 10 Business day cash and reporting

### 10.1 Business day and cash control

DAY-01 An authorised operator shall open a business day with a trading date and opening cash float. One active business day per location shall be the default. Server timestamps shall be stored consistently and displayed in Asia/Kolkata, while business-date allocation remains explicit.

DAY-02 Midnight shall not silently close tables, reset active transactions or change an order's business date. A proposed business-day cutoff of 04:00 shall generate a reminder, not automatically rewrite open transactions. The final policy shall be confirmed in DEC-07.

DAY-03 Staff shall record permitted cash paid in and paid out with amount, category, reason and actor. Approval thresholds shall apply. These cash movements shall affect expected drawer cash without being reported as restaurant sales.

DAY-04 Expected closing cash shall equal opening float plus confirmed cash collections plus cash paid in, less completed cash refunds and cash paid out. Staff shall enter counted cash, and the system shall calculate variance and require an explanation when outside the agreed tolerance.

DAY-05 Day close shall show open orders, outstanding balances, pending refunds, unverified payments, failed print jobs and backup health. Unresolved work shall block close unless an administrator records an approved carry-forward or exception. The closing snapshot shall preserve what was known at close; later resolutions shall be separately traceable.

DAY-06 Closing shall create a durable close record and trigger a backup. If the backup fails, the close record shall remain saved but show a prominent backup failure requiring action. New business-day sequences shall start only through the explicit open-day procedure.

### 10.2 Dashboard and reports

REP-01 The local dashboard shall show invoiced sales, confirmed collections, open orders, occupied tables, pending kitchen work, outstanding balances and operational alerts. Every financial widget shall state its date basis and whether tax is included.

REP-02 Baseline reports shall include daily sales, payment method totals, tax summary, item and category quantities and sales, hourly sales, discounts, cancelled items, refunds and credits, cash movements and variance, kitchen timing, and staff action history within permitted roles.

REP-03 Basic trend reports shall support daily, weekly and monthly invoiced sales and order counts, average order value, dine-in versus takeaway mix and table-session duration. Gross sales, net sales and average order value definitions shall be documented on the report or help text. Revenue shall not be inferred solely from money received that day.

REP-04 Each report shall support a stated date or business-day range, display the selected filters and generation time, and export matching CSV and printable English PDF. Export totals shall reconcile to the same underlying records as the on-screen report.

REP-05 The accounting export shall include invoice and adjustment references, dates, tax components, payment methods and links needed for accountant review. It shall be labelled as an export for review, not a filed return. Automatic GSTR submission, guaranteed filing-ready formats and Tally import are not implied by a CSV export.

REP-06 Customer phone numbers shall be excluded from general sales exports unless explicitly needed and requested by an authorised owner. CSV export shall neutralise spreadsheet formula injection in user-entered text without altering the stored business record.

REP-07 KOT preparation time shall be measured from dispatch to ready, with cancelled items excluded or clearly reported separately. Table duration shall be measured from seating to release. The report shall identify incomplete timing data rather than treating it as zero.

## 11 Printing and peripheral recovery

PRN-01 All printed output shall use English operational names and English labels. Approved printable characters shall be validated before kitchen dispatch or invoice issue. INR may be used instead of a currency symbol if the printer's tested encoding requires it. No regional-language printing engine is required.

PRN-02 Counter and kitchen printers shall have separate configurations, connection checks and test-print actions. A configured printer role may be redirected to another tested printer with administrator approval and a visible operational warning.

PRN-03 The durable print queue shall track pending, sending, accepted by adapter, failed, uncertain and manually resolved outcomes. Adapter acceptance shall not be represented as proof that paper physically emerged unless the selected hardware provides reliable confirmation.

PRN-04 Definite failures before transmission may be retried automatically using a bounded policy. Timeouts after possible transmission shall become uncertain and require staff review before reprint. The software shall not promise exactly-once physical printing.

PRN-05 Reprint actions shall preserve document numbers, identify duplicate output and record actor, reason and time. Staff shall be able to view the underlying order or invoice while printer issues are resolved. Reprints shall never resend items to preparation as new orders.

PRN-06 Printer disconnection, paper-out where detectable and repeated job failure shall raise visible alerts. The app shall provide safe instructions to check power, paper, cable or network and then retry. Unavailable hardware status shall be shown as unknown, not falsely healthy.

PRN-07 Printer tests shall cover long English item names, large quantities, multiple modifiers, narrow receipts, totals, duplicate marking, cut commands and optional cash-drawer operation on the actual client equipment.

## 12 Website and Sanity synchronisation

### 12.1 Ownership rules

| Data | Authority and behaviour |
| Names descriptions images categories | Sanity master; local copy uses stable source IDs |
| Base prices and variants | Sanity master after agreed schema extension; approved changes applied to new lines only |
| Operational availability | RMS authority after cutover; queued publication to the website |
| Tax printer and cash settings | RMS owner configuration; not editable from public menu content |
| Orders invoices payments audit | RMS database only; never stored as public CMS documents |

SYN-01 Initial setup shall import the approved catalogue and report missing English names, prices, variants, duplicate identifiers or invalid mappings. Staff shall resolve errors before affected items are sellable. The existing simple item schema shall be extended for portions and paid modifiers only as required by the approved scope.

SYN-02 The proposed normal refresh interval is five minutes while internet is available, with a manual owner refresh. Successful sync time, pending operations and failures shall be visible. The last valid local catalogue shall remain usable when Sanity cannot be reached.

SYN-03 Availability changes shall be committed locally and placed in a durable outgoing queue. Reconnection shall replay them idempotently with version checks. Remote content refresh shall not overwrite a newer locally authoritative availability decision.

SYN-04 After cutover, Sanity availability editing shall be restricted or clearly managed to prevent competing writers. Conflicts and failed publication shall be visible. A public menu may be stale during an outage; the system shall not promise immediate website availability updates without connectivity.

SYN-05 Local emergency price overrides shall require administrator approval, reason and expiry or explicit removal. They shall be applied as clearly identified local overrides and shall not silently publish over Sanity master prices. Price differences shall be visible to staff when handling website requests.

SYN-06 Archived source items shall be disabled for new orders but retained in historical snapshots. A malformed or incomplete sync response shall not empty the working catalogue. Multi-record imports shall validate before replacing the current valid revision.

SYN-07 Sanity credentials with write access shall exist only on the local server in protected configuration. Public browsers shall not receive them. The local server shall use outbound polling in the baseline; Sanity shall not be expected to deliver webhooks directly to an unreachable private laptop.

SYN-08 Website WhatsApp requests shall be reviewed against current local price and availability before staff accept them. Staff shall confirm changes with the customer through their normal process. The RMS shall not automatically trust a price embedded in customer-supplied message text.

### 12.2 Optional gateway requirements

OPT-PAY-01 If OPT-01 is selected, a separately hosted public HTTPS endpoint shall receive provider webhooks, verify signatures, deduplicate events and retain delivery state. A private localhost URL cannot directly receive these events. [R3]

OPT-PAY-02 The client laptop shall securely retrieve or receive verified events without opening the POS publicly. Duplicate, delayed and out-of-order events shall not double-credit an invoice. Server-side verification shall determine payment status; a browser success screen alone shall not settle the bill.

OPT-PAY-03 The selected gateway design shall cover pending payments, late success after manual settlement, failed refunds, duplicate collections, settlement reconciliation, credential rotation and cloud-service outages. Fees and settlement periods shall be verified at commercial agreement time rather than hardcoded into this SRS.

## 13 Data model and transaction rules

### 13.1 Required logical records

| Record group | Minimum information |
| Restaurant and configuration | Identity, location, timezone, effective settings and configuration versions |
| Staff and sessions | User ID, role, credential hash, device context, status and session expiry |
| Menu | Source IDs, variants, modifier groups, prices, availability and source revision |
| Tables and sessions | Table IDs, capacity, party size, linked tables, start and release times |
| Orders and lines | Source, business day, staff, immutable line snapshots and change version |
| KOT and KOT lines | Unique IDs, display sequence, sent quantities, amendments and kitchen timestamps |
| Invoices and lines | Series, financial year, snapshots, totals, tax components and source allocations |
| Payments and allocations | Method, amount, status, reference, confirmations and invoice allocations |
| Adjustments and refunds | Original references, approvals, amounts, reasons and execution status |
| Business days and cash | Opening float, cash movements, close snapshot, counted cash and variance |
| Operational records | Print jobs, sync queue, backup results, release version and schema migrations |
| Audit events | Actor, approver if any, action, entity, timestamp, request ID and relevant before and after values |

DAT-01 Internal immutable IDs shall be distinct from human-readable invoice and KOT sequences. Referential integrity shall prevent orphan financial records. Required indexes shall support open orders, business dates, invoice numbers and related-record lookup.

DAT-02 Order mutations, sent quantities, financial allocations and sequence assignment shall use database transactions. Concurrent writes shall have bounded retry behaviour and return a clear error if they cannot commit. No partial financial success shall be shown.

DAT-03 Optimistic version checks or equivalent controls shall protect shared orders against stale updates. Idempotency keys shall be retained long enough to cover browser retries, reconnects and service restarts, with retention documented in the implementation.

DAT-04 Audit events shall be append-only through the application. Normal users shall not edit or delete them. Administrator actions shall also be recorded. OS and file permissions shall limit direct access, but the system shall not claim immunity to a privileged machine administrator changing files.

DAT-05 Customer details shall be collected only where needed for the transaction. The owner shall approve a retention schedule before go-live, distinguishing optional contact information from financial records that must be retained. Authorised anonymisation shall preserve required financial and audit relationships.

DAT-06 Data export shall be available to the owner in documented formats. The application shall record schema and release version so that backups and updates can be checked for compatibility. A CSV export shall not be represented as a full restorable backup.

DAT-07 Deletion or renaming of master records shall not change historical receipts. Posted financial records shall use reversal or adjustment records. Restore and migration shall never silently reset numbering or remove an issued document.

## 14 Quality and security requirements

### 14.1 Performance and usability

NFR-01 The proposed acceptance workload is four simultaneous staff browser sessions, including one KDS, 50 open orders and a test dataset of 100000 order lines. These figures shall be confirmed against expected use in DEC-03 and tested on the client laptop or equivalent hardware.

NFR-02 Under that workload on a healthy LAN, at least 95 percent of saved order changes shall acknowledge within one second, KDS changes shall display within one second of commit, and bill calculation or history opening shall complete within two seconds. Tests shall include at least 100 measured operations per relevant action.

NFR-03 Dispatch of a committed KOT job to a healthy printer adapter shall start within two seconds for at least 95 percent of 100 trials without an existing queue backlog. Physical print time shall be measured separately for the chosen hardware and shall not be confused with application processing time.

NFR-04 Daily reports shall load within five seconds and a one-year summary within 15 seconds at the agreed test volume. Large exports shall show progress and shall not prevent normal order entry.

NFR-05 Core staff screens shall be in English in the proposed baseline, with readable labels, clear totals, keyboard focus, status text and controls suitable for touch or mouse. Primary touch targets shall be approximately 44 CSS pixels or larger. Essential actions shall not rely on hover, colour alone or sound alone.

NFR-06 At the agreed counter resolution, creating an order, sending a KOT and collecting payment shall not require horizontal scrolling. A trained operator shall demonstrate the agreed sample order without assistance during UAT. Optional keyboard shortcuts shall avoid overriding essential browser or accessibility functions without a clear alternative.

### 14.2 Security and maintainability

SEC-01 All business rules and role checks shall run server-side. Inputs shall be validated, SQL shall use parameter binding, and rendered free text shall be escaped. Session cookies or equivalent tokens shall be protected against theft and cross-site misuse with an appropriate session design.

SEC-02 Production secrets shall not appear in browser code, source control, diagnostic exports or ordinary logs. Configuration files and database directories shall have restricted OS permissions. Full-disk encryption availability and recovery-key custody shall be reviewed during installation.

SEC-03 Diagnostic logs shall avoid unnecessary customer data and credentials. Logs shall rotate so they do not exhaust disk space. Exports and backups shall require owner privileges or an explicitly authorised operational role.

SEC-04 The app shall expose a local health view showing service, database, storage, printer, backup and sync condition. The display shall clearly separate known healthy, unavailable and unknown states.

SEC-05 Critical known dependency vulnerabilities applicable to the release shall be resolved or explicitly assessed before go-live. The release shall have a dependency lockfile, version identifier and reproducible build instructions.

SEC-06 Application upgrades shall be deliberate maintenance operations. Unattended application or schema upgrades during trading are excluded. Backward-incompatible migrations shall include a verified restore plan and clear warning that old application binaries may not read the new schema.

SEC-07 Automated tests shall cover money calculations, allocations, invoice sequence races, duplicate requests, permission enforcement and synchronisation conflicts. Hardware and recovery scenarios shall be tested separately on the client installation.

## 15 Backup recovery and continuity

BKP-01 Automated consistent database backups shall run at least every hour while the service is operating and at each business-day close, plus a manual owner action. A supported live-backup method shall include committed database state; simply copying an open database file shall not be treated as sufficient. [R4]

BKP-02 Each backup shall include a manifest of creation time, schema and application version, checksum and required configuration assets. Secrets shall be separately encrypted or restored through a documented secure procedure. The backup shall be validated for readability and database integrity before being marked successful.

BKP-03 Proposed retention is 24 hourly backups, 30 daily backups and 12 monthly backups, subject to storage capacity and DEC-08. At least one recent copy shall exist outside the client laptop. A same-disk backup alone does not protect against loss or failure of that laptop.

BKP-04 If the approved external destination is connected, completed backups shall be copied there and verified. A disconnected drive shall raise an alert and retain a pending copy task. Dashboard recovery status shall show the age of the last usable local and external backup separately.

BKP-05 The proposed RPO is one hour only while the hourly backup and separate-destination process are functioning. If they are not, the actual recovery point is the most recent validated surviving copy. The proposed RTO is two hours after compatible hardware, required credentials and a usable backup are available; hardware procurement time is outside this target.

BKP-06 Restore shall require administrator authentication, selection and validation of a compatible backup, confirmation of its recovery timestamp, a pre-restore snapshot where possible, exclusive maintenance mode and a recorded restore event. Staff shall not create transactions while restore is in progress.

BKP-07 After restore, the operator shall reconcile invoices, payments, refunds and kitchen actions that occurred after the recovery point using printed records and payment evidence. The system shall not resume final invoice issuance until the highest issued number and series have been verified to prevent reuse.

BKP-08 Restore shall not blindly reprint uncertain historical jobs or resend already published changes. Pending queues shall be reconciled against external evidence and identifiers. Recovery documentation shall explain how to avoid duplicate food preparation and duplicate financial actions.

BKP-09 Before go-live, the team shall restore a backup into an isolated test installation, compare order counts and financial totals, open historical bills, verify active work and print a clearly labelled test document. The client shall receive the recorded result and perform a guided restore demonstration.

BKP-10 If the server cannot operate, staff shall use prearranged manual order and billing procedures approved by the owner and accountant. After recovery, authorised staff shall enter missing transactions with original references and timestamps, mark them as back-entered and reconcile them without sending duplicate kitchen tickets.

## 16 Development transfer and installation

### 16.1 Development and release preparation

DEP-01 The developer shall implement against a separate development environment, with test printers or simulated adapters until actual hardware is available. Gateway features, if selected, shall use provider test credentials until production onboarding is approved.

DEP-02 Before transfer, the developer shall produce a versioned production package, dependency manifest, database migration files, installation guide, configuration template, release notes, test results, backup and restore guide, and operating quick reference. The source-code delivery and licence arrangement shall be recorded in DEC-12.

DEP-03 The package shall separate application binaries from writable production data, logs, backups and secrets. Installing an update shall not overwrite the client's database or recreate test data. Installation shall not depend on absolute paths from the developer's laptop.

DEP-04 The installation package shall include the required supported runtime or document an approved, reproducible installation step. Ongoing startup shall not need internet package downloads, developer accounts or the developer's machine.

### 16.2 Client laptop setup sequence

1. Record laptop model, OS version, storage health, free space, user permissions, browser, network and printer models; resolve compatibility failures before committing the installation.
2. Back up any existing relevant client files before changing settings. Agree installation and data directories, support contact and maintenance window.
3. Install the production release and runtime as a managed local service or equivalent OS-supported startup mechanism. Configure restricted data permissions and local health checks.
4. Configure private LAN addressing, firewall scope, HTTPS device trust where required, power and sleep settings, and desktop shortcuts.
5. Create the owner account and staff roles, replacing any setup credentials. Configure production secrets directly on the client laptop through the secure process.
6. Import the approved menu; configure tables, printers, tax profiles, invoice series, business-day policy and backup destination. Validate catalogue errors and invoice formatting.
7. Use a clearly separated training database to rehearse ordering, KOT amendments, bill issue, split payment, refund approval and close. Training prints shall identify themselves as test output.
8. Run the acceptance tests in Section 18 using actual client hardware. Test internet loss, browser reconnect, printer failure, service restart and recovery from a backup.
9. Create a clean production database or validated opening dataset. No demonstration sale shall enter live numbering, financial reports or opening balances.
10. Obtain the client's go-live approval, record the opening business day, float and invoice series, take a verified backup, and provide supervised first-service support under the agreed arrangement.

### 16.3 Cutover and operation

DEP-05 Migration of historical sales is excluded unless separately specified. Menu import and agreed opening settings are included. Any existing open transactions at cutover shall be explicitly completed in the old process or transferred through an approved reconciliation list.

DEP-06 No production dependency shall remain on the developer laptop after handover. Test this by shutting down or disconnecting the developer laptop while the client installation completes an order-to-close workflow.

DEP-07 The installed service shall recover automatically from a process crash and start after a normal restart within the agreed machine startup conditions. The proposed target is availability within two minutes after the OS and required services are ready. Cold boot behaviour and any required user sign-in shall be documented and demonstrated.

DEP-08 Each update shall require a maintenance window, verified backup, version check, migration result and smoke test. If migration fails before new production writes, the prior application and matching backup may be restored. If live writes have occurred, rollback requires reconciliation; blindly reverting would lose transactions.

DEP-09 The client shall receive training on routine sales, payment verification, cancellation and refund approval, failed-print recovery, business-day close, backup alerts and whom to contact. A second authorised person shall be trained where the client makes one available.

DEP-10 Handover shall record account ownership, installation paths, service control instructions, backup destination, recovery-key custody where applicable, supported versions and unresolved non-blocking defects. Developer access after handover shall require the client's agreed support procedure.

## 17 Delivery plan and responsibilities

### 17.1 Milestone gates

| Gate | Deliverable and exit condition |
| M0 Scope and feasibility | Decisions on OS, hardware, tax and payment scope; printer proof; approved SRS and separate commercial agreement |
| M1 Operational foundation | Staff roles, local service, database, menu, tables, saved orders, basic KOT and consistent backup demonstrated |
| M2 Financial workflow | Draft and final bills, configured tax rules, cash and UPI records, adjustments, splits, refunds and close tested |
| M3 Complete baseline | KDS, printer recovery, reports, Sanity synchronisation and operational controls demonstrated |
| M4 Release verification | Performance, security, concurrency and restore tests completed; production package and guides ready |
| M5 Client installation | Actual laptop and peripherals pass UAT; training completed; client approves go-live |
| M6 Handover | First-service issues triaged, recovery evidence delivered and support responsibilities acknowledged |

Milestones describe sequence, not a committed calendar. Effort and dates shall be agreed after M0. Hardware availability, client decisions, accountant review and optional integrations affect the schedule. A milestone demonstration is not permission to remove unresolved financial or recovery requirements from the final release.

### 17.2 Responsibilities

| Party | Responsibility |
| Client owner | Approve workflows and scope; provide laptop and agreed peripherals; provide menu and identity data; nominate staff; verify payments; retain backups and support contacts |
| Client accountant | Confirm registration and invoice requirements, tax profiles, rounding, adjustment process, retention obligations and accounting export expectations |
| Development team | Implement approved requirements; package and install; protect configuration; test; document; train; correct agreed defects under the support agreement |
| Hardware supplier | Supply compatible equipment and drivers; fulfil agreed hardware warranty and repair obligations |
| Staff | Use individual access; confirm digital receipts; follow close and recovery procedures; report failures and avoid uncontrolled data changes |

### 17.3 Support and change control

SUP-01 The commercial agreement shall define warranty or defect-correction period, support hours, response targets, remote or on-site support, maintenance pricing, travel costs, hardware support boundaries and responsibility for operating-system maintenance. This SRS does not create an unlimited or continuous support commitment.

SUP-02 A defect is a failure to meet an approved requirement under the supported conditions. New functionality, changed workflows, additional devices beyond the validated workload, new integrations and changed external requirements shall be evaluated through change control.

SUP-03 Each change request shall identify affected requirement IDs, business reason, data or migration effects, security and recovery implications, acceptance tests, effort and schedule impact. Client and developer approval shall precede implementation of the changed scope.

SUP-04 Client data and business records shall remain exportable. Ownership or licensing of source code, reusable developer components, third-party software and delivered documentation shall be explicitly recorded in the contract rather than inferred from local installation.

## 18 Acceptance and test specification

### 18.1 Acceptance rules

UAT-01 Acceptance testing shall use the actual client laptop, agreed supported browser, selected printers and representative LAN devices. The test record shall state release version, dataset, configuration, tester, date, expected result, actual result and evidence.

UAT-02 All baseline requirements shall be demonstrated through the tests below or an additional recorded test where needed. No unresolved defect involving lost or duplicated financial records, incorrect totals, unauthorised access, failed core order processing or unusable restore shall remain at go-live.

UAT-03 Other defects may be accepted only with a written description, workaround, owner approval and agreed correction plan. An untested optional feature shall not be described as accepted. Client sign-off shall identify the accepted release and any accepted exceptions.

### 18.2 Workflow acceptance tests

AT-01 Installation independence. Install the release on the client laptop, disconnect the developer laptop, restart the client machine and complete a sale. Expected: the correct local service starts, existing data remains and the developer environment is not required.

AT-02 Access controls. Attempt operator access to owner settings through both the interface and a direct API request; attempt kitchen access to billing; test disabled users and five failed logins. Expected: actions denied, lockout applied and credential values absent from logs.

AT-03 Menu and variants. Import an item with two portions and paid extras, mark one unavailable, archive another and change a master price while an order is open. Expected: valid new pricing applies only where intended; historical and accepted line snapshots remain unchanged; invalid import does not destroy the last valid catalogue.

AT-04 Table concurrency. Two operators open the same free table at once, then make competing edits to a shared order. Expected: one valid session; conflicting edits are detected; no silent overwrite. Transfer and merge preserve the correct item and financial links.

AT-05 Incremental kitchen dispatch. Send two items, add another, and send again. Retry the original dispatch request and double-tap once. Expected: only the new quantity enters the second KOT; no duplicate ticket or duplicate preparation quantity is created.

AT-06 Amendments and partial readiness. Cancel part of a sent quantity and mark one remaining item ready before the others. Expected: original KOT retained, amendment clearly visible, partial status correct and approval or reason recorded.

AT-07 Reconnection. Disconnect the KDS browser, send and amend orders from the POS, then reconnect. Expected: the KDS displays the current authoritative queue and does not duplicate tickets or lose cancellations.

AT-08 Invoice calculations. Execute accountant-approved exclusive and inclusive tax cases, fixed and percentage discounts, paid extras, charges and rounding. Expected: every line, tax component and total matches approved expected values to the paise; invoice series follows the configured format.

AT-09 Splits and allocation. Split a draft by item quantities and settle another invoice using multiple payment methods. Expected: quantities and amounts are allocated exactly once; child invoice totals reconcile; underpayment cannot be shown as paid.

AT-10 Payment verification and retries. Record cash with change, an unverified UPI entry and a verified reference; retry the same payment operation and attempt reference reuse. Expected: correct cash collection, pending UPI not counted as confirmed, no duplicated allocation and visible duplicate-reference review.

AT-11 Prepayment and later additions. Issue and settle a takeaway bill before preparation completes, then add another item. Expected: kitchen work continues independently, original invoice stays unchanged, and the addition uses a separate financial record. A prepaid dine-in table remains occupied until release.

AT-12 Corrections and refunds. Cancel a draft, correct an issued bill with the approved adjustment flow and process a partial refund including a failed execution attempt. Expected: distinct records, preserved invoice history, no over-refund and correct report effect only for the appropriate status.

AT-13 Printer recovery. Test disconnected printer, simulated timeout after possible transmission, long English names and duplicate reprint. Expected: saved order retained, uncertain job not blindly retried, clear duplicate marking, readable English output and no extra sale or KOT.

AT-14 Business-day close. Trade across midnight; record opening float, cash payment, cash refund and paid-out amount; enter a counted variance and leave an unresolved payment. Expected: correct business-date allocation, correct expected cash, close exception handling and preserved close snapshot.

AT-15 Reports. Compare invoice, adjustment, payment and refund samples to daily reports, tax summary, CSV and PDF for the same filters. Expected: totals reconcile; sales and collections are distinguishable; unneeded contact data is absent.

AT-16 Internet outage and sync. Remove internet while retaining the LAN, create and settle orders, change availability, then reconnect after a conflicting remote content edit. Expected: local operations continue, no lost local availability change, content ownership rules applied and sync state visible.

AT-17 Crash and duplicate recovery. Stop the application service after a saved order and restart it; simulate an interrupted request around commit. Expected: acknowledged records remain; retry does not duplicate committed work; incomplete operations do not leave partial financial records.

AT-18 Backup and restore. Create and validate a backup, restore into an isolated installation, compare records and totals, then rehearse recovery of post-backup paper records. Expected: compatible restoration, sequence reconciliation, queue review and no automatic duplicate printing.

AT-19 Backup destination failure. Disconnect the external destination, run backups and reconnect it. Expected: local versus external recovery timestamps are accurate, a clear alert appears and pending external copies are verified when the destination returns.

AT-20 Performance and usability. Execute the workload and operation counts in NFR-01 through NFR-04; have trained staff complete the sample service flow. Expected: agreed latency targets, responsive screens, usable English controls and correct financial results under concurrent activity.

AT-21 Security and data handling. Test invalid payloads, unauthorised exports, spreadsheet-like formula input, session expiry and logging. Expected: rejected invalid operations, safe output, enforced permissions and no secret or unnecessary personal data exposure.

AT-22 Release and handover. Rehearse upgrade with a pre-update backup and a controlled failure, inspect the release manifest, and walk the owner through service startup and recovery. Expected: documented compatible rollback or restore, no test data in production, complete guides and signed go-live record.

## 19 Client decisions before implementation

The following decisions turn the proposed baseline into an agreed specification. Blank answers are open decisions, not consent. Choices that change scope shall be reflected in the approved version before the affected work begins.

| ID | Decision and proposed starting point | Required by |
| DEC-01 | Client laptop model, supported OS, specifications, permissions and storage condition; proposed Windows 11 | M0 |
| DEC-02 | Exact counter and kitchen printer models, interfaces, drawer need, KDS device and network layout | M0 |
| DEC-03 | Table count, peak orders, concurrent devices and daily volume; proposed four sessions and 50 open orders | M0 |
| DEC-04 | Registration details, tax profiles, inclusive or exclusive prices, invoice series and adjustment process, approved by accountant | Before financial implementation |
| DEC-05 | Discount limits, cancellation permissions, refund approval and availability permissions | Before workflow implementation |
| DEC-06 | Cash and direct UPI baseline; whether manual external card-terminal recording or gateway option is required | M0 |
| DEC-07 | Business-day cutoff, carry-forward rules, opening float, cash variance tolerance and table-clearance policy | Before close implementation |
| DEC-08 | Separate backup destination, retention, recovery targets, encryption and responsible owner | Before backup implementation |
| DEC-09 | Optional modules selected from Section 2; unselected options remain excluded | M0 |
| DEC-10 | Production menu, portions, modifiers, packaging charges and Sanity ownership restrictions | Before catalogue integration |
| DEC-11 | Customer data needs, retention schedule and authorised export access | Before go-live |
| DEC-12 | Budget, delivery milestones, source-code terms, support coverage and maintenance agreement | Before development starts |
| DEC-13 | English staff interface baseline and approved English receipt text, identifiers and customer-facing wording | Before UI and print approval |

Confirmed constraints already incorporated: the restaurant is a Muslim halal restaurant; all printing is English-only; development occurs on the developer laptop; the production system is transferred and installed locally on the client laptop.

## 20 Approval and go live records

### 20.1 Requirements approval

By signing below, the parties approve the identified version, selected baseline scope, resolved decisions and recorded exceptions as the basis for implementation. Optional items remain excluded unless explicitly selected. Commercial and support commitments are governed by the separate agreement.

| Approval field | To be completed |
| Approved SRS version and date | ________________________________________ |
| Selected optional items | ________________________________________ |
| Open decisions and agreed exceptions | ________________________________________ |
| Client representative name and role | ________________________________________ |
| Client signature and date | ________________________________________ |
| Development representative name | ________________________________________ |
| Development signature and date | ________________________________________ |

### 20.2 Go live approval

| Approval field | To be completed after UAT |
| Installed release and schema version | ________________________________________ |
| Client laptop and printer identifiers | ________________________________________ |
| Acceptance test report reference | ________________________________________ |
| Verified backup and restore test date | ________________________________________ |
| Approved tax profile and invoice starting point | ________________________________________ |
| Training completed and responsible operator | ________________________________________ |
| Accepted non-blocking defects and plan | ________________________________________ |
| Client go-live approval and date | ________________________________________ |

## Appendix A Requirement traceability

| Requirement family | Primary verification |
| OBJ and SCP | Approved scope, decision register and AT-22 |
| ENV and DEP | AT-01, AT-13, AT-16, AT-20, AT-22 |
| ACC | AT-02, AT-21 |
| MEN | AT-03, AT-08, AT-16 |
| TBL | AT-04, AT-11, AT-14 |
| ORD | AT-04, AT-05, AT-06, AT-11, AT-17 |
| KIT | AT-05, AT-06, AT-07, AT-13 |
| BIL | AT-08, AT-09, AT-11, AT-12, AT-18 |
| PAY | AT-09, AT-10, AT-11, AT-12, AT-15 |
| DAY and REP | AT-14, AT-15, AT-20, AT-21 |
| PRN | AT-05, AT-13, AT-18 |
| SYN | AT-03, AT-16 |
| DAT | AT-04, AT-08, AT-09, AT-17, AT-18, AT-21 |
| NFR and SEC | AT-02, AT-20, AT-21, AT-22 |
| BKP | AT-18, AT-19, AT-22 |
| SUP and UAT | Signed commercial terms, completed test record and AT-22 |
| OPT and OPT-PAY | Separate approved option specification and option-specific tests |

The implementation test plan shall expand this family-level matrix to individual requirement IDs before acceptance execution. It shall include negative cases and exact expected monetary outputs, not only successful screen demonstrations.

## Appendix B References and configuration authority

The local project sources reviewed for this specification were the April 2026 RMS requirements HTML and the existing Al Bayt website code, including menu schemas, WhatsApp order handoff and QR generation. This SRS defines the proposed new RMS; the earlier website-only constraints do not prohibit the separately approved operational backend.

R1. CBIC Tax Information Portal, CGST Rule 46, tax invoice particulars and numbering. https://taxinformation.cbic.gov.in/content-page/explore-rules/1000136/1000001

R2. SQLite, Appropriate Uses for SQLite. https://www.sqlite.org/whentouse.html

R3. Razorpay, Validate and Test Webhooks. https://razorpay.com/docs/webhooks/validate-test/

R4. SQLite, Online Backup API. https://www.sqlite.org/backup.html

References checked on 16 September 2026. External rules, supported software versions and provider behaviour shall be rechecked where relevant at implementation and go-live. The accountant-approved tax configuration and verified client registration details govern the actual installation; illustrative calculations in this SRS are test examples rather than a determination of the restaurant's tax position.
