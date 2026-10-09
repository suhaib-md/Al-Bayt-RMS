# P06.2 — Table configuration/grid evidence

9 October 2026. Scope: the user's review/commit/next request authorises P06.2 after the reviewed P06.1 checkpoint `4a99b7d`. Implemented, verified and ready for development review. P06.3 onward has not started; M1, final table inventory and client/hardware acceptance remain pending.

## Delivered and deferred

Owner table labels/capacities/optional zones reuse approved immutable settings. Up/down controls persist grid order. Saved IDs must be retained; unused saved tables are archived. The owner/operator grid reads current effective configuration, supports filters/details, and handles empty/loading/error/disconnected states. The server supplies no seeded table session or financial activity. The state projection/renderer has focused synthetic evidence for occupied, bill requested, awaiting settlement and awaiting clearance; seating remains visibly unavailable until P06.3.

SRS: TBL-01 development configuration/grid; TBL-02 display subset; DAT-01–03 historical snapshot contribution; ACC-03 and SEC access controls. AT-04 session/race and AT-11/14 payment/release integration remain pending. The [table-grid contract](../architecture/table-grid.md) records exact scope, state precedence and prerequisite obligations.

## Verification

Windows developer workspace, Node 24.18.0, pinned dependencies and Edge. Temporary/in-memory TEST databases and an independent TRAINING browser fixture contain explicit synthetic accounts/settings only. Schema stays 7; no migration reset, real client data, website/Sanity/hardware/deployment/push.

- `npm run check`: 55/55 backend tests, both TypeScript checks, client/server build and release manifest pass.
- `npm run test:browser:tables`: 14/14 focused cases pass; full browser regression passes 54/54 (21 core, 10 catalogue, 9 opening, 14 tables); final focused rerun after the accessible-name correction also passes 14/14. See [verification summary](evidence/p06-2/verification-summary.json).
- Domain: all five table states derive from assignment facts; prepayment/completion cannot release a table; invalid/duplicate/unknown assignment facts fail visibly; assigned archive stays visible; backwards time preserves occupancy and flags clock review.
- Persistence: approved rename/reorder/archive changes effective grid only at the saved effective time; old settings and detached table/session projection snapshots keep original labels/party values. IDs cannot be removed/replaced. Reopen and identical durable settings replay preserve two revisions and legacy seed rows. Real persisted session history is a P06.3 acceptance obligation.
- HTTP: anonymous/kitchen/cross-site/locked reads reject; operators can read; responses are no-store and exclude private settings; POST or query parameters cannot invent table states. Polling does not extend idle sessions.
- UI: owner validation/approval, move controls/bounds, rename/archive, operator-only view, explicit read-intercepted simulated states, filters, selected-detail focus return and guest/time accessible names, pending read, failed/stale read and disconnected reload recovery pass.
- Static checks: 15 Markdown files / 290 local links pass; all 208 SRS IDs remain mapped. Git diff and 10 new source/evidence text files pass whitespace checks.

## Design evidence

Read design files/sections are recorded in the [contract](../architecture/table-grid.md). Actual application screenshots in [evidence/p06-2](evidence/p06-2/) use only synthetic settings; state preview screenshots are visibly labelled simulated. Compare against `qa/1440-tables.png`, Settings reference and the written RMS adaptations, with the previously approved typography correction.

Actual 1366×768, 1024, 768, 390 and 683px reflow cases, including all five explicitly simulated states, check no horizontal page overflow, ≥140×116px tiles, ≥44px controls, visible focus, long English labels/100-seat values, filter/detail navigation and reduced motion. State text and sampled rendered normal text meet 4.5:1 contrast. Desktop grid/mobile layouts are visually inspected against the reference. The configured count comes from explicit approved TEST settings, not a live assumed count. No new design exception.

## Remaining obligations

Q21/DEC-03/13: final count, English labels, capacities, zones, grid order and definition bound. Q12/DEC-07: clearance and departure policies. Staff policy/client acceptance and actual device usability remain pending. No graphical floor plan or optional module. P06.3 must persist sessions/assignments, unique occupancy and immutable historical snapshots and feed committed facts to the grid; P11/P12/P06.5 must complete financial/fulfilment/clearance integration. No full TBL-02/04/05 acceptance is claimed from the presentation tests.

Next eligible slice after P06.2 review: **P06.3 — safe table sessions across devices**. Stop at P06.2.
