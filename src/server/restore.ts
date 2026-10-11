import { createHash, randomUUID } from 'node:crypto';
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Config } from './config.js';
import type { RestoreReport } from '../shared/backup-contracts.js';
import { tableCounts, verifyBackupDirectory } from './backup.js';
import { assertSchema, knownMigrationDigest, migrate, openDatabase, schemaVersion, transaction } from './db/database.js';
import { acquireOwnership } from './db/ownership.js';
import { AppError } from './errors.js';
import { quarantinePrintsInTransaction } from './printing.js';

const incompatible = (message: string) => new AppError('INCOMPATIBLE_BACKUP', 422, message);

/**
 * Restores a verified backup into a NEW, empty database location for inspection or a recovery drill.
 * It never overwrites existing data. Replacing a live installation in place is a separate guarded
 * maintenance procedure (P18) with a pre-restore snapshot and sequence reconciliation.
 */
export function restoreBackup(directory: string, target: Config, at: () => string = () => new Date().toISOString()): RestoreReport {
  if (['', '-wal', '-shm', '.owner-lock', '.restoring'].some(suffix => existsSync(target.databasePath + suffix))) {
    throw new AppError('RESTORE_TARGET_EXISTS', 409, 'Choose an empty, separate database location. Existing data is never overwritten by this tool.');
  }
  const manifest = verifyBackupDirectory(directory);
  if (manifest.environment !== target.environment) throw incompatible('This backup belongs to a different environment.');
  if (manifest.schemaVersion > schemaVersion) throw incompatible('This backup was created by a newer application release. Use a compatible release.');
  if (manifest.migrationDigest !== knownMigrationDigest(manifest.schemaVersion)) throw incompatible('This backup uses an unknown or modified schema history.');
  if (target.environment === 'production' && !target.maintenance) throw incompatible('Production recovery requires maintenance mode and a stopped service.');

  mkdirSync(dirname(target.databasePath), { recursive: true });
  const partial = target.databasePath + '.restoring';
  try {
    copyFileSync(join(directory, manifest.database.file), partial, constants.COPYFILE_EXCL);
    if (createHash('sha256').update(readFileSync(partial)).digest('hex') !== manifest.database.sha256) throw new AppError('BACKUP_INVALID', 422, 'The restored copy did not match the recorded checksum and was discarded.');
    renameSync(partial, target.databasePath);
  } catch (error) { rmSync(partial, { force: true }); throw error; }

  const release = acquireOwnership(target.databasePath);
  try {
    const db = openDatabase(target.databasePath);
    try {
      const restoredCounts = tableCounts(db);
      const counts = Object.fromEntries(Object.entries(manifest.counts).map(([table, backup]) => [table, { backup, restored: restoredCounts[table] ?? -1 }]));
      if (target.environment === 'production') assertSchema(db, target.environment); else migrate(db, target.environment);
      const restoredAt = at();
      const effects = transaction(db, () => {
        // Paper and kitchen work may have continued after this recovery point, so nothing is replayed automatically.
        const quarantinedPrintRequests = quarantinePrintsInTransaction(db, restoredAt, `Restored from backup ${manifest.reference}; not sent automatically. Check paper and kitchen records before any duplicate reprint.`);
        const unfinished = db.prepare("SELECT r.id FROM backup_runs r WHERE (SELECT v.state FROM backup_revisions v WHERE v.run_id=r.id AND v.scope='local' ORDER BY v.version DESC LIMIT 1) IN ('requested','running')").all();
        for (const row of unfinished) {
          const version = Number(db.prepare('SELECT MAX(version)+1 n FROM backup_revisions WHERE run_id=?').get(String(row.id))!.n);
          db.prepare("INSERT INTO backup_revisions VALUES (?,?,'local','failed',?,?)").run(String(row.id), version, restoredAt, JSON.stringify({ detail: 'Not completed in this copy; closed during restore. It is not a usable recovery point here.' }));
        }
        const revokedSessions = Number(db.prepare('UPDATE auth_sessions SET revoked_at=? WHERE revoked_at IS NULL').run(restoredAt).changes);
        db.prepare('INSERT INTO restore_events VALUES (?,?,?,?,?,?)').run(randomUUID(), restoredAt, manifest.backupId, manifest.reference, manifest.createdAt, JSON.stringify({ appVersion: manifest.appVersion, schemaVersion: manifest.schemaVersion, quarantinedPrintRequests, interruptedBackups: unfinished.length }));
        return { quarantinedPrintRequests, interruptedBackups: unfinished.length, revokedSessions };
      });
      return {
        backupId: manifest.backupId, reference: manifest.reference, backupCreatedAt: manifest.createdAt, restoredAt,
        schemaVersion: { backup: manifest.schemaVersion, restored: Number(db.prepare('SELECT MAX(version) v FROM schema_migrations').get()!.v) },
        counts, matches: Object.values(counts).every(count => count.backup === count.restored), ...effects,
      };
    } finally { db.close(); }
  } finally { release(); }
}
