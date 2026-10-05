# Local catalogue and selection contract — P05

3 October 2026. Implemented for pre-opening development; client catalogue, accountant configuration and production acceptance remain pending. No live Sanity connection or order entry is enabled.

## Data and ownership

Migration 6 adds immutable `catalogue_revisions` and append-only observed override-expiry records. Each revision stores the complete validated source catalogue, local availability map and local overrides in payload format 1, with version, actor, action and reason. Approval identity/binding is linked in append-only audit. Migration 1's scaffold menu/variant rows are preserved, including earlier TEST seed rows; they are not silently imported into the operational catalogue. Initial operational setup requires an explicit validated import. Existing settings, staff and audit data survive migration 5→6.

Categories, items, portions, modifier groups/options and charges have distinct globally unique stable IDs. Items also have unique source IDs. Names/descriptions/dietary text are printable English. Master prices, extras and charges use nonnegative integer paise up to 1,000,000,000. Portion selection is explicit even for a single portion. Bounds of 500 items, 30 portions/options, 20 groups, 100 categories/charges and 99 units per reviewed line are development safeguards linked to Q22/Q29, not approved restaurant limits.

Source-owned fields include category/name/description/dietary data, portions, prices, tax references, modifiers, charge definitions, active/archive status, source availability and source revision. Owner maintenance stages a complete revision before approval. Local availability and emergency override maps belong to RMS and survive source imports. A local decision takes precedence over source availability; an archived item, category or portion remains unavailable regardless of a local `true` value. No local write publishes over source prices or claims successful website publication.

Imports explicitly declare `complete: true`. Empty, malformed, duplicate, missing-field, unknown-tax and invalid-parent data are rejected. Every previously imported stable ID and parent/source binding must remain present; removal is represented by archive/inactive status. This deliberately conservative local interchange contract preserves history and prevents partial exports from silently replacing the menu. P16's authorised Sanity adapter must obtain a verified complete snapshot, merge retained archives and translate the agreed Sanity schema into this contract; a network response alone is not proof of completeness. No polling or outgoing queue is claimed in P05.

## Validation, tax and modifiers

Required groups have minimum ≥1; optional groups have minimum 0. Maximum cannot exceed active option count. Selection rejects inactive, duplicate, foreign and out-of-range options. Paid extras have independent exact prices and tax profiles; free options also use explicit tax treatment. Preparation notes are at most 200 printable ASCII characters and never change price. Unsupported characters/newlines produce an English validation error rather than replacement.

Charges carry explicit English labels, integer amounts, `item`/`order` scope, tax references and optional item applicability. No charge is selected automatically. An empty item-ID list means any item for an item charge; order charges have no item-ID list. The selection review includes only explicitly chosen charges and preserves their scope. **P07 must attach an order-scoped charge once to the order, not copy it to every line; item charges remain attached to their applicable lines.** P10 owns charge/quantity/tax calculation and final totals.

Null tax references can be staged as pending configuration. Non-null references must exist in the currently effective P05.1 settings. Selection review requires a validated effective financial profile and an explicit existing tax profile for the portion, each chosen option and each chosen charge. Test profiles work only in isolated development/test/training; production rejects test catalogue imports and selections with test/unapproved configuration. Changing/removing an effective tax profile disables affected new selections. Recording configured/approved fields does not verify an accountant or activate trading.

## Commands and HTTP

All routes require a live unlocked staff session. Owners can read/maintain/import/history; operators can browse/review. Kitchen accounts receive no catalogue prices or financial selection data. Owner availability is the conservative default when the effective permission policy is pending; operators may change it only when `limits.availabilityWriter` explicitly allows operators. This remains a DEC-05 development policy awaiting client review.

| Route | Contract |
| --- | --- |
| `GET /api/v1/catalogue` | Current version/content/local controls, server time, permissions, tax readiness and `publication: not-connected` |
| `GET /api/v1/catalogue/history?beforeVersion=N` | Owner-only descending metadata, 20 per page, next cursor |
| `POST /api/v1/catalogue/validate` | Owner-only staged full-catalogue report; per-field/record errors and warnings; no catalogue mutation |
| `POST /api/v1/catalogue/import` | Owner-approved atomic full revision; retains local controls |
| `POST /api/v1/catalogue/availability` | Allowed writer, active item, reason and expected revision |
| `POST /api/v1/catalogue/override` | Owner-approved price/expiry or explicit removal |
| `POST /api/v1/catalogue/preview` | Validated selection snapshot; no order, invoice or payment saved |

Reads are no-store and enforce trusted fetch. POSTs enforce origin and session CSRF. Import/availability/override writes require a UUID idempotency key and optimistic global catalogue version. Source validation, grant consumption, immutable revision, audit and durable result commit together through the existing synchronous command transaction. Changed intent conflicts; identical retry returns the original result after fresh access checks. Failed writes consume no grant or successful result. No printer/network action occurs in the transaction.

Import approval binds `catalogue.import`, entity `catalogue`, intended next version and reason. Override approval binds `catalogue.override`, variant ID, intended next version, exact new price where applicable and reason. Approval tokens/passwords never enter revision payloads, replay fingerprints/results or audit. Approval IDs, requester/approver identities and exact binding are retained.

Overrides have a mandatory future canonical UTC expiry. At `serverTime >= expiresAt`, server selection uses the current master price regardless of cleanup; a stale expected price conflicts. Removed overrides immediately revert to master. The first authenticated catalogue read/review observing an expired override records one immutable expiry event with scheduled expiry and original actor/approver. Its observation timestamp may be later than the deadline; expiry does not depend on that audit observation. Stored revisions retain the reason, deadline and former override. UI labels local origin, master difference and expiry in IST; entry uses explicitly labelled device-local time.

## P07 and P16 integration

`snapshotSelection` is an internal server function. P07 must invoke it **inside the authoritative order-write transaction**, after session/permission checks, immediately before persisting the line/order-scoped charges. It checks current revision, availability/archive state, explicit portion, current expected price, modifier bounds, quantity, notes, charges and effective tax. Socket/browser state is never authoritative.

The returned detached snapshot includes stable/source IDs, English item/portion/options/charge labels, exact base/master prices, optional local override provenance, quantity/note, catalogue/source/settings revisions, each tax component and only the required financial basis/rounding fields. The request also supplies the effective settings version shown when browsing; a changed effective configuration returns `CONFIGURATION_CHANGED` rather than silently applying different tax/basis rules. It omits accountant identity/evidence and restaurant contact configuration from staff preview data. P07 owns durable accepted orders and explicit amendments; P10 owns exact financial execution. Earlier snapshots never fetch mutable source labels/prices for historical display. Tests retain an earlier snapshot through price, availability, tax and archive changes.

P16 owns live Sanity credentials, complete-source adaptation, polling, publication queue/retries and visible competing-writer conflicts. Current local controls are preserved for that handoff. No sibling repository or live credential was used.

## Design and interaction

Sources: design-system README; RMS handoff sections 1–5 (Menu administration, POS browsing/portion/options, Settings, states/accessibility); visual identity/typography/spacing/motion; component form/button/panel/status/reuse rules; audit contrast/interaction corrections; brand/RMS/Tailwind/JSON tokens; visual reference RMS/control specimens and `qa/1440-menu.png`/`1440-pos.png`.

The existing `.ab-rms` shell, fonts, semantic colours, 44px controls, chips, panels, inline fields and persistent feedback are reused. Browse uses the specified text-first item cards and separate explicit selection panel; owner maintenance stages the complete file and provides labelled name/category/portion-price/tax/archive fields, with complete JSON editing for modifier/category/charge structure. A masked fresh approval follows successful validation. Lost-response writes freeze the submitted operation and retry the same body/key; reload warns before discarding unsaved/unconfirmed work. Drafts survive internal navigation. Disconnection disables writes while keeping the last loaded menu readable. This slice adds no new theme or material component pattern.

See [P05 completion evidence](../testing/p05-completion.md). Final English names/prices/groups/charges, stable Sanity mappings, permissions, quantity/note bounds and override policy remain Q22–Q26/Q29 and DEC-05/10/13 configuration obligations.
