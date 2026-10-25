import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readConfig } from '../../src/server/config.js';
import { transaction } from '../../src/server/db/database.js';
import { backupRuns, requestBackupInTransaction, runRequestedBackups, type BackupOptions } from '../../src/server/backup.js';
import { kitchenFixture } from './kitchen-fixture.js';

/** A populated TEST installation with its own data, local backup and (optionally) separate destination folders. */
export function backupFixture(at = '2026-10-11T10:00:00.000Z', external = false) {
  const dir = mkdtempSync(join(tmpdir(), 'rms-backup-'));
  const f = kitchenFixture(join(dir, 'live', 'test.sqlite'), Number.MAX_SAFE_INTEGER, at);
  const externalPath = join(dir, 'separate');
  const config = readConfig({ RMS_ENV: 'test', RMS_DATABASE_PATH: f.config.databasePath, RMS_BACKUP_PATH: join(dir, 'backups'), ...(external ? { RMS_BACKUP_EXTERNAL_PATH: externalPath } : {}) });
  let clock = at;
  const now = () => clock;
  async function backup(options: BackupOptions = {}, trigger: 'manual' | 'scheduled' | 'close' = 'manual') {
    const id = transaction(f.db, () => requestBackupInTransaction(f.db, trigger, trigger === 'scheduled' ? null : f.owner.staff.id, clock));
    await runRequestedBackups(f.db, config, now, options);
    return backupRuns(f.db, config).runs.find(run => run.id === id)!;
  }
  const count = (table: string, db = f.db) => Number(db.prepare(`SELECT COUNT(*) n FROM ${table}`).get()!.n);
  return {
    dir, f, db: f.db, config, externalPath, now, backup, count,
    setClock: (value: string) => { clock = value; f.setClock(value); },
    plus: (minutes: number) => { clock = new Date(Date.parse(clock) + minutes * 60_000).toISOString(); f.setClock(clock); return clock; },
    close: () => { try { f.db.close(); } catch { /* already closed by the test */ } rmSync(dir, { recursive: true, force: true }); },
  };
}
