import { resolve } from 'node:path';
import { readConfig } from '../src/server/config.js';
import { verifyBackupDirectory } from '../src/server/backup.js';
import { restoreBackup } from '../src/server/restore.js';
import { AppError } from '../src/server/errors.js';

// Maintenance tool for the RMS computer. Restore writes only to a new, empty RMS_DATABASE_PATH.
const [action, folder] = process.argv.slice(2);
const shown = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'medium' }) + ' IST';
try {
  if (!['verify', 'restore'].includes(action) || !folder) throw new AppError('USAGE', 400, 'Expected: verify <backup folder> or restore <backup folder>. For restore, set RMS_ENV and an empty RMS_DATABASE_PATH for the isolated copy.');
  if (action === 'verify') {
    const manifest = verifyBackupDirectory(resolve(folder));
    console.info(`Backup verified: ${manifest.reference}`);
    console.info(`Recovery point ${shown(manifest.createdAt)} · ${manifest.environment} · release ${manifest.appVersion} · schema ${manifest.schemaVersion}`);
    console.info(`Database copy ${manifest.database.sizeBytes} bytes · SHA-256 ${manifest.database.sha256} · integrity ${manifest.database.integrity}`);
  } else {
    const report = restoreBackup(resolve(folder), readConfig());
    console.info(`Restored ${report.reference} into the isolated location.`);
    console.info(`Recovery point ${shown(report.backupCreatedAt)} · restored ${shown(report.restoredAt)} · schema ${report.schemaVersion.backup} -> ${report.schemaVersion.restored}`);
    console.info('Record group                      Backup  Restored  Result');
    for (const [table, count] of Object.entries(report.counts)) console.info(`${table.padEnd(32)}  ${String(count.backup).padStart(6)}  ${String(count.restored).padStart(8)}  ${count.backup === count.restored ? 'match' : 'DIFFERENT'}`);
    console.info(report.matches ? 'All record counts match the backup manifest.' : 'Record counts differ from the backup manifest. Do not rely on this copy.');
    console.info(`${report.quarantinedPrintRequests} unfinished print request(s) marked for review and not sent automatically. ${report.interruptedBackups} unfinished backup record(s) closed. ${report.revokedSessions} staff session(s) signed out.`);
    console.info('Work recorded after the recovery point is not in this copy. Reconcile it from paper tickets and payment evidence before relying on totals.');
    if (!report.matches) process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof AppError ? error.message : error instanceof Error && /configuration|database|Production/i.test(error.message) ? error.message : 'Recovery could not be completed. Check the backup folder and the isolated database location.');
  process.exitCode = 1;
}
