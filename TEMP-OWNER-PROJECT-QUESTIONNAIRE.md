# Al Bayt RMS - Complete Owner Questionnaire

Temporary working document for owner/client answers. Please answer directly in the **Answer** column, or write **Unknown / to be confirmed** and name the person who can confirm it.

## Before completing this document

- Do **not** enter passwords, PINs, API tokens, recovery keys or banking credentials in this file. Those will be collected later through an agreed secure process.
- Questions marked **Accountant** require the restaurant's accountant or tax adviser to confirm the answer.
- Questions marked **Hardware/network** may require the equipment supplier or network technician.
- Questions marked **Website/Sanity** may require the current website maintainer.
- An unknown answer is acceptable during development, but the affected production feature will remain disabled until it is confirmed and tested.
- Attach supporting menu files, tax examples, printer specifications or policies separately and reference the attachment in the answer.

## Already confirmed - only correct these if they have changed

- The restaurant is not open yet.
- The system is for one Al Bayt restaurant and will run locally on the restaurant's Windows 11 laptop.
- The operational interface and printing will be in English.
- Currency and operating context are INR and Asia/Kolkata.
- Initial payment methods are cash and manually verified direct UPI.
- No card integration or online payment gateway is currently selected.
- The baseline RMS is selected; optional modules are excluded unless separately requested and approved.
- Historical sales migration is excluded unless separately requested.
- The public website/Sanity system remains separate from private RMS transactions.
- The developer's laptop must not be required after handover.

## A. People, authority and project contacts

| ID | Question | Who should confirm | Answer |
| --- | --- | --- | --- |
| Q01 | What is the owner's full name, preferred display name, phone number and email address? Do not provide a password. | Owner | |
| Q02 | If the owner is unavailable, who is the authorised representative for operational decisions? State what they may and may not approve. | Owner | |
| Q03 | Who is the accountant/tax adviser, and what is the best contact method for tax, invoice and export review? | Owner + Accountant | |
| Q04 | Who is the website/Sanity maintainer, and who is authorised to approve changes to the website menu schema or wording? | Owner + Website maintainer | |
| Q05 | Who will supply and repair the laptop, printers, cash drawer, KDS devices and network equipment? | Owner + Hardware supplier | |
| Q06 | Who manages the restaurant router, Wi-Fi, firewall and HTTPS/device trust? | Owner + Network technician | |
| Q07 | Who may approve requirements, UAT, nonblocking defects, production activation and final handover? List names and responsibilities. | Owner | |
| Q08 | Who should receive urgent operational, security, backup and support notifications after handover? | Owner | |

## B. Restaurant service and daily workflow

| ID | Question | Who should confirm | Answer |
| --- | --- | --- | --- |
| Q09 | Which staff roles will use the RMS: owner, manager, cashier, waiter, kitchen staff or others? Can one person perform multiple roles while using their own account? | Owner | |
| Q10 | Will waiters enter orders directly, or pass them to the cashier? How many order-entry devices may be active at once? | Owner | |
| Q11 | Describe the normal dine-in journey from seating through order, kitchen, billing, payment and table release. | Owner | |
| Q12 | Describe the normal takeaway journey. Is payment taken at order placement, collection or either? | Owner | |
| Q13 | Who reviews WhatsApp requests, confirms price/availability with the customer and manually accepts them into the RMS? | Owner | |
| Q14 | Is dine-in normally served before billing? In which situations is prepayment allowed or required? | Owner | |
| Q15 | How should additions after the first kitchen ticket be handled? Confirm whether each addition should create a new incremental ticket. | Owner | |
| Q16 | Who is allowed to dispatch an order to the kitchen? Must staff explicitly review and press **Send KOT** first? | Owner | |
| Q17 | When should a table be released: immediately after fulfilment/payment, after guest departure, or only after staff clearance? | Owner | |
| Q18 | What are the planned opening hours? Can service continue after midnight? | Owner | |
| Q19 | What daily order volume, busiest-hour volume, number of simultaneous staff and number of kitchen devices should the system support? | Owner | |
| Q20 | What manual fallback will staff use if the laptop, LAN, printer, internet or power is unavailable? | Owner | |

## C. Staff accounts, permissions and approvals

| ID | Question | Who should confirm | Answer |
| --- | --- | --- | --- |
| Q21 | Provide the planned staff roster: display name, unique login name and role for each person. Do not provide passwords or PINs. | Owner | |
| Q22 | Who may create, disable, unlock or reset staff accounts and revoke sessions? | Owner | |
| Q23 | What idle-lock time should apply to cashier/waiter sessions? The current development value is 10 minutes. | Owner | |
| Q24 | May a restricted kitchen display remain signed in? If yes, for how long and who is responsible for it? | Owner | |
| Q25 | What should staff do when a device is lost, stolen or left signed in? Who must revoke its sessions? | Owner | |
| Q26 | Who may cancel unsent items without approval? | Owner | |
| Q27 | Who may cancel already-sent or prepared items? What reason and approval are required? | Owner | |
| Q28 | What fixed-amount or percentage discount may each role apply without fresh owner/manager approval? | Owner | |
| Q29 | Who may approve larger discounts, whole-order cancellation, invoice correction, payment reversal and refunds? | Owner | |
| Q30 | Who may change menu availability, emergency prices, charges, table configuration, printers, tax settings and other system settings? | Owner | |
| Q31 | If emergency price override is allowed, what is the limit, duration, required reason and approver? | Owner | |
| Q32 | Who may view dashboards, detailed reports, audit history and exports containing customer or financial information? | Owner | |
| Q33 | Who may request owner-account recovery, who verifies the request, what evidence is acceptable, and who may perform the maintenance recovery procedure? | Owner | |
| Q34 | What staff departure/offboarding process should be followed for accounts, devices, PIN resets and session revocation? | Owner | |

## D. Laptop, devices, printers and network

| ID | Question | Who should confirm | Answer |
| --- | --- | --- | --- |
| Q35 | What exact Windows 11 laptop will be used? Provide model, CPU, RAM, storage type/free space, screen resolution and Windows edition/build if known. | Hardware/network | |
| Q36 | Will the installer have Windows administrator permission? Who will hold the Windows administrator account after handover? | Owner + Hardware/network | |
| Q37 | Which browser will be used on the counter and other staff devices? Will the counter use keyboard, mouse, touch or a combination? | Owner + Hardware/network | |
| Q38 | Which exact counter and kitchen printer models will be purchased, including USB/LAN interface and driver details? | Hardware supplier | |
| Q39 | Is a cash drawer required? If yes, provide its model and how it connects to the printer/system. | Owner + Hardware supplier | |
| Q40 | Which KDS devices will be used? Provide screen size/resolution, operating system/browser, sound capability, mounting location and power arrangement. | Owner + Hardware supplier | |
| Q41 | Describe the router and private staff network. Is guest Wi-Fi isolated so guests cannot reach RMS devices? | Hardware/network | |
| Q42 | Is a stable local hostname or IP available? Who will maintain firewall rules, HTTPS certificates and device trust? | Hardware/network | |
| Q43 | What backup power protects the laptop, router, printers and KDS devices? | Owner + Hardware supplier | |
| Q44 | Who controls laptop sleep, lid, restart and Windows-update settings? What behavior is required during service hours? | Owner + Hardware/network | |

## E. Tables, menu, orders, kitchen and printing

| ID | Question | Who should confirm | Answer |
| --- | --- | --- | --- |
| Q45 | Provide the final table list: label/number, zone and seating capacity. The current 10-12 tables with four seats each is only a development estimate. | Owner | |
| Q46 | Must staff record guest count? May parties move tables, group free tables or merge occupied sessions? | Owner | |
| Q47 | Which table statuses are required: free, occupied, bill requested, awaiting settlement and awaiting clearance? | Owner | |
| Q48 | Provide the approved English menu with categories, item names, portions/variants, prices and descriptions. State which file is authoritative. | Owner | |
| Q49 | For every item requiring choices, list modifier groups, required/optional status, minimum/maximum selections and any extra prices. | Owner | |
| Q50 | Which preparation notes are commonly needed? Is the proposed 200-character note limit suitable? | Owner + Kitchen lead | |
| Q51 | Is the proposed maximum quantity of 99 per order line suitable, or should it be lower? | Owner | |
| Q52 | Which packaging or other charges apply, when are they added, and are they per order or per item? Tax treatment must also be confirmed by the accountant. | Owner + Accountant | |
| Q53 | Who controls day-to-day availability? What should happen if an item becomes unavailable while an order is being entered? | Owner | |
| Q54 | Will the kitchen initially use paper tickets, a KDS or both? | Owner + Kitchen lead | |
| Q55 | Is one kitchen queue/printer sufficient, or is separate grill/beverage/station routing required as additional scope? | Owner + Kitchen lead | |
| Q56 | What KDS attention thresholds should be used? Current development examples are 10 and 20 minutes. | Owner + Kitchen lead | |
| Q57 | Which kitchen actions are needed: acknowledge, start, ready, serve/hand over and cancel? Who may perform each action? | Owner + Kitchen lead | |
| Q58 | How should prepared-item cancellation, food-loss/waste reasons and kitchen amendments be recorded? | Owner + Kitchen lead | |
| Q59 | How many KOT, amendment, draft bill, final bill and duplicate copies are needed, and which printer receives each document? | Owner + Hardware supplier | |
| Q60 | Who may reprint documents or resolve a print job whose physical outcome is uncertain? What reason/approval is required? | Owner | |
| Q61 | Approve the English wording and identity shown on KOTs, drafts, final bills and duplicates, including any halal identity wording that must not imply independent certification. | Owner | |

## F. Tax, invoicing and accountant decisions

These answers must be reviewed by the restaurant's accountant before live invoicing.

| ID | Question | Who should confirm | Answer |
| --- | --- | --- | --- |
| Q62 | What exact legal/receipt business name, address, phone, email and logo/identity should appear on documents? | Owner + Accountant | |
| Q63 | Is the restaurant registered for GST or another applicable registration? Provide the verified registration status and fields through a secure/private channel. | Accountant | |
| Q64 | Which tax profiles, rates and components apply to each menu item, modifier and charge? | Accountant | |
| Q65 | Are menu prices tax-inclusive or tax-exclusive? Are any items/charges treated differently? | Accountant | |
| Q66 | In what order are discounts, charges, tax and final rounding applied? State every rounding rule. | Accountant | |
| Q67 | Provide exact expected calculations for normal sales, discounts, modifiers, packaging, inclusive prices, exclusive prices, split bills and boundary/rounding cases. | Accountant | |
| Q68 | What invoice series, financial-year rule, maximum format and opening number must be used? | Accountant + Owner | |
| Q69 | What process and document type must be used for an issued invoice cancellation, correction or credit note? | Accountant | |
| Q70 | Which B2B transaction types are expected, and which customer fields such as name, address and GSTIN are mandatory? | Accountant | |
| Q71 | What wording and fields must appear on drafts, final invoices, duplicate copies, credit/correction documents and accountant exports? | Accountant + Owner | |
| Q72 | Are there opening balances, pre-existing document numbers, pending transactions or external records that must be reconciled at cutover? Historical sales migration is otherwise excluded. | Accountant + Owner | |

## G. Payments, refunds, business day and cash control

| ID | Question | Who should confirm | Answer |
| --- | --- | --- | --- |
| Q73 | Which trusted merchant/bank application or channel will staff use to verify direct UPI receipt? | Owner | |
| Q74 | Which roles may confirm UPI receipt? Which reference should be recorded, and how should duplicate references or disputes be handled? | Owner + Accountant | |
| Q75 | How should staff escalate an unverified UPI payment? It will remain pending until verified. | Owner | |
| Q76 | Describe the common split-payment cases, including cash plus UPI, item-based draft splits and equal shares against one invoice. | Owner + Accountant | |
| Q77 | For refunds, who requests, approves and executes them? Which cash/UPI destination and proof are required? | Owner + Accountant | |
| Q78 | Who opens the business day, enters the opening float, records paid-in/paid-out cash, counts cash and closes the day? | Owner | |
| Q79 | What business-day cutoff/reminder should apply when service crosses midnight? The development example is a 04:00 reminder, not automatic close. | Owner + Accountant | |
| Q80 | Which cash paid-in/paid-out categories and approval limits are required? | Owner + Accountant | |
| Q81 | What cash variance tolerance is acceptable? Who explains/approves a variance outside that limit? | Owner + Accountant | |
| Q82 | Which unresolved items may be carried forward at close, who approves the exception, and which items must always block close? | Owner + Accountant | |

## H. Dashboard, reports, exports and customer data

| ID | Question | Who should confirm | Answer |
| --- | --- | --- | --- |
| Q83 | Which dashboard measures and alerts are most important to the owner during service and at day close? | Owner | |
| Q84 | Which operational reports are required, with what filters, grouping, date basis and tax-inclusive/exclusive presentation? | Owner + Accountant | |
| Q85 | Which CSV/PDF fields, reference links, totals and file naming are required for accountant review? How often and to whom are exports sent? | Accountant + Owner | |
| Q86 | Which trend periods and timing measures are useful, for example hourly/daily/weekly/monthly sales, order-to-kitchen, kitchen-to-ready or table duration? | Owner | |
| Q87 | Which customer details are genuinely necessary for takeaway and B2B sales? When are name and phone optional or required? | Owner + Accountant | |
| Q88 | Who may view/export customer details, and what retention, anonymisation or deletion policy should apply? | Owner + Accountant | |
| Q89 | How long should business audit history and diagnostic logs be retained, and who may review them? | Owner + Accountant | |

## I. Website, Sanity and WhatsApp boundary

| ID | Question | Who should confirm | Answer |
| --- | --- | --- | --- |
| Q90 | Who owns the Sanity project, datasets and related accounts? Who can grant development and production access? | Owner + Website/Sanity | |
| Q91 | Which Sanity fields are authoritative for names, descriptions, images, categories, base prices, portions and modifiers? | Owner + Website/Sanity | |
| Q92 | Which data remains locally authoritative in the RMS, especially operational availability, tax, printer, cash and transaction data? | Owner + Website/Sanity | |
| Q93 | Who approves any Sanity schema extension and stable source-ID mapping needed by the RMS? | Owner + Website/Sanity | |
| Q94 | How frequently should menu updates be checked? What should staff do when remote data is invalid or conflicts with a newer local availability change? | Owner + Website/Sanity | |
| Q95 | Which website wording currently suggests that opening WhatsApp means an order is confirmed? Approve corrected handoff wording if needed. | Owner + Website/Sanity | |
| Q96 | Which existing QR codes/signs must be checked, and what final absolute HTTPS URL should each use? | Owner + Website/Sanity | |

## J. Backup, recovery, privacy and outage operation

| ID | Question | Who should confirm | Answer |
| --- | --- | --- | --- |
| Q97 | What physically separate backup destination will be used: removable drive, another approved device or another destination? | Owner + Hardware/network | |
| Q98 | Who is responsible for checking backups and connecting/removing the external destination? | Owner | |
| Q99 | What backup schedule and maximum acceptable data loss are required? Include during-service, day-close and manual backups. | Owner | |
| Q100 | What hourly/daily/monthly retention is required? The development proposal is 24 hourly, 30 daily and 12 monthly copies, but this is not approved. | Owner + Accountant | |
| Q101 | Must backups be encrypted? Who holds recovery keys, and how will loss/unavailability of the key holder be handled? Do not place keys in this file. | Owner | |
| Q102 | What maximum recovery time is acceptable after laptop/database failure? | Owner | |
| Q103 | Who may authorise and perform a restore? Who independently verifies the result before trading resumes? | Owner | |
| Q104 | What paper order, bill, payment and numbering procedure will staff use during an outage? | Owner + Accountant | |
| Q105 | How will paper/outage records, pending UPI, kitchen state, invoice sequence and cash be reconciled after recovery? | Owner + Accountant | |

## K. Installation, training, acceptance, go-live and support

| ID | Question | Who should confirm | Answer |
| --- | --- | --- | --- |
| Q106 | What installation window is available, and when may the laptop/network/printers be unavailable for setup and testing? | Owner | |
| Q107 | Who must attend training for owner, cashier/operator and kitchen workflows? Provide names/roles and availability. | Owner | |
| Q108 | Is English training material sufficient? In which language should verbal training be delivered? | Owner | |
| Q109 | Who will execute actual-client UAT, and who signs the acceptance record? | Owner | |
| Q110 | What opening/go-live date is being considered? Do not treat the date as approved until hardware, recovery, training and UAT pass. | Owner | |
| Q111 | Who may accept a nonblocking defect for go-live, and what information/workaround/correction date must be recorded? | Owner | |
| Q112 | Who should be present for the first live service and first business-day close? | Owner | |
| Q113 | Who receives custody of the installed laptop, administrator access, RMS owner account, Sanity accounts, backup media/keys, source/release files and documentation? | Owner | |
| Q114 | What evidence will demonstrate that the restaurant can operate with the developer's laptop disconnected? | Owner | |
| Q115 | What support hours, response expectations, warranty period and escalation contacts are required? These must be agreed commercially. | Owner | |
| Q116 | Is remote support allowed? If yes, who authorises each session, through what approved method, and how is access removed afterward? | Owner | |
| Q117 | Who approves maintenance windows, software updates, certificate renewal, restore drills and periodic backup reviews? | Owner | |
| Q118 | What budget, delivery milestones, payment terms, source/licensing ownership and ongoing maintenance terms are agreed separately? | Owner + Developer | |
| Q119 | Who is responsible for hardware repair/replacement and for delays caused by unavailable client equipment or third-party accounts? | Owner + Hardware supplier | |
| Q120 | At final handover, who signs acknowledgement of the supported version, known limitations, maintenance schedule and support route? | Owner | |

## L. Scope and optional features

The confirmed scope is the baseline RMS only. Answer this section only if the owner wants to change that direction.

| ID | Question | Who should confirm | Answer |
| --- | --- | --- | --- |
| Q121 | Does the owner now want any separately scoped option: payment gateway, public remote owner access, cloud backup, Tally/accounting integration, automated messages, direct website orders, customer self-ordering, inventory/recipes/purchasing, loyalty, attendance, reservations, delivery/aggregators or multiple branches? List each requested option separately. | Owner | |
| Q122 | Is a graphical floor-plan editor, multiple kitchen-station routing or external card-terminal recording required? These are not currently selected. | Owner | |
| Q123 | Has any other requirement arisen that is not described above? State the business reason, required date and who will accept it. | Owner | |

## Completion record

| Field | Response |
| --- | --- |
| Completed by | |
| Role/authority | |
| Date completed | |
| Accountant sections reviewed by/date | |
| Hardware/network sections reviewed by/date | |
| Website/Sanity sections reviewed by/date | |
| Questions still unknown | |
| Attachments supplied | |

After answers are returned, the project team will validate them, update the formal decision/configuration records, identify any conflicts or scope changes, and list the exact tests that must be repeated. Completion of this questionnaire does not by itself activate production or approve go-live.
