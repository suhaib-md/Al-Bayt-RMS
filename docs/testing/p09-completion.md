# Phase 9 development evidence

11 October 2026. User scope: “complete phase 9”, authorising P09.1–P09.5 after reviewed Phase 8 checkpoint `becd87d`. Consistent verified snapshots, scheduled and manual backups, policy retention, checksum-verified separate copies and an isolated restore tool are implemented, and the [M1 review record](m1-review.md) is prepared. DEC-08 is open: no separate destination, retention, encryption or recovery target is client-approved, and the separate-copy evidence below uses a TEST folder on the same drive. No client milestone, M1 acceptance, production activation or Phase 10 implementation is claimed.

| Gate | Actual result |
| --- | --- |
| Final `npm run check` | 109 backend/domain/HTTP tests pass (24 new: 17 backup, 6 restore, 1 HTTP/service); TypeScript/client/server build and manifest pass; release manifest records schema 11 |
| Final build sizes | Initial JS 498.57KB / 144.52KB gzip; CSS 83.02KB / 17.54KB gzip; local lazy Backup panel 8.95KB, Kitchen 16.96KB and POS 42.65KB; no CDN dependency |
| Final full `npm run test:browser` | 102/102 scenarios pass across eight suites (21 core, 10 catalogue, 9 business day, 14 tables, 12 sessions, 16 orders, 10 kitchen, 10 backup); none skipped or flaky |
| Docs/mappings/whitespace/evidence | Local links, 208 mapped SRS IDs, 20 screenshot checksums and `git diff --check` pass; migrations 1–10 unchanged from HEAD |

Developer Windows, pinned Node 24.18.0/dependencies, Microsoft Edge and independent TEST/TRAINING fixtures in temporary folders. Installed operational data was not reset. Raw credentials, databases, backup folders, reports, traces and builds remain ignored. Twenty safe actual PNGs, the recovery-drill output and a [sanitized summary](evidence/p09/verification-summary.json) are retained from the final gate.

How the work was done: tests were written first and seen to fail for the backup domain, the lost-separate-copy check, the restore module and the recovery command. The executor, route and service wiring was written before its HTTP test, which then exercised it; that test is verification, not test-first evidence.

## P09.1 — Consistent snapshot

- The live copy uses SQLite's online backup through the single database owner. A snapshot taken while four orders and their kitchen tickets were being committed contains all of them whole: integrity and foreign-key checks pass and every ticket has its print request, audit entry and order line.
- Through the real service, six concurrent order saves race a manual backup; all succeed and the copy is internally consistent.
- Each backup is one folder with the database copy and a manifest recording recovery point, release, schema version and history digest, size, SHA-256 and every table's row count. No machine path or secret is written.
- Success is recorded only after the finished folder is read back and checked. An altered byte, a truncated file, a missing manifest and a manifest that does not describe its copy are each rejected.
- A failure (insufficient storage, unusable folder) is recorded, leaves no partial output and never raises out of the service. A restart marks an interrupted run failed and removes only folders the service named; an unrelated file in the folder is left alone.

## P09.2 — Manual and scheduled backup

- Only the owner can view or create backups; operator and kitchen accounts are refused at the server, as are a wrong CSRF token, an untrusted origin, a malformed key and extra fields such as a path. The request is audited.
- Repeating a manual request with the same key returns the same run and creates no second copy, including after a lost acknowledgement in the browser.
- The schedule takes a first copy when none exists, waits the interval after a success, waits five minutes after a failure, and catches up immediately after a missed interval. A failed run does not move the last-success time; the condition becomes overdue and clears on the next success.
- An owner-saved policy replaces the labelled proposal; a partly filled policy is rejected with field guidance.
- A backup intent committed inside another transaction is carried out by the next cycle and a failure stays visible. This is the interface for day close; close is not implemented.

## P09.3 — Separate copy and retention

- A copy is sent into a partial folder, re-read against the recorded size and checksum and only then named. A mismatch is discarded, recorded and retried after five minutes; an existing folder with other content is not overwritten.
- With the destination away, copies stay pending, the health view says disconnected with the number waiting, and the separate recovery time stays at the older copy while the local time moves on. On return the pending copy is sent and verified. Exercised through the real service and in the browser.
- A copy that is no longer at the destination stops counting and is sent again.
- Retention keeps the newest copy of each recent hour, day and month in India time and always the newest overall. Nothing is pruned while the latest backup has failed. Separate copies are listed for removal only when none is waiting to be sent.
- A destination on the same drive as the data is reported as same drive and the health view never calls it healthy. A health state of healthy was reached only in a domain test that supplied a different volume identity.

## P09.4 — Isolated restore

- A backup restores into a new empty location with every table's row count matching the manifest; order, line, ticket, settings and catalogue rows are identical to the live records, and an order taken after the backup is absent. The live database is unchanged.
- Restore refuses the live database path, an occupied location, another environment, a damaged copy and a backup whose schema history goes beyond this release, and creates nothing in those cases.
- In the restored copy the unfinished print request is uncertain with its original history kept, nothing can be claimed for printing, the copy's own unfinished backup run is closed, every session is signed out and a restore event records the recovery point.
- A real service started on a restored copy accepts a fresh sign-in, opens the saved order and its ticket, has nothing to print and takes its own verified backup.
- The recovery command prints the comparison and plain messages; errors show no stack trace.

## P09.5 — M1 demonstration

One browser scenario signs in as owner, shows the three named staff accounts, the menu and the table grid, saves a held order and an open order, dispatches, adds an item in POS and dispatches again (two tickets, quantities 2 then 1), confirms the kitchen account sees the ticket but is refused orders and backups, takes a verified manual backup, and runs the recovery command into an isolated location with all counts matching. Every request the page made went to the local service. Details and limits are in the [M1 review record](m1-review.md).

## Rendered design and operational states

Sources: design-system README; RMS handoff Settings backup and day close, Overview persistent alerts, persistent banner, dialogs and accessibility; visual-spec typography/spacing/geometry/motion; components adaptation rules; audit corrections; brand/RMS/Tailwind/JSON tokens; `qa/1440-settings.png` and Overview references. Existing panels, badges, banners, chips, form fields and buttons are reused; no design exception, new asset or theme.

Actual 1366×768, 1024, 768, 390 and 683px renders of the Backup section and policy form were inspected against the Settings reference. Keyboard focus, ≥44px controls, sampled text contrast ≥4.5:1, no horizontal overflow and reduced motion pass. Loading, failed read, service disconnected, unconfirmed request, verified, destination disconnected, same drive, pending and removed-by-retention states are shown, with status text beside every colour.

Render review corrected three points before the final gate: **Back up now** is an outline button as in the Settings reference rather than a primary one; the Overview backup alert sits directly under the page notice instead of below the business-day panel; and the alert names the last separate copy explicitly instead of repeating “verified” after “disconnected”.

## Limits and next step

- No separate destination exists. Every current copy is on the developer computer. The same-drive TEST folder proves the mechanism, not protection.
- Backups are not encrypted and include staff credential hashes and any saved contact fields.
- A copy at rest is judged by presence and size between full checks; full verification happens at creation, at each separate copy and at restore.
- The database owner handles no other request while copying. Not measured at the agreed workload (P19).
- In-place restore, maintenance mode, pre-restore snapshot, sequence reconciliation, back-entry, the timed drill and the client-guided demonstration are P18/P21. Close-triggered backup needs P14.
- The computer was not physically disconnected from the internet during the rehearsal.

DEC-08 and Q37–Q39 remain final configuration obligations. Next eligible after Phase 9 review: P10.1 only.
