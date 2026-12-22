# Phase 8 — Kitchen documents and print delivery

11 October 2026. Scope: P08.1–P08.5 after reviewed Phase 7 checkpoint `5a0260b`. KIT-01–04/09, ORD-07, PRN-01–06, DAT-02/03 and AT-05/06/13/17 development subsets. All commands remain TEST only and production writes reject. DEC-02/13 actual printer/character verification is deferred under AGENTS Section 1.5; no real hardware adapter has been selected or certified.

## Authoritative dispatch and amendments

Additive migration 10 preserves migrations 1–9. Immutable kitchen documents contain UUID identity, unique per-day sequence/reference, original ticket link, English item/portion/modifier/note snapshots, table/takeaway/order reference, UTC time and responsible staff ID. Prices, customer name/phone and manual-message contact references are omitted. TEST references are not invoice numbers. Sequence allocation, document, authoritative sent quantities, session work, durable print request, audit and replay result commit together. A print adapter never executes inside that transaction.

Dispatch requires an open saved order, active day, current settings/order/session-root versions, current writer permission and explicit confirmation. Held orders must be resumed. It includes only remaining unsent quantities; a repeated actor/key/intent returns the original KOT. A competing fresh dispatch sees a stale version or no unsent work. Later additions create another batch; reprints never change preparation quantities. Actual dine-in occupancy and unbilled obligations remain while unsent work becomes authoritative sent kitchen work.

Sent reductions/note changes create a new immutable linked amendment. Original ticket/items remain intact. The preview binds the exact original ticket, line, remaining sent quantity, new note, reason, current versions and provisional reduction. Fresh owner approval is required under pending/owner sent-cancellation policy, including owner-initiated changes. Reduction cannot exceed that original batch's remaining quantity or cross invoiced allocation. A declared prepared reduction additionally requires a waste/loss reason; no stock deduction or proven preparation state is invented. A note-only amendment says NOTE CHANGE and does not add food. Grant/document/quantity/queue/audit/result roll back together.

Important amendments remain visibly awaiting acknowledgement until an authorised kitchen/counter/owner action records an immutable acknowledgement. This is the P08 visibility boundary. Partial readiness, preparing/ready/served/collected state, timers, sound and complete reconnect queue belong to P15; AT-06 remains conditional on that actual fulfilment implementation. Whole-order financial disposition/completion still belongs to P11–P14.

`synchronizeKitchenOrderInTransaction` derives sent counts from actual immutable dispatch/amendment documents. It rejects unknown/simulated pre-existing kitchen coverage and retains every original link and financial fact. It is internal, not an endpoint accepting browser sent counts. P15 must extend derivation using its actual fulfilment records; the current unresolved count treats remaining sent food as unresolved.

## Durable print state and adapter boundary

Every immutable print request captures document ID, role/route, width/copies, TEST adapter outcome, original/duplicate output, requesting staff, time and reason. Append-only revisions record pending, sending, adapter-accepted, failed, uncertain and manually-resolved states, attempts and deadlines. The service claims a request transactionally before calling an adapter outside the worker/transaction. Separate claim/finish calls and attempt UUIDs reject late callbacks.

Only labelled simulator routes deliver now. Pending/unconfigured or device-pending-verification routes stay pending with an explicit warning. Production, maintenance and `RMS_PRINT_PAUSED=true` suppress automatic delivery. Set the pause flag when inspecting a restored installation; P09/P18 must verify their full restore procedure. Existing sending attempts become uncertain on service startup; paused startup still records that conservative recovery state, without sending.

The simulator proves adapter acceptance, definite disconnection before transmission and timeout after possible transmission. Definite pre-transmission failures retry at most three attempts with persisted one-second spacing. Uncertain attempts never auto-retry. Adapter timeout/throw is conservative uncertainty. Adapter acceptance always retains physical paper status **unknown**. The generic PrintAdapter interface supports a future selected hardware adapter; real drivers, device status, encoding, cut commands/drawer and client compatibility remain DEC-02/P15/P21 obligations, not completed simulator evidence.

Renderer widths are configurable 32/42/48 columns (omission preserves old settings JSON and uses the labelled 42-column proposal). Snapshot-based output wraps long English words/modifiers, uses supported ASCII and black-on-white hierarchy, prominent KOT AMENDMENT/NOTE CHANGE and TEST labels. It includes no prices/unnecessary contacts. Multiple configured copies mark copies after the first DUPLICATE. Physical font/80mm legibility must be verified on actual equipment.

## Permissioned recovery and role setup

Counter/kitchen roles have separate references, copies, route displays and explicit test-print actions; common width/simulator controls are owner settings proposals. Connection checks reload configuration and explicitly retain physical status unknown. They do not pretend to inspect a device.

Owner recovery previews the saved underlying document/history, current duplicate destination and any changed-route warning. Reprint checks both job and effective settings versions, requires reason/confirmation, supersedes the old request where necessary and creates a new DUPLICATE request for the same document/number. Original KOT, order, sent quantities and financial links remain. Pending/unconfigured requests can be explicitly redirected under the owner's reviewed current configuration; device-pending routes still cannot transmit. Sending requests must finish/become uncertain before recovery. Manual resolution records only the owner's reason and unknown physical outcome, never a fabricated printer success.

Owner/operator reads use unlocked `orders.manage`; kitchen staff use `kitchen.manage` and receive ticket snapshots/acknowledgement only, with no print routes/jobs, contacts or financial order access. Order changes recheck effective writer policy; print tests/recovery are owner-only. HTTP enforces no-store, trusted reads, CSRF/origin and strict schemas. Socket hints contain only committed cursors, with fresh permission before delivery. API/poll/refetch remains authoritative and background reads do not extend idle time.

## API and UI

- GET `/api/v1/kitchen?beforeOrdinal=&jobsBeforeOrdinal=`: 50 documents and 50 role-permitted jobs per page; history pagination retains earlier records.
- GET `/api/v1/kitchen/operations/:key`: current actor's original kitchen result or null; null is not proof an uncertain request failed.
- POST `/api/v1/kitchen/{dispatch,amend-preview,amend,acknowledge,reprint,resolve,test-print}`: strict payload/approval envelope. Mutations use the existing actor/UUID/canonical-intent replay boundary; previews do not mutate.

POS requires saved/clean/open unsent work and a dispatch review. Kitchen shows dispatch history, prominent amendment acknowledgement and print failures/uncertainty, raw saved English output and related saved order. Billing/payment stays unavailable. Exact uncertain requests survive lock in actor-scoped tab memory; retries and outcome lookups preserve original identity, including subsequent permission rejection. Unsaved reviews warn before navigation/lock; pending actions block staff switching. No contact/token storage in browser local/session storage.

Design sources: design-system README, RMS handoff POS/Kitchen/Settings/recovery/dialog/accessibility/printing, visual-spec identity/geometry/typography/motion, components adaptations, audit corrections, brand/RMS/Tailwind/JSON tokens and qa/1440-kitchen.png/settings/POS references. Existing panels, ticket cards, badges, forms and modal conventions are reused; no new theme or exception. [Completion evidence](../testing/p08-completion.md) records actual desktop/tablet/mobile checks and final gates. M1 remains pending P09 backup/recovery and review. Next eligible after P08 review: P09.1 only.

P13 update (22 December 2026): credit notes are stored as `credit-note` documents and use the counter print queue. An amendment of prepared items keeps its loss reason when the order is later cancelled. See [corrections](corrections.md).

P14 update (22 December 2026): a kitchen ticket is dated and numbered by the business day that is open when it is sent, also for an order carried over from an earlier day. Failed and uncertain prints are listed before closing. See [day close](business-day-close.md).
