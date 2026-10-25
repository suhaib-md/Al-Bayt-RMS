import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readConfig } from '../src/server/config.js';
import { startBackupService } from '../src/server/backup-service.js';
import type { DatabaseExecutor } from '../src/server/db/executor.js';

test('a separate destination that hangs never stops local backups, and shutdown does not wait for it forever', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-backup-service-'));
  try {
    const config = readConfig({ RMS_ENV: 'test', RMS_DATABASE_PATH: join(dir, 'data', 'test.sqlite'), RMS_BACKUP_EXTERNAL_PATH: dir + '-separate' });
    let ticks = 0, probes = 0, release!: () => void;
    const stall = new Promise<void>(resolve => { release = resolve; });
    // The destination stalls inside the copy work, as a hung share or failing drive can.
    const executor = { backupTick: async () => { ticks++; }, backupExternalWork: () => { probes++; return stall.then(() => ({ copies: [], prune: [] })); }, finishBackupExternal: async () => {} } as unknown as DatabaseExecutor;
    const service = startBackupService(executor, config, 20);
    await new Promise(resolve => setTimeout(resolve, 300));
    assert(ticks >= 4, `local backups kept running (${ticks} cycles)`); assert.equal(probes, 1, 'a stalled destination is not started again while it is still busy');
    const stopped = await Promise.race([service.stop().then(() => true), new Promise(resolve => setTimeout(() => resolve(false), 8000))]);
    assert.equal(stopped, true, 'shutdown completes even though the destination never answers');
    release();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
