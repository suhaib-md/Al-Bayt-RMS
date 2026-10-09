# P06.2 — Table configuration and grid

**Historical P06.2 slice:** its unavailable seating/schema-7 statements describe that checkpoint. [Phase 6 sessions](table-sessions.md) now supersede them with persisted assignments, schema 8 and guarded actions.

9 October 2026. Development implementation for TBL-01 and presentation/internal projection contributions to TBL-02/04/05. P06.1 is reviewed and committed as `4a99b7d`. Final client inventory/policy and operational session acceptance remain pending.

## Configuration authority and history

Reuse P05 immutable, approved, effective-dated restaurant settings rather than create another table master. `tables[]` stores stable ID, English label, capacity 1–100, optional zone and active/archive flag. Array order is the simple grid order. Owner Settings adds keyboard/touch Move up/down controls and removal of unsaved rows. Saved rows are archived rather than deleted; the server rejects a subsequent settings revision that removes/replaces an ID from the latest saved revision. Labels/capacity/zones may change under the existing fresh approval, optimistic version, audit and durable replay boundary.

The latest revision governs draft edits, while the grid uses the currently effective revision. Scheduled reorder/rename/archive does not appear before its effective time. Existing immutable revision JSON keeps previous labels/capacities/order; a detached table snapshot keeps its own values. P06.3 must save the effective table ID/revision and label/capacity/zone snapshot with actual session history, then prove rename compatibility against persisted sessions. Current verification establishes settings/snapshot preservation, not that future session integration already exists.

No migration is needed: existing settings revisions already provide the required durable catalogue and history. Schema remains 7, and legacy `restaurant_tables` scaffold/seed rows remain untouched and are not the configured inventory. No count comes from QR files, website data or the 10–12 planning estimate. Explicit TEST browser setup uses 12 active rows; actual client count/labels/capacities/zones/order remain Q21/DEC-03 configuration obligations. Total definitions remain bounded to 100 including archives; confirm sufficiency during setup.

## Protected grid and domain-state boundary

`GET /api/v1/tables` is no-store and requires a live unlocked owner/operator with `tables.view`, with the existing trusted-read check. Kitchen receives 403. Reads do not extend idle sessions. The DTO exposes table definitions, effective/latest settings versions, origin, explicit trading date and server UTC timestamp; it excludes financial amounts, accountant/owner configuration and customer details. No write or public mock-state endpoint exists.

`projectTableTiles` takes validated internal assignment facts at a supplied server time. Its state precedence is:

| Facts | Display |
| --- | --- |
| No assignment | Free |
| Assigned with unsettled invoice state | Awaiting settlement |
| Assigned, financially settled, fulfilment complete, explicit clearance required | Awaiting clearance |
| Otherwise assigned with bill requested | Bill requested |
| Any other assignment, including prepaid food still pending | Occupied |

A present assignment never becomes free because payment or fulfilment is complete. Session removal/release remains P06.5 with P12/P14 guards. Unknown table references, duplicate assignments or invalid facts produce a review error, never a misleading free grid. An assigned archived table stays visible with an explicit review warning. Elapsed minutes use persisted UTC start time; a backwards clock shows “Check server time” and preserves state. Grouped sessions may later share a session ID across distinct table assignments.

P06.2 has no stored sessions, so the actual API supplies no assignment facts and returns only configured free tables. It explicitly sets `sessionWorkflowEnabled: false`; the product shows seating unavailable and offers saved-details inspection. P06.3 must replace that empty fact source with authoritative committed assignments, and P11/P12/P06.5 supply the billing/settlement/clearance facts. The pure projection is tested against synthetic facts; browser status previews intercept reads in an isolated TRAINING fixture and visibly show **SIMULATED STATUS PREVIEW**. They do not persist mock sessions or financial activity. TBL-02 operational integration is not accepted from these previews.

## UI/design and failure states

Tables navigation opens the adaptive grid: minimum 140×116px tiles, 16px gap, English label/status, seats/zone and session party/elapsed values when facts exist. Owner can open Settings; operators have read access. Zone/state filters and inline selected-table details are keyboard accessible. Labels/status words remain readable; selection/focus are explicit. While visible and connected the grid reads every 15 seconds without touching idle sessions. Failed reads retain a marked stale view; failed initial reads do not imply an empty restaurant. Disconnection disables reload, keeps reference data and warns that status needs re-verification. No seating action is shown.

Design sources: package README scope/evidence labels; `rms-ui-handoff.md` Sections 1–5, specifically global layout, Tables and table-tile/shared contracts; `visual-spec.md` identity, typography, spacing, corner/breakpoint/motion rules; `components-and-interactions.md` RMS adaptations/forms/states; `audit-and-differences.md` readable semantic cues/focus/persistence; brand/RMS/Tailwind/JSON tokens; visual reference and `qa/1440-tables.png`/settings reference. Existing `.ab-rms`, midnight/gold/cream, white/sand panels, 400-weight Playfair title/16px Inter panel headings, semantic text cues, ≥44px controls, reduced motion and 208px/64px desktop shell remain. No new asset/theme or design exception.

[P06.2 evidence](../testing/p06-2-table-grid-evidence.md) records actual desktop/tablet/mobile render comparison and checks. Graphical floor plans and optional QR/booking modules remain excluded.
