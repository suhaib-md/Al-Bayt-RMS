import type { DatabaseSync } from 'node:sqlite';

/** Opening a day looks at earlier closes. Setups that stop at an older migration get an empty, temporary stand-in for that table, so the file keeps its old schema. */
export function beforeDayClose<T>(db: DatabaseSync, work: () => T): T {
  if (db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='business_day_closes'").get()) return work();
  db.exec('CREATE TEMP TABLE business_day_closes(ordinal INTEGER, id TEXT, day_id TEXT, actor_id TEXT, approver_id TEXT)');
  try { return work(); } finally { db.exec('DROP TABLE temp.business_day_closes'); }
}
