import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { backupTick, runRequestedBackups, verifyBackupDirectory } from '../src/server/backup.js';
import { dayCloseFixture } from './helpers/day-close-fixture.js';

test('closing asks for a backup; a failed one keeps the close and says so until a later copy covers it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rms-close-')), f = dayCloseFixture(join(dir, 'live', 'test.sqlite')), config = Object.assign(f.config, { backupPath: join(dir, 'backups') });
  try {
    f.settled(); const done = f.closeExact(), state = () => f.day().lastClose!.backup; assert.equal(state().state, 'pending', 'never reported as saved before it is'); assert.equal(f.closed(done.closeId).backup.state, 'pending');
    await runRequestedBackups(f.db, config, f.ctx.now, { freeBytes: () => 4096 });
    assert.equal(state().state, 'failed'); assert.match(state().detail, /space/i); assert.equal(f.closed(done.closeId).cash!.countedPaise, 43050); assert.equal(f.rows('business_day_closes'), 1); assert.equal(f.day().active, null);
    assert(!state().detail.includes(dir), 'no machine paths');
    f.setClock('2026-10-25T10:30:00.000Z'); f.relogin(); await backupTick(f.db, config, f.ctx.now); assert.equal(state().state, 'verified-later'); assert.equal(state().at, '2026-10-25T10:30:00.000Z'); assert.equal(f.closed(done.closeId).backup.state, 'verified-later');
    f.openDay(43050, '2026-10-26T10:00:00.000Z'); const second = f.closeExact(); await runRequestedBackups(f.db, config, f.ctx.now); assert.equal(state().state, 'verified');
    const reference = String(f.db.prepare('SELECT reference FROM backup_runs WHERE id=?').get(second.backupRunId)!.reference), manifest = verifyBackupDirectory(join(config.backupPath, reference)); assert.equal(manifest.trigger, 'close'); assert.equal(manifest.counts.business_day_closes, 2, 'the copy contains the close it was taken for');
  } finally { f.db.close(); rmSync(dir, { recursive: true, force: true }); }
});
