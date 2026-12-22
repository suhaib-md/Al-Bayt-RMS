import type { DatabaseSync } from 'node:sqlite';

export const activeDay = (db: DatabaseSync) => { const row = db.prepare("SELECT day_id FROM active_business_day WHERE location_id='main'").get(); return row ? String(row.day_id) : null; };
/** Goes up whenever a day opens or closes, or cash is put in or taken out, so other devices can be told to look again. */
export const dayCursor = (db: DatabaseSync) => Number(db.prepare('SELECT (SELECT COUNT(*) FROM business_days)+(SELECT COUNT(*) FROM business_day_closes)+(SELECT COUNT(*) FROM cash_movements) n').get()!.n);
/**
 * Work belongs to the open day, or was still open at the last close and approved to continue.
 * Unfinished work is listed again at every close, so only the latest one matters. It keeps its own trading date.
 */
export function continuesToday(db: DatabaseSync, kind: 'order' | 'table', id: string, dayId: string): boolean {
  const today = activeDay(db);
  if (!today) return false;
  return today === dayId || !!db.prepare('SELECT 1 FROM business_day_close_items WHERE kind=? AND entity_id=? AND close_id=(SELECT id FROM business_day_closes ORDER BY ordinal DESC LIMIT 1)').get(kind, id);
}
