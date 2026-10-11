# Phase 8 development evidence

11 October 2026. User scope: “finish phase 8 next” and “complete phase 8”, authorising P08.1–P08.5 after reviewed Phase 7 checkpoint `5a0260b`. Incremental KOT dispatch, approved linked amendments, durable print attempts, English TEST output and owner recovery are implemented. Real hardware verification remains DEC-02/13 and full partial-readiness/KDS acceptance remains P15. No client milestone, production activation or Phase 9 implementation is claimed.

| Gate | Actual result |
| --- | --- |
| Final `npm run check` | 85 backend/domain/HTTP tests pass; TypeScript/client/server build and manifest pass |
| Final build sizes | Initial JS 495.12KB / 143.53KB gzip; CSS 81.69KB / 17.37KB gzip; local lazy Kitchen 16.94KB and POS 42.65KB; no CDN dependency |
| Final full `npm run test:browser` | 92/92 scenarios pass across seven suites (21 core, 10 catalogue, 9 business day, 14 tables, 12 sessions, 16 orders, 10 kitchen); none skipped or flaky |
| Docs/mappings/whitespace/evidence | Local links, 208 mapped SRS IDs, 18 screenshot checksums and `git diff --check` pass; migrations 1–9 unchanged from HEAD |

Developer Windows, pinned Node 24.18.0/dependencies, Microsoft Edge and independent TEST/TRAINING fixtures. Installed operational data was not reset. Raw credentials/database/reports/traces/builds remain ignored. Eighteen safe actual PNGs and a [sanitized summary](evidence/p08/verification-summary.json) are retained from the final gate.

## Transaction and kitchen proof

- Actual competing HTTP dispatches yield one 201/one 409, one permanent KOT and one print request; only committed hints emit. Same actor/key/intent returns the original outcome, with another actor denied its result. Strict price/state injection, role, CSRF/origin, cursor and locked replay checks pass.
- Two accepted items followed by a later one-item addition produce only two intended batches. Held/stale/nothing-unsent dispatch rejects. Saved accepted prices/contacts are excluded from all kitchen/print snapshots. Actual dine-in occupancy and unbilled quantity remain while kitchen work is derived from dispatch documents.
- Failure after the ticket/order dependency update but before print request insertion rolls back sequence, ticket, quantity/dependencies, session work, audit and replay. Retry receives the first available reference, with no partial acknowledgement.
- Sent reduction/note-only changes retain the original KOT and create linked amendments. Remaining sent and invoice-allocation bounds reject invalid changes. Exact fresh approval, declared prepared loss/waste reason, immutable acknowledgement and attribution are retained. A failed amendment restores grant/quantity/history/queue/result; a changed note cannot reuse its preview/grant.
- Populated schema 9 survives additive schema 10 and restart, including actual orders/audit/replay. Earlier applied migration definitions are unchanged; normal updates/deletes of documents/requests/revisions/acknowledgements reject. Restarted sending work is uncertain and late callbacks cannot overwrite it.

## Delivery and recovery proof

- Only configured TEST simulators transmit. Unconfigured/device-pending, production/maintenance and paused delivery cannot claim hardware success.
- Definite pre-transmission failure retries at most three attempts with persisted spacing; ambiguous failure without explicit proof of no transmission becomes uncertain. Possible-send timeout/restart never blindly retries. Simulator acceptance retains physical paper status unknown.
- Authorised duplicate output uses the same underlying document/KOT reference and sent quantities, records owner/reason/time and marks DUPLICATE. Exact job/effective-settings versions reject stale recovery and changed routing; current destination/redirect warning is shown. Manual resolution preserves history and physical uncertainty.
- Both role configuration checks/test actions exist. Long words/modifiers and 999 quantities wrap at 32/42/48 columns; unsupported control characters reject before dispatch commit. No prices/unnecessary contacts appear. NOTE CHANGE, KOT AMENDMENT, TEST and DUPLICATE remain clear in raw saved output.

## Rendered design and operational states

Sources: design-system README, RMS handoff POS/Kitchen/Settings/recovery/dialog/accessibility/printing, visual-spec typography/spacing/geometry/motion, components adaptation rules, audit corrections, brand/RMS/Tailwind/JSON tokens and Kitchen/POS/Settings QA references. Existing semantic panels/cards/forms/badges/native modal are reused; no design exception or new assets/theme.

Actual 1366×768, 1024, 768, 390 and 683px renders cover ticket cards/print review and were inspected against `design-system/qa/1440-kitchen.png`. Keyboard focus/trap/Escape/return, ≥44px controls, sampled normal-text contrast ≥4.5:1, no horizontal overflow and reduced motion pass. Saved-only POS dispatch, exact lost-ack retry, prepared amendment approval/acknowledgement, uncertain saved-document/order review and duplicate recovery, operator/kitchen permissions, loading/failed/disconnected/reconnected states are demonstrated. No prepared/ready/served result or physical paper success is fabricated.

## Review, hardware conditions and next step

Earlier review corrected the keyboard test's pointer-versus-keyboard assumption, typed session-detail test arguments, explicit duplicate destination/version checks and fail-safe adapter classification.

Close-out render review on the final gate found and corrected five presentation defects, each now covered by a browser assertion or inspected render:

- Status badges stretched across the ticket and print-request cards; they now use the compact reference badge.
- Print history showed an internal staff identifier and UTC text; it now shows the staff ID, “Print service” for automatic attempts and IST times, matching the ticket cards.
- An unconfirmed dispatch in POS was worded as an unconfirmed save; it now names the dispatch and warns against sending a new one.
- A failed kitchen read showed the browser's raw error; it now shows the same plain English used in POS.
- A manual-resolution note ran into the following sentence; it is now punctuated.

The amendment and duplicate-review screenshots previously captured the confirm button mid colour-transition; the tests now wait for the settled token colour. No unresolved generic-scope defect is known after the final gates. Physical printer status remains unknown even after simulator acceptance.

DEC-02/13 and Q04–06/15/17–20/26/29 remain final configuration/test obligations. P08.4's selected hardware adapter, real encoding/font/line length/80mm/cut/drawer, connection/paper-out detection and redirect compatibility cannot be accepted without actual equipment; they are explicitly deferred under AGENTS Section 1.5. P15 completes KIT-05–08, partial readiness/AT-06 and comprehensive device recovery/AT-13. P11–P14 complete financial correction/settlement/completion; P09 backup/recovery precedes M1. Next eligible after Phase 8 review: P09.1 only.
