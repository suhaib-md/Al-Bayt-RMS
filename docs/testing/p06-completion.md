# Phase 6 development completion and review

9 October 2026. User scope: review/commit existing work and complete the entire P06. Reviewed P06.2 was committed locally as `a3fa776`; P06.1 is `4a99b7d`. P06.3–P06.5 now provide durable sessions, reviewed transfers/groups/merges and explicit guarded release. No P07 implementation, remote push, deployment, production activation or client sign-off is included.

## Verification

Environment: developer Windows workspace, Node 24.18.0, pinned dependencies, Microsoft Edge; isolated TEST/TRAINING databases and random ignored fixture credentials. Existing installed operational databases were not reset or used as fixtures.

| Gate | Result |
| --- | --- |
| `npm run check` | 65 backend/domain/HTTP tests, both TypeScript checks, client/server build and manifest pass |
| `npm run test:browser` | 66 scenarios: 21 access/settings + 10 catalogue + 9 day opening + 14 table grid + 12 sessions pass |
| Final session suite (last stage of the browser gate) | 12/12 pass against the final build |
| Documentation/traceability and `git diff --check` | Local links, all 208 SRS mappings and whitespace checked |

Retained [verification summary](evidence/p06/verification-summary.json) and PNGs record safe evidence only. Raw reports/traces, random credentials, databases and build output remain ignored.

## Backend/API evidence

- Two real HTTP devices race seating and merge: one 201 and one 409, single occupancy, no orphaned pointers. Role, origin/CSRF, injection, cursor and locked replay rejection pass.
- Same UUID replays the original acknowledgement after response loss/restart; changed intent rejects. Immediate archival of occupied definitions rejects; renamed current labels preserve session snapshots.
- Failed merge rolls back both participants, lineage, assignments, event/audit and command result. Failed owner exception restores its unconsumed grant and occupancy; retry commits once. Only successful changes emit version hints, with no replay/failed hint.
- Chained merges preserve original order/session links and both invoice ID/number pairs. Shared consistent invoice references are counted once. Conflicting verification blocks release; source work changes update the surviving root and invalidate old previews. Oversized merge rejects before creating occupancy the grid cannot display.
- Pending writer permits only owner; effective operator permission, subsequent revocation even on replay, pending/alternative clearance, strictest merge clearance and production activation rejection pass.
- Simulated prepayment with unresolved kitchen work never frees a table. Resolved work still requires explicit departure/clearance. Unknown dependencies cannot receive an exception. A fresh permitted owner exception leaves the original outstanding 29-paise balance intact.
- Migration 7→8 preserves legacy tables, staff, settings, active day/opening, audit and replay records byte-for-byte. Session identity/replay survives close/reopen. History/header/lineage/work update/delete triggers reject normal mutation.

## Browser and design evidence

Rendered comparisons use design-system README, handoff Tables/global/dialog/accessibility, visual-spec identity/typography/geometry/motion, component form/state/reuse rules, audit adaptations, supplied tokens, visual reference and `qa/1440-tables.png`. Existing Phase 6 opening/grid evidence remains relevant; new evidence is actual session UI, not the P06.2 simulated-state renderer.

At 1366×768, 1024, 768, 390 and 683px: seat dialog/reflow, readable guest validation, linked `aria-invalid`/description, focused error summary, forward keyboard wrap, Escape and focus return, ≥44px controls/label rows, no horizontal overflow, reduced motion and sampled dialog text contrast ≥4.5:1. Actual desktop/mobile images were visually inspected for hierarchy, spacing, clipping and responsive modal scrolling. Shell/tile specifications remain unchanged; no design exception.

Other retained states: grouped transfer preview, occupied merge preview, actual recorded history after refresh, uncertain committed save with identical retry/frozen fields, second-device committed hint invalidating a dialog, disconnect/reconnect retaining a stale draft, pending/failed detail read, simulated linked invoice preview, prepaid kitchen block and fresh masked owner exception. Owner password is masked; no secret appears in retained evidence. Every linked financial example is visibly labelled SIMULATED WORK EVIDENCE / TEST.

## Review findings and corrections

No unresolved blocking defect was found within the generic P06 scope after corrections. The browser exposed focus leaving native modal controls, so explicit Tab wrapping was added and verified at all five sizes. Local guest/reason errors now use human labels and associated fields. Failed detail reads keep confirmation disabled. Stale preview rejection requires a fresh reload. Backend review found that merging parties above the grid's 1000-guest bound could leave an unreadable grid; previews now reject that case, with a regression test. Aggregation is checked integer arithmetic and alternative departure policy suppresses awaiting-clearance without freeing occupancy automatically.

## Conditional acceptance and next step

P06.1–P06.5 development deliverables are complete for phase review. P06.4 invoice identity and P06.5 financial/kitchen guards are implemented and tested through internal dependency references and explicit simulators. Actual orders, KOTs, issued invoices, payments/refunds and day-close producers do not exist yet. **Full prepaid/settlement and issued-document acceptance remains conditional on P07/P08/P11/P12/P13/P14 integration**, as AGENTS P06.5 requires; this is not an untracked completed guard or financial milestone.

Final DEC-03/05/07 and client/accountant/hardware validation remain recorded in the questionnaire. Current owner-only pending writers, staff-confirmed pending clearance and disabled pending exceptions are development fallbacks. Production remains blocked. Next eligible subphase after review: P07.1; it has not started. M1 and live trading remain unaccepted.
