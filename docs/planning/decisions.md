# Recorded project decisions

Recorded 16 September 2026 from the user's numbered answers in this session. These are project directions and planning assumptions, not invented accountant approvals, hardware tests, commercial signatures or go-live acceptance. Do not ask these questions again unless circumstances change.

## Confirmed directions

| Topic | Answer | Implementation consequence |
| --- | --- | --- |
| Existing stack | Keep React/TypeScript, Node.js and SQLite | Improve the existing foundation; do not restart or change frameworks |
| Visual design | Use the exact `design-system/` specifications | Correct the green scaffold through the planned design integration; preserve tokens, fonts, components and responsive rules |
| Working process | Apply agreed fixes one subphase at a time; ask only when a new decision is needed | Existing authorisation persists; group genuinely new questions into one numbered list for a single chat answer |
| Source control | Initialise local Git | Local repository on `main`; remote publishing was not requested |
| Initial scope | SRS baseline only | Optional modules remain excluded; baseline Sanity sync, reports and recovery remain in scope |

## SRS decision register

**17 September update:** the restaurant has not opened. Under the user's explicit direction, unanswered business decisions below are deferred to final client configuration before go-live, not blockers to generic development. Original gate labels remain for traceability but are superseded for development by AGENTS.md Section 1.5. Implement with validated adjustable policies, synthetic fixtures and simulated adapters; do not convert assumptions into live defaults. See [questionnaire](client-questionnaire.md) and [workflow assumptions](preopening-workflows.md).

| ID | Status | Recorded answer / remaining detail | Gate |
| --- | --- | --- | --- |
| DEC-01 | Target selected; hardware validation open | Windows 11. Assume general specifications for planning only; actual model, CPU/RAM/storage, browser and permissions need inspection | M0 feasibility; actual installation verification |
| DEC-02 | Open | No printers selected or purchased. Interfaces, models, drawer, KDS hardware and network layout remain unknown; use labelled simulated output during development only | Hardware feasibility before commitment; actual-device acceptance later |
| DEC-03 | Provisional assumption | Small restaurant: approximately 10–12 tables with 4 seats each. Table count/capacity/labels must be adjustable; no production defaults inferred. Device count, kitchen displays and workload remain unconfirmed | M0 workload agreement |
| DEC-04 | Open | Tax not confirmed. No assumed GST registration, rates, price basis, series or correction policy; obtain accountant-approved configuration | Before affected financial implementation |
| DEC-05 | Open | Discount, cancellation, refund and availability permissions not answered in this batch | Before affected policies/workflows |
| DEC-06 | Confirmed initial methods | Cash and manually verified direct UPI only. No initial card-terminal recording or payment gateway | Apply to payment planning |
| DEC-07 | Open | Business-day cutoff, float, variance, carry-forward and clearance policy still need decisions | Before affected opening/close flows |
| DEC-08 | Open | Backup destination not confirmed; retention, encryption, ownership and recovery targets remain unapproved | Before affected backup implementation |
| DEC-09 | Confirmed baseline selection | Baseline only; OPT-01–09 not selected | Optional expansion requires change control |
| DEC-10 | Open | Production catalogue, modifiers, charges and Sanity ownership details not supplied | Before catalogue/integration work |
| DEC-11 | Open | Customer-data needs, retention and export permissions not supplied | Before affected retention work and go-live |
| DEC-12 | Open / separate agreement | Technical development directions do not establish budget, delivery dates, licence or support terms | Applicable commercial gate |
| DEC-13 | Design direction confirmed; operational approval partial | Follow `design-system/` throughout. English remains the SRS baseline; restaurant identity/receipt text and actual printing approval remain outstanding | Relevant UI/print review |

## P04 owner-unavailable direction - 1 October 2026

The user directed the developer to complete every Phase 4 item that can be built safely without owner information and to suspend anything owner-dependent because the owner is currently unavailable. This authorises generic access-control implementation with synthetic TEST identities and adjustable labelled policy defaults. It does **not** answer DEC-05, authorise a real owner/staff account, approve a recovery identity or activate production.

Development may therefore retain the conservative role/capability fixture, proposed ten-minute idle lock and 15-minute five-failure lockout for testing. Final discount, cancellation, refund, availability and approval limits; KDS persistence; session-revocation responsibility; real staff roster; and owner recovery evidence remain deferred to the final client configuration process. See the [access-control boundary](../security/access-control.md).

## P05.1 development direction - 2 October 2026

After the P04 source checkpoint (`068db3f`) and the next-work assessment, the user directed "proceed with it". This authorises P05.1 effective-dated restaurant configuration and records review of the owner-independent P04 slice for development progression. It does not accept M1, answer outstanding client/accountant questions, enable real accounts or authorise production activation. P05.2 onward remains outside this implementation slice.

P05.1 stores typed, immutable configuration revisions with a fresh owner confirmation. Synthetic values are labelled Test; unanswered fields remain pending. Single opening intervals/closed days, narrow policy options, monetary bounds and simulated print references are development assumptions linked in the [settings contract](../architecture/restaurant-settings.md), not final client decisions. Accountant evidence, final permission limits and hardware validation remain open. No additional design exception is requested; existing token/component conventions apply.

## P05 phase scope — 3 October 2026

The user directed "complete phase 5" after P05.1 delivery. This explicitly authorises the remaining P05.2–P05.5 and permits development progression from P05.1 within that phase. It does not approve actual client/accountant values, M1 or P06 implementation. P05 is ready for phase review; see [completion evidence](../testing/p05-completion.md).

The [local catalogue contract](../architecture/local-catalogue.md) records reversible development choices: complete JSON interchange with retained stable IDs/archives; printable English notes up to 200 characters; quantity 1–99; configurable modifiers/charges; conservative owner availability unless the effective policy permits operators; and fresh owner approval with expiry for local price overrides. Source-owned content and local operational controls remain separate. Missing tax mappings stay pending and prevent selection acceptance. Questions remain linked to Q22–Q26/Q29/Q31 and DEC-04/05/10/13. Actual Sanity schema/publication is P16. No material design exception is introduced.

## Working assumptions and limits

- Windows 11 is now the selected target, not merely an unanswered OS suggestion. Specific machine suitability is still unverified.
- The table estimate is a configurable planning fixture, not final inventory, a load-test sign-off or an instruction to seed live tables now.
- Unpurchased printers do not justify selecting a model or claiming compatibility. Hardware proof remains required before hardware-dependent commitment/acceptance.
- Unknown tax and backup answers remain tracked production-configuration obligations; generic engines/adapters may be implemented and tested now. Do not repeatedly ask for answers before the client is ready.
- Do not implement optional features, external integrations beyond baseline or client deployment merely because their future phases are documented.
- Add further business questions to the deferred questionnaire and collect answers in a consolidated final client review before go-live. Ask during development only when work cannot safely proceed with a reversible assumption or an actual external authorisation is needed.

## P01 review pack ? 17 September 2026

P01 development planning is complete under the explicit pre-opening exception. Supporting records: [hardware feasibility](hardware-feasibility.md), [configuration contract](configuration-contract.md), [delivery responsibilities](delivery-responsibilities.md) and [readiness review](p01-readiness-review.md). These do not close unknown DEC answers or supply client signatures. All final answers remain in the deferred questionnaire process; generic development may continue to P02.1.

## P02 design directions - 17 September 2026

The [design pack](../architecture/README.md) proposes the retained stack, one database owner with a dedicated executor, durable transaction/outbox boundaries, independent lifecycles, versioned policies and authenticated HTTP/realtime contracts. These are reviewable development decisions, not implemented features or closed client DEC entries. Runtime capability and performance must be verified during implementation.

DS-01: the RMS handoff and reusable CSS disagree on page-title weight and panel-title size. See the [exact discrepancy and proposed resolution](../design/rms-screen-spec.md). Historical P02 status: resolution was pending. The P03 record below now captures the user-approved handoff choice and implementation.

## P03 design resolution and delivery - 18 September 2026

The user explicitly answered DS-01: "Follow the handoff: 400 / 16px". Shared RMS CSS now uses page-title weight 400 and panel heading 16px, verified in browser. This closes the internal typography conflict without approving client workflows. P03 foundation implementation and verification are recorded in [completion evidence](../testing/p03-completion.md). Remaining business questions stay deferred; no new client/accountant approval inferred.

## 5 October 2026 - P05 review and continuation

The user requested review and a local commit of P05, then the next eligible slice. P05 review fixes and fresh verification are recorded in [P05 review](../testing/p05-review.md). Proceed with P06.1 only under the existing pre-opening exception; P06.2-P06.5 remain outside this request. No client sign-off, production activation or remote push is implied.

P06.1 implementation under that direction: optional validated opening permission/date-window settings preserve old payloads and replay fingerprints. Pending development values remain owner-only and today/yesterday; a cutoff exists only if explicitly configured. Q26/Q28/DEC-05/07 stay unanswered, and all nonproduction openings remain TEST while production opening rejects. These implementation assumptions are not client approval. Next after P06.1 review is P06.2 only.

## 9 October 2026 - P06.1 review and continuation

The user requested review, a local commit and the next eligible slice. This authorises the P06.1 development review/checkpoint and P06.2 table configuration/grid only, under the existing one-subphase agreement. [P06.1 review](../testing/p06-1-review.md) records the recovery correction and checks. Final table counts/policies remain deferred under the pre-opening exception; P06.3 onwards, client sign-off, go-live and remote publication are not authorised by this continuation.

P06.2 implementation under that direction: reuse effective settings as table configuration; array order is the simple grid, IDs stay stable and saved unused rows are archived. No schema reset or inferred count. Internal assignment-state projection and visibly labelled synthetic read previews prepare later UI integration; the actual API has no sessions and seating is unavailable. Q21/DEC-03/13 and Q12/DEC-07 remain final-configuration obligations, not answered client decisions. P06.3 is the next eligible slice after review.

## Phase 6 completion scope - 9 October 2026

The user explicitly requested review/commit and completion of the entire Phase 6. This authorises P06.3–P06.5 after the reviewed P06.2 checkpoint, within the pre-opening exception. Fresh [P06.2 review](../testing/p06-2-review.md) records 55 backend/54 browser passes. Final client policies/production activation and actual financial integration remain separate obligations; no P07 implementation or remote publication is authorised by this phase request.

P06.2 is checkpointed locally as `a3fa776`. P06.3–P06.5 now implement durable TEST sessions/assignments/history, strict transfer/group/merge previews and explicit guarded release. Optional effective writer/exception settings preserve old JSON without defaults; missing writer is owner-only and missing exception disables bypass. Captured pending clearance is staff-confirmed, with an explicit configurable departure alternative. These are conservative adjustable development assumptions linked to Q03/12/21/26/28/29 and DEC-03/05/07/13, not client decisions. The bound of 1000 guests applies to seating and combined parties. An allowed fresh owner exception retains unresolved obligations; unknown verification always blocks.

The whole-phase development deliverable is ready for review with [completion evidence](../testing/p06-completion.md). P06.4 issued-document identity and P06.5 actual prepaid/settlement/kitchen acceptance remain conditional on P07/P08/P11–P14 producers and their regression, exactly as the phase plan requires. No actual ledger, client signature, M1, production activation or P07 implementation is inferred. Next eligible after review is P07.1 only.

## Phase 7 scope — 10 October 2026

The user requested “complete the next phase” after the Phase 6 checkpoint `5df0515`. This explicitly authorises all P07.1–P07.5 and records Phase 6 review for development progression. Final financial/kitchen acceptance remains conditional on the named producer phases; no client sign-off, P08 implementation, production activation or remote publication is implied. Continue within the existing pre-opening exception and design-system requirements.

P07 development assumptions remain linked to Q07/08/26/29/40, DEC-03/05/10/11/13: optional English customer name and optional 7–15-digit phone with leading +; no required personal information; explicit pickup minutes and parcel packaging. Omitted quantity policy is the labelled 99 development bound, owner-configurable 1–999. Missing order writer is owner-only; missing cancellation policy requires fresh owner approval. Accepted lines are immutable price/choice snapshots, with additional quantity entered as a newly validated line and unsent reductions recorded as cancellation. No assumed tax, payment verification, invoice or kitchen dispatch is introduced.

## Phase 8 scope — 11 October 2026

The user requested “finish phase 8 next” after Phase 7 checkpoint `5a0260b`. This authorises P08.1–P08.5 and records Phase 7 review for development progression. Generic dispatch/amendment/delivery/recovery proceeds under the existing pre-opening exception. No Phase 9, actual printer purchase/connection, deployment, remote publication, client sign-off or production activation is authorised.

DEC-02/13, Q04–06/15/17–20/26/29 remain open: one kitchen queue, current configured order writer, fresh owner approval for sent changes under pending/owner policy, explicit prepared waste/loss reason and important-amendment acknowledgement. Printing uses role references/copies, adjustable 32/42/48 columns with a labelled 42 default, three bounded definite pre-send attempts, and explicit simulator outcomes. Device-pending/unconfigured routes do not transmit; all physical status remains unknown. Owner reprints require reviewed route/settings/job versions, reason/confirmation and DUPLICATE identity. Real hardware adapter/encoding/cut/drawer compatibility remains final acceptance work. [Contract](../architecture/kitchen-printing.md) and [evidence](../testing/p08-completion.md) record these assumptions; no client decision is silently closed.

## Phase 9 scope — 11 October 2026

The user requested “complete phase 9” after Phase 8 checkpoint `becd87d`. This authorises P09.1–P09.5 and records Phase 8 review for development progression. Generic backup, retention, separate-copy and isolated-restore work proceeds under the existing pre-opening exception. No Phase 10, equipment purchase, real separate destination, deployment, remote publication, client sign-off, M1 acceptance or production activation is authorised.

DEC-08, Q37–Q39 remain open and are not closed by any value below. Development proposals: backups every 60 minutes and on request; newest copy kept for each of the last 24 hours, 30 days and 12 months in Asia/Kolkata time; both adjustable by the owner in Settings (interval 5–60 minutes). The separate destination is machine configuration set on the RMS computer, not entered in a browser; unset is reported as not configured. A destination on the same drive as the data is reported as such and never as protection. No encryption is implemented; the manifest holds no secrets and credentials exist only as hashes in the database copy. Restore in Phase 9 writes only to a new empty location; in-place restore, sequence reconciliation and back-entry stay with P18. The proposed 1-hour recovery point and 2-hour recovery time are not claimed. [Contract](../architecture/backup-recovery.md), [runbook](../operations/backup-restore.md) and [evidence](../testing/p09-completion.md) record these assumptions.

## Phase 9 review and Phase 10 scope — 25 October 2026

The user requested “review and commit this then complete the next phase”. This authorised a fresh review of Phase 9, a separate checkpoint for its fixes (`82e99a4`), recording Phase 9 review for development progression, and all P10.1–P10.5. No Phase 11, invoice numbering, payment, deployment, remote publication, client or accountant sign-off, M1 acceptance or production activation is authorised.

DEC-04, DEC-05 and Q26/Q31–Q33 remain open and are not closed by any value below. Development proposal AB-CALC-1: integer paise with exact intermediates; one bill discount (fixed or percentage rounded with the tie rule) shared by largest remainder over items and paid extras, never over explicit charges; tax per line and profile, each exclusive component rounded on its own and inclusive tax extracted then shared by rate; final rounding shown separately; split and credit arithmetic that conserves the original exactly. Discounts within every configured operator limit need no further approval; anything above, or any discount while both limits are unset, needs fresh owner approval bound to the order version, calculation, amount and reason. Pending tax configuration is refused and TEST profiles produce TEST-labelled results. [Contract](../architecture/billing-calculation.md), [financial cases](../testing/financial-cases.md) and [evidence](../testing/p10-completion.md) record these assumptions.

## Phase 10 review and Phase 11 scope — 25 October 2026

The user requested “review and commit this then complete phase 11”. This authorised a fresh review of Phase 10, a separate checkpoint for its fix (`a10a734`, [review record](../testing/p10-review.md)), recording Phase 10 review for development progression, and all P11.1–P11.6. No Phase 12, payment recording, deployment, remote publication, client or accountant sign-off, M1 acceptance or production activation is authorised.

DEC-04, DEC-13 and Q30–Q33/Q36 remain open and are not closed by any value below. Development proposals: invoice numbers `PREFIX/YEAR/NNNNNN` (prefix 1–4 capitals or digits, at most 16 characters), the financial year taken from the India-time issue date with an owner-set start month (April proposed), each series restarting each year at an owner-set first number and never reusing a number; final issue only with a series, restaurant name and address and an open business day; one bill discount per issue with any approval consumed in the issue transaction; item-quantity splits issued as one invoice per bill in one transaction; business invoices (legal name, address, format-checked GSTIN) only under registered billing; drafts printed as `DRAFT/<order>/<n>` without a number; duplicates reprinting the stored snapshot marked DUPLICATE with a reason; balances equal to the payable amount and shown as "Payment not recorded" until P12; an order charge cannot be added once every item is invoiced. All invoices issued now are TEST. The contract is [draft bills, invoices and receipts](../architecture/invoicing.md).

## Phase 12 scope — 22 December 2026

The user requested “yes push it to github then complete the next phase”. This authorised pushing `eac4d28` to `origin/main` (done and checked), recording Phase 11 as accepted for development progression, and all P12.1–P12.6. No Phase 13, deployment, client or accountant sign-off, M1 acceptance or production activation is authorised.

DEC-06 stands: cash and manually verified direct UPI only. DEC-02, DEC-04, DEC-05 and Q11/Q34–Q36 remain open and are not closed by any value below. Development proposals: only the owner verifies UPI unless Settings allows operators; any billing user may mark a pending payment not received, with a reason; pending UPI reserves its amount but does not settle; a reused reference, a correction and a drawer-only opening each need a fresh owner approval used once; a correction means no money moved, and money back is a P13 refund; statement differences never change a payment; corrections count in the day they are made; day totals are shown only with report access; the cash drawer is a TEST simulation; receipts do not yet show payments.

## Phase 13 scope — 22 December 2026

The user again requested “yes push it to github then complete the next phase”. This authorised pushing `6330a6d` to `origin/main` (done and checked), recording Phase 12 as accepted for development progression, and all P13.1–P13.5. No Phase 14, deployment, client or accountant sign-off, M1 acceptance or production activation is authorised.

P13 asks for approved DEC-04/05 rules, which do not exist. It was built under the pre-opening exception with TEST data only. DEC-02, DEC-04, DEC-05, DEC-07 and Q11/Q26/Q32/Q34–Q36 remain open and are not closed by any value below. Development proposals: an issued invoice is corrected by a credit note in its own series, numbered per financial year; tax follows the issued invoice; the last credit returns the remaining value and rounding; credited items either return to the order or are not charged; every credit note and refund needs a fresh owner approval used once; any billing user may ask for a refund; a UPI refund needs a place and an unused reference; a failed refund stays owed; refunding more than is owed needs a separate confirmation; corrections count on the day they are made.

## Phase 14 scope — 22 December 2026

The user requested “push to github and start tge nex5t phase”. This authorised pushing Phase 13 (`8e12bf1`) to `origin/main` (done and checked), recording Phase 13 as accepted for development progression, and all P14.1–P14.5. No Phase 15, deployment, client or accountant sign-off, M1/M2 acceptance or production activation is authorised.

P14 asks for the DEC-07 cash and close policy, which does not exist. It was built under the pre-opening exception with TEST data only. DEC-02, DEC-04, DEC-05, DEC-07 and Q11/Q13/Q26/Q28/Q32/Q34–Q36 remain open and are not closed by any value below. Development proposals: fixed purposes for cash movements, with owner approval above a limit or always while none is set; a mistake is cancelled in full by a linked entry on the same day; correcting an earlier day's cash entry does not change today's drawer; a difference exactly at the limit is allowed; only the owner closes until operators are allowed; open work blocks closing unless approved exceptions are enabled, and then one named person takes it over; sent orders are only a notice until handover is recorded; the next opening date cannot be before the last closed date; a closed day is never opened again.
