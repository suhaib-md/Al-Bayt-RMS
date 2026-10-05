# P05 restaurant configuration and catalogue — development completion

Date: 3 October 2026; reviewed 5 October 2026. Status: **P05.1–P05.5 implemented, verified and reviewed for development progression.** The user requested review, a local commit and the next subphase. [Review findings and fresh verification](p05-review.md) are recorded separately. Client acceptance, M1, actual accountant/menu/permission configuration and production activation remain pending.

## Delivered subphases

| Subphase | Development deliverable |
| --- | --- |
| P05.1 | Immutable effective-dated restaurant settings, validated pending/test/approved profiles, fresh owner approval, durable saves/history and responsive Settings UI; [earlier evidence](p05-1-configuration-evidence.md) |
| P05.2 | Stable source/category/item/portion IDs, English fields, integer prices, active/archive state, pending/validated tax references and retained historical revisions |
| P05.3 | Required/optional modifier bounds, independent extra prices/taxes, printable 200-character notes and explicitly selected item/order charges |
| P05.4 | Full staged validation with record errors, atomic approved import, retained local authority, approved local overrides with expiry/removal and audit |
| P05.5 | Owner maintenance/import/history, operator search/category browse/portion review, permission-controlled availability and server snapshot handoff for P07 |

Contracts: [settings](../architecture/restaurant-settings.md), [local catalogue](../architecture/local-catalogue.md). Requirements: MEN-01–09; local portions of SYN-01/05/06 and DAT-07; AT-03 development subset. Full MEN-04 financial execution, MEN-06 saved-order integration, live Sanity and actual client acceptance remain later responsibilities.

## Verification environment and results

Developer Windows workspace, Node 24.18.0, pinned dependencies and Microsoft Edge via Playwright. In-memory/temporary TEST databases and independent fresh TRAINING browser installations use synthetic identities/menu/tax only. No production database, real credential, live Sanity, printer or sibling website was changed. Additive migration 6 preserves migration 5 records and legacy scaffold menu rows; no applied migration was rewritten or database reset.

| Check | Actual result |
| --- | --- |
| `npm run check:all` | 44/44 backend tests, both TypeScript checks, client/server build/release manifest and 30/30 browser scenarios pass; [verification summary](evidence/p05/verification-summary.json) |
| `npm run test:browser` | 21 existing access/settings scenarios and 9 catalogue scenarios pass on separate fixtures |
| `npm run test:browser:catalogue` | 9/9 focused cases pass; final full pass also covers the effective-settings conflict boundary |
| Static documentation/source checks | 14 Markdown files / 284 local links pass; all 208 traceability IDs retained; tracked and new source whitespace checks pass |

Backend [domain tests](../../tests/catalogue.test.ts) cover malformed/duplicate/missing/unknown fields, alternate modifier bounds, integer prices/charges, explicit selection and English-note boundaries, last-valid preservation, stable mapping/archive policy, approval/replay/version/CSRF/role failures, atomic rollback including grant/audit/result, availability races, local/source price separation, exact expiry with one audit observation, original snapshot preservation, changed tax references, production test rejection, database reopen and migration 5→6 preservation. [HTTP tests](../../tests/catalogue-api.test.ts) use the worker and real HTTP boundary, including two competing imports producing 201/409, safe field errors and locked/revoked replay checks.

## Rendered design evidence

Design sources and affected components are recorded in the catalogue/settings contracts. Actual application screenshots are retained in [evidence/p05](evidence/p05/), with synthetic data only. The supplied design QA remains a comparison reference, not current acceptance evidence.

- 1366×768 desktop target: 208px navigation/64px header retained; text-first menu cards, explicit selection panel, midnight amounts, cream/white panels, gold actions and Inter/Playfair typography compared with `design-system/qa/1440-menu.png` and specified POS card/selection conventions.
- 1024px, 768px and 390px layouts plus 683px reflow: drawer/one-column behaviour, wrapped labels, no horizontal page overflow, visible controls and all non-checkbox controls ≥44px. Checkbox label hit rows are ≥44px; checkbox inputs are 24px.
- Focused native fields/chips/buttons, visible error summary, English validation, masked approval, readable selected text/status/disabled colours, tested contrast ≥4.5:1 for sampled rendered normal text, and reduced-motion transitions.
- Empty, loading, no-match, pending tax, invalid import/price, archived/unavailable, pending save, saved, unconfirmed same-key retry, conflict, disconnected/service failure, override/master difference and revision history states.
- Desktop/mobile populated screenshots visually inspected against the reference: no clipped controls or whole-card opacity; source/local status distinction is explicit. No new design exception.

## Remaining acceptance obligations

Final client menu, source schema/mappings, approved tax profiles, staff availability/override permissions, note/quantity bounds and charges remain linked to Q22–Q26/Q29/Q31 and DEC-04/05/10/13. The TEST template intentionally has pending tax references until explicit profiles are selected. Device clock/time and actual catalogue import must be checked during setup.

Selection review creates no authoritative order. P07 must call server validation within its durable order transaction and persist immutable snapshots, assigning an order-scoped charge once to the order. P10 calculates final quantities/taxes/totals; P16 supplies live source polling/publication and conflict handling. The JSON interchange editor is an owner setup tool and requires the final source adapter/client handover review. Hardware, owner recovery, client UAT and go-live remain open.

Next eligible step: P06.1 business-day opening, explicitly authorised by the user's 5 October continuation request.
