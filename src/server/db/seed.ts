import type { DatabaseSync } from 'node:sqlite';
import { transaction } from './database.js';

export function seedDevelopment(db: DatabaseSync) {
  const installation = db.prepare('SELECT environment FROM installation WHERE id = 1').get();
  if (!['development', 'training'].includes(String(installation?.environment))) throw new Error('Demo data is allowed only in a development or training database.');
  transaction(db, () => {
    db.prepare('INSERT OR IGNORE INTO menu_items (id, english_name, category) VALUES (?, ?, ?)')
      .run('demo-biryani', 'TEST Chicken Biryani', 'TEST Main courses');
    db.prepare('INSERT OR IGNORE INTO menu_variants (id, item_id, english_name, price_paise) VALUES (?, ?, ?, ?)')
      .run('demo-biryani-full', 'demo-biryani', 'Full', 18000);
    db.prepare('INSERT OR IGNORE INTO restaurant_tables (id, label, capacity) VALUES (?, ?, ?)')
      .run('demo-table-1', 'TEST Table 1', 4);
  });
}
