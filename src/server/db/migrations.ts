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
}, {
  version: 3,
  name: 'staff_access_sessions_and_approvals',
  sql: `
    ALTER TABLE staff ADD COLUMN login_id TEXT;
    ALTER TABLE staff ADD COLUMN credential_kind TEXT NOT NULL DEFAULT 'password' CHECK (credential_kind IN ('password','pin'));
    ALTER TABLE staff ADD COLUMN credential_version INTEGER NOT NULL DEFAULT 1 CHECK (credential_version > 0);
    ALTER TABLE staff ADD COLUMN failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0);
    ALTER TABLE staff ADD COLUMN locked_until TEXT;
    ALTER TABLE staff ADD COLUMN disabled_reason TEXT;
    ALTER TABLE staff ADD COLUMN updated_at TEXT;
    CREATE UNIQUE INDEX idx_staff_login_id ON staff(lower(login_id)) WHERE login_id IS NOT NULL;

    CREATE TABLE auth_sessions (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      csrf_hash TEXT NOT NULL,
      staff_id TEXT NOT NULL REFERENCES staff(id),
      credential_version INTEGER NOT NULL,
      device_label TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      locked_at TEXT,
      revoked_at TEXT,
      revoked_by TEXT REFERENCES staff(id)
    ) STRICT;
    CREATE INDEX idx_auth_sessions_staff ON auth_sessions(staff_id, revoked_at, expires_at);

    CREATE TABLE auth_attempts (
      id TEXT PRIMARY KEY,
      staff_id TEXT REFERENCES staff(id),
      login_key TEXT NOT NULL,
      source_hash TEXT NOT NULL,
      succeeded INTEGER NOT NULL CHECK (succeeded IN (0,1)),
      result_code TEXT NOT NULL,
      created_at TEXT NOT NULL
    ) STRICT;
    CREATE INDEX idx_auth_attempts_account_time ON auth_attempts(login_key, created_at);
    CREATE TRIGGER auth_attempts_no_update BEFORE UPDATE ON auth_attempts BEGIN SELECT RAISE(ABORT,'Authentication attempts are append-only'); END;
    CREATE TRIGGER auth_attempts_no_delete BEFORE DELETE ON auth_attempts BEGIN SELECT RAISE(ABORT,'Authentication attempts are append-only'); END;

    CREATE TABLE approval_grants (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      requester_id TEXT NOT NULL REFERENCES staff(id),
      approver_id TEXT NOT NULL REFERENCES staff(id),
      action TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      entity_version INTEGER NOT NULL CHECK (entity_version > 0),
      amount_paise INTEGER CHECK (amount_paise IS NULL OR amount_paise >= 0),
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      consumed_at TEXT
    ) STRICT;
    CREATE INDEX idx_approval_requester ON approval_grants(requester_id, expires_at, consumed_at);
  `,
}, {
  version: 4,
  name: 'approval_grant_immutability',
  sql: `
    CREATE TRIGGER approval_grants_consume_only BEFORE UPDATE ON approval_grants
    WHEN NEW.id IS NOT OLD.id
      OR NEW.token_hash IS NOT OLD.token_hash
      OR NEW.requester_id IS NOT OLD.requester_id
      OR NEW.approver_id IS NOT OLD.approver_id
      OR NEW.action IS NOT OLD.action
      OR NEW.entity_id IS NOT OLD.entity_id
      OR NEW.entity_version IS NOT OLD.entity_version
      OR NEW.amount_paise IS NOT OLD.amount_paise
      OR NEW.reason IS NOT OLD.reason
      OR NEW.created_at IS NOT OLD.created_at
      OR NEW.expires_at IS NOT OLD.expires_at
      OR OLD.consumed_at IS NOT NULL
      OR NEW.consumed_at IS NULL
    BEGIN SELECT RAISE(ABORT,'Approval grants are immutable except first consumption'); END;
    CREATE TRIGGER approval_grants_no_delete BEFORE DELETE ON approval_grants BEGIN SELECT RAISE(ABORT,'Approval grants are append-only'); END;
  `,
}, {
  version: 5,
  name: 'immutable_restaurant_settings_revisions',
  sql: `
    CREATE TABLE settings_revisions (
      id TEXT PRIMARY KEY,
      version INTEGER NOT NULL UNIQUE CHECK (version > 0),
      effective_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      actor_id TEXT NOT NULL REFERENCES staff(id),
      approver_id TEXT NOT NULL REFERENCES staff(id),
      reason TEXT NOT NULL,
      payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
      payload_version INTEGER NOT NULL CHECK (payload_version = 1)
    ) STRICT;
    CREATE INDEX idx_settings_effective ON settings_revisions(effective_at,version);
    CREATE TRIGGER settings_no_update BEFORE UPDATE ON settings_revisions BEGIN SELECT RAISE(ABORT,'Settings revisions are immutable'); END;
    CREATE TRIGGER settings_no_delete BEFORE DELETE ON settings_revisions BEGIN SELECT RAISE(ABORT,'Settings revisions are append-only'); END;
  `,
}, {
  version: 6,
  name: 'immutable_local_catalogue',
  sql: `
    CREATE TABLE catalogue_revisions (
      id TEXT PRIMARY KEY, version INTEGER NOT NULL UNIQUE CHECK(version>0),
      created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id),
      action TEXT NOT NULL, reason TEXT NOT NULL,
      payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), payload_version INTEGER NOT NULL CHECK(payload_version=1)
    ) STRICT;
    CREATE TRIGGER catalogue_no_update BEFORE UPDATE ON catalogue_revisions BEGIN SELECT RAISE(ABORT,'Catalogue revisions are immutable'); END;
    CREATE TRIGGER catalogue_no_delete BEFORE DELETE ON catalogue_revisions BEGIN SELECT RAISE(ABORT,'Catalogue revisions are append-only'); END;
    CREATE TABLE catalogue_override_expirations (override_id TEXT PRIMARY KEY, expired_at TEXT NOT NULL) STRICT;
    CREATE TRIGGER catalogue_expiry_no_update BEFORE UPDATE ON catalogue_override_expirations BEGIN SELECT RAISE(ABORT,'Expiry records are immutable'); END;
    CREATE TRIGGER catalogue_expiry_no_delete BEFORE DELETE ON catalogue_override_expirations BEGIN SELECT RAISE(ABORT,'Expiry records are append-only'); END;
  `,
}, {
  version: 7,
  name: 'explicit_business_day_opening',
  sql: `
    CREATE TABLE business_days (
      id TEXT PRIMARY KEY, version INTEGER NOT NULL UNIQUE CHECK(version>0),
      location_id TEXT NOT NULL CHECK(location_id='main'),
      trading_date TEXT NOT NULL CHECK(length(trading_date)=10),
      opening_float_paise INTEGER NOT NULL CHECK(opening_float_paise BETWEEN 0 AND 1000000000),
      opened_by TEXT NOT NULL REFERENCES staff(id), opener_name TEXT NOT NULL, opened_at TEXT NOT NULL,
      settings_version INTEGER REFERENCES settings_revisions(version),
      origin TEXT NOT NULL CHECK(origin='test'), policy_json TEXT NOT NULL CHECK(json_valid(policy_json))
    ) STRICT;
    CREATE TABLE active_business_day (
      location_id TEXT PRIMARY KEY CHECK(location_id='main'),
      day_id TEXT NOT NULL UNIQUE REFERENCES business_days(id)
    ) STRICT;
    CREATE TRIGGER business_day_no_update BEFORE UPDATE ON business_days BEGIN SELECT RAISE(ABORT,'Opening records are immutable'); END;
    CREATE TRIGGER business_day_no_delete BEFORE DELETE ON business_days BEGIN SELECT RAISE(ABORT,'Opening records are append-only'); END;
    CREATE TRIGGER active_day_no_update BEFORE UPDATE ON active_business_day BEGIN SELECT RAISE(ABORT,'Day closing is not implemented'); END;
    CREATE TRIGGER active_day_no_delete BEFORE DELETE ON active_business_day BEGIN SELECT RAISE(ABORT,'Day closing is not implemented'); END;
  `,
}, {
  version: 8,
  name: 'durable_table_sessions_and_work_boundary',
  sql: `
    CREATE TABLE table_sessions (id TEXT PRIMARY KEY, day_id TEXT NOT NULL REFERENCES business_days(id), opened_by TEXT NOT NULL REFERENCES staff(id), opened_at TEXT NOT NULL, origin TEXT NOT NULL CHECK(origin='test')) STRICT;
    CREATE TABLE table_session_revisions (session_id TEXT NOT NULL REFERENCES table_sessions(id), version INTEGER NOT NULL CHECK(version>0), created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), reason TEXT NOT NULL, payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), PRIMARY KEY(session_id,version)) STRICT;
    CREATE TABLE table_assignments (table_id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES table_sessions(id)) STRICT;
    CREATE INDEX idx_table_assignment_session ON table_assignments(session_id);
    CREATE TABLE table_session_merges (source_id TEXT PRIMARY KEY REFERENCES table_sessions(id), target_id TEXT NOT NULL REFERENCES table_sessions(id), CHECK(source_id<>target_id)) STRICT;
    CREATE INDEX idx_session_merge_target ON table_session_merges(target_id);
    CREATE TABLE table_session_events (seq INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT NOT NULL REFERENCES table_sessions(id), action TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), created_at TEXT NOT NULL, payload_json TEXT NOT NULL CHECK(json_valid(payload_json))) STRICT;
    CREATE TABLE session_order_refs (order_id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES table_sessions(id)) STRICT;
    CREATE INDEX idx_session_order_refs ON session_order_refs(session_id);
    CREATE TABLE session_work_revisions (order_id TEXT NOT NULL REFERENCES session_order_refs(order_id), version INTEGER NOT NULL CHECK(version>0), created_at TEXT NOT NULL, payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), PRIMARY KEY(order_id,version)) STRICT;
    CREATE TRIGGER table_sessions_no_update BEFORE UPDATE ON table_sessions BEGIN SELECT RAISE(ABORT,'Session headers are immutable'); END;
    CREATE TRIGGER table_sessions_no_delete BEFORE DELETE ON table_sessions BEGIN SELECT RAISE(ABORT,'Session headers are retained'); END;
    CREATE TRIGGER session_revisions_no_update BEFORE UPDATE ON table_session_revisions BEGIN SELECT RAISE(ABORT,'Session history is immutable'); END;
    CREATE TRIGGER session_revisions_no_delete BEFORE DELETE ON table_session_revisions BEGIN SELECT RAISE(ABORT,'Session history is retained'); END;
    CREATE TRIGGER session_events_no_update BEFORE UPDATE ON table_session_events BEGIN SELECT RAISE(ABORT,'Session events are immutable'); END;
    CREATE TRIGGER session_events_no_delete BEFORE DELETE ON table_session_events BEGIN SELECT RAISE(ABORT,'Session events are retained'); END;
    CREATE TRIGGER session_merges_no_update BEFORE UPDATE ON table_session_merges BEGIN SELECT RAISE(ABORT,'Session lineage is immutable'); END;
    CREATE TRIGGER session_merges_no_delete BEFORE DELETE ON table_session_merges BEGIN SELECT RAISE(ABORT,'Session lineage is retained'); END;
    CREATE TRIGGER session_refs_no_update BEFORE UPDATE ON session_order_refs BEGIN SELECT RAISE(ABORT,'Original order/session links are immutable'); END;
    CREATE TRIGGER session_refs_no_delete BEFORE DELETE ON session_order_refs BEGIN SELECT RAISE(ABORT,'Original order/session links are retained'); END;
    CREATE TRIGGER session_work_no_update BEFORE UPDATE ON session_work_revisions BEGIN SELECT RAISE(ABORT,'Work snapshots are immutable'); END;
    CREATE TRIGGER session_work_no_delete BEFORE DELETE ON session_work_revisions BEGIN SELECT RAISE(ABORT,'Work snapshots are retained'); END;
  `,
}, {
  version: 9,
  name: 'durable_order_snapshots_and_dependency_contract',
  sql: `
    CREATE TABLE orders (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, reference TEXT NOT NULL UNIQUE, day_id TEXT NOT NULL REFERENCES business_days(id), day_sequence INTEGER NOT NULL CHECK(day_sequence BETWEEN 1 AND 999999), session_id TEXT REFERENCES table_sessions(id), kind TEXT NOT NULL CHECK(kind IN ('dine-in','takeaway')), source TEXT NOT NULL CHECK(source IN ('counter','whatsapp')), source_reference TEXT, created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), actor_name TEXT NOT NULL, origin TEXT NOT NULL CHECK(origin='test'), UNIQUE(day_id,day_sequence)) STRICT;
    CREATE INDEX idx_orders_day ON orders(day_id,ordinal);
    CREATE INDEX idx_orders_session ON orders(session_id);
    CREATE TABLE order_lines (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), intent_id TEXT NOT NULL, position INTEGER NOT NULL CHECK(position>=0), snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)), created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), UNIQUE(order_id,intent_id), UNIQUE(order_id,position)) STRICT;
    CREATE TABLE order_revisions (order_id TEXT NOT NULL REFERENCES orders(id), version INTEGER NOT NULL CHECK(version>0), created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), action TEXT NOT NULL, reason TEXT NOT NULL, payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), PRIMARY KEY(order_id,version)) STRICT;
    CREATE TABLE order_events (seq INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL REFERENCES orders(id), version INTEGER NOT NULL, created_at TEXT NOT NULL) STRICT;
    CREATE TABLE order_dependency_revisions (order_id TEXT NOT NULL REFERENCES orders(id), version INTEGER NOT NULL CHECK(version>0), created_at TEXT NOT NULL, payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), PRIMARY KEY(order_id,version)) STRICT;
    CREATE TRIGGER orders_no_update BEFORE UPDATE ON orders BEGIN SELECT RAISE(ABORT,'Order identities are immutable'); END;
    CREATE TRIGGER orders_no_delete BEFORE DELETE ON orders BEGIN SELECT RAISE(ABORT,'Orders are retained'); END;
    CREATE TRIGGER order_lines_no_update BEFORE UPDATE ON order_lines BEGIN SELECT RAISE(ABORT,'Accepted line snapshots are immutable'); END;
    CREATE TRIGGER order_lines_no_delete BEFORE DELETE ON order_lines BEGIN SELECT RAISE(ABORT,'Accepted lines are retained'); END;
    CREATE TRIGGER order_revisions_no_update BEFORE UPDATE ON order_revisions BEGIN SELECT RAISE(ABORT,'Order history is immutable'); END;
    CREATE TRIGGER order_revisions_no_delete BEFORE DELETE ON order_revisions BEGIN SELECT RAISE(ABORT,'Order history is retained'); END;
    CREATE TRIGGER order_events_no_update BEFORE UPDATE ON order_events BEGIN SELECT RAISE(ABORT,'Order events are immutable'); END;
    CREATE TRIGGER order_events_no_delete BEFORE DELETE ON order_events BEGIN SELECT RAISE(ABORT,'Order events are retained'); END;
    CREATE TRIGGER order_dependencies_no_update BEFORE UPDATE ON order_dependency_revisions BEGIN SELECT RAISE(ABORT,'Order dependencies are immutable'); END;
    CREATE TRIGGER order_dependencies_no_delete BEFORE DELETE ON order_dependency_revisions BEGIN SELECT RAISE(ABORT,'Order dependencies are retained'); END;
  `,
}, {
  version: 10,
  name: 'kitchen_documents_and_durable_print_attempts',
  sql: `
    CREATE TABLE kitchen_documents (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, kind TEXT NOT NULL CHECK(kind IN ('dispatch','amendment','test')), day_id TEXT REFERENCES business_days(id), day_sequence INTEGER, order_id TEXT REFERENCES orders(id), original_ticket_id TEXT REFERENCES kitchen_documents(id), reference TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), UNIQUE(day_id,day_sequence)) STRICT;
    CREATE INDEX idx_kitchen_order ON kitchen_documents(order_id,ordinal);
    CREATE TABLE kitchen_acknowledgements (ticket_id TEXT PRIMARY KEY REFERENCES kitchen_documents(id), actor_id TEXT NOT NULL REFERENCES staff(id), created_at TEXT NOT NULL) STRICT;
    CREATE TABLE print_jobs (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, document_id TEXT NOT NULL REFERENCES kitchen_documents(id), created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), payload_json TEXT NOT NULL CHECK(json_valid(payload_json))) STRICT;
    CREATE INDEX idx_print_document ON print_jobs(document_id,ordinal);
    CREATE TABLE print_revisions (job_id TEXT NOT NULL REFERENCES print_jobs(id), version INTEGER NOT NULL CHECK(version>0), state TEXT NOT NULL CHECK(state IN ('pending','sending','adapter-accepted','failed','uncertain','manually-resolved')), created_at TEXT NOT NULL, actor TEXT NOT NULL, payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), PRIMARY KEY(job_id,version)) STRICT;
    CREATE TABLE print_events (seq INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL) STRICT;
    CREATE TRIGGER kitchen_documents_no_update BEFORE UPDATE ON kitchen_documents BEGIN SELECT RAISE(ABORT,'Kitchen documents are immutable'); END;
    CREATE TRIGGER kitchen_documents_no_delete BEFORE DELETE ON kitchen_documents BEGIN SELECT RAISE(ABORT,'Kitchen documents are retained'); END;
    CREATE TRIGGER kitchen_ack_no_update BEFORE UPDATE ON kitchen_acknowledgements BEGIN SELECT RAISE(ABORT,'Acknowledgements are immutable'); END;
    CREATE TRIGGER kitchen_ack_no_delete BEFORE DELETE ON kitchen_acknowledgements BEGIN SELECT RAISE(ABORT,'Acknowledgements are retained'); END;
    CREATE TRIGGER print_jobs_no_update BEFORE UPDATE ON print_jobs BEGIN SELECT RAISE(ABORT,'Print requests are immutable'); END;
    CREATE TRIGGER print_jobs_no_delete BEFORE DELETE ON print_jobs BEGIN SELECT RAISE(ABORT,'Print requests are retained'); END;
    CREATE TRIGGER print_revisions_no_update BEFORE UPDATE ON print_revisions BEGIN SELECT RAISE(ABORT,'Print attempts are immutable'); END;
    CREATE TRIGGER print_revisions_no_delete BEFORE DELETE ON print_revisions BEGIN SELECT RAISE(ABORT,'Print attempts are retained'); END;
    CREATE TRIGGER print_events_no_update BEFORE UPDATE ON print_events BEGIN SELECT RAISE(ABORT,'Print events are immutable'); END;
    CREATE TRIGGER print_events_no_delete BEFORE DELETE ON print_events BEGIN SELECT RAISE(ABORT,'Print events are retained'); END;
  `,
}, {
  version: 11,
  name: 'backup_runs_and_restore_events',
  sql: `
    CREATE TABLE backup_runs (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, trigger_kind TEXT NOT NULL CHECK(trigger_kind IN ('manual','scheduled','close')), reference TEXT NOT NULL UNIQUE, requested_at TEXT NOT NULL, actor_id TEXT REFERENCES staff(id)) STRICT;
    CREATE TABLE backup_revisions (run_id TEXT NOT NULL REFERENCES backup_runs(id), version INTEGER NOT NULL CHECK(version>0), scope TEXT NOT NULL CHECK(scope IN ('local','external')), state TEXT NOT NULL CHECK(state IN ('requested','running','verified','failed','pruned')), created_at TEXT NOT NULL, payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), PRIMARY KEY(run_id,version)) STRICT;
    CREATE TABLE restore_events (id TEXT PRIMARY KEY, restored_at TEXT NOT NULL, backup_id TEXT NOT NULL, backup_reference TEXT NOT NULL, backup_created_at TEXT NOT NULL, payload_json TEXT NOT NULL CHECK(json_valid(payload_json))) STRICT;
    CREATE TRIGGER backup_runs_no_update BEFORE UPDATE ON backup_runs BEGIN SELECT RAISE(ABORT,'Backup requests are immutable'); END;
    CREATE TRIGGER backup_runs_no_delete BEFORE DELETE ON backup_runs BEGIN SELECT RAISE(ABORT,'Backup requests are retained'); END;
    CREATE TRIGGER backup_revisions_no_update BEFORE UPDATE ON backup_revisions BEGIN SELECT RAISE(ABORT,'Backup outcomes are immutable'); END;
    CREATE TRIGGER backup_revisions_no_delete BEFORE DELETE ON backup_revisions BEGIN SELECT RAISE(ABORT,'Backup outcomes are retained'); END;
    CREATE TRIGGER restore_events_no_update BEFORE UPDATE ON restore_events BEGIN SELECT RAISE(ABORT,'Restore events are immutable'); END;
    CREATE TRIGGER restore_events_no_delete BEFORE DELETE ON restore_events BEGIN SELECT RAISE(ABORT,'Restore events are retained'); END;
  `,
}, {
  version: 12,
  name: 'backup_outcome_state_index',
  sql: `
    CREATE INDEX idx_backup_revisions_state ON backup_revisions(scope,state,run_id);
  `,
}, {
  version: 13,
  name: 'printable_bill_documents_and_invoices',
  // Widens the printable-document kinds so bills share the durable print queue; uses SQLite's documented table rebuild.
  rebuild: true,
  sql: `
    CREATE TABLE kitchen_documents_v13 (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, kind TEXT NOT NULL CHECK(kind IN ('dispatch','amendment','test','draft-bill','invoice')), day_id TEXT REFERENCES business_days(id), day_sequence INTEGER, order_id TEXT REFERENCES orders(id), original_ticket_id TEXT REFERENCES kitchen_documents(id), reference TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), UNIQUE(day_id,day_sequence)) STRICT;
    INSERT INTO kitchen_documents_v13 (ordinal,id,kind,day_id,day_sequence,order_id,original_ticket_id,reference,created_at,actor_id,payload_json) SELECT ordinal,id,kind,day_id,day_sequence,order_id,original_ticket_id,reference,created_at,actor_id,payload_json FROM kitchen_documents;
    DROP TABLE kitchen_documents;
    ALTER TABLE kitchen_documents_v13 RENAME TO kitchen_documents;
    CREATE INDEX idx_kitchen_order ON kitchen_documents(order_id,ordinal);
    CREATE TRIGGER kitchen_documents_no_update BEFORE UPDATE ON kitchen_documents BEGIN SELECT RAISE(ABORT,'Kitchen documents are immutable'); END;
    CREATE TRIGGER kitchen_documents_no_delete BEFORE DELETE ON kitchen_documents BEGIN SELECT RAISE(ABORT,'Kitchen documents are retained'); END;
    CREATE TABLE invoices (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, number TEXT NOT NULL UNIQUE CHECK(length(number) BETWEEN 1 AND 16), series TEXT NOT NULL, financial_year TEXT NOT NULL, sequence INTEGER NOT NULL CHECK(sequence>0), order_id TEXT NOT NULL REFERENCES orders(id), day_id TEXT NOT NULL REFERENCES business_days(id), document_id TEXT NOT NULL UNIQUE REFERENCES kitchen_documents(id), issued_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), payable_paise INTEGER NOT NULL CHECK(payable_paise>=0), origin TEXT NOT NULL CHECK(origin IN ('test','configured')), payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), UNIQUE(series,financial_year,sequence)) STRICT;
    CREATE INDEX idx_invoices_order ON invoices(order_id,ordinal);
    CREATE TABLE invoice_allocations (invoice_id TEXT NOT NULL REFERENCES invoices(id), order_id TEXT NOT NULL REFERENCES orders(id), line_ref TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0), PRIMARY KEY(invoice_id,line_ref)) STRICT;
    CREATE INDEX idx_invoice_allocations_order ON invoice_allocations(order_id,line_ref);
    CREATE TRIGGER invoices_no_update BEFORE UPDATE ON invoices BEGIN SELECT RAISE(ABORT,'Issued invoices are immutable'); END;
    CREATE TRIGGER invoices_no_delete BEFORE DELETE ON invoices BEGIN SELECT RAISE(ABORT,'Issued invoices are retained'); END;
    CREATE TRIGGER invoice_allocations_no_update BEFORE UPDATE ON invoice_allocations BEGIN SELECT RAISE(ABORT,'Invoice allocations are immutable'); END;
    CREATE TRIGGER invoice_allocations_no_delete BEFORE DELETE ON invoice_allocations BEGIN SELECT RAISE(ABORT,'Invoice allocations are retained'); END;
  `,
}, {
  version: 14,
  name: 'payments_exceptions_and_drawer',
  sql: `
    CREATE TABLE payments (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, invoice_id TEXT NOT NULL REFERENCES invoices(id), order_id TEXT NOT NULL REFERENCES orders(id), day_id TEXT NOT NULL REFERENCES business_days(id), method TEXT NOT NULL CHECK(method IN ('cash','upi')), amount_paise INTEGER NOT NULL CHECK(amount_paise>0), tendered_paise INTEGER, change_paise INTEGER, reference TEXT, replaces_id TEXT UNIQUE REFERENCES payments(id), created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), CHECK((method='cash' AND tendered_paise IS NOT NULL AND change_paise IS NOT NULL AND change_paise>=0 AND tendered_paise-change_paise=amount_paise AND reference IS NULL) OR (method='upi' AND tendered_paise IS NULL AND change_paise IS NULL))) STRICT;
    CREATE TABLE payment_events (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, payment_id TEXT NOT NULL REFERENCES payments(id), version INTEGER NOT NULL CHECK(version>0), state TEXT NOT NULL CHECK(state IN ('pending','confirmed','rejected','reversed')), day_id TEXT NOT NULL REFERENCES business_days(id), reference TEXT, created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), UNIQUE(payment_id,version)) STRICT;
    CREATE INDEX idx_payments_invoice ON payments(invoice_id,ordinal);
    CREATE INDEX idx_payments_order ON payments(order_id,ordinal);
    CREATE INDEX idx_payments_reference ON payments(reference) WHERE reference IS NOT NULL;
    CREATE INDEX idx_payment_events_reference ON payment_events(reference) WHERE reference IS NOT NULL;
    CREATE INDEX idx_payment_events_day ON payment_events(day_id,state);
    CREATE TRIGGER payments_within_invoice BEFORE INSERT ON payments WHEN NEW.amount_paise + (SELECT COALESCE(SUM(p.amount_paise),0) FROM payments p WHERE p.invoice_id=NEW.invoice_id AND (SELECT e.state FROM payment_events e WHERE e.payment_id=p.id ORDER BY e.version DESC LIMIT 1) IN ('pending','confirmed')) > (SELECT payable_paise FROM invoices WHERE id=NEW.invoice_id) BEGIN SELECT RAISE(ABORT,'Payments cannot exceed the invoice'); END;
    CREATE TRIGGER payment_events_in_order BEFORE INSERT ON payment_events WHEN NOT COALESCE((NEW.version=1 AND NEW.state IN ('pending','confirmed') AND NOT EXISTS(SELECT 1 FROM payment_events WHERE payment_id=NEW.payment_id)) OR (SELECT e.version=NEW.version-1 AND ((e.state='pending' AND NEW.state IN ('confirmed','rejected')) OR (e.state='confirmed' AND NEW.state='reversed')) FROM payment_events e WHERE e.payment_id=NEW.payment_id ORDER BY e.version DESC LIMIT 1),0) BEGIN SELECT RAISE(ABORT,'Payment states must follow in order'); END;
    CREATE TABLE payment_exceptions (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, kind TEXT NOT NULL CHECK(kind IN ('reused-reference','statement-difference')), payment_id TEXT REFERENCES payments(id), day_id TEXT REFERENCES business_days(id), created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), payload_json TEXT NOT NULL CHECK(json_valid(payload_json))) STRICT;
    CREATE INDEX idx_payment_exceptions_payment ON payment_exceptions(payment_id);
    CREATE TABLE payment_exception_events (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, exception_id TEXT NOT NULL REFERENCES payment_exceptions(id), version INTEGER NOT NULL CHECK(version>0), state TEXT NOT NULL CHECK(state IN ('open','investigating','resolved')), note TEXT NOT NULL, created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), UNIQUE(exception_id,version)) STRICT;
    CREATE TABLE drawer_events (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, payment_id TEXT UNIQUE REFERENCES payments(id), day_id TEXT NOT NULL REFERENCES business_days(id), outcome TEXT NOT NULL CHECK(outcome IN ('simulated')), reason TEXT NOT NULL, created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id)) STRICT;
    CREATE TRIGGER payments_no_update BEFORE UPDATE ON payments BEGIN SELECT RAISE(ABORT,'Payments are immutable'); END;
    CREATE TRIGGER payments_no_delete BEFORE DELETE ON payments BEGIN SELECT RAISE(ABORT,'Payments are retained'); END;
    CREATE TRIGGER payment_events_no_update BEFORE UPDATE ON payment_events BEGIN SELECT RAISE(ABORT,'Payment history is immutable'); END;
    CREATE TRIGGER payment_events_no_delete BEFORE DELETE ON payment_events BEGIN SELECT RAISE(ABORT,'Payment history is retained'); END;
    CREATE TRIGGER payment_exceptions_no_update BEFORE UPDATE ON payment_exceptions BEGIN SELECT RAISE(ABORT,'Payment exceptions are immutable'); END;
    CREATE TRIGGER payment_exceptions_no_delete BEFORE DELETE ON payment_exceptions BEGIN SELECT RAISE(ABORT,'Payment exceptions are retained'); END;
    CREATE TRIGGER payment_exception_events_no_update BEFORE UPDATE ON payment_exception_events BEGIN SELECT RAISE(ABORT,'Exception history is immutable'); END;
    CREATE TRIGGER payment_exception_events_no_delete BEFORE DELETE ON payment_exception_events BEGIN SELECT RAISE(ABORT,'Exception history is retained'); END;
    CREATE TRIGGER drawer_events_no_update BEFORE UPDATE ON drawer_events BEGIN SELECT RAISE(ABORT,'Drawer openings are immutable'); END;
    CREATE TRIGGER drawer_events_no_delete BEFORE DELETE ON drawer_events BEGIN SELECT RAISE(ABORT,'Drawer openings are retained'); END;
  `,
}, {
  version: 15,
  name: 'credit_notes_and_refunds',
  // Credit notes share the durable print queue, so the printable kinds widen once more through SQLite's table rebuild.
  rebuild: true,
  sql: `
    CREATE TABLE kitchen_documents_v15 (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, kind TEXT NOT NULL CHECK(kind IN ('dispatch','amendment','test','draft-bill','invoice','credit-note')), day_id TEXT REFERENCES business_days(id), day_sequence INTEGER, order_id TEXT REFERENCES orders(id), original_ticket_id TEXT REFERENCES kitchen_documents(id), reference TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), UNIQUE(day_id,day_sequence)) STRICT;
    INSERT INTO kitchen_documents_v15 (ordinal,id,kind,day_id,day_sequence,order_id,original_ticket_id,reference,created_at,actor_id,payload_json) SELECT ordinal,id,kind,day_id,day_sequence,order_id,original_ticket_id,reference,created_at,actor_id,payload_json FROM kitchen_documents;
    DROP TABLE kitchen_documents;
    ALTER TABLE kitchen_documents_v15 RENAME TO kitchen_documents;
    CREATE INDEX idx_kitchen_order ON kitchen_documents(order_id,ordinal);
    CREATE TRIGGER kitchen_documents_no_update BEFORE UPDATE ON kitchen_documents BEGIN SELECT RAISE(ABORT,'Kitchen documents are immutable'); END;
    CREATE TRIGGER kitchen_documents_no_delete BEFORE DELETE ON kitchen_documents BEGIN SELECT RAISE(ABORT,'Kitchen documents are retained'); END;
    CREATE TABLE credit_notes (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, number TEXT NOT NULL UNIQUE CHECK(length(number) BETWEEN 1 AND 16), series TEXT NOT NULL, financial_year TEXT NOT NULL, sequence INTEGER NOT NULL CHECK(sequence>0), invoice_id TEXT NOT NULL REFERENCES invoices(id), order_id TEXT NOT NULL REFERENCES orders(id), day_id TEXT NOT NULL REFERENCES business_days(id), document_id TEXT NOT NULL UNIQUE REFERENCES kitchen_documents(id), issued_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), approver_id TEXT NOT NULL REFERENCES staff(id), total_paise INTEGER NOT NULL CHECK(total_paise>=0), reason TEXT NOT NULL, payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), UNIQUE(series,financial_year,sequence)) STRICT;
    CREATE INDEX idx_credit_notes_invoice ON credit_notes(invoice_id,ordinal);
    CREATE INDEX idx_credit_notes_day ON credit_notes(day_id);
    CREATE TABLE credit_lines (credit_id TEXT NOT NULL REFERENCES credit_notes(id), invoice_id TEXT NOT NULL REFERENCES invoices(id), order_id TEXT NOT NULL REFERENCES orders(id), line_ref TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>=0), next TEXT NOT NULL CHECK(next IN ('final','release')), total_paise INTEGER NOT NULL CHECK(total_paise>=0), PRIMARY KEY(credit_id,line_ref)) STRICT;
    CREATE INDEX idx_credit_lines_invoice ON credit_lines(invoice_id,line_ref);
    CREATE INDEX idx_credit_lines_order ON credit_lines(order_id,line_ref);
    CREATE TRIGGER credit_notes_within_invoice BEFORE INSERT ON credit_notes WHEN NEW.total_paise + (SELECT COALESCE(SUM(c.total_paise),0) FROM credit_notes c WHERE c.invoice_id=NEW.invoice_id) > (SELECT payable_paise FROM invoices WHERE id=NEW.invoice_id) BEGIN SELECT RAISE(ABORT,'Credits cannot exceed the invoice'); END;
    CREATE TRIGGER credit_lines_within_invoice BEFORE INSERT ON credit_lines WHEN NEW.quantity + (SELECT COALESCE(SUM(l.quantity),0) FROM credit_lines l WHERE l.invoice_id=NEW.invoice_id AND l.line_ref=NEW.line_ref) > COALESCE((SELECT a.quantity FROM invoice_allocations a WHERE a.invoice_id=NEW.invoice_id AND a.line_ref=NEW.line_ref),0) BEGIN SELECT RAISE(ABORT,'Credits cannot exceed the billed quantity'); END;
    CREATE TABLE refunds (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, payment_id TEXT NOT NULL REFERENCES payments(id), invoice_id TEXT NOT NULL REFERENCES invoices(id), order_id TEXT NOT NULL REFERENCES orders(id), day_id TEXT NOT NULL REFERENCES business_days(id), method TEXT NOT NULL CHECK(method IN ('cash','upi')), destination TEXT NOT NULL, amount_paise INTEGER NOT NULL CHECK(amount_paise>0), reason TEXT NOT NULL, created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), CHECK((method='cash' AND destination='cash-in-hand') OR (method='upi' AND destination IN ('original-upi','other-upi')))) STRICT;
    CREATE INDEX idx_refunds_payment ON refunds(payment_id);
    CREATE INDEX idx_refunds_invoice ON refunds(invoice_id,ordinal);
    CREATE INDEX idx_refunds_order ON refunds(order_id,ordinal);
    CREATE TABLE refund_events (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, refund_id TEXT NOT NULL REFERENCES refunds(id), version INTEGER NOT NULL CHECK(version>0), state TEXT NOT NULL CHECK(state IN ('requested','approved','executing','failed','completed','withdrawn')), day_id TEXT NOT NULL REFERENCES business_days(id), reference TEXT, created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), UNIQUE(refund_id,version)) STRICT;
    CREATE UNIQUE INDEX idx_refund_completed_once ON refund_events(refund_id) WHERE state='completed';
    CREATE UNIQUE INDEX idx_refund_reference_once ON refund_events(reference) WHERE state='completed' AND reference IS NOT NULL;
    CREATE INDEX idx_refund_events_day ON refund_events(day_id,state);
    CREATE TRIGGER refunds_within_payment BEFORE INSERT ON refunds WHEN NEW.amount_paise + (SELECT COALESCE(SUM(r.amount_paise),0) FROM refunds r WHERE r.payment_id=NEW.payment_id AND COALESCE((SELECT e.state FROM refund_events e WHERE e.refund_id=r.id ORDER BY e.version DESC LIMIT 1),'requested')<>'withdrawn') > (SELECT p.amount_paise FROM payments p WHERE p.id=NEW.payment_id AND p.invoice_id=NEW.invoice_id) BEGIN SELECT RAISE(ABORT,'Refunds cannot exceed the payment'); END;
    CREATE TRIGGER refunds_confirmed_money BEFORE INSERT ON refunds WHEN COALESCE((SELECT e.state FROM payment_events e WHERE e.payment_id=NEW.payment_id ORDER BY e.version DESC LIMIT 1),'none')<>'confirmed' BEGIN SELECT RAISE(ABORT,'Only received money can be refunded'); END;
    CREATE TRIGGER refund_events_in_order BEFORE INSERT ON refund_events WHEN NOT COALESCE((NEW.version=1 AND NEW.state='requested' AND NOT EXISTS(SELECT 1 FROM refund_events WHERE refund_id=NEW.refund_id)) OR (SELECT e.version=NEW.version-1 AND ((e.state='requested' AND NEW.state IN ('approved','withdrawn')) OR (e.state IN ('approved','failed') AND NEW.state='withdrawn') OR (r.method='cash' AND e.state IN ('approved','failed') AND NEW.state IN ('failed','completed')) OR (r.method='upi' AND e.state IN ('approved','failed') AND NEW.state='executing') OR (r.method='upi' AND e.state='executing' AND NEW.state IN ('failed','completed'))) FROM refund_events e JOIN refunds r ON r.id=e.refund_id WHERE e.refund_id=NEW.refund_id ORDER BY e.version DESC LIMIT 1),0) BEGIN SELECT RAISE(ABORT,'Refund states must follow in order'); END;
    CREATE TRIGGER payment_reversal_without_refund BEFORE INSERT ON payment_events WHEN NEW.state='reversed' AND EXISTS(SELECT 1 FROM refunds r WHERE r.payment_id=NEW.payment_id AND COALESCE((SELECT e.state FROM refund_events e WHERE e.refund_id=r.id ORDER BY e.version DESC LIMIT 1),'requested')<>'withdrawn') BEGIN SELECT RAISE(ABORT,'A payment with a refund cannot be reversed'); END;
    DROP TRIGGER payments_within_invoice;
    CREATE TRIGGER payments_within_invoice BEFORE INSERT ON payments WHEN NEW.amount_paise + (SELECT COALESCE(SUM(p.amount_paise),0) FROM payments p WHERE p.invoice_id=NEW.invoice_id AND (SELECT e.state FROM payment_events e WHERE e.payment_id=p.id ORDER BY e.version DESC LIMIT 1) IN ('pending','confirmed')) - (SELECT COALESCE(SUM(r.amount_paise),0) FROM refunds r JOIN refund_events e ON e.refund_id=r.id AND e.state='completed' WHERE r.invoice_id=NEW.invoice_id) + (SELECT COALESCE(SUM(c.total_paise),0) FROM credit_notes c WHERE c.invoice_id=NEW.invoice_id) > (SELECT payable_paise FROM invoices WHERE id=NEW.invoice_id) BEGIN SELECT RAISE(ABORT,'Payments cannot exceed the invoice'); END;
    CREATE TRIGGER credit_notes_no_update BEFORE UPDATE ON credit_notes BEGIN SELECT RAISE(ABORT,'Credit notes are immutable'); END;
    CREATE TRIGGER credit_notes_no_delete BEFORE DELETE ON credit_notes BEGIN SELECT RAISE(ABORT,'Credit notes are retained'); END;
    CREATE TRIGGER credit_lines_no_update BEFORE UPDATE ON credit_lines BEGIN SELECT RAISE(ABORT,'Credit lines are immutable'); END;
    CREATE TRIGGER credit_lines_no_delete BEFORE DELETE ON credit_lines BEGIN SELECT RAISE(ABORT,'Credit lines are retained'); END;
    CREATE TRIGGER refunds_no_update BEFORE UPDATE ON refunds BEGIN SELECT RAISE(ABORT,'Refund requests are immutable'); END;
    CREATE TRIGGER refunds_no_delete BEFORE DELETE ON refunds BEGIN SELECT RAISE(ABORT,'Refund requests are retained'); END;
    CREATE TRIGGER refund_events_no_update BEFORE UPDATE ON refund_events BEGIN SELECT RAISE(ABORT,'Refund history is immutable'); END;
    CREATE TRIGGER refund_events_no_delete BEFORE DELETE ON refund_events BEGIN SELECT RAISE(ABORT,'Refund history is retained'); END;
  `,
}, {
  version: 16,
  name: 'cash_movements_and_day_close',
  sql: `
    CREATE TABLE cash_movements (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, day_id TEXT NOT NULL REFERENCES business_days(id), kind TEXT NOT NULL CHECK(kind IN ('paid-in','paid-out')), category TEXT NOT NULL, amount_paise INTEGER NOT NULL CHECK(amount_paise>0), reason TEXT NOT NULL, corrects_id TEXT UNIQUE REFERENCES cash_movements(id), approver_id TEXT REFERENCES staff(id), created_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), CHECK(corrects_id IS NULL OR approver_id IS NOT NULL)) STRICT;
    CREATE INDEX idx_cash_movements_day ON cash_movements(day_id,ordinal);
    CREATE TRIGGER cash_movements_open_day BEFORE INSERT ON cash_movements WHEN NOT EXISTS(SELECT 1 FROM active_business_day WHERE day_id=NEW.day_id) BEGIN SELECT RAISE(ABORT,'Cash movements belong to the open day'); END;
    CREATE TRIGGER cash_movements_exact_correction BEFORE INSERT ON cash_movements WHEN NEW.corrects_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM cash_movements m WHERE m.id=NEW.corrects_id AND m.corrects_id IS NULL AND m.day_id=NEW.day_id AND m.kind=NEW.kind AND m.category=NEW.category AND m.amount_paise=NEW.amount_paise) BEGIN SELECT RAISE(ABORT,'A correction cancels one movement of the same day in full'); END;
    CREATE TRIGGER cash_movements_no_update BEFORE UPDATE ON cash_movements BEGIN SELECT RAISE(ABORT,'Cash movements are immutable'); END;
    CREATE TRIGGER cash_movements_no_delete BEFORE DELETE ON cash_movements BEGIN SELECT RAISE(ABORT,'Cash movements are retained'); END;
    CREATE TABLE business_day_closes (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, day_id TEXT NOT NULL UNIQUE REFERENCES business_days(id), closed_at TEXT NOT NULL, actor_id TEXT NOT NULL REFERENCES staff(id), approver_id TEXT REFERENCES staff(id), backup_run_id TEXT NOT NULL REFERENCES backup_runs(id), expected_paise INTEGER NOT NULL, counted_paise INTEGER NOT NULL CHECK(counted_paise>=0), payload_json TEXT NOT NULL CHECK(json_valid(payload_json))) STRICT;
    CREATE TABLE business_day_close_items (ordinal INTEGER PRIMARY KEY AUTOINCREMENT, close_id TEXT NOT NULL REFERENCES business_day_closes(id), kind TEXT NOT NULL CHECK(kind IN ('order','table','upi','refund','refund-due','payment-exception','print')), entity_id TEXT NOT NULL, responsible_id TEXT NOT NULL REFERENCES staff(id), payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), UNIQUE(close_id,kind,entity_id)) STRICT;
    CREATE TRIGGER business_day_closes_no_update BEFORE UPDATE ON business_day_closes BEGIN SELECT RAISE(ABORT,'Closes are immutable'); END;
    CREATE TRIGGER business_day_closes_no_delete BEFORE DELETE ON business_day_closes BEGIN SELECT RAISE(ABORT,'Closes are retained'); END;
    CREATE TRIGGER business_day_close_items_no_update BEFORE UPDATE ON business_day_close_items BEGIN SELECT RAISE(ABORT,'Approved exceptions are immutable'); END;
    CREATE TRIGGER business_day_close_items_no_delete BEFORE DELETE ON business_day_close_items BEGIN SELECT RAISE(ABORT,'Approved exceptions are retained'); END;
    DROP TRIGGER active_day_no_update;
    DROP TRIGGER active_day_no_delete;
    CREATE TRIGGER active_day_no_update BEFORE UPDATE ON active_business_day BEGIN SELECT RAISE(ABORT,'A day ends only through a recorded close'); END;
    CREATE TRIGGER active_day_no_delete BEFORE DELETE ON active_business_day WHEN NOT EXISTS(SELECT 1 FROM business_day_closes WHERE day_id=OLD.day_id) BEGIN SELECT RAISE(ABORT,'A day ends only through a recorded close'); END;
    CREATE TRIGGER active_day_not_closed BEFORE INSERT ON active_business_day WHEN EXISTS(SELECT 1 FROM business_day_closes WHERE day_id=NEW.day_id) BEGIN SELECT RAISE(ABORT,'A closed day cannot be opened again'); END;
    CREATE INDEX idx_order_revisions_at ON order_revisions(created_at);
  `,
}] as const;
