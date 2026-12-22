# Individual SRS requirement traceability

Prepared during P00.3 on 16 September 2026. Source: [AB-RMS-SRS-002 v2.0](../requirements/source/Al%20Bayt%20RMS%20SRS.md). Owners refer to subphases in [AGENTS.md](../../AGENTS.md).

This index covers every individually numbered source entry, including objectives, baseline requirements, decisions, acceptance scenarios and optional scope. It does not claim any functional requirement is accepted. Existing scaffold evidence remains in [current-state.md](current-state.md); project decisions remain in [decisions.md](decisions.md).

## How to maintain the matrix

Pre-opening update (17 September 2026): consult AGENTS.md Section 1.5 and [workflow model](preopening-workflows.md). The user authorised generic development against configurable assumptions while client answers are collected in [questionnaire](client-questionnaire.md). DEC rows remain open/partial as recorded; no implementation or acceptance status is promoted by this exception. P01.1 evidence documents proposed service only, not actual restaurant practice.

- The primary subphase owns delivery and evidence; supporting subphases complete integration. A primary phase alone cannot certify a cross-cutting requirement.
- Listed AT IDs are relevant acceptance families, not a claim that each one independently proves the entire row. Expand the exact requirement into positive, negative and boundary cases during the owning subphase.
- Consult the source ID for its full normative text. Include exact monetary expectations, role/retry failures and hardware evidence where applicable.
- Replace Pending with Implemented, Verified or Accepted only when the corresponding evidence exists; keep these distinct in progress records.
- For decision entries, a confirmed project direction does not equal accountant/hardware/client sign-off. Optional rows stay excluded until approved change control.
- Add an evidence path, release/schema, environment, dataset, tester/date, expected/actual result and limitations when tested. No evidence yet means no acceptance claim.

## Coverage

208 unique source identifiers; 22 acceptance scenarios; 13 decisions. Every entry has a primary subphase, supporting ownership and verification route.

## OBJ

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| OBJ-01 | P07.1 | P19.1, P22.5 | AT-01, AT-15, AT-22 | Demonstration and approved outcome record | Pending verification | Not yet recorded |
| OBJ-02 | P19.5 | P19.1, P22.5 | AT-01, AT-15, AT-22 | Demonstration and approved outcome record | Pending verification | Not yet recorded |
| OBJ-03 | P14.5 | P19.1, P22.5 | AT-01, AT-15, AT-22 | Demonstration and approved outcome record | Pending verification | Not yet recorded |
| OBJ-04 | P22.4 | P19.1, P22.5 | AT-01, AT-15, AT-22 | Demonstration and approved outcome record | Pending verification | Not yet recorded |
| OBJ-05 | P11.5 | P19.1, P22.5 | AT-01, AT-15, AT-22 | Demonstration and approved outcome record | Pending verification | Not yet recorded |

## SCP

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| SCP-01 | P17.6 | P01.2, P17.6 | AT-15, AT-16, AT-22 | Scope review and full baseline demonstration | Pending verification | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| SCP-02 | P16.5 | P01.2, P17.6 | AT-15, AT-16, AT-22 | Scope review and full baseline demonstration | Pending verification | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| SCP-03 | P17.5 | P01.2, P17.6 | AT-15, AT-16, AT-22 | Scope review and full baseline demonstration | Pending verification | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| SCP-04 | P01.2 | P01.2, P17.6 | AT-15, AT-16, AT-22 | Scope review and full baseline demonstration | Pending verification | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| SCP-05 | P17.4 | P01.2, P17.6 | AT-15, AT-16, AT-22 | Scope review and full baseline demonstration | Pending verification | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| SCP-06 | P02.1 | P01.2, P17.6 | AT-15, AT-16, AT-22 | Scope review and full baseline demonstration | Pending verification | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| SCP-07 | P07.2 | P01.2, P17.6 | AT-15, AT-16, AT-22 | Scope review and full baseline demonstration | Pending verification | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| SCP-08 | P16.5 | P01.2, P17.6 | AT-15, AT-16, AT-22 | Scope review and full baseline demonstration | Pending verification | [P01.2 scope record](scope-baseline.md); implementation evidence pending |

## ENV

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| ENV-01 | P03.2 | P20.6, P21.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Environment/hardware inspection and outage/deployment test | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| ENV-02 | P20.1 | P20.6, P21.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Environment/hardware inspection and outage/deployment test | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| ENV-03 | P01.3 | P20.6, P21.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Environment/hardware inspection and outage/deployment test | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| ENV-04 | P02.1 | P20.6, P21.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Environment/hardware inspection and outage/deployment test | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| ENV-05 | P02.1 | P20.6, P21.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Environment/hardware inspection and outage/deployment test | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| ENV-06 | P19.4 | P20.6, P21.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Environment/hardware inspection and outage/deployment test | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| ENV-07 | P20.3 | P20.6, P21.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Environment/hardware inspection and outage/deployment test | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| ENV-08 | P20.3 | P20.6, P21.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Environment/hardware inspection and outage/deployment test | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| ENV-09 | P21.2 | P20.6, P21.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Environment/hardware inspection and outage/deployment test | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| ENV-10 | P01.3 | P20.6, P21.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Environment/hardware inspection and outage/deployment test | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |

## ACC

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| ACC-01 | P04.2 | P19.3, P21.5 | AT-02, AT-21 | Positive and denied direct API/session/approval tests | P04 development subset verified; client validation pending | [P04 evidence](../testing/p04-development-evidence.md); [access boundary](../security/access-control.md) |
| ACC-02 | P04.1 | P19.3, P21.5 | AT-02, AT-21 | Positive and denied direct API/session/approval tests | P04 development subset verified with synthetic credentials; production identity pending | [P04 evidence](../testing/p04-development-evidence.md); [domain tests](../../tests/auth.test.ts) |
| ACC-03 | P04.4 | P05.1, P19.3, P21.5 | AT-02, AT-21 | Positive and denied direct API/session/approval tests | Implemented for staff/approval/settings APIs; later business endpoints and P19 remain pending | [Settings API tests](../../tests/settings-api.test.ts); [access boundary](../security/access-control.md) |
| ACC-04 | P04.5 | P19.3, P21.5 | AT-02, AT-21 | Positive and denied direct API/session/approval tests | Development lockout and failure UI/browser states verified; client validation pending | [P04 evidence](../testing/p04-development-evidence.md); [domain tests](../../tests/auth.test.ts) |
| ACC-05 | P04.3 | P19.3, P21.5 | AT-02, AT-21 | Positive and denied direct API/session/approval tests | P04 development subset verified; final KDS/client policy pending | [Access boundary](../security/access-control.md); [HTTP boundary test](../../tests/auth-api.test.ts) |
| ACC-06 | P04.4 | P05.1, P19.3, P21.5 | AT-02, AT-21 | Positive and denied direct API/session/approval tests | Fresh settings approval consumption/requester/approver audit verified atomically; final operational DEC-05 matrix pending | [Settings tests](../../tests/settings.test.ts); [P05.1 evidence](../testing/p05-1-configuration-evidence.md) |
| ACC-07 | P04.1 | P19.3, P21.5 | AT-02, AT-21 | Positive and denied direct API/session/approval tests | Bootstrap/no-backdoor boundary verified; owner recovery identity and rehearsal deferred | [Access boundary](../security/access-control.md); [domain tests](../../tests/auth.test.ts) |

## MEN

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| MEN-01 | P05.2 | P07.1, P10.3, P16.2 | AT-03, AT-08, AT-16 | Current catalogue validation and immutable accepted order snapshots | Stable English accepted names/prices/archive identity in actual saved orders verified; final client data pending | [P05 evidence](../testing/p05-completion.md); [catalogue contract](../architecture/local-catalogue.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| MEN-02 | P05.2 | P07.1, P10.3, P16.2 | AT-03, AT-08, AT-16 | Portion/extras acceptance, repricing rejection and historical preservation | Actual accepted portion/extra snapshots and separate prices verified; final financial execution pending P10/P11 | [P05 evidence](../testing/p05-completion.md); [catalogue contract](../architecture/local-catalogue.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| MEN-03 | P05.3 | P07.1, P10.3, P16.2 | AT-03, AT-08, AT-16 | Server modifier/note validation and rendered correction | Required/optional modifier bounds and English notes verified in actual order acceptance; final client rules pending | [P05 evidence](../testing/p05-completion.md); [catalogue contract](../architecture/local-catalogue.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| MEN-04 | P10.2 | P07.1, P10.3, P16.2 | AT-03, AT-08, AT-16 | Strict injected-price rejection and checked integer-paise provisional sums | P07 server price/quantity/charge validation verified; P10 integer-paise primitives and server-only calculation from accepted snapshots verified, browser prices/rates/totals rejected; accountant approval pending | [P05 evidence](../testing/p05-completion.md); [catalogue contract](../architecture/local-catalogue.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md); [P10 evidence](../testing/p10-completion.md); [calculation contract](../architecture/billing-calculation.md); [financial cases](../testing/financial-cases.md) |
| MEN-05 | P05.5 | P07.1, P10.3, P16.2 | AT-03, AT-08, AT-16 | Current server availability revalidation and accepted-line preservation | Stale/unavailable additions reject inside the order transaction; existing accepted lines remain visible/immutable; client acceptance pending | [P05 evidence](../testing/p05-completion.md); [catalogue contract](../architecture/local-catalogue.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| MEN-06 | P07.1 | P07.1, P10.3, P16.2 | AT-03, AT-08, AT-16 | Accepted names/portions/modifiers/price/tax/catalogue snapshots and historical preservation | Immutable actual saved-order snapshots survive master changes/restart; issued-invoice acceptance pending P11 | [P05 evidence](../testing/p05-completion.md); [catalogue contract](../architecture/local-catalogue.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| MEN-07 | P05.1 | P07.1, P10.3, P16.2 | AT-03, AT-08, AT-16 | Owner-only validated settings, effective dates, replay/conflict, immutable history and rendered states | P05.1 implemented/verified; P10 reads price basis, rounding, ties and operator discount limits from versioned settings; client values pending | [Settings contract](../architecture/restaurant-settings.md); [P05.1 evidence](../testing/p05-1-configuration-evidence.md); [P10 evidence](../testing/p10-completion.md); [calculation contract](../architecture/billing-calculation.md); [financial cases](../testing/financial-cases.md) |
| MEN-08 | P10.1 | P05.1, P07.1, P10.3, P16.2 | AT-03, AT-08, AT-16 | Pending/test/approved registration/tax configuration; exact financial engine and accountant examples later | P10 refuses pending configuration, labels TEST results and rejects any rate under unregistered billing; real accountant approval and live invoicing remain pending | [Settings tests](../../tests/settings.test.ts); [P05.1 evidence](../testing/p05-1-configuration-evidence.md); [P10 evidence](../testing/p10-completion.md); [calculation contract](../architecture/billing-calculation.md); [financial cases](../testing/financial-cases.md) |
| MEN-09 | P05.3 | P07.1, P10.3, P16.2 | AT-03, AT-08, AT-16 | Charge scope, stable-ID deduplication, immutable prices and provisional sums | P10 explicit item and order charges calculated as separate amounts with their own profiles and never discounted (proposal); client approval pending | [P05 evidence](../testing/p05-completion.md); [catalogue contract](../architecture/local-catalogue.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md); [P10 evidence](../testing/p10-completion.md); [calculation contract](../architecture/billing-calculation.md); [financial cases](../testing/financial-cases.md) |

## TBL

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| TBL-01 | P06.2 | P11.6, P12.5, P14.3 | AT-04, AT-11, AT-14 | Effective labels/capacities/zones/order, stable IDs/archive, persisted historical snapshots | Development configuration/history verified; client acceptance pending | [P06 evidence](../testing/p06-completion.md) |
| TBL-02 | P06.3 | P11.6, P12.5, P14.3 | AT-04, AT-11, AT-14 | Durable guest/staff sessions, actual indicators, explicit bill request, alternate clearance policy | Generic development verified; financial integration/client acceptance conditional | [P06 evidence](../testing/p06-completion.md) |
| TBL-03 | P06.4 | P11.6, P12.5, P14.3 | AT-04, AT-11, AT-14 | Atomic transfer/merge, immutable original links and current root resolution | Real P07 order links survive actual table merge with original session identity; issued-invoice acceptance pending P11/P12 | [P06 evidence](../testing/p06-completion.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| TBL-04 | P06.3 | P11.6, P12.5, P14.3 | AT-04, AT-11, AT-14 | Real two-device HTTP seating/merge, unique occupancy, optimistic stale conflicts and committed hints | Development concurrency verified; client-device acceptance pending | [P06 evidence](../testing/p06-completion.md) |
| TBL-05 | P06.5 | P11.6, P12.5, P14.3 | AT-04, AT-11, AT-14 | Real order work integration, guarded explicit release and retained obligations | Actual P07 unsent/unbilled orders block release; explicit cancellation retains departure/clearance; full kitchen/finance conditional P08/P11-P14. P12 release uses actual paid balances and still needs clearance | [P06 evidence](../testing/p06-completion.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md); [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |

## ORD

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| ORD-01 | P07.1 | P08.2, P11.6, P13.5, P14.3 | AT-04, AT-05, AT-06, AT-11, AT-17 | Unique TEST references/UUIDs, day/source/actor/time, actual dine-in links and parcel packaging | P07 generic development implemented/verified; client production configuration/acceptance pending | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| ORD-02 | P07.2 | P08.2, P11.6, P13.5, P14.3 | AT-04, AT-05, AT-06, AT-11, AT-17 | Category/search/portions/extras/notes, nonnegative quantity, cancellation and configurable maximum | P07 generic POS development implemented/verified; final client bounds pending | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| ORD-03 | P07.2 | P08.2, P11.6, P13.5, P14.3 | AT-04, AT-05, AT-06, AT-11, AT-17 | Optional name/phone/pickup/packing, phone validation and anonymous removal route | P07 anonymous takeaway and invalid-contact correction verified; final contact/retention rules pending | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| ORD-04 | P07.3 | P08.2, P11.6, P13.5, P14.3 | AT-04, AT-05, AT-06, AT-11, AT-17 | Authoritative held records, explicit unsaved/pending/saved states and navigation protection | P07 saved held/resumed state survives reload/restart without dispatch; client acceptance pending | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| ORD-05 | P07.4 | P08.2, P11.6, P13.5, P14.3 | AT-04, AT-05, AT-06, AT-11, AT-17 | Atomic commits, exact actor/key/intent replay, stale review, lost response and denied uncertain retry | P07 durable acknowledgement/replay/uncertain outcome and actual concurrency verified; final integrated/client acceptance pending | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| ORD-06 | P11.6 | P08.2, P11.6, P13.5, P14.3, P07.5 | AT-04, AT-05, AT-06, AT-11, AT-17 | Original KOT/invoice/payment/refund/adjustment identities retained; no editable outstanding value | P07 retained internal reference/quantity contract and unavailable finance UI verified with TEST simulations; actual records/outstanding derivation pending P08/P11-P14. P11 records issued invoice identities and balances in linked work; earlier invoices are retained unchanged. P12 records payment identities and balances in linked work | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md); [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md); [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| ORD-07 | P08.2 | P08.2, P11.6, P13.5, P14.3, P07.5 | AT-04, AT-05, AT-06, AT-11, AT-17 | Bound preview/fresh approval, remaining-sent-allocated guards and immutable cancellation history | P07 unsent reduction and P08 sent reduction/note amendment with fresh approval and prepared loss/waste reason verified; client policy Q26/DEC-05 pending | [P07 evidence](../testing/p07-completion.md); [P08 evidence](../testing/p08-completion.md); [kitchen/print contract](../architecture/kitchen-printing.md) |
| ORD-08 | P13.1 | P08.2, P11.6, P13.5, P14.3, P07.5 | AT-04, AT-05, AT-06, AT-11, AT-17 | Whole unsent cancellation, linked-work rejection and no approval bypass | P07 whole cancellation blocks linked kitchen/money and retains all records; actual financial disposition pending P13 | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| ORD-09 | P12.5 | P05.1, P08.2, P11.6, P13.5, P14.3, P07.5 | AT-04, AT-05, AT-06, AT-11, AT-17 | Save/hold never dispatches or settles; additions are separate accepted lines; actual finance later | P07 independent lifecycle boundary/internal TEST contracts verified; actual prepayment/later bill/immutable paid invoice pending P11/P12. P11 bills later additions on a new invoice; the first invoice is unchanged. P12 verifies prepayment, unchanged paid invoice and a separate later bill | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md); [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md); [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| ORD-10 | P12.5 | P05.1, P08.2, P11.6, P13.5, P14.3, P07.5 | AT-04, AT-05, AT-06, AT-11, AT-17 | Guard unresolved kitchen/allocated quantities/financial links without guessed balance or completion | P07 has no generic completion endpoint and blocks unresolved whole cancellation; actual fulfilment/allocation/settlement completion pending P08/P11-P14. P11 refuses cancellation or amendment below invoiced quantities and a charge with nothing left to bill. P12 lists completion blockers from actual balances; the completion action needs P15 | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md); [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md); [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |

## KIT

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| KIT-01 | P08.1 | P08.5, P15.6 | AT-05, AT-06, AT-07, AT-13 | Two-item then one-item batches, competing HTTP dispatch, same-key replay/double tap and mid-transaction rollback | P08 generic development implemented/verified with TEST simulator; client/hardware acceptance pending | [P08 evidence](../testing/p08-completion.md); [kitchen/print contract](../architecture/kitchen-printing.md) |
| KIT-02 | P08.4 | P08.5, P15.6 | AT-05, AT-06, AT-07, AT-13 | Permanent UUID plus day sequence/reference; English item/variant/quantity/note, table or takeaway, order, time and staff; no prices or contacts | P08 implemented/verified on saved output and kitchen API; actual printed legibility pending DEC-02/13 | [P08 evidence](../testing/p08-completion.md); [kitchen/print contract](../architecture/kitchen-printing.md) |
| KIT-03 | P08.1 | P08.5, P15.6 | AT-05, AT-06, AT-07, AT-13 | Unique per-day sequence, allocation rollback and number-preserving reprint | P08 unique sequence, rollback and reprint identity verified; client acceptance pending | [P08 evidence](../testing/p08-completion.md); [kitchen/print contract](../architecture/kitchen-printing.md) |
| KIT-04 | P08.2 | P08.5, P15.6 | AT-05, AT-06, AT-07, AT-13 | Linked amendment with original ticket, quantity/note, reason, time and actor; immutable acknowledgement | P08 amendment identity, fresh approval and acknowledgement verified; KDS addition/cancellation queue display and dismissal remain P15 | [P08 evidence](../testing/p08-completion.md); [kitchen/print contract](../architecture/kitchen-printing.md) |
| KIT-05 | P15.1 | P08.5, P15.6 | AT-05, AT-06, AT-07, AT-13 | Dispatch/amendment quantities and reconnect scenarios | Pending verification | Not yet recorded |
| KIT-06 | P15.2 | P08.5, P15.6 | AT-05, AT-06, AT-07, AT-13 | Dispatch/amendment quantities and reconnect scenarios | Pending verification | Not yet recorded |
| KIT-07 | P15.4 | P08.5, P15.6 | AT-05, AT-06, AT-07, AT-13 | Dispatch/amendment quantities and reconnect scenarios | Pending verification | Not yet recorded |
| KIT-08 | P15.3 | P08.5, P15.6 | AT-05, AT-06, AT-07, AT-13 | Dispatch/amendment quantities and reconnect scenarios | Pending verification | Not yet recorded |
| KIT-09 | P15.4 | P08.5, P15.6 | AT-05, AT-06, AT-07, AT-13 | One kitchen queue and configured kitchen printer role; selected paper/KDS mode tested at handover | P08 single queue and kitchen role route verified with simulator; selected operational mode test remains P15.4/P21 | [P08 evidence](../testing/p08-completion.md); [kitchen/print contract](../architecture/kitchen-printing.md) |

## BIL

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| BIL-01 | P11.1 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | Draft preview of remaining uninvoiced items, extras, discount, charges, tax, rounding and total; DRAFT BILL print without a number | P11 implemented and verified with TEST configuration: drafts store nothing or print as DRAFT/<order>/<n>, use no number, change no order and consume no approval. Wording Q36/DEC-13 and accountant approval pending | [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md) |
| BIL-02 | P11.2 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | Atomic issue of number, snapshot, allocations, links and audit; races, lost responses and idempotent replay | P11 verified: one transaction per issue; TEST series PREFIX/YEAR/NNNNNN within 16 characters; concurrent issue yields one invoice. Approved series Q32/DEC-04 pending | [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md) |
| BIL-03 | P11.2 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | India-time financial-year boundary, no reuse after refusal/restart, forward-only opening number | P11 verified with TEST April-start configuration (23:59 and 00:01 IST on 31 March/1 April). Restore sequence reconciliation pending P18.3; approved financial-year rule Q32 | [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md) |
| BIL-04 | P11.5 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | Database refuses update/delete of invoices and allocations; DUPLICATE reprint from the stored snapshot creates no sale | P11 verified: immutability triggers, duplicate after identity change keeps the original, reasoned audit. Correction documents pending P13 | [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md) |
| BIL-05 | P11.5 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | Receipt fields: identity, address, registration, number, date, destination, lines, discount, charges, tax breakup, total and amount due | P11 verified in 32-column TEST simulator output; payment details show "Payment not recorded" until P12. Actual printer output and wording pending DEC-02/13, Q30/Q36. P12 payments are shown on screen; receipts still state payment is not recorded on that copy (Q36) | [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md); [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| BIL-06 | P11.4 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | Business particulars required and format-checked; refused under unregistered billing | P11 verified with development rules (legal name, address, 15-character GSTIN format). Required particulars and transaction types Q33/DEC-04 pending | [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md) |
| BIL-07 | P10.3 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | Inclusive/exclusive components, explicit final rounding and exact arithmetic against hand-derived fixtures | P10 AB-CALC-1 verified with 26 TEST cases; profile-level discount/charge treatment and precision are development proposals pending DEC-04 | [P10 evidence](../testing/p10-completion.md); [calculation contract](../architecture/billing-calculation.md); [financial cases](../testing/financial-cases.md) |
| BIL-08 | P10.4 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | Fixed/percentage discounts with reason, eligible-amount bound and operator limits with fresh owner approval | P10 calculation bounds and approval binding verified; consumption inside an issued document is P11; final limits Q26/DEC-05 | [P10 evidence](../testing/p10-completion.md); [calculation contract](../architecture/billing-calculation.md); [financial cases](../testing/financial-cases.md) |
| BIL-09 | P10.4 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | Largest-remainder whole-bill allocation reconciling lines, tax bases and totals; inclusive prices never re-taxed | P10 verified for bills, splits and credits with TEST profiles; accountant approval pending | [P10 evidence](../testing/p10-completion.md); [calculation contract](../architecture/billing-calculation.md); [financial cases](../testing/financial-cases.md) |
| BIL-10 | P10.1 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | SRS hypothetical case F01 plus inclusive and rounding cases | P10 F01 gives 180.00 taxable, 9.00 tax and 189.00 payable as stated; real profiles and accountant cases pending DEC-04 | [P10 evidence](../testing/p10-completion.md); [calculation contract](../architecture/billing-calculation.md); [financial cases](../testing/financial-cases.md) |
| BIL-11 | P11.3 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | Item-quantity split placing every quantity once; one invoice per bill in one transaction; conserved totals | P10 arithmetic plus P11 issue verified: invalid plans refused, split invoices equal the previewed bills and sum to the whole bill. Accountant approval pending | [P10 evidence](../testing/p10-completion.md); [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md) |
| BIL-12 | P12.4 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | Equal shares to the paisa; issued invoices never split by rewriting | P10 equal-share arithmetic verified; P11 splits only before issue and invoices are immutable. Payment allocation is P12.4. P12 equal-share payment allocation verified | [P10 evidence](../testing/p10-completion.md); [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md); [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| BIL-13 | P13.1 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | Accountant-approved exact values, sequence races and snapshot tests | Pending verification | Not yet recorded |
| BIL-14 | P13.2 | P10.5, P13.2, P18.3 | AT-08, AT-09, AT-11, AT-12, AT-18 | Cumulative partial-credit arithmetic bounded by remaining quantity | P10 credit arithmetic verified (F13, F28); credit documents, value credits and posting periods are P13.2 | [P10 evidence](../testing/p10-completion.md); [calculation contract](../architecture/billing-calculation.md); [financial cases](../testing/financial-cases.md) |

## PAY

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| PAY-01 | P12.1 | P13.5, P14.5, P17.6 | AT-09, AT-10, AT-11, AT-12, AT-15 | Cash and manual UPI records only; no card records | P12 verified with TEST data. DEC-06 selected no card terminal | [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| PAY-02 | P12.2 | P13.5, P14.5, P17.6 | AT-09, AT-10, AT-11, AT-12, AT-15 | Tender, change, explicit receipt; only the applied amount collected; drawer-only opening approved and logged | P12 verified; drawer is a TEST simulation pending DEC-02 | [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| PAY-03 | P12.3 | P13.5, P14.5, P17.6 | AT-09, AT-10, AT-11, AT-12, AT-15 | Pending until verified; reference, confirmer, time and channel stored; reused reference reviewed | P12 verified; verifier policy pending Q11/Q34 | [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| PAY-04 | P12.3 | P13.5, P14.5, P17.6 | AT-09, AT-10, AT-11, AT-12, AT-15 | Unverified UPI leaves the balance outstanding; wording claims no offline payment service | P12 verified | [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| PAY-05 | P12.4 | P13.5, P14.5, P17.6 | AT-09, AT-10, AT-11, AT-12, AT-15 | Mixed allocations, exact limit, repeats, races and lost responses | P12 verified, including two simultaneous HTTP settlements | [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| PAY-06 | P12.5 | P13.5, P14.5, P17.6 | AT-09, AT-10, AT-11, AT-12, AT-15 | Linked reversal and replacement with reason and fresh approval; originals immutable | P12 verified; approval policy pending DEC-05 | [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| PAY-07 | P13.4 | P13.5, P14.5, P17.6 | AT-09, AT-10, AT-11, AT-12, AT-15 | Exact allocations, pending/confirmed evidence and duplicate/race tests | Pending verification | Not yet recorded |
| PAY-08 | P17.1 | P13.5, P14.5, P17.6 | AT-09, AT-10, AT-11, AT-12, AT-15 | Invoiced, confirmed and pending amounts shown apart; no automatic reconciliation claimed | P12 development part verified; refunds P13 and reports P17 pending | [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| PAY-09 | P12.6 | P13.5, P14.5, P17.6 | AT-09, AT-10, AT-11, AT-12, AT-15 | Unverified UPI, reused references and statement differences with history | P12 records and list verified; the close report is P14 | [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |

## DAY

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| DAY-01 | P06.1 | P09.2, P14.5 | AT-14, AT-18 | Explicit opening, exact float, two-device race, replay/restart, permissions; close/backup later | Development opening verified; client acceptance pending | [P06.1 evidence](../testing/p06-1-business-day-evidence.md) |
| DAY-02 | P06.1 | P09.2, P14.5 | AT-14, AT-18 | Midnight/cutoff retain opening date/state, immutable reminder policy; integrated trading later | Development midnight/reminder verified; client acceptance pending | [P06.1 evidence](../testing/p06-1-business-day-evidence.md) |
| DAY-03 | P14.1 | P09.2, P14.5 | AT-14, AT-18 | Cross-midnight cash arithmetic, close blockers and backup failure | Pending verification | Not yet recorded |
| DAY-04 | P14.2 | P09.2, P14.5 | AT-14, AT-18 | Cross-midnight cash arithmetic, close blockers and backup failure | Pending verification | Not yet recorded |
| DAY-05 | P14.3 | P09.2, P14.5 | AT-14, AT-18 | Cross-midnight cash arithmetic, close blockers and backup failure | Pending verification | Not yet recorded |
| DAY-06 | P14.4 | P09.2, P14.5 | AT-14, AT-18 | Cross-midnight cash arithmetic, close blockers and backup failure | P09 provides the durable backup-intent interface a close will use, with failure kept visible; close itself pending P14.4 | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |

## REP

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| REP-01 | P17.2 | P17.6, P19.4 | AT-15, AT-20, AT-21 | Record-to-screen/CSV/PDF reconciliation and access tests | Pending verification | Not yet recorded |
| REP-02 | P17.3 | P17.6, P19.4 | AT-15, AT-20, AT-21 | Record-to-screen/CSV/PDF reconciliation and access tests | Pending verification | Not yet recorded |
| REP-03 | P17.4 | P17.6, P19.4 | AT-15, AT-20, AT-21 | Record-to-screen/CSV/PDF reconciliation and access tests | Pending verification | Not yet recorded |
| REP-04 | P17.5 | P17.6, P19.4 | AT-15, AT-20, AT-21 | Record-to-screen/CSV/PDF reconciliation and access tests | Pending verification | Not yet recorded |
| REP-05 | P17.5 | P17.6, P19.4 | AT-15, AT-20, AT-21 | Record-to-screen/CSV/PDF reconciliation and access tests | Pending verification | Not yet recorded |
| REP-06 | P17.5 | P17.6, P19.4 | AT-15, AT-20, AT-21 | Record-to-screen/CSV/PDF reconciliation and access tests | Pending verification | Not yet recorded |
| REP-07 | P17.4 | P17.6, P19.4 | AT-15, AT-20, AT-21 | Record-to-screen/CSV/PDF reconciliation and access tests | Pending verification | Not yet recorded |

## PRN

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| PRN-01 | P08.4 | P11.5, P15.6 | AT-05, AT-13, AT-18 | English labels, printable-character validation before dispatch commit or invoice issue and 32/42/48-column wrapping | P08 kitchen and P11 bill output verified with the simulator; every invoice is rendered inside the issue transaction. Actual encoding pending DEC-02/13 | [P08 evidence](../testing/p08-completion.md); [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md) |
| PRN-02 | P15.5 | P11.5, P15.6 | AT-05, AT-13, AT-18 | Separate role references/copies, route checks and TEST prints; reviewed redirect warning | P08 generic role configuration, TEST prints and redirect warning verified; actual tested-printer redirect remains P15.5 | [P08 evidence](../testing/p08-completion.md); [kitchen/print contract](../architecture/kitchen-printing.md) |
| PRN-03 | P08.3 | P11.5, P15.6 | AT-05, AT-13, AT-18 | Durable pending/sending/adapter-accepted/failed/uncertain/manually-resolved revisions; paper status unknown | P08 implemented/verified with simulator, restart and late-callback cases; hardware confirmation capability pending | [P08 evidence](../testing/p08-completion.md); [kitchen/print contract](../architecture/kitchen-printing.md) |
| PRN-04 | P15.6 | P11.5, P15.6 | AT-05, AT-13, AT-18 | Three bounded definite pre-send retries; possible-send timeout/restart becomes uncertain without blind retry | P08 generic policy verified with simulator; load and actual-device recovery remain P15.6 | [P08 evidence](../testing/p08-completion.md); [kitchen/print contract](../architecture/kitchen-printing.md) |
| PRN-05 | P08.5 | P11.5, P15.6 | AT-05, AT-13, AT-18 | Duplicate reprint keeps document/number, marks DUPLICATE and records actor/reason/time; underlying order or invoice viewable | P08 kitchen documents and P11 invoice duplicates verified (Bills and owner print recovery). Actual-device output pending | [P08 evidence](../testing/p08-completion.md); [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md) |
| PRN-06 | P15.5 | P11.5, P15.6 | AT-05, AT-13, AT-18 | Visible failed/uncertain alerts, safe check instructions and physical status unknown | P08 generic alerts/instructions and unknown status verified; device disconnection/paper-out detection remains P15.5 with actual equipment | [P08 evidence](../testing/p08-completion.md); [kitchen/print contract](../architecture/kitchen-printing.md) |
| PRN-07 | P15.5 | P11.5, P15.6 | AT-05, AT-13, AT-18 | Simulated failure boundaries plus actual-device output checks | Pending verification | Not yet recorded |

## SYN

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| SYN-01 | P16.1 | P05.4, P19.5 | AT-03, AT-16 | Malformed import, competing edits and disconnected replay tests | P05 complete local import validation/record errors verified; actual Sanity adapter/source approval pending P16 | [P05 evidence](../testing/p05-completion.md); [catalogue contract](../architecture/local-catalogue.md) |
| SYN-02 | P16.2 | P05.4, P19.5 | AT-03, AT-16 | Malformed import, competing edits and disconnected replay tests | Pending verification | Not yet recorded |
| SYN-03 | P16.3 | P05.4, P19.5 | AT-03, AT-16 | Malformed import, competing edits and disconnected replay tests | Pending verification | Not yet recorded |
| SYN-04 | P16.3 | P05.4, P19.5 | AT-03, AT-16 | Malformed import, competing edits and disconnected replay tests | Pending verification | Not yet recorded |
| SYN-05 | P16.4 | P05.4, P19.5 | AT-03, AT-16 | Malformed import, competing edits and disconnected replay tests | P05 bound owner-approved local overrides, master differences, expiry/removal and audit verified; live source/website handoff pending P16 | [P05 evidence](../testing/p05-completion.md); [catalogue contract](../architecture/local-catalogue.md) |
| SYN-06 | P16.2 | P05.4, P19.5 | AT-03, AT-16 | Malformed import, competing edits and disconnected replay tests | P05 archive/stable-ID retention and malformed/incomplete atomic-import preservation verified; live sync pending P16 | [P05 evidence](../testing/p05-completion.md); [catalogue contract](../architecture/local-catalogue.md) |
| SYN-07 | P16.1 | P05.4, P19.5 | AT-03, AT-16 | Malformed import, competing edits and disconnected replay tests | Pending verification | Not yet recorded |
| SYN-08 | P16.5 | P05.4, P19.5 | AT-03, AT-16 | Malformed import, competing edits and disconnected replay tests | Pending verification | Not yet recorded |

## DAT

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| DAT-01 | P02.3 | P02.3, P19.2, P18.6, P07.1 | AT-04, AT-08, AT-09, AT-17, AT-18, AT-21 | UUID versus TEST reference, session/order FKs and retained identity through merge/migration | P03-P07 IDs/FKs/order indexes and immutable references verified; financial integrity/full workload acceptance pending later producers/P19. P11 adds invoice IDs distinct from numbers, with links to order, day, document and allocations | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md); [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md) |
| DAT-02 | P03.4 | P02.3, P19.2, P18.6, P07.4 | AT-04, AT-08, AT-09, AT-17, AT-18, AT-21 | Failure before/after actual session link leaves no partial order or consumed sequence; real race tests | P03-P07 transactional writes verified; P10 preview is read-only and approval consumption runs inside the caller transaction; financial document transactions pending P11-P13. P11 issue commits approval, numbers, documents, allocations, audit and linked work in one transaction. P12 payments commit with events, links, approval and audit in one transaction | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md); [P10 evidence](../testing/p10-completion.md); [calculation contract](../architecture/billing-calculation.md); [financial cases](../testing/financial-cases.md); [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md); [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| DAT-03 | P07.4 | P02.3, P19.2, P18.6 | AT-04, AT-08, AT-09, AT-17, AT-18, AT-21 | Two-device API/browser edit conflict, changed intent rejection and actor-scoped durable outcome | P07 actual shared-order conflicts and durable canonical replay/restart/uncertain recovery verified; final retention/integrated acceptance pending P18/P19 | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| DAT-04 | P03.4 | P02.3, P19.2, P18.6, P07.1 | AT-04, AT-08, AT-09, AT-17, AT-18, AT-21 | Atomic actor/reason/approval audit, normal mutation/deletion rejection and secret-safe results | P03-P07 append-only audit/accepted history and owner approval attribution verified; client OS controls/P19 acceptance pending | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| DAT-05 | P18.5 | P02.3, P19.2, P18.6, P07.1 | AT-04, AT-08, AT-09, AT-17, AT-18, AT-21 | Optional contact correction/removal; TEST history retained, final authorised retention later | P07 optional personal fields/anonymous sales and no browser storage/minimal-list leakage verified; retention/anonymisation/exports remain Q40/P18 | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| DAT-06 | P17.5 | P02.3, P19.2, P18.6 | AT-04, AT-08, AT-09, AT-17, AT-18, AT-21 | Transaction, FK, immutable-history and recovery invariant tests | P09 backups record release and schema version with a schema-history digest; restore refuses unknown/newer schemas; the runbook states a CSV is not a backup. Owner data export formats remain P17.5 | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| DAT-07 | P18.3 | P02.3, P05.1, P19.2, P18.6, P07.1 | AT-04, AT-08, AT-09, AT-17, AT-18, AT-21 | Immutable accepted records/master edits, additive migrations and reference preservation | Actual P07 accepted master snapshots and populated version-8 to 9/restart preservation verified; posted finance/restore/numbering pending P11/P18 | [P05 evidence](../testing/p05-completion.md); [catalogue contract](../architecture/local-catalogue.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |

## NFR

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| NFR-01 | P19.4 | P02.5, P21.5 | AT-20 | Measured workload and staff usability evidence | Pending verification | Not yet recorded |
| NFR-02 | P19.4 | P02.5, P21.5 | AT-20 | Measured workload and staff usability evidence | Pending verification | Not yet recorded |
| NFR-03 | P19.4 | P02.5, P21.5 | AT-20 | Measured workload and staff usability evidence | Pending verification | Not yet recorded |
| NFR-04 | P19.4 | P02.5, P21.5 | AT-20 | Measured workload and staff usability evidence | Pending verification | Not yet recorded |
| NFR-05 | P19.6 | P02.5, P21.5 | AT-20 | Measured workload and staff usability evidence | Pending verification | Not yet recorded |
| NFR-06 | P19.6 | P02.5, P21.5 | AT-20 | Measured workload and staff usability evidence | Pending verification | Not yet recorded |

## SEC

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| SEC-01 | P04.4 | P03.5, P18.5, P20.4 | AT-02, AT-20, AT-21, AT-22 | Threat/permission/input/session/log/dependency checks | P04 staff/session boundary verified; full release security pending | [HTTP boundary test](../../tests/auth-api.test.ts); [access boundary](../security/access-control.md) |
| SEC-02 | P19.3 | P03.5, P18.5, P20.4 | AT-02, AT-20, AT-21, AT-22 | Threat/permission/input/session/log/dependency checks | P04 credential/token subset verified; installation controls pending | [Access boundary](../security/access-control.md); [domain tests](../../tests/auth.test.ts) |
| SEC-03 | P18.1 | P03.5, P18.5, P20.4 | AT-02, AT-20, AT-21, AT-22 | Threat/permission/input/session/log/dependency checks | P04 credential/audit logging subset verified; P09 backups are owner-only at the server with no path exposure; export/retention controls pending | [Access boundary](../security/access-control.md); [domain tests](../../tests/auth.test.ts); [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| SEC-04 | P03.6 | P03.5, P18.5, P20.4 | AT-02, AT-20, AT-21, AT-22 | Health view states service, database, storage, printer, backup and sync as healthy, unavailable, unknown or not configured | P03 health view verified; P09 backup condition is derived from actual verified copies and is never healthy from a local copy alone; printer/sync remain not configured | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| SEC-05 | P19.3 | P03.5, P18.5, P20.4 | AT-02, AT-20, AT-21, AT-22 | Threat/permission/input/session/log/dependency checks | Pending verification | Not yet recorded |
| SEC-06 | P20.4 | P03.5, P18.5, P20.4 | AT-02, AT-20, AT-21, AT-22 | Threat/permission/input/session/log/dependency checks | Pending verification | Not yet recorded |
| SEC-07 | P19.1 | P03.5, P18.5, P20.4 | AT-02, AT-20, AT-21, AT-22 | Threat/permission/input/session/log/dependency checks | P04 permission/session tests added; integrated P19 suite pending | [Domain tests](../../tests/auth.test.ts); [HTTP boundary test](../../tests/auth-api.test.ts) |

## BKP

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| BKP-01 | P09.2 | P14.4, P18.6, P21.5 | AT-18, AT-19, AT-22 | Scheduled when due, manual owner action, close-trigger interface, live online-backup copy including writes during the copy | P09 hourly/manual implemented and verified; close trigger is an interface until P14.4; client equipment pending | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| BKP-02 | P09.1 | P14.4, P18.6, P21.5 | AT-18, AT-19, AT-22 | Manifest with time, release, schema, checksum and counts; read-back integrity and checksum before success; altered/truncated/incomplete output rejected | P09 implemented/verified; no separate secrets exist in this release; encryption decision Q38/DEC-08 pending | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| BKP-03 | P09.3 | P14.4, P18.6, P21.5 | AT-18, AT-19, AT-22 | Hour/day/month retention in restaurant time, newest always kept, no pruning after a failure; same-drive destination never reported as protection | P09 retention verified with labelled 24/30/12 proposal and owner-set policy; approved tiers and a real separate copy pending DEC-08 | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| BKP-04 | P09.3 | P14.4, P18.6, P21.5 | AT-18, AT-19, AT-22 | Checksum-verified separate copy, pending work while disconnected, lost copy detection, separate local and external recovery times | P09 verified with a same-drive TEST destination through the real service; actual external device pending DEC-08/P21 | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| BKP-05 | P18.6 | P14.4, P18.6, P21.5 | AT-18, AT-19, AT-22 | Recovery point reported from the newest surviving verified copy at each location; overdue and failure alerts | P09 status reports actual surviving copies; proposed 1-hour/2-hour targets not claimed; timed drill P18.6 | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| BKP-06 | P18.2 | P14.4, P18.6, P21.5 | AT-18, AT-19, AT-22 | Isolated restore: validated compatible backup, recovery timestamp shown, recorded restore event, never overwrites | P09 isolated restore verified; fresh authentication, maintenance mode, pre-restore snapshot and in-place restore remain P18.2 | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| BKP-07 | P18.3 | P14.4, P18.6, P21.5 | AT-18, AT-19, AT-22 | Integrity/checksum verification, isolated restore and external-drive failure | Pending verification | Not yet recorded |
| BKP-08 | P18.3 | P14.4, P18.6, P21.5 | AT-18, AT-19, AT-22 | Unfinished print requests marked uncertain on restore; no automatic claim; unfinished backup runs closed | P09 print replay suppression verified; sync queue and external-evidence reconciliation remain P16/P18.3 | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| BKP-09 | P18.6 | P14.4, P18.6, P21.5 | AT-18, AT-19, AT-22 | Isolated restore with count and content comparison, saved orders and tickets opened in a restored service | P09 development drill verified with TEST data; labelled test print from the restored copy, client-guided demonstration and actual equipment remain P18.6/P21 | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| BKP-10 | P18.4 | P14.4, P18.6, P21.5 | AT-18, AT-19, AT-22 | Integrity/checksum verification, isolated restore and external-drive failure | Pending verification | Not yet recorded |

## DEP

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| DEP-01 | P03.2 | P20.6, P21.5, P22.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Clean package/site install, restart, upgrade and independence rehearsal | Pending verification | Not yet recorded |
| DEP-02 | P20.1 | P20.6, P21.5, P22.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Clean package/site install, restart, upgrade and independence rehearsal | Pending verification | Not yet recorded |
| DEP-03 | P20.2 | P20.6, P21.5, P22.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Clean package/site install, restart, upgrade and independence rehearsal | Pending verification | Not yet recorded |
| DEP-04 | P20.1 | P20.6, P21.5, P22.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Clean package/site install, restart, upgrade and independence rehearsal | Pending verification | Not yet recorded |
| DEP-05 | P22.1 | P20.6, P21.5, P22.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Clean package/site install, restart, upgrade and independence rehearsal | Pending verification | Not yet recorded |
| DEP-06 | P22.4 | P20.6, P21.5, P22.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Clean package/site install, restart, upgrade and independence rehearsal | Pending verification | Not yet recorded |
| DEP-07 | P20.2 | P20.6, P21.5, P22.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Clean package/site install, restart, upgrade and independence rehearsal | Pending verification | Not yet recorded |
| DEP-08 | P20.4 | P20.6, P21.5, P22.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Clean package/site install, restart, upgrade and independence rehearsal | Pending verification | Not yet recorded |
| DEP-09 | P21.4 | P20.6, P21.5, P22.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Clean package/site install, restart, upgrade and independence rehearsal | Pending verification | Not yet recorded |
| DEP-10 | P22.4 | P20.6, P21.5, P22.5 | AT-01, AT-13, AT-16, AT-20, AT-22 | Clean package/site install, restart, upgrade and independence rehearsal | Pending verification | Not yet recorded |

## SUP

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| SUP-01 | P01.5 | P01.5, P22.5 | AT-22 | Recorded agreement/change/support/export review | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| SUP-02 | P23.1 | P01.5, P22.5 | AT-22 | Recorded agreement/change/support/export review | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| SUP-03 | P23.4 | P01.5, P22.5 | AT-22 | Recorded agreement/change/support/export review | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| SUP-04 | P23.5 | P01.5, P22.5 | AT-22 | Recorded agreement/change/support/export review | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |

## UAT

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| UAT-01 | P21.5 | P19.1, P22.2 | AT-01 through AT-22 | Actual-client test and explicit sign-off record | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| UAT-02 | P21.6 | P19.1, P22.2 | AT-01 through AT-22 | Actual-client test and explicit sign-off record | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |
| UAT-03 | P22.2 | P19.1, P22.2 | AT-01 through AT-22 | Actual-client test and explicit sign-off record | Pending verification | [P01 planning review](p01-readiness-review.md); implementation/client evidence pending |

## DEC

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| DEC-01 | P01.3 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Open or partial; see decisions | [Decision register](decisions.md) |
| DEC-02 | P01.3 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Open or partial; see decisions | [Decision register](decisions.md) |
| DEC-03 | P01.3 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Open or partial; see decisions | [Decision register](decisions.md) |
| DEC-04 | P01.4 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Open or partial; see decisions | [Decision register](decisions.md) |
| DEC-05 | P01.4 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Open or partial; see decisions | [Decision register](decisions.md) |
| DEC-06 | P01.4 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Project direction confirmed; see decisions | [Decision register](decisions.md) |
| DEC-07 | P01.4 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Open or partial; see decisions | [Decision register](decisions.md) |
| DEC-08 | P01.4 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Open or partial; see decisions | [Decision register](decisions.md) |
| DEC-09 | P01.2 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Project direction confirmed; see decisions | [Decision register](decisions.md) |
| DEC-10 | P01.4 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Open or partial; see decisions | [Decision register](decisions.md) |
| DEC-11 | P01.4 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Open or partial; see decisions | [Decision register](decisions.md) |
| DEC-12 | P01.5 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Open or partial; see decisions | [Decision register](decisions.md) |
| DEC-13 | P02.5 | P01.6 | Decision evidence at stated gate | Record answer, owner, date, evidence and outstanding scope | Open or partial; see decisions | [Decision register](decisions.md) |

## AT

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| AT-01 | P21.2 | undefined | AT-01 | Execute exact SRS scenario; record expected/actual result and client evidence | Pending verification | Not yet recorded |
| AT-02 | P04.5 | undefined | AT-02 | Execute exact SRS scenario; record expected/actual result and client evidence | Development backend and browser subset passed; later P19/client evidence pending | [P04 evidence](../testing/p04-development-evidence.md); [HTTP boundary test](../../tests/auth-api.test.ts) |
| AT-03 | P05.5 | P07.1, P16.2 | AT-03 | Exact synthetic menu/import/order scenario and historical accepted snapshots | P05/P07 development menu and actual saved-order snapshots/availability/portions/extras/master changes verified; live source/client acceptance pending | [P05 evidence](../testing/p05-completion.md); [catalogue contract](../architecture/local-catalogue.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| AT-04 | P07.4 | P06.3, P06.4, P11.6 | AT-04 | Actual competing HTTP/browser devices, immutable session/order links and explicit conflict review | P06 real seating/merge plus P07 two-device shared-order edit conflict and actual original links verified; issued-finance/client acceptance pending | [P06 evidence](../testing/p06-completion.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md) |
| AT-05 | P08.1 | undefined | AT-05 | Execute exact SRS scenario; record expected/actual result and client evidence | Development scenario verified with TEST simulator (two items, addition, original-request retry and competing dispatch); client execution pending P21 | [P08 evidence](../testing/p08-completion.md); [kitchen/print contract](../architecture/kitchen-printing.md) |
| AT-06 | P15.2 | undefined | AT-06 | Execute exact SRS scenario; record expected/actual result and client evidence | Pending verification | Not yet recorded |
| AT-07 | P15.3 | undefined | AT-07 | Execute exact SRS scenario; record expected/actual result and client evidence | Pending verification | Not yet recorded |
| AT-08 | P10.5 | undefined | AT-08 | Execute exact SRS scenario; record expected/actual result and client evidence | Development subset verified: exclusive/inclusive TEST profiles, fixed and percentage discounts, paid extras, charges and rounding match hand-derived figures to the paisa. Accountant-approved cases and invoice numbering pending DEC-04/P11; client execution P21. P11 adds TEST invoice numbering and receipts; accountant cases pending DEC-04 | [P10 evidence](../testing/p10-completion.md); [calculation contract](../architecture/billing-calculation.md); [financial cases](../testing/financial-cases.md); [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md) |
| AT-09 | P12.4 | undefined | AT-09 | Execute exact SRS scenario; record expected/actual result and client evidence | Development subset verified: item-quantity split arithmetic conserves quantities and paise. Draft split records and mixed-method settlement pending P11/P12; client execution P21. P11 issues item-quantity split invoices that equal the previewed bills; mixed-method settlement pending P12. P12 settles one invoice by several methods exactly; client execution P21 | [P10 evidence](../testing/p10-completion.md); [calculation contract](../architecture/billing-calculation.md); [financial cases](../testing/financial-cases.md); [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md); [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| AT-10 | P12.6 | undefined | AT-10 | Execute exact SRS scenario; record expected/actual result and client evidence | P12 development scenario verified: cash with change, unverified UPI, verified reference, repeat and reuse; client execution P21 | [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| AT-11 | P12.5 | P06.5, P07.5, P08.1 | AT-11 | No dispatch/payment-triggered release or editable paid invoice; actual financial scenario later | P07 actual unsent/unbilled dine-in guards and labelled TEST paid/sent reference contracts verified; actual prepayment/additional billing/kitchen/client acceptance pending P08/P11/P12. P11 invoice subset: later addition on a separate invoice, first unchanged, invoiced dine-in table stays unsettled; prepayment pending P12. P12 prepaid takeaway, later addition and prepaid dine-in verified in development; client execution P21 | [P06 evidence](../testing/p06-completion.md); [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md); [P11 evidence](../testing/p11-completion.md); [invoicing contract](../architecture/invoicing.md); [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| AT-12 | P13.5 | undefined | AT-12 | Execute exact SRS scenario; record expected/actual result and client evidence | Pending verification | Not yet recorded |
| AT-13 | P15.6 | undefined | AT-13 | Execute exact SRS scenario; record expected/actual result and client evidence | Pending verification | Not yet recorded |
| AT-14 | P14.5 | undefined | AT-14 | Execute exact SRS scenario; record expected/actual result and client evidence | Pending verification | Not yet recorded |
| AT-15 | P17.6 | undefined | AT-15 | Execute exact SRS scenario; record expected/actual result and client evidence | Pending verification | Not yet recorded |
| AT-16 | P16.5 | undefined | AT-16 | Execute exact SRS scenario; record expected/actual result and client evidence | Pending verification | Not yet recorded |
| AT-17 | P19.2 | undefined | AT-17 | Atomic rollback/reference/session/audit/result, reopen replay and unconfirmed browser acknowledgement | P07 real restart, failure around commit, exact lost-response recovery and duplicate prevention subset verified; full sent/financial crash/recovery acceptance pending P19. P12 interruption around payment commit and restart verified | [P07 evidence](../testing/p07-completion.md); [order contract](../architecture/orders.md); [P12 evidence](../testing/p12-completion.md); [payments contract](../architecture/payments.md) |
| AT-18 | P18.6 | undefined | AT-18 | Execute exact SRS scenario; record expected/actual result and client evidence | Development subset verified: validate, isolated restore, count/content comparison and no automatic printing. Sequence reconciliation and post-backup paper rehearsal pending P18; client execution pending P21 | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| AT-19 | P09.3 | undefined | AT-19 | Execute exact SRS scenario; record expected/actual result and client evidence | Development scenario verified through the real service with a same-drive TEST destination: disconnect, back up, reconnect, truthful separate times and alert; actual external device and client execution pending P21 | [P09 evidence](../testing/p09-completion.md); [backup/recovery contract](../architecture/backup-recovery.md) |
| AT-20 | P19.4 | undefined | AT-20 | Execute exact SRS scenario; record expected/actual result and client evidence | Pending verification | Not yet recorded |
| AT-21 | P19.3 | undefined | AT-21 | Execute exact SRS scenario; record expected/actual result and client evidence | P04 authentication/session API and browser subset passed; full P19/client evidence pending | [P04 evidence](../testing/p04-development-evidence.md); [access boundary](../security/access-control.md) |
| AT-22 | P22.5 | undefined | AT-22 | Execute exact SRS scenario; record expected/actual result and client evidence | Pending verification | Not yet recorded |

## OPT

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| OPT-01 | O01.1 | P23.4 | Option-specific tests before selection/release | Separate option specification and signed acceptance plan | Excluded - not selected | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| OPT-02 | O02.1 | P23.4 | Option-specific tests before selection/release | Separate option specification and signed acceptance plan | Excluded - not selected | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| OPT-03 | O03.1 | P23.4 | Option-specific tests before selection/release | Separate option specification and signed acceptance plan | Excluded - not selected | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| OPT-04 | O04.1 | P23.4 | Option-specific tests before selection/release | Separate option specification and signed acceptance plan | Excluded - not selected | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| OPT-05 | O05.1 | P23.4 | Option-specific tests before selection/release | Separate option specification and signed acceptance plan | Excluded - not selected | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| OPT-06 | O06.1 | P23.4 | Option-specific tests before selection/release | Separate option specification and signed acceptance plan | Excluded - not selected | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| OPT-07 | O07.1 | P23.4 | Option-specific tests before selection/release | Separate option specification and signed acceptance plan | Excluded - not selected | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| OPT-08 | O08.1 | P23.4 | Option-specific tests before selection/release | Separate option specification and signed acceptance plan | Excluded - not selected | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| OPT-09 | O09.1 | P23.4 | Option-specific tests before selection/release | Separate option specification and signed acceptance plan | Excluded - not selected | [P01.2 scope record](scope-baseline.md); implementation evidence pending |

## OPT-PAY

| ID | Primary subphase | Supporting subphases | Verification IDs | Verification method | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| OPT-PAY-01 | O01.2 | O01.4 | Option-specific provider/event tests | Provider sandbox signatures, deduplication and financial reconciliation | Excluded - not selected | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| OPT-PAY-02 | O01.3 | O01.4 | Option-specific provider/event tests | Provider sandbox signatures, deduplication and financial reconciliation | Excluded - not selected | [P01.2 scope record](scope-baseline.md); implementation evidence pending |
| OPT-PAY-03 | O01.3 | O01.4 | Option-specific provider/event tests | Provider sandbox signatures, deduplication and financial reconciliation | Excluded - not selected | [P01.2 scope record](scope-baseline.md); implementation evidence pending |

## P02 design evidence - 17 September 2026

[Deployment](../architecture/deployment-decisions.md) supports ENV/SEC/DEP; [lifecycles](../architecture/lifecycles.md) supports TBL/ORD/KIT/BIL/PAY/DAY/PRN/SYN/BKP; [records and transactions](../architecture/data-transactions.md) supports DAT/ORD/BIL/PAY; [API contracts](../architecture/api-contracts.md) supports ACC/SEC/NFR and operational families; [screens/print](../design/rms-screen-spec.md) supports NFR/PRN and staff workflows. [Test design](../testing/design-test-plan.md) supplies F01-F14 and T01-T14, linked to AT-01 through AT-22. These supplement each primary owner's future evidence; no matrix row is promoted to implemented, verified or accepted by documentation alone.

## P03.1 setup evidence - 17 September 2026

[Setup verification](../testing/p03-1-setup-verification.md) supplies fresh partial foundation evidence for ENV-01 through ENV-06 and DEP-01 through DEP-04: locked install, test/build, local development/compiled startup and isolated shutdown/reopen checks. Full requirement acceptance stays pending; this does not certify production deployment, concurrency load or hardware.

## P03 foundation evidence - 18 September 2026

[P03 completion report](../testing/p03-completion.md) supplies implemented/verified foundation evidence for ENV-01 through ENV-06, DAT-01 through DAT-04/DAT-06/DAT-07, ORD-09/10 helper contracts, SEC foundation safeguards, DEP-01 through DEP-04 build/configuration portions and NFR shell usability. Primary feature owners retain full requirement acceptance responsibility. Authentication, actual financial/domain transitions, restore, production packaging and hardware evidence remain pending. The report maps each P03 subphase to exact changes, tests, design sources and limitations; no entire cross-cutting SRS row is marked accepted from helper tests.

## Phase 7 verification update - 11 October 2026

P07.1-P07.5 development is implemented, verified and ready for user phase review. The [completion report](../testing/p07-completion.md) records 76 backend tests, build/manifest, 82 distinct browser scenarios and 25 actual rendered PNGs. No row is promoted to client acceptance. Full ORD-06/08-10 and AT-05/11 remain conditional on actual P08/P10-P14 kitchen/financial producers; M1 also requires P08/P09 and verified recovery. Next eligible after phase review: P08.1 only.

## Phase 8 verification update - 11 October 2026

P08.1-P08.5 development is implemented, verified and ready for user phase review. The [completion report](../testing/p08-completion.md) records 85 backend tests, build/manifest, 92 browser scenarios and 18 actual rendered PNGs. KIT-01 through KIT-04, ORD-07, PRN-01/03/05 and the AT-05 development scenario are verified against the labelled TEST simulator only; no row is promoted to client or hardware acceptance. KIT-05 through KIT-08, partial readiness/AT-06, AT-07 and comprehensive device recovery/AT-13 remain P15. Actual printer model, encoding, cut and drawer checks remain DEC-02/13 obligations. M1 also requires P09 and verified recovery. Next eligible after phase review: P09.1 only.

## Phase 9 verification update - 11 October 2026

P09.1-P09.5 development is implemented, verified and ready for user phase review. The [completion report](../testing/p09-completion.md) records 109 backend tests, build/manifest, 102 browser scenarios and actual rendered PNGs, and the [M1 review record](../testing/m1-review.md) lists what M1 does and does not yet show. BKP-01 through BKP-04 are verified for generic development; BKP-05/06/08/09, DAT-06, SEC-03/04, DAY-06, AT-18 and AT-19 are verified only for the stated subsets. No row is promoted to client acceptance. BKP-07, BKP-10, in-place restore and the timed full drill remain P18. DEC-08 and Q37-Q39 remain open. Next eligible after phase review: P10.1 only.

## Phase 10 verification update - 25 October 2026

P10.1-P10.5 development is implemented, verified and ready for user phase review. The [completion report](../testing/p10-completion.md) records 150 backend tests, build/manifest, 102 browser scenarios (no screen changed) and 26 of 26 hand-derived fixture cases in the [calculation report](../testing/evidence/p10/calculation-report.md). MEN-04/07-09, BIL-07-12/14, DAT-02, AT-08 and AT-09 are verified only for the stated development subsets with TEST profiles. No row is promoted to accountant or client acceptance. DEC-04, DEC-05 and Q26/Q31-Q33 remain open. Next eligible after phase review: P11.1 only.
