# Phase 9 review

25 October 2026. The user asked for a review and commit of Phase 9 (checkpoint `fcab812`) before the next phase. This is a fresh correctness review of that commit by reading the code, not only re-running its tests. Four defects were found; each was reproduced by a test that failed before the fix and passes after it.

## Findings and fixes

| # | Finding | Consequence before the fix | Fix | Evidence |
| --- | --- | --- | --- | --- |
| 1 | The backup service ran the local scheduled backup and the separate-destination copy in one cycle with one in-flight latch. | A separate drive or network share that hangs inside the operating system would stop every later **local** backup as well, and shutdown would wait forever. | Local and separate work have independent latches; shutdown waits for local work and at most five seconds for a stalled separate copy. | `tests/backup-service.test.ts`: with a destination that never answers, local cycles keep running (failed with 1 cycle before) and shutdown completes. |
| 2 | A crash after a backup folder received its final name but before the outcome was recorded left that folder on disk. | The folder was never shown, never counted and never pruned, so disk use grew silently. | A restart removes the final-named folder of any run that was still running; an error after naming removes it immediately. | `tests/backup.test.ts` restart test with a finished-looking unrecorded folder (failed before). |
| 3 | The restore tool accepted a production target when maintenance mode was set. | Production data could be written by a tool meant only for isolated copies, ahead of the guarded P18 procedure (fresh authentication, pre-restore snapshot, sequence checks). | Restore refuses any production target before reading the backup or creating anything. | `tests/restore.test.ts` refusal test (returned a different outcome before). |
| 4 | Current backup state was found by reading every run's history: the separate-copy lookup filtered all runs in JavaScript, and other lookups used a subquery per run. Restore also read the whole database into memory to check its checksum. | Each health check (every 15 seconds) slowed as history grew: about 244 ms with a year of hourly backups. A large database needed a matching amount of memory to restore. | Additive migration 12 adds an index on backup outcomes by scope and state, and the lookups use it. Restore checks the checksum in 1 MB chunks. | `tests/helpers/measure-backup-history.ts` on the developer computer with 8,760 runs: 244 ms before, 95 ms after the first change, **30 ms** after the index. Behaviour is unchanged: all 26 backup, restore, service and HTTP tests pass. |

## Reviewed without change

- Snapshot consistency, read-back verification, manifest contents, path handling and owner-only access.
- Retention never removing the newest copy, and never pruning after a failure.
- Separate copies verified before naming, existing folders never overwritten, and lost copies no longer counted.
- Restore refusing occupied targets, other environments, damaged copies and newer schemas; print quarantine and session sign-out.
- Browser panel states, the Overview alert and the policy form.

A copy that is being sent while local retention removes its source fails with "could not be written" and is not retried, because the local copy no longer exists. This is rare, truthful in its effect and left as is.

## Gates after the fixes

| Gate | Result |
| --- | --- |
| `npm run check` | 111/111 backend tests pass (2 added: service isolation and unrecorded-folder cleanup); build and manifest pass; release manifest records schema 12 |
| `npm run test:browser` | 102/102 scenarios pass across eight suites (21 core, 10 catalogue, 9 business day, 14 tables, 12 sessions, 16 orders, 10 kitchen, 10 backup); none skipped or flaky |

Phase 9 limits are unchanged: DEC-08 is open, there is no separate destination, restore is isolated only, and M1 is ready for review but not accepted. Production restore remains P18.
