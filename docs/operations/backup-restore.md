# Backup and recovery runbook

Status: development procedure, 11 October 2026. It has been rehearsed with TEST data on the developer computer only. The separate destination, retention, encryption and recovery targets are not yet agreed (DEC-08), and no client restore demonstration has taken place. Do not rely on this for live trading until those are confirmed and tested on the restaurant's own equipment.

## What runs by itself

While the RMS service is running it takes a verified backup at least every hour and keeps the newest copy from each recent hour, day and month. Nothing needs to be started. If the computer was off, the next backup is taken as soon as the service starts.

Backups are stored on the RMS computer. **A copy kept only on that computer is lost if the computer is lost.** A separate destination must be set up and tested before opening.

## Checking that backups are working

1. Sign in as the owner.
2. Open **Settings**, then **Backup**.
3. Read the two cards:
   - **Local copy** shows the time of the latest verified copy on the RMS computer.
   - **Separate copy** shows the time of the latest verified copy at the separate destination.
4. The two times should be recent and close to each other. If the separate time is older, that is how much work would be lost if the computer failed now.

The Overview page shows **Backup needs attention** whenever something is wrong. Staff who see it should tell the owner.

## What the messages mean

| Message | Meaning | What to do |
| --- | --- | --- |
| Verified | The copy was read back and checked. | Nothing. |
| Latest backup failed | The last attempt did not complete. Earlier copies are kept. | Read the reason shown. Free disk space if asked, then choose **Back up now**. |
| Overdue | No verified copy within the expected time. | Check the reason in the history list, then choose **Back up now**. |
| Not configured | No separate destination is set up. | Arrange the destination with the installer before opening. |
| Disconnected | The separate destination cannot be reached. Copies are waiting. | Reconnect the drive or check the network. Copies are sent automatically. |
| Same drive | The destination is on the same drive as the data. | Use a different drive. This protects against nothing if the computer fails. |
| Missing | A recorded copy is no longer where it was stored. | Do not rely on it. Take a new backup. |

## Taking a backup by hand

Use this before any maintenance, before an update, or whenever asked.

1. Open **Settings**, then **Backup**.
2. Choose **Back up now** and wait for **Backup … verified**.
3. If the screen says the request was not confirmed, choose **Retry same backup request**. This never creates a second copy.

## Setting up the separate destination (installer)

1. Choose a location on a different physical device: an external drive kept away from the computer, or a share on another machine.
2. Stop the service. Set `RMS_BACKUP_EXTERNAL_PATH` to that location in the service configuration. It must be outside the data folder and the local backup folder.
3. Start the service and open **Settings › Backup**. The **Separate copy** card should show **Verified** within a minute.
4. Disconnect the destination, take a backup, and confirm the card shows **Disconnected** with a copy waiting. Reconnect it and confirm the copy arrives.
5. Record who is responsible for the destination and where it is kept.

## Checking a backup folder

On the RMS computer, from the application folder:

```
npm run backup:verify -- "<path to the backup folder>"
```

**Backup verified** means the copy is complete and undamaged. Any other message means it must not be used.

## Restoring into a separate copy for inspection or a drill

This procedure never changes the live installation. It creates a second, separate copy that can be opened and examined.

1. Choose an empty folder that is not the live data folder.
2. Set the environment name to match the backup, and the database path to a new file inside the empty folder. For example, in PowerShell:

   ```
   $env:RMS_ENV = 'training'
   $env:RMS_DATABASE_PATH = 'D:\rms-drill\training.sqlite'
   npm run backup:restore -- "<path to the backup folder>"
   ```
3. Read the report. Every line should end in **match**, followed by **All record counts match the backup manifest**. If any line says DIFFERENT, do not rely on the copy.
4. To look at the restored copy, start a second service using the same two values and a different port (`RMS_PORT`). Everyone must sign in again.

The tool refuses to continue if the target is a production installation, if the chosen location already contains a database, if the backup is damaged, if it belongs to a different environment, or if it was made by a newer release.

## After any restore

A restored copy contains only what existed at its recovery point, shown in **Settings › Backup**.

- **Kitchen and printing.** Print requests that had not finished are marked **Uncertain — review required**. They are never sent again automatically, because the paper may already have been printed. Check the paper tickets before using **Queue DUPLICATE reprint**. Do not send food to preparation twice.
- **Orders taken after the recovery point** are not in the copy. Collect the paper tickets and payment evidence for that period.
- **Backups.** The restored copy starts its own schedule. Earlier history entries may show as missing because those files belong to the original computer.

Replacing the live installation with a backup, entering missing transactions afterwards and checking invoice numbers before billing resumes are separate maintenance procedures that are not available yet. Until they are, a failed live installation must be handled with the installer.

## Never do this

- Do not copy the live database file by hand while the service is running. Use **Back up now**.
- Do not keep the live database, or the only backup, in a cloud-sync folder or network share.
- Do not delete folders inside the backup locations by hand. The service removes old copies according to the policy and never removes the newest.
- Do not treat a report export as a backup.

Technical detail: [backup and recovery contract](../architecture/backup-recovery.md).
