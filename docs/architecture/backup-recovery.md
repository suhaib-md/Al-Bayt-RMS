# Phase 9 — Consistent backup and isolated recovery

11 October 2026. Scope: P09.1–P09.5 after reviewed Phase 8 checkpoint `becd87d`. BKP-01–06/08–09, DAT-06, SEC-03/04, DAY-06 trigger interface and AT-18/19 development subsets. DEC-08 (destination, retention, encryption, ownership, recovery targets) is open: every value below is an adjustable, labelled development proposal under AGENTS Section 1.5. No separate destination has been chosen, no client restore drill has taken place and no recovery target is claimed.

## What a backup is

A backup is one folder named by the service (`YYYYMMDDTHHMMSSZ-xxxxxxxx`) holding exactly two files:

- `database.sqlite` — a complete copy of the database taken with SQLite's online backup operation through the single database owner. It includes committed write-ahead-log content; the open database file is never copied directly. The copy is converted to a self-contained single file with no side files.
- `manifest.json` — backup identity, recovery-point time, trigger, environment, application release, schema version and schema-history digest, settings revision, database size and SHA-256 checksum, the row count of every table and the non-secret runtime values needed to rebuild the service. It contains no machine paths.

There is no separate secrets file in this release. Credentials exist only as salted hashes inside the database copy, and session tokens only as hashes; every session is signed out on restore. A CSV export is not a backup.

A backup is recorded as **verified** only after the finished folder is read back from disk: manifest shape, file size, checksum, `integrity_check`, `foreign_key_check`, and agreement between the manifest and the copy's own schema history and environment. Work happens in a `.incomplete-…` folder that is renamed only on success; any failure removes it. A restart marks an interrupted run failed and removes only folders the service itself named.

## Run records

Additive migration 11 preserves migrations 1–10; additive migration 12 (Phase 9 review) indexes outcomes by scope and state so current state is read without scanning every run's history. `backup_runs` holds the immutable request (trigger `manual`, `scheduled` or `close`, requester, reference). `backup_revisions` is an append-only history per run and scope: local `requested → running → verified | failed → pruned`, and external `verified | failed | pruned`. `restore_events` records each restore. Updates and deletes are rejected by triggers.

Derived facts are never stored as claims. A local copy counts as usable only while its file is present at the recorded size; otherwise it shows as missing. A separate copy stops counting when the destination no longer contains it. The recovery point shown for either location is the time the data was taken, not when a file was copied.

## Triggers

- **Scheduled.** The backup service asks every few seconds whether a copy is due: no usable local copy within the interval, and no attempt in the last five minutes. A missed interval after a restart is therefore caught up at once, and a failing backup is retried every five minutes rather than every few seconds. Runs never overlap: the database owner processes one request at a time. Local backups and separate-destination copies run on independent cycles, so a stalled drive or share never holds up local backups or shutdown.
- **Manual.** Owner only, with CSRF, trusted origin and an idempotency key. The request and its audit entry commit together; repeating the same request returns the same run and never a second copy.
- **Close.** `requestBackupInTransaction` lets a later business-day close (P14) commit a durable backup intent with its own records. The service carries it out; a failure stays visible and never undoes the caller's transaction. Since P14 the [day close](business-day-close.md) uses this and shows whether a copy taken after the close exists.

While a copy is being taken the database owner handles no other request. Measured copies of the small development data take well under a second; behaviour under the agreed workload is a P19 measurement, not a claim.

## Policy and retention

Interval and retention live in versioned Settings (`backup`, optional): interval 5–60 minutes, and how many recent hours, days and months keep their newest copy. Until the owner saves a policy the labelled proposal applies: every 60 minutes, 24 hourly, 30 daily, 12 monthly. Buckets use Asia/Kolkata time. The newest copy is always kept, and nothing is pruned while the latest backup has failed. Separate copies are pruned by the same policy independently, and only once no copy is waiting to be sent.

A free-space check runs before each copy (twice the database size plus a margin). Insufficient space is a recorded failure that leaves earlier copies untouched.

## Separate destination

The destination is machine configuration (`RMS_BACKUP_EXTERNAL_PATH`), set on the RMS computer during installation and never typed into a browser. It must lie outside the data and local backup folders. A removable or network location can hang or disappear, so only the backup service outside the database owner touches it, with time limits.

Each cycle the service reports whether the destination is reachable, its volume identity and which backup folders it holds. Pending copies are sent newest first into a partial folder, re-read against the recorded size and checksum, and only then given their final name; an existing folder with different content is never overwritten. A mismatch is discarded, recorded and retried after five minutes. When the destination is away, copies stay pending and are sent when it returns.

If the destination is on the same volume as the data it is reported as **same drive**, never as healthy protection. Whether a different volume is physically separate (another disk, another building) cannot be proved by software and remains an installation check.

## Health and visibility

The public health view carries one plain sentence with no paths. It is healthy only when a recent local copy and a separate copy on a different volume both exist. Otherwise it states the actual condition: no copy yet, latest backup failed, overdue, destination not configured, disconnected with the number of waiting copies, or same drive. The owner's Backup section in Settings shows the local and separate recovery points separately with their age, the policy and its origin, history with both outcomes per run, and a manual backup action. The Overview shows a persistent alert when the backup condition needs attention; staff without backup access see the alert with no control. Machine paths never reach the browser.

## Isolated restore

`npm run backup:verify -- <folder>` re-verifies a backup folder. `npm run backup:restore -- <folder>` restores into a **new, empty** database location given by `RMS_DATABASE_PATH` and `RMS_ENV`; it refuses any production target, an existing database, a different environment, a damaged copy, an unknown schema history and a backup from a newer release. It never overwrites data.

After copying and re-checking the checksum the tool opens the copy, compares every table's row count with the manifest, applies any additive migrations, and in one transaction:

- marks every unfinished print request **uncertain — review required**, so nothing is printed again automatically;
- closes backup runs that were unfinished inside the copy, so they are not mistaken for usable recovery points;
- signs out every staff session;
- records a restore event with the backup identity and recovery point.

The restored installation then states its recovery point in the owner's Backup section and starts its own schedule. Work recorded after the recovery point is not in the copy and must be reconciled from paper tickets and payment evidence.

## Deferred to later phases

In-place restore of a live installation with fresh administrator authentication, exclusive maintenance mode, a pre-restore snapshot and a blocking dialog (BKP-06); invoice sequence and payment reconciliation after restore (BKP-07); queue reconciliation against external evidence and back-entry (BKP-08/10); encryption and key custody; the timed full drill and client-guided demonstration (BKP-09, P18.6, P21). The approved destination, retention and recovery targets remain DEC-08, Q37–Q39.

## API

- GET `/api/v1/backups?beforeOrdinal=` — owner only: status, policy, 50 runs per page, restore notice.
- POST `/api/v1/backups` — owner only: `{ "confirmed": true }` with an idempotency key; returns the run after the copy is verified or failed.
- GET `/api/health` — public: backup condition sentence only.

[Operator runbook](../operations/backup-restore.md) · [Completion evidence](../testing/p09-completion.md) · [M1 review record](../testing/m1-review.md). Next eligible after Phase 9 review: P10.1 only.
