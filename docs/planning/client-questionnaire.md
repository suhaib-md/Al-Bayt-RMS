# Deferred client questionnaire — before opening

Created 17 September 2026. The restaurant has not opened. These questions are intentionally deferred until the client can answer them, during final configuration/handover preparation **before go-live**, rather than blocking generic development. No unanswered field represents consent. Already-confirmed project directions remain in [decisions.md](decisions.md).

Each question starts **Deferred / unanswered** unless its wording records an existing answer. Record the response, respondent/authority, date, configuration version, evidence and affected tests when answered. Tax/document rules require accountant input; hardware answers require compatibility evidence. Reopen only affected implementation/tests when answers change.

## A. Service walkthrough — original P01.1 questions

| ID | Client question | Related decision |
| --- | --- | --- |
| Q01 | Who uses the system: owner, cashier, waiters, kitchen? Can one person cover multiple roles while using their own account? | DEC-05 |
| Q02 | Do waiters enter orders on devices, or pass them to the cashier? How many simultaneous entry devices? | DEC-03/05 |
| Q03 | Must seating record guest count? Can parties move, group or merge tables? | DEC-03/07 |
| Q04 | Confirm explicit Send KOT after review, with additions sent as new incremental tickets. Who dispatches? | DEC-05 |
| Q05 | Will kitchen service use paper tickets, a display or both? Where are devices located? | DEC-02 |
| Q06 | Who may cancel unsent items? Which sent/prepared cancellations need approval, and whose approval? | DEC-05 |
| Q07 | Is takeaway paid at placement, collection or either? Are name/phone optional, and when is contact information needed? | DEC-06/11 |
| Q08 | Who reviews WhatsApp requests, confirms price/availability with the customer and manually enters accepted orders? | DEC-05/10 |
| Q09 | Is dine-in usually served before billing? When is prepayment permitted or expected? | DEC-06/07 |
| Q10 | How will staff use item-based split drafts and multiple cash/UPI payments against one bill? | DEC-06/13 |
| Q11 | Who verifies UPI in the trusted merchant/bank channel? How are unverified receipts escalated? They must remain pending until verified. | DEC-05/06 |
| Q12 | Is staff clearance required after fulfilment/payment, or immediate release after completed service and departure? | DEC-07 |
| Q13 | Who opens/counts/closes cash? Will service continue after midnight, and what trading-date policy applies? | DEC-07 |
| Q14 | Expected busiest-hour orders, daily volume, simultaneous staff and kitchen devices? | DEC-03 |
| Q15 | What fallback will staff use for internet, printer, LAN or laptop failure? Which errors should training emphasise? There is no existing operation to observe yet. | DEC-02/08 |

## B. Hardware and site

| ID | Client question | Related decision |
| --- | --- | --- |
| Q16 | Windows 11 is selected: what exact laptop, CPU/RAM, free storage, browser and installation permissions will be available? | DEC-01 |
| Q17 | Which counter/kitchen printer models, USB/LAN interfaces and drivers will be purchased? Is a cash drawer required? | DEC-02 |
| Q18 | Which KDS devices, screen sizes, sound capability and mounting locations will be used? | DEC-02 |
| Q19 | What private/guest network separation, router coverage and stable addressing are available? Who manages HTTPS device trust? | DEC-02 |
| Q20 | Who controls host sleep/lid/update settings, and what backup power supports router/printers as well as laptop? | DEC-01/02 |
| Q21 | Confirm final English table labels, zones, capacities, count and grid order; is the 100-definition bound including archives sufficient? The 10–12 four-seat estimate is adjustable, not final inventory. | DEC-03/13 |

## C. Menu, permissions and operating policy

**1 October 2026 status:** the owner is unavailable, so Q25-Q27 and Q35 remain intentionally unanswered. Phase 4 uses synthetic identities and conservative configurable development policies only. Real account creation, the final permission/approval matrix, owner recovery identity and production activation are suspended until these answers can be validated.

| ID | Client question | Related decision |
| --- | --- | --- |
| Q22 | What is the final English catalogue, categories, stable item/portion IDs, prices, required/optional modifier groups and their min/max, notes, archive and availability policy? | DEC-10/13 |
| Q23 | Which packaging or other explicit charges apply, at order or item level, and with what approved tax treatment? | DEC-04/10 |
| Q24 | Who owns the Sanity project and approves source IDs/schema extensions? Who controls RMS availability after cutover? | DEC-10 |
| Q25 | Who may make emergency price overrides, for how long and with what approval/reason? | DEC-05/10 |
| Q26 | What operator discount limits, unsent/sent cancellation rules, fresh cancellation approvers, order writer, refund approvers, availability-editing, business-day opening and table-session writer permissions apply? When may an owner approve table release with verified unresolved work, and what follow-up is required? | DEC-05 |
| Q27 | Confirm login/idle-lock/KDS session policies, staff identities, owner recovery contact and session-revocation responsibility. | DEC-05 |
| Q28 | What weekly opening/closing hours and closed days apply, including overnight or split service intervals? What trading-date/backdate window, following-day cutoff reminder, counted opening float/bounds, cash-movement approval limits, variance tolerance and carry-forward exceptions apply? | DEC-07/13 |
| Q29 | What pickup estimates, packing notes, maximum line quantities, order-line/charge/selection-size bounds, party/merged-party bounds, note limits and kitchen attention thresholds suit service? | DEC-03/10/13 |

## D. Finance and document configuration

**P05.1 assumption link (2 October 2026):** the settings implementation leaves Q21/Q26/Q28/Q30-Q33/Q36 unresolved and stores only explicitly labelled test proposals or supplied client values. Q05/Q17 still govern real printer routing/verification. Tax, registration, rounding and approval evidence are not inferred. The current hours model supports one interval per weekday and explicit closed days; confirm split intervals in Q28 before final configuration. See the [settings contract](../architecture/restaurant-settings.md). No client answer or production approval is recorded by this implementation.

| ID | Client/accountant question | Related decision |
| --- | --- | --- |
| Q30 | What verified legal/receipt identity, address, registration status and registration fields apply? | DEC-04/13 |
| Q31 | Which tax profiles/rates/components, inclusive/exclusive pricing, discount/charge treatment and rounding rules are approved? Supply exact expected examples. | DEC-04 |
| Q32 | Which invoice series, financial-year rules and opening numbers apply? What issued-document cancellation/credit process is approved? | DEC-04 |
| Q33 | What B2B particulars and transaction types must be supported in the final configuration? | DEC-04 |
| Q34 | Cash/manual UPI are confirmed. Which merchant channels/references provide receipt/refund evidence, and how are duplicates/disputes resolved? | DEC-06 |
| Q35 | What refund destination, execution evidence and approval procedure apply to cash and manual UPI? | DEC-05/06 |
| Q36 | Which English draft/final/duplicate/KOT wording, monochrome identity assets and accountant-review export fields are approved? | DEC-04/13 |

## E. Recovery, privacy, acceptance and handover

| ID | Client question | Related decision |
| --- | --- | --- |
| Q37 | What physically separate backup destination, responsible person, retention and external-copy schedule will be used? | DEC-08 |
| Q38 | Is encryption required, who holds recovery keys, and which recovery-point/time targets can be supported by actual equipment? | DEC-08 |
| Q39 | What paper fallback references and post-outage reconciliation procedure do owner/accountant approve? | DEC-07/08 |
| Q40 | Which customer details are necessary, who can export them, and what retention/anonymisation rules apply? | DEC-11 |
| Q41 | Who owns accounts, source/licensing rights and support responsibility? What budget, milestones, warranty and maintenance terms are agreed separately? | DEC-12 |
| Q42 | Who supplies/repairs hardware, receives training, approves UAT and signs off go-live? What installation window is available? | DEC-01/02/12 |
| Q43 | Are there opening balances, pre-existing transactions or records requiring an explicit cutover reconciliation? Historical sales migration is excluded unless separately selected. | DEC-04/07 |
| Q44 | Confirm the installed release, menu/settings, tested devices, successful restore, training and accepted nonblocking defects before authorising go-live. | DEC-01–13 |
| Q45 | Baseline-only scope is confirmed. Has any new optional requirement arisen that needs a separate change request? Do not implement options by default. | DEC-09 |

**P05 catalogue assumption link (3 October 2026):** Q22–Q26/Q29/Q31 remain deferred. Development uses labelled synthetic menus, explicit current tax references, 200 printable-English note characters, quantities 1–99 and configurable group/charge data. Pending tax profiles prevent selection acceptance; pending availability policy permits only the owner. Initial import uses a complete validated JSON contract that retains stable IDs and archives; P16 must adapt the final authorised source schema. Fresh owner approval and expiry/removal govern local overrides. Confirm final bounds, policies and source mappings before activation; no synthetic menu, tax, approval or publication claim becomes live configuration. See the [catalogue contract](../architecture/local-catalogue.md).

## Answer record template

```text
Question ID(s):
Status: Deferred / Answered / Validated / Superseded
Answer and effective date:
Client/accountant/technical respondent:
Evidence or approval reference (no secrets):
Affected DEC/SRS IDs and configuration fields:
Development assumption being replaced:
Migration/history implications:
Tests and hardware checks to rerun:
Verified by/date:
```

Review the complete questionnaire during P21 configuration/UAT preparation, preferably before final packaging when answers are available. Resolve relevant answers before production use, not after first live sales. Outstanding client decisions do not prevent implementing configurable generic logic against synthetic fixtures. They do prevent claiming final client configuration/hardware acceptance.

**P06.1 assumption link (5 October 2026):** Q26/Q28 and DEC-05/07 remain deferred. Pending opening permission is owner-only; the labelled pending date window is today/yesterday, configurable to 0–30 previous days. Counted float must be entered explicitly, including zero; the saved float is independent of the settings reference. An explicitly configured cutoff is a following-day IST reminder only. All nonproduction openings are TEST records; production opening is blocked until the final activation gate. Confirm actual permission, date/float bounds and reminder policy before live trading. See the [opening contract](../architecture/business-day-opening.md).

**P06.2 assumption link (9 October 2026):** Q21/DEC-03/13 remains unanswered. No actual count is inferred: owner-entered settings supply labels, 1–100 seats, optional zones and array/grid order; saved IDs are retained and unused rows archived. The bound is 100 definitions including archives. Browser rehearsal explicitly configures TEST tables and labels simulated session states; no operational seating or clearance policy is chosen. Q12/DEC-07 remains the later departure/clearance obligation. See [table-grid contract](../architecture/table-grid.md).

**P06.3–P06.5 assumption link (9 October 2026):** Q03/12/21/26/28/29 and DEC-03/05/07/13 remain unanswered. TEST sessions require explicit whole guest count within configured combined capacity (technical bound 1–1000, including merges); staff attribution defaults to the opening actor or an explicit active owner/operator. Pending writer permission is owner-only. Pending clearance requires explicit guest departure and staff clearance; a configurable departure-confirmed mode still requires an explicit release. Pending owner exceptions are disabled. An explicitly permitted fresh owner exception can release only occupancy with verified unresolved work; balances/tasks remain outstanding. Unknown work can never be bypassed. Confirm writer/attribution, final party/scale bounds, clearance preference, permitted exception/follow-up and actual inventory before activation. Real kitchen/invoice/payment/close producers must complete the conditional regression in P07/P08/P11–P14. See [session contract](../architecture/table-sessions.md). No policy fixture is an owner/client approval.

**P07 assumption link (11 October 2026):** Q07/08/26/29/40 and DEC-03/05/10/11/13 remain unanswered. Anonymous counter sales require no name/phone; a supplied phone uses 7–15 digits with optional leading + and can be removed. English name/source reference is bounded at 80 characters, notes at 200, pickup estimate at 1–1440 minutes. Parcel is packaging and WhatsApp is a manually accepted source, with no automated messages. Owner quantity setting is 1–999; omission uses the labelled 99 development bound without rewriting old quantities. Missing order writer is owner-only; missing unsent-cancellation policy requires fresh owner approval. Explicit operator/none policies are TEST proposals. Technical bounds are 100 lines/100 order charges, 64KB per selection and 1MB assembled order. Confirm these against the actual menu/service, necessary contact fields, cancellation authority and retention/export policy before activation. Old accepted prices/choices/references remain immutable. Current saved personal fields remain TEST only; browser pending work uses actor-scoped tab memory, with no contact/token persistence in browser storage. Full sent amendment, issued-document/payment/refund/completion acceptance remains P08/P10–P14. See [order contract](../architecture/orders.md) and [evidence](../testing/p07-completion.md).

**P08 assumption link (11 October 2026):** Q04–06/15/17–20/26/29 and DEC-02/05/13 remain deferred. Confirm actual dispatch/acknowledgement authority, sent/prepared cancellation approval and loss wording, paper/display operational mode, counter/kitchen printer model/interface/driver, English encoding/fonts/width, copies/cut/drawer, recovery checks and permitted redirect. Current generic development uses one queue, current order writer, fresh owner sent-amendment approval, an explicit prepared-loss reason and immutable acknowledgement. Width 32/42/48 columns (omitted 42) and role references/copies are adjustable TEST proposals. Only simulator routes deliver; unconfigured/device-pending routes stay pending and physical status remains unknown. Definite pre-send retries are bounded at three; uncertain output needs owner review before DUPLICATE reprint. No real adapter/device verification is claimed. Complete actual equipment/character/output/recovery tests before activation and use the labelled [contract](../architecture/kitchen-printing.md) and [evidence](../testing/p08-completion.md) to collect those answers.

**P09 assumption link (11 October 2026):** Q37–Q39 and DEC-08 remain unanswered. Confirm the physically separate destination (which device, where it is kept, who is responsible and how often it is checked), whether backups must be encrypted and who holds the key, the retention the storage can hold, and the recovery point and recovery time the owner needs. Current generic development backs up every 60 minutes and on request, keeps the newest copy of each of the last 24 hours, 30 days and 12 months, and lets the owner change these in Settings. The separate destination is configured on the RMS computer at installation and is shown as not configured until then; a same-drive location is labelled as such. Restore currently creates only a separate copy for inspection. Also confirm the paper fallback and reconciliation procedure for work done after a recovery point (Q39). Complete a restore drill on the actual laptop and destination with the owner before activation, using the [runbook](../operations/backup-restore.md), [contract](../architecture/backup-recovery.md) and [evidence](../testing/p09-completion.md).

**P10 assumption link (25 October 2026):** Q26, Q31–Q33 and DEC-04/05 remain unanswered. Current generic development uses rule set AB-CALC-1, described with seven specific accountant questions in [financial cases](../testing/financial-cases.md): whether charges are discountable, the tax rounding stage, how inclusive tax is extracted, how percentage discounts are rounded, whether and how nearest-rupee rounding is shown, which registration, profiles and rates apply, and worked examples. Operator discount limits (amount and percentage) are owner settings; while both are unset every discount needs fresh owner approval. All profiles and figures are TEST. Confirm or replace each rule with an approved, versioned profile before any invoice is issued, using the [calculation report](../testing/evidence/p10/calculation-report.md).

**P11 assumption link (25 October 2026):** Q30–Q33, Q36 and DEC-04/11/13 remain unanswered. Confirm the invoice series format and prefix, the financial-year start and opening number for the first live year, the exact English wording of draft, final and duplicate receipts and what each must show, which customer particulars (name, address, GSTIN, others) are required for which transaction types, how long customer names and particulars on invoices are kept, and the cancellation and credit process for issued invoices (P13). Current generic development issues TEST invoices numbered like `TEST/2627/000001` with an April year start, prints the staff login on receipts, checks only the GSTIN format, and shows "Payment not recorded" until payments exist. See the [invoicing contract](../architecture/invoicing.md).

**P12 assumption link (22 December 2026):** Q09–Q12, Q17, Q34–Q36 and DEC-02/05/07 remain unanswered. Confirm who may verify UPI and in which app or account; whether operators may correct a payment without the owner; what staff do when a reference was used before; whether payment method and reference print on receipts; whether prepayment is common; and which cash drawer, if any, is used and who may open it without a sale. Current generic development lets only the owner verify UPI, asks for a fresh owner approval for corrections, reused references and drawer-only openings, keeps a paid table occupied until clearance, and only simulates a drawer. See the [payments contract](../architecture/payments.md).

**P13 assumption link (22 December 2026):** Q26, Q32, Q34–Q36 and DEC-04/05/07 remain unanswered. Confirm with the accountant which document corrects an issued invoice, its numbering and wording, and how a correction in a later month or financial year is reported. Confirm who may approve credit notes and refunds when the owner is away; whether refunds must go back the way they were paid; what evidence is kept for a UPI refund; and what happens to food already prepared. Current generic development uses a separate credit-note series, always asks for a fresh owner approval, allows cash or UPI, and keeps a loss reason without any stock accounting. See the [corrections contract](../architecture/corrections.md).

**P14 assumption link (22 December 2026):** Q13, Q28 and DEC-05/07 remain unanswered. Confirm who counts the cash and closes the day; what difference is acceptable without the owner; above what amount cash put in or taken out needs approval, and for which purposes; whether open orders, unverified UPI or unpaid bills may be carried over and who takes them over; whether cash is counted by note and coin or per shift; and what happens when the owner is away at closing time. Current generic development lets only the owner close, blocks open work unless Settings allows approved exceptions, and asks the owner for any difference or movement while no limit is set. See the [close contract](../architecture/business-day-close.md).
