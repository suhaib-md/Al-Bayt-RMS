// One-off measurement helper (not a test): health-check cost with a year of hourly backup history.
import { randomUUID } from 'node:crypto';
import { recoveryStatus } from '../../src/server/backup.js';
import { backupFixture } from './backup-fixture.js';
const s = backupFixture();
try {
  const insertRun = s.db.prepare("INSERT INTO backup_runs(id,trigger_kind,reference,requested_at,actor_id) VALUES (?,'scheduled',?,?,NULL)");
  const insertRevision = s.db.prepare('INSERT INTO backup_revisions VALUES (?,?,?,?,?,?)');
  s.db.exec('BEGIN');
  for (let i = 0; i < 8760; i++) {
    const id = randomUUID(), at = new Date(Date.parse('2025-10-11T10:00:00.000Z') + i * 3_600_000).toISOString();
    insertRun.run(id, at.replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z') + '-' + id.slice(0, 8), at);
    insertRevision.run(id, 1, 'local', 'verified', at, JSON.stringify({ detail: 'x', snapshotAt: at, sizeBytes: 1, sha256: '0'.repeat(64) }));
    insertRevision.run(id, 2, 'external', 'verified', at, JSON.stringify({ detail: 'x' }));
    insertRevision.run(id, 3, 'local', 'pruned', at, JSON.stringify({ detail: 'x' }));
    if (i < 8700) insertRevision.run(id, 4, 'external', 'pruned', at, JSON.stringify({ detail: 'x' }));
  }
  s.db.exec('COMMIT');
  recoveryStatus(s.db, s.config, s.now());
  const started = performance.now(); for (let i = 0; i < 20; i++) recoveryStatus(s.db, s.config, s.now());
  console.log(JSON.stringify({ runs: 8760, msPerHealthCheck: Number(((performance.now() - started) / 20).toFixed(1)) }));
} finally { s.close(); }
