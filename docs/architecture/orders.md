# P07 — Durable order entry

10 October 2026. Development implementation for ORD-01–10 order-entry subsets, MEN-04–06 and DAT-01–04/07. Whole Phase 7 is authorised after reviewed checkpoint `5df0515`. All current order writes are TEST only; production writes reject. Actual dispatch, invoice/payment/refund and completion acceptance remains P08/P11–P14.

## Identity and accepted data

Additive migration 9 introduces immutable order headers and accepted-line snapshots, append-only order/dependency revisions and committed event cursors. Existing SQL migrations 1–8 and their records remain unchanged. Real version-8 staff/settings/catalogue/day/session/audit/replay data survives migration. No operational database is reset.

The server allocates UUID order/line IDs and a unique human reference `TEST-ORD-<trading date>-<day opening version>-<day sequence>`. Sequence assignment and insertion share the command transaction; failure consumes no committed reference. These are order references, not invoice numbers or approved live numbering.

Headers retain day, original session, dine-in/takeaway kind, counter/manual-WhatsApp source/reference, opening actor/name and UTC time. Kind/source/session identity cannot be changed through an edit. Every line snapshots English item/portion/modifier/charge names, source IDs/revision, catalogue/settings versions, exact unit/master/override prices, tax-profile identity/components and the financial-profile proposal. Later master changes cannot rewrite an accepted header or snapshot.

Remaining quantity and current preparation note live in immutable order revisions. Accepted original quantity remains in the snapshot; sent and invoice-allocated quantities come only from the internal dependency contract. Additional quantity is a newly reviewed/validated line, with a client intent UUID and a server line UUID. Reduction of accepted quantity is cancellation, never deletion or a silent decrement. Sent notes/quantities require P08 amendments. Existing accepted prices/choices cannot be edited through a generic patch.

## Prices, charges and validation

`snapshotSelection` runs inside the order transaction, not merely in a prior browser review. Current availability, portion, required/optional modifier bounds, English notes, tax mapping, catalogue/settings versions and expected current unit price are revalidated. Browser expectations detect change; they do not provide authoritative prices or tax values. Strict schemas reject extra total, actor, sent, settlement or allocation fields.

Item charges apply per accepted item quantity. Explicit order charges are snapshotted once per stable charge ID on that order, independently of line quantities. An accepted charge cannot silently change when the catalogue price changes. Additional explicitly selected order charges use the current validated source; repeated IDs reject.

The running value is a **provisional menu-price sum**, calculated with integer paise/checked BigInt multiplication and addition. It does not calculate final tax, discounts, rounding, issuance, collections or an outstanding balance. Historical inclusive/exclusive price-basis proposals remain snapshotted; no GST rate or accountant approval is inferred. The UI offers no editable outstanding amount, and bill/payment controls remain unavailable.

Optional `orders.maxLineQuantity` is owner-configurable 1–999; omission preserves old JSON and uses the labelled 99 development bound. Lowering it affects new acceptance without rewriting old quantities. Technical limits are 100 accepted lines and 100 order charges per order, 64KB per line snapshot, 1MB assembled order and the existing bounded HTTP body. Validate these against final menu/volume in Q29/DEC-03/10; no production scale sign-off is claimed.

Optional customer name/phone, pickup minutes, order note, packing note and parcel choice do not require personal information for counter sales. Supplied phone accepts 7–15 digits with optional leading +; invalid supplied data can be corrected or removed using the anonymous-customer action. Printable-English text and pickup range 1–1440 are adjustable development constraints for final Q07/29/40/DEC-11/13 review. Source WhatsApp means staff manually accepted a request; this code sends no messages and confirms no external acceptance.

## Durable commands and session integration

All mutations use the existing worker, `BEGIN IMMEDIATE`, actor/UUID canonical intent hash and durable replay result. Authentication/current write permission is rechecked even for replay. Same key/intent returns the original result after restart; different intent conflicts. Domain lines/revision/reference, approval consumption, audit, order event and actual session link/work snapshot commit or roll back together. Printing and external IO are absent from the save transaction.

Dine-in creation requires a current open seated party on the active day and its exact root/version. Original session references remain immutable through table transfer/merge; reads resolve the current surviving root. Every accepted dine-in order is linked inside its creation transaction. Order edits refresh authoritative session work in that same transaction, invalidating stale table previews. Unsent food and unissued quantities keep release blocked. Cancelling an unsent order does not free the table: explicit departure/clearance still applies. A released party can have existing unsent work cancelled for resolution, but cannot receive ordinary new edits/additions.

Open/held/cancelled are order-entry states, independent of kitchen/finance. Save/hold/resume never dispatches food, creates a KOT or settles money. A saved held record can be selected/resumed after browser refresh or service restart. Saved preparation-note edits retain original notes/history; whole cancellation retains all headers/snapshots and resolves only permissible remaining unsent/unallocated quantities.

## Cancellation and linked work

Optional `limits.orderWriter` is pending/owner/operator; missing/pending is owner-only. Optional `limits.unsentCancellationApproval` is pending/owner/none; missing/pending requires fresh owner approval, including owner-initiated cancellation. `none` is an explicitly configured proposal allowing staff confirmation/reason, not an approved default. Policy inputs/history are in owner Settings; old payload omissions and request fingerprints remain unchanged.

Cancellation first returns a server preview with line names/quantities, provisional reduction, blockers and a bound approval intent. Confirmation recomputes it inside the transaction. The digest covers exact line identities/quantities, reason, expected versions, policy, dependency revision and immutable snapshots. An approval binds requester, action, order ID plus digest, next revision, exact reason and provisional paise; one line's grant cannot cancel a different equal-priced line. Grant, changes, audit and replay result are atomic, and credentials/tokens never enter stored order/history/result/audit data.

Line cancellation cannot reduce below sent or allocated quantities. Whole cancellation additionally rejects any retained KOT/invoice/payment/refund/adjustment link, unresolved kitchen, pending collection, refund or allocated order charge. Fresh approval cannot bypass these missing correction workflows. Whole completion is unavailable until actual fulfilment/allocation/settlement producers exist; no generic `complete` endpoint accepts guessed amounts.

`recordOrderDependenciesInTransaction` is internal only. Future P08/P11/P12/P13 commands must derive facts from actual kitchen/ledger records within their own authorised atomic transaction, never from browser counts/amounts. The contract checks versions, accepted bounds, unique references, retained KOT/payment/refund/adjustment identities and retained invoice IDs/numbers. Sent/allocated quantities cannot be reset through this generic initial boundary; later amendments/corrections need explicit audited extensions. Unknown verification and production simulations reject. Current TEST simulation references are visibly labelled and are not real KOTs, invoices or payments.

## API, histories and reconnect

- `GET /api/v1/orders?filter=active|held|history&beforeOrdinal=…` — up to 50 minimal records; excludes contacts.
- `GET /api/v1/orders/:id?beforeVersion=…` — record, current root, internal dependencies and 20 historical revisions with actor/reason, prior quantities/notes and approval attribution.
- `GET /api/v1/orders/operations/:key` — only the current actor's original durable order result, or null. Null means not found at that read, not a definite failed-save claim.
- `POST /api/v1/orders/{create,save,hold,resume,cancel-lines,cancel}` — strict `{payload,approvalToken}` envelope, UUID key, CSRF/origin and effective writer checks.
- `POST /api/v1/orders/cancel-preview` — protected preview of a cancellation, without mutation.

Owner/operator reads require `orders.manage`, trusted read origin, unlocked active identity and no-store responses, without extending idle time. Kitchen is denied. Writes additionally enforce current writer policy and production activation. Background staff hints contain only a committed cursor and are reauthorised before delivery; failure/replay emits no new hint. Poll/refetch and version checks remain authoritative.

The POS retains unsaved edits across section navigation after a warning. Conflicts display attempted additions/notes and a fresh current record, then require explicit reload/review; no monetary auto-merge occurs. An uncertain response freezes the submitted intent/key for identical retry or actor-scoped result lookup. A subsequent denied retry cannot prove the original save failed: it keeps the original request unconfirmed until an acknowledgement/outcome confirms it. An in-tab, actor-scoped memory cache retains the exact pending request and draft through lock/unlock; another staff account does not receive it. Saved active IDs are reauthorised/refetched after unlock. No contacts or approval secrets are written to browser storage. A full reload/closure can discard unsaved in-memory work after its warning; accepted orders/results remain durable and discoverable in saved records. Durable server replay results are not pruned in P07; any later retention policy must preserve the documented retry/restart window and be verified in P18/P19.

## Design and acceptance

Use design-system README labels; RMS handoff POS/global/dialog/quantity/feedback/accessibility; visual-spec typography/spacing/geometry/motion; components-and-interactions forms/ordering/adaptation; audit-and-differences; brand/RMS/Tailwind/JSON tokens and `qa/1440-pos.png`, `768-pos.png`, `390-pos.png`. The `.ab-rms` palette/fonts, 208px/64px shell, 400-weight title/16px panels, 360px desktop/320px intermediate summary, ≥44px controls and reduced motion remain. Items and history scroll independently of the total/save rail; tablet/mobile uses an explicit summary view and a persistent bottom summary action with clearance. No theme, supplied-asset change or design exception.

[Completion evidence](../testing/p07-completion.md) records actual 1366×768, 1024, 768, 390 and 683px renders, focus/modal return, linked validation, contrast, touch/reflow and honest operational states. P07.1–P07.5 development is ready for phase review. Full ORD-06/08–10 and AT-05/11 remain conditional on actual P08/P11–P14 producers; hardware/accountant/client acceptance, recovery, M1 and activation remain pending. Next eligible after review is P08.1, which is not implemented here.

P13 update (22 December 2026): whole-order cancellation uses actual kitchen, invoice, payment and refund records. The preview shows what is billed, sent and held, and refuses until each is settled; see [corrections](corrections.md).

P14 update (22 December 2026): an order can be changed on a later business day only when it was carried over by the last close, a credit note returned its items today, or its party is still seated. It keeps its original number and date. See [day close](business-day-close.md).
