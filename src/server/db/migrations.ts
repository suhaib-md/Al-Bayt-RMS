// Add new numbered migrations; never edit an applied migration.
export const migrations = [{
  version: 1,
  name: 'operational_foundation',
  sql: `
    CREATE TABLE installation (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      environment TEXT NOT NULL CHECK (environment IN ('development','test','production')),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ) STRICT;
    CREATE TABLE staff (
      id TEXT PRIMARY KEY, display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('owner','operator','kitchen')),
      credential_hash TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ) STRICT;
    CREATE TABLE menu_items (
      id TEXT PRIMARY KEY, source_id TEXT UNIQUE, english_name TEXT NOT NULL,
      category TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
      available INTEGER NOT NULL DEFAULT 1 CHECK (available IN (0,1)),
      source_revision TEXT, version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0)
    ) STRICT;
    CREATE TABLE menu_variants (
      id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES menu_items(id),
      english_name TEXT NOT NULL, price_paise INTEGER NOT NULL CHECK (price_paise >= 0),
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1))
    ) STRICT;
    CREATE INDEX idx_menu_variants_item ON menu_variants(item_id);
    CREATE TABLE restaurant_tables (
      id TEXT PRIMARY KEY, label TEXT NOT NULL UNIQUE, capacity INTEGER NOT NULL CHECK (capacity > 0),
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1))
    ) STRICT;
    CREATE TABLE audit_events (
      id TEXT PRIMARY KEY, actor_id TEXT REFERENCES staff(id), approver_id TEXT REFERENCES staff(id),
      action TEXT NOT NULL, entity_id TEXT NOT NULL, request_id TEXT NOT NULL,
      details_json TEXT NOT NULL CHECK (json_valid(details_json)),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ) STRICT;
    CREATE INDEX idx_audit_entity ON audit_events(entity_id, created_at);
    CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT,'Audit events are append-only'); END;
    CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_events BEGIN SELECT RAISE(ABORT,'Audit events are append-only'); END;
  `,
}, {
  version: 2,
  name: 'training_identity_and_commands',
  sql: `
    ALTER TABLE installation RENAME TO installation_v1;
    CREATE TABLE installation (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      environment TEXT NOT NULL CHECK (environment IN ('development','test','training','production')),
      created_at TEXT NOT NULL
    ) STRICT;
    INSERT INTO installation SELECT * FROM installation_v1;
    DROP TABLE installation_v1;
    CREATE TABLE command_results (
      actor_id TEXT NOT NULL, request_key TEXT NOT NULL, fingerprint TEXT NOT NULL,
      result_json TEXT NOT NULL CHECK (json_valid(result_json)), created_at TEXT NOT NULL,
      PRIMARY KEY(actor_id, request_key)
    ) STRICT;
  `,
}] as const;
