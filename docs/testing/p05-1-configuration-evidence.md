# P05.1 restaurant configuration development evidence

Date: 2 October 2026. Status: **Implemented, verified and ready for user review.** This is not M1 acceptance, real client configuration, accountant approval, printer compatibility or production activation.

## Scope and implementation

The user authorised P05.1 after the P04 source checkpoint and next-work assessment. Requirements: MEN-07/08, settings-history portion of DAT-07, and settings contributions to ACC-03/06, ORD-09/10 and SEC-01/07. P05.2 onward had not started at this checkpoint; the later explicit phase request and [P05 completion evidence](p05-completion.md) supersede that scope/status.

The [settings contract](../architecture/restaurant-settings.md) describes migration 5, typed fields, pending/test/approved financial states, immutable snapshots, effective-date rules, owner-only API/history, fresh approval and atomic save/replay behavior. The UI provides Restaurant, Tables and hours, Printing and day, Permissions, Tax and History sections. Save results are persisted acknowledgements, not optimistic browser-only success.

## Verification

Environment: developer Windows workspace, Node 24.18.0, Microsoft Edge via Playwright; isolated in-memory/temporary TEST databases and fresh TEST/TRAINING browser fixtures. No real account, tax profile, invoice, printer or production data was used. Existing development records were not reset. The existing approved outside-sandbox execution was used for Node worker/build/browser subprocesses.

| Command | Actual result |
| --- | --- |
| `npm run check:all` | 32/32 backend tests, both TypeScript checks, client/server build and 21/21 browser scenarios passed |
| `npm run build` after final history wording | Both TypeScript checks, Vite build, server compilation and release manifest passed |
| `npm run test:browser -- tests/browser/settings.spec.ts` | 8/8 settings scenarios passed in 29.3 seconds; final retained screenshots and [summary](evidence/p05-1/verification-summary.json) |

Backend evidence: [settings domain tests](../../tests/settings.test.ts), [settings API tests](../../tests/settings-api.test.ts), existing authentication/database/foundation suites. Cases cover initially unconfigured data; safe decimal entry; alternate registered/unregistered, inclusive/exclusive and rounding profiles; duplicate/invalid fields; unsupported characters; missing accountant evidence; owner/operator/kitchen role bypass; trusted origin/CSRF; live session lock/revocation; fresh approval mismatch/expiry; concurrent optimistic updates; restart-safe replay; changed-intent rejection; secret-safe stored/audit/results; rollback of revision/audit/grant/result; scheduled activation; retained prior financial/table snapshots; immutability; and version-4 migration preservation with no settings seed.

Documentation verification passed across 12 changed/new Markdown entry points and 238 local links. The traceability table retains 208 unique requirement IDs, each present in the source SRS. Tracked diffs and new text files have no trailing-whitespace defects.

Browser evidence: [settings scenarios](../../tests/browser/settings.spec.ts) and retained P04 shell regressions. Lost-response simulation first lets the server commit and then drops the response; retry sends the same operation key/body and obtains the original revision without an extra save. A simulated conflict preserves the attempted input and requires reload/review. The scheduled case saves a synthetic future revision and verifies that the active revision remains unchanged. Workspace navigation preserves unsaved settings. These simulations are labelled development tests, not actual service/hardware observations.

## Design verification

Sources: design-system README/evidence labels; RMS handoff sections 1-5/7 and Settings guidance; visual specification identity/typography/spacing/motion; component form/state/reuse rules; audit/contrast fixes; brand/RMS/Tailwind/JSON tokens; visual reference control/RMS specimens and `qa/1440-settings.png`.

Rendered identity, section controls, panels, forms, history and pending/scheduled/error feedback were compared with those references. The existing shell drift was corrected to the handoff's 208px desktop navigation and 64px header; exact dimensions are asserted at 1366x768. The form uses normal vertical scrolling, two columns on larger screens and one column below 768px. Semantic colors, local Inter/Playfair, prescribed density, 4px corners and existing focus recipes are retained. No material new pattern, theme or design exception was introduced.

Checks cover 1366x768, 1024px, 768px and 390px; all sections without horizontal page overflow; visible keyboard focus; associated labels and error descriptions; focus on the error summary; 44px targets; selected rendered-text contrast; reduced motion; 683px 200%-equivalent reflow; loading, unavailable, empty, disabled, invalid, saving, saved, unconfirmed, conflict, disconnected/reconnected, historical and scheduled states. Screenshots are aligned at the top before full-page capture so offscreen fixed elements do not appear as capture artifacts. This is slice evidence, not whole-product accessibility or actual-device acceptance.

Retained evidence:

- [Desktop settings](evidence/p05-1/settings-1366.png), [1024px](evidence/p05-1/settings-1024.png), [768px](evidence/p05-1/settings-768.png), [mobile](evidence/p05-1/settings-390.png)
- Pending tax: [desktop](evidence/p05-1/tax-pending-1366.png), [1024px](evidence/p05-1/tax-pending-1024.png), [768px](evidence/p05-1/tax-pending-768.png), [mobile](evidence/p05-1/tax-pending-390.png)
- [Invalid fields](evidence/p05-1/settings-invalid.png), [history/snapshot](evidence/p05-1/settings-history.png), [scheduled revision](evidence/p05-1/settings-scheduled.png)
- [Unconfirmed save](evidence/p05-1/settings-unconfirmed.png), [conflict](evidence/p05-1/settings-conflict.png), [loading](evidence/p05-1/settings-loading.png), [unavailable](evidence/p05-1/settings-unavailable.png), [disconnected/reflow](evidence/p05-1/settings-disconnected-reflow.png)
- [Machine-readable verification summary](evidence/p05-1/verification-summary.json)

## Deferred inputs and limits

Q21/Q28 govern tables/hours/day; Q06/Q25/Q26 govern policy limits; Q30-Q33/Q36 govern identity/registration/accountant/rounding; Q05/Q17 govern equipment/routing. DEC-02/03/04/05/07/10/13 remain open/partial. Financial approval requires manual verification of the real evidence and approved expected examples before live invoicing; storing a reference does not supply that evidence. Hours currently support one interval per weekday; split service intervals remain a final client question.

Settings table definitions do not yet update operational seating/session records. Day/clearance/discount/refund/availability values are proposals for later business features and are not active enforcement policies. Printer references/copy settings do not connect equipment or claim physical success. Tax profile definitions do not implement P10 calculation, invoice numbering or P11 documents. Backup, Sanity, real identities, owner recovery, LAN trust and production activation remain pending. `liveInvoicingEnabled` remains false, even when an accountant evidence reference is stored.

New settings append rather than rewrite history. A future revision is replaced with another revision at the same/later effective time; deleting scheduled history is unavailable. Future features must reference the immutable settings revision and persist their own financial/document snapshots. Migration 5 is compatible with prior records, while an older schema-4 application must not be restarted against an upgraded database; use matching source/database recovery procedures, never a reset.

User review outcome: pending. Next eligible subphase after review: P05.2 categories/items/portions with synthetic catalogue data while final DEC-10 input is unavailable.
