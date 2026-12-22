import { createHash, randomUUID } from 'node:crypto';
import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync, rmSync, statSync, statfsSync, writeSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync, backup as copyLiveDatabase } from 'node:sqlite';
import { z } from 'zod';
import type { Config } from './config.js';
import type { CloseBackup } from '../shared/day-close-contracts.js';
import { APP_VERSION, type HealthCheck } from '../shared/contracts.js';
import {
  backupManifestSchema, backupReference, externalResultSchema, type BackupManifest, type BackupPolicy, type BackupRun, type BackupTrigger,
  type BackupView, type ExternalResult, type ExternalWork, type RecoveryStatus, type RestoreNotice,
} from '../shared/backup-contracts.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';
import { readSession, validateCsrf, type AuthContext } from './auth.js';
import { appendAudit, executeCommand, type CommandContext } from './db/commands.js';
import { digestMigrations, schemaVersion, transaction } from './db/database.js';
import { AppError } from './errors.js';

const INCOMPLETE = '.incomplete-';
const RETRY_MINUTES = 5;
const now = () => new Date().toISOString();
const invalid = (message: string) => new AppError('BACKUP_INVALID', 422, message);
class BackupFailure extends Error {}
type Scope = 'local' | 'external';
type Stored = 'requested' | 'running' | 'verified' | 'failed' | 'pruned';
interface Outcome { detail: string; snapshotAt?: string; sizeBytes?: number; sha256?: string; attempts?: number }
/** Injectable so storage pressure and writes during the copy can be exercised without a full disk. */
export interface BackupOptions { freeBytes?: (directory: string) => number; rate?: number; onProgress?: () => void }

// DEC-08 is open: this labelled proposal applies until the owner saves a policy in Settings.
const proposal = { intervalMinutes: 60, hourly: 24, daily: 30, monthly: 12 } as const;
export function backupPolicy(db: DatabaseSync, at: string): BackupPolicy {
  const row = db.prepare('SELECT payload_json FROM settings_revisions WHERE effective_at<=? ORDER BY effective_at DESC,version DESC LIMIT 1').get(at);
  const saved = row ? (JSON.parse(String(row.payload_json)) as RestaurantSettings).backup : undefined;
  return saved ? { ...saved, source: 'settings' } : { ...proposal, source: 'development-proposal' };
}

function latest(db: DatabaseSync, runId: string, scope: Scope) {
  const row = db.prepare('SELECT state,created_at,payload_json FROM backup_revisions WHERE run_id=? AND scope=? ORDER BY version DESC LIMIT 1').get(runId, scope);
  return row ? { state: String(row.state) as Stored, at: String(row.created_at), outcome: JSON.parse(String(row.payload_json)) as Outcome } : null;
}
function record(db: DatabaseSync, runId: string, scope: Scope, state: Stored, at: string, outcome: Outcome) {
  const version = Number(db.prepare('SELECT COALESCE(MAX(version),0)+1 n FROM backup_revisions WHERE run_id=?').get(runId)!.n);
  db.prepare('INSERT INTO backup_revisions VALUES (?,?,?,?,?,?)').run(runId, version, scope, state, at, JSON.stringify(outcome));
}
// Outcomes only move forward: local requested -> running -> verified | failed, verified -> pruned; external pruned is final.
// Current state is therefore answered from the state index, without reading every run's history on each health check.
const having = (scope: Scope, states: Stored[], present = true) => `r.id ${present ? 'IN' : 'NOT IN'} (SELECT run_id FROM backup_revisions WHERE scope='${scope}' AND state IN (${states.map(state => `'${state}'`).join(',')}))`;
const currently = {
  requested: having('local', ['running', 'verified', 'failed', 'pruned'], false),
  running: `${having('local', ['running'])} AND ${having('local', ['verified', 'failed', 'pruned'], false)}`,
  verified: `${having('local', ['verified'])} AND ${having('local', ['pruned'], false)}`,
  unfinished: having('local', ['verified', 'failed', 'pruned'], false),
};

/** Durable intent. A caller such as business-day close commits this with its own records; the service does the copy. */
export function requestBackupInTransaction(db: DatabaseSync, trigger: BackupTrigger, actorId: string | null, at: string, id: string = randomUUID()) {
  if (!db.isTransaction) throw new Error('Backup requests require a transaction.');
  const reference = at.replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z') + '-' + id.slice(0, 8);
  db.prepare('INSERT INTO backup_runs(id,trigger_kind,reference,requested_at,actor_id) VALUES (?,?,?,?,?)').run(id, trigger, reference, at, actorId);
  record(db, id, 'local', 'requested', at, { detail: 'Waiting for the backup service.' });
  return id;
}

export function sha256File(path: string) {
  const hash = createHash('sha256'), buffer = Buffer.allocUnsafe(1024 * 1024), file = openSync(path, 'r');
  try { for (let read = readSync(file, buffer, 0, buffer.length, null); read > 0; read = readSync(file, buffer, 0, buffer.length, null)) hash.update(buffer.subarray(0, read)); }
  finally { closeSync(file); }
  return hash.digest('hex');
}
export function tableCounts(db: DatabaseSync): Record<string, number> {
  const names = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(row => String(row.name));
  if (names.some(name => !/^[a-z_][a-z0-9_]*$/.test(name))) throw invalid('The database copy contains an unexpected table.');
  return Object.fromEntries(names.map(name => [name, Number(db.prepare(`SELECT COUNT(*) n FROM ${name}`).get()!.n)]));
}
function inspect(copy: DatabaseSync) {
  const integrity = copy.prepare('PRAGMA integrity_check').all();
  if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') throw invalid('The database copy failed its integrity check.');
  if (copy.prepare('PRAGMA foreign_key_check').all().length) throw invalid('The database copy has broken record links.');
  const applied = copy.prepare('SELECT version,checksum FROM schema_migrations ORDER BY version').all();
  return {
    schemaVersion: Number(applied.at(-1)?.version ?? 0), migrationDigest: digestMigrations(applied),
    environment: String(copy.prepare('SELECT environment FROM installation WHERE id=1').get()?.environment),
    settingsVersion: Number(copy.prepare('SELECT COALESCE(MAX(version),0) n FROM settings_revisions').get()!.n), counts: tableCounts(copy),
  };
}

/** Re-reads everything from disk: manifest shape, size, checksum, integrity and that the manifest describes this copy. */
export function verifyBackupDirectory(directory: string): BackupManifest {
  let manifest: BackupManifest;
  try { manifest = backupManifestSchema.parse(JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'))); }
  catch { throw invalid('The backup manifest is missing or unreadable.'); }
  const file = join(directory, manifest.database.file);
  let size: number;
  try { size = statSync(file).size; } catch { throw invalid('The backup database copy is missing.'); }
  if (size !== manifest.database.sizeBytes || sha256File(file) !== manifest.database.sha256) throw invalid('The backup database copy does not match its recorded checksum.');
  let copy: DatabaseSync;
  try { copy = new DatabaseSync(file, { readOnly: true }); } catch { throw invalid('The backup database copy cannot be opened.'); }
  try {
    const facts = inspect(copy);
    if (facts.schemaVersion !== manifest.schemaVersion || facts.migrationDigest !== manifest.migrationDigest || facts.environment !== manifest.environment) throw invalid('The backup manifest does not describe this database copy.');
  } catch (error) { throw error instanceof AppError ? error : invalid('The backup database copy cannot be read.'); }
  finally { copy.close(); }
  return manifest;
}

async function createSnapshot(db: DatabaseSync, config: Config, run: { id: string; reference: string; trigger: BackupTrigger }, at: () => string, options: BackupOptions) {
  const snapshotAt = at();
  transaction(db, () => record(db, run.id, 'local', 'running', snapshotAt, { detail: 'Creating a consistent copy.' }));
  const work = join(config.backupPath, INCOMPLETE + run.reference), file = join(work, 'database.sqlite'), final = join(config.backupPath, run.reference);
  let named = false;
  try {
    mkdirSync(work, { recursive: true });
    const size = Number(db.prepare('PRAGMA page_count').get()!.page_count) * Number(db.prepare('PRAGMA page_size').get()!.page_size);
    const free = (options.freeBytes ?? ((directory: string) => { const disk = statfsSync(directory); return disk.bavail * disk.bsize; }))(work);
    if (free < size * 2 + 8 * 1024 * 1024) throw new BackupFailure('Not enough free storage for a verified backup. Free space, then back up again.');
    // SQLite's online backup includes committed WAL content; copying the open file would not.
    await copyLiveDatabase(db, file, { rate: options.rate ?? 1024, ...(options.onProgress ? { progress: options.onProgress } : {}) });
    const copy = new DatabaseSync(file);
    let facts: ReturnType<typeof inspect>;
    try { copy.exec('PRAGMA journal_mode=DELETE'); facts = inspect(copy); } finally { copy.close(); }
    if (facts.environment !== config.environment || facts.schemaVersion !== schemaVersion) throw new BackupFailure('The copy does not match this installation. No backup was recorded.');
    const manifest: BackupManifest = {
      format: 1, backupId: run.id, reference: run.reference, createdAt: snapshotAt, trigger: run.trigger, environment: config.environment, appVersion: APP_VERSION,
      schemaVersion: facts.schemaVersion, migrationDigest: facts.migrationDigest, settingsVersion: facts.settingsVersion,
      database: { file: 'database.sqlite', sizeBytes: statSync(file).size, sha256: sha256File(file), integrity: 'ok' }, counts: facts.counts,
      configuration: { port: config.port, idleMinutes: config.auth.idleMinutes, lockoutMinutes: config.auth.lockoutMinutes, sessionHours: config.auth.sessionHours },
      secrets: 'none-outside-database',
    };
    const descriptor = openSync(join(work, 'manifest.json'), 'wx');
    try { writeSync(descriptor, JSON.stringify(manifest, null, 2) + '\n'); fsyncSync(descriptor); } finally { closeSync(descriptor); }
    verifyBackupDirectory(work);
    renameSync(work, final); named = true;
    transaction(db, () => record(db, run.id, 'local', 'verified', at(), { detail: 'Verified: readable, integrity check passed and checksum recorded.', snapshotAt, sizeBytes: manifest.database.sizeBytes, sha256: manifest.database.sha256 }));
  } catch (error) {
    // A folder that was named but never recorded as verified would otherwise be invisible and never pruned.
    try { rmSync(work, { recursive: true, force: true }); if (named) rmSync(final, { recursive: true, force: true }); } catch { /* Reported below; a later restart removes leftovers. */ }
    const detail = error instanceof BackupFailure ? error.message : 'The backup could not be completed. Check the local backup storage, then back up again.';
    transaction(db, () => record(db, run.id, 'local', 'failed', at(), { detail }));
  }
}

interface Usable { id: string; reference: string; at: string; sha256: string; sizeBytes: number }
/** Verified copies whose file is still present at its recorded size, newest recovery point first. */
function usableLocal(db: DatabaseSync, config: Config): Usable[] {
  const rows = db.prepare(`SELECT r.id,r.reference FROM backup_runs r WHERE ${currently.verified} ORDER BY r.ordinal DESC`).all();
  return rows.flatMap(row => {
    const outcome = latest(db, String(row.id), 'local')!.outcome;
    try { if (statSync(join(config.backupPath, String(row.reference), 'database.sqlite')).size !== outcome.sizeBytes) return []; } catch { return []; }
    return [{ id: String(row.id), reference: String(row.reference), at: outcome.snapshotAt!, sha256: outcome.sha256!, sizeBytes: outcome.sizeBytes! }];
  }).sort((a, b) => b.at.localeCompare(a.at));
}
// Candidates come from the state index; a copy later found missing has a newer 'failed' outcome and is excluded.
function externalVerified(db: DatabaseSync) {
  return db.prepare(`SELECT r.id,r.reference FROM backup_runs r WHERE ${having('external', ['verified'])} AND ${having('external', ['pruned'], false)} ORDER BY r.ordinal DESC`).all()
    .filter(row => latest(db, String(row.id), 'external')?.state === 'verified')
    .map(row => ({ id: String(row.id), reference: String(row.reference), at: db.prepare("SELECT payload_json FROM backup_revisions WHERE run_id=? AND scope='local' AND state='verified'").all(String(row.id)).map(v => (JSON.parse(String(v.payload_json)) as Outcome).snapshotAt!).at(-1)! }))
    .sort((a, b) => b.at.localeCompare(a.at));
}

/** Newest copy of each recent hour, day and month in Asia/Kolkata, and always the newest copy overall. */
export function retentionKeep(snapshots: readonly { id: string; at: string }[], policy: Pick<BackupPolicy, 'hourly' | 'daily' | 'monthly'>) {
  const ordered = [...snapshots].sort((a, b) => b.at.localeCompare(a.at)), keep = new Set<string>();
  if (ordered[0]) keep.add(ordered[0].id);
  const local = (iso: string) => new Date(Date.parse(iso) + 19_800_000).toISOString();
  for (const [length, limit] of [[13, policy.hourly], [10, policy.daily], [7, policy.monthly]] as const) {
    const seen = new Set<string>();
    for (const snapshot of ordered) { const bucket = local(snapshot.at).slice(0, length); if (seen.has(bucket)) continue; if (seen.size >= limit) break; seen.add(bucket); keep.add(snapshot.id); }
  }
  return keep;
}
function applyLocalRetention(db: DatabaseSync, config: Config, at: string) {
  const newest = db.prepare('SELECT id FROM backup_runs ORDER BY ordinal DESC LIMIT 1').get();
  // While backups are failing, every older recovery point is kept.
  if (!newest || latest(db, String(newest.id), 'local')?.state !== 'verified') return;
  const usable = usableLocal(db, config), keep = retentionKeep(usable, backupPolicy(db, at));
  for (const snapshot of usable) {
    if (keep.has(snapshot.id) || !backupReference.test(snapshot.reference)) continue;
    try { rmSync(join(config.backupPath, snapshot.reference), { recursive: true }); } catch { continue; }
    transaction(db, () => record(db, snapshot.id, 'local', 'pruned', at, { detail: 'Removed by the retention policy.' }));
  }
}

const active = new WeakSet<DatabaseSync>();
export async function runRequestedBackups(db: DatabaseSync, config: Config, at: () => string = now, options: BackupOptions = {}) {
  if (active.has(db)) return 0;
  active.add(db);
  try {
    const rows = db.prepare(`SELECT r.id,r.reference,r.trigger_kind FROM backup_runs r WHERE ${currently.requested} ORDER BY r.ordinal`).all();
    for (const row of rows) await createSnapshot(db, config, { id: String(row.id), reference: String(row.reference), trigger: String(row.trigger_kind) as BackupTrigger }, at, options);
    if (rows.length) applyLocalRetention(db, config, at());
    return rows.length;
  } finally { active.delete(db); }
}

/** Called by the service every few seconds: carries out requested copies, then adds a scheduled one when due. */
export async function backupTick(db: DatabaseSync, config: Config, at: () => string = now, options: BackupOptions = {}) {
  if (config.maintenance) return;
  await runRequestedBackups(db, config, at, options);
  const time = at(), policy = backupPolicy(db, time), since = (iso: string | undefined) => iso ? Date.parse(time) - Date.parse(iso) : Infinity;
  const attempted = db.prepare('SELECT requested_at FROM backup_runs ORDER BY ordinal DESC LIMIT 1').get()?.requested_at as string | undefined;
  if (since(usableLocal(db, config)[0]?.at) < policy.intervalMinutes * 60_000 || since(attempted) < Math.min(RETRY_MINUTES, policy.intervalMinutes) * 60_000) return;
  transaction(db, () => requestBackupInTransaction(db, 'scheduled', null, time));
  await runRequestedBackups(db, config, at, options);
}

export function recoverInterruptedBackups(db: DatabaseSync, config: Config, at: string = now()) {
  const rows = db.prepare(`SELECT r.id,r.reference FROM backup_runs r WHERE ${currently.running}`).all();
  if (rows.length) transaction(db, () => { for (const row of rows) record(db, String(row.id), 'local', 'failed', at, { detail: 'The service stopped during this backup. Incomplete output was discarded.' }); });
  try {
    // The run never reached 'verified', so a folder already given its final name is unrecorded output.
    for (const row of rows) if (backupReference.test(String(row.reference))) rmSync(join(config.backupPath, String(row.reference)), { recursive: true, force: true }); for (const name of readdirSync(config.backupPath)) if (name.startsWith(INCOMPLETE) && backupReference.test(name.slice(INCOMPLETE.length))) rmSync(join(config.backupPath, name), { recursive: true, force: true }); }
  catch { /* No backup folder yet, or it is unavailable; the next backup reports that. */ }
  return rows.length;
}

// The separate destination is only touched outside the database worker; the worker keeps its latest reported condition.
const probes = new WeakMap<DatabaseSync, { available: boolean; device: number | null; at: string }>();
export interface DestinationProbe { available: boolean; device: number | null; present?: string[] }
export function externalWork(db: DatabaseSync, config: Config, probe: DestinationProbe, at: string = now()): ExternalWork {
  probes.set(db, { available: Boolean(probe.available), device: typeof probe.device === 'number' ? probe.device : null, at });
  if (!config.backupExternalPath || !probe.available) return { copies: [], prune: [] };
  if (Array.isArray(probe.present)) {
    // A swapped or emptied drive: recorded copies that are not there must stop counting as recovery points.
    const present = new Set(probe.present), lost = externalVerified(db).filter(copy => !present.has(copy.reference));
    if (lost.length) transaction(db, () => { for (const copy of lost) record(db, copy.id, 'external', 'failed', at, { detail: 'This copy is no longer at the separate destination.' }); });
  }
  const copies = usableLocal(db, config).filter(snapshot => {
    const copy = latest(db, snapshot.id, 'external');
    return !copy || (copy.state === 'failed' && Date.parse(at) - Date.parse(copy.at) >= RETRY_MINUTES * 60_000);
  }).slice(0, 4).map(snapshot => ({ id: snapshot.id, reference: snapshot.reference, source: join(config.backupPath, snapshot.reference), sha256: snapshot.sha256, sizeBytes: snapshot.sizeBytes }));
  if (copies.length || pendingExternal(db, config)) return { copies, prune: [] };
  const held = externalVerified(db), keep = retentionKeep(held, backupPolicy(db, at));
  return { copies, prune: held.filter(copy => !keep.has(copy.id) && backupReference.test(copy.reference)).map(copy => ({ id: copy.id, reference: copy.reference })) };
}
export function finishExternalWork(db: DatabaseSync, raw: ExternalResult, at: string = now()) {
  const result = externalResultSchema.parse(raw);
  transaction(db, () => {
    for (const copy of result.copied) record(db, copy.id, 'external', copy.ok ? 'verified' : 'failed', at, { detail: copy.detail, attempts: (latest(db, copy.id, 'external')?.outcome.attempts ?? 0) + 1 });
    for (const id of result.pruned) record(db, id, 'external', 'pruned', at, { detail: 'Removed from the separate destination by the retention policy.' });
  });
}
const pendingExternal = (db: DatabaseSync, config: Config) => config.backupExternalPath ? usableLocal(db, config).filter(snapshot => latest(db, snapshot.id, 'external')?.state !== 'verified').length : 0;

export function recoveryStatus(db: DatabaseSync, config: Config, at: string): RecoveryStatus {
  const local = usableLocal(db, config)[0], policy = backupPolicy(db, at), newest = db.prepare('SELECT id FROM backup_runs ORDER BY ordinal DESC LIMIT 1').get();
  const last = newest ? latest(db, String(newest.id), 'local') : null, probe = probes.get(db);
  const current = probe && Date.parse(at) - Date.parse(probe.at) < 2 * 60_000 ? probe : undefined;
  let device: number | null = null;
  try { device = statSync(dirname(config.databasePath)).dev; } catch { /* Unknown is reported as unknown. */ }
  return {
    localCopyAt: local?.at ?? null, externalCopyAt: externalVerified(db)[0]?.at ?? null,
    destination: !config.backupExternalPath ? 'not-configured' : !current ? 'unknown' : current.available ? 'connected' : 'disconnected',
    separateVolume: current?.available && current.device !== null && device !== null ? current.device !== device : null,
    pendingExternal: pendingExternal(db, config), running: Boolean(db.prepare(`SELECT 1 FROM backup_runs r WHERE ${currently.unfinished} LIMIT 1`).get()),
    overdue: Boolean(local) && Date.parse(at) - Date.parse(local.at) >= (policy.intervalMinutes + RETRY_MINUTES) * 60_000,
    lastFailure: last?.state === 'failed' ? { at: last.at, detail: last.outcome.detail } : null,
  };
}

const shown = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST';
/** One public sentence for the health view: no paths, and a local copy alone is never reported as healthy. */
export function backupHealth(db: DatabaseSync, config: Config, at: string = now()): HealthCheck {
  const status = recoveryStatus(db, config, at);
  const local = status.localCopyAt ? `Local copy verified ${shown(status.localCopyAt)}.` : 'No verified backup yet.';
  const separate = status.externalCopyAt ? `Separate copy verified ${shown(status.externalCopyAt)}.` : 'No separate copy yet.';
  const waiting = `${status.pendingExternal} ${status.pendingExternal === 1 ? 'copy' : 'copies'} pending`;
  const lastSeparate = status.externalCopyAt ? `Last separate copy ${shown(status.externalCopyAt)}.` : 'No separate copy yet.';
  if (status.lastFailure) return { state: 'unavailable', detail: `Latest backup failed. ${local}` };
  if (status.overdue) return { state: 'unavailable', detail: `Backup overdue. ${local}` };
  if (status.destination === 'not-configured') return { state: 'not-configured', detail: `${local} Separate destination not configured; a copy on this computer does not protect against its loss.` };
  if (status.destination === 'disconnected') return { state: 'unavailable', detail: `${local} Separate destination disconnected; ${waiting}. ${lastSeparate}` };
  if (!status.localCopyAt || status.destination === 'unknown' || status.pendingExternal) return { state: 'unknown', detail: `${local} ${status.pendingExternal ? `Separate destination: ${waiting}.` : 'Separate destination not yet checked.'} ${lastSeparate}` };
  if (status.separateVolume !== true) return { state: 'not-configured', detail: `${local} ${separate} The destination is on the same drive as the data, so it does not protect against loss of this computer.` };
  return { state: 'healthy', detail: `${local} ${separate}` };
}

/** Whether the copy a day close asked for exists. A failure stays visible until a later verified copy, taken after the close, contains it. */
export function closeCoverage(db: DatabaseSync, config: Config, runId: string, closedAt: string): CloseBackup {
  const own = latest(db, runId, 'local')!, copies = usableLocal(db, config);
  if (own.state === 'requested' || own.state === 'running') return { state: 'pending', at: null, detail: 'The backup of this close has not finished.' };
  if (own.state === 'pruned' || (own.state === 'verified' && copies.some(copy => copy.id === runId))) return { state: 'verified', at: own.outcome.snapshotAt ?? own.at, detail: own.state === 'pruned' ? 'Saved after the close; the retention policy has since replaced it with newer copies.' : 'A verified copy on this computer contains this close.' };
  const later = copies[0]; if (later && later.at >= closedAt) return { state: 'verified-later', at: later.at, detail: 'The backup made at closing is not usable, but a later verified copy contains this close.' };
  return { state: 'failed', at: own.at, detail: own.state === 'failed' ? own.outcome.detail : 'The backup made at closing is no longer in the backup folder.' };
}

function runView(db: DatabaseSync, config: Config, row: Record<string, unknown>, usable: Set<string>, status: RecoveryStatus): BackupRun {
  const id = String(row.id), local = latest(db, id, 'local')!, copy = latest(db, id, 'external'), present = usable.has(id);
  const waiting = status.destination === 'disconnected' ? 'Waiting for the separate destination to reconnect.' : 'Waiting to be copied to the separate destination.';
  return {
    id, reference: String(row.reference), trigger: String(row.trigger_kind) as BackupTrigger, requestedAt: String(row.requested_at), requestedBy: row.login_id ? String(row.login_id) : null,
    local: local.state === 'verified' && !present
      ? { state: 'missing', at: local.at, detail: 'The local copy is no longer in the backup folder at its recorded size.', sizeBytes: local.outcome.sizeBytes ?? null }
      : { state: local.state, at: local.state === 'verified' ? local.outcome.snapshotAt! : local.at, detail: local.outcome.detail, sizeBytes: local.outcome.sizeBytes ?? null },
    external: copy && (copy.state !== 'failed' || present) ? { state: copy.state as 'verified' | 'failed' | 'pruned', at: copy.at, detail: copy.outcome.detail }
      : !present ? { state: 'not-applicable', at: null, detail: 'No local copy is available to send.' }
      : config.backupExternalPath ? { state: 'pending', at: null, detail: waiting }
      : { state: 'not-configured', at: null, detail: 'No separate destination is configured.' },
  };
}
export function backupRuns(db: DatabaseSync, config: Config, before?: number, at: string = now()) {
  const rows = db.prepare('SELECT r.*,s.login_id FROM backup_runs r LEFT JOIN staff s ON s.id=r.actor_id WHERE (? IS NULL OR r.ordinal<?) ORDER BY r.ordinal DESC LIMIT 51').all(before ?? null, before ?? null);
  const usable = new Set(usableLocal(db, config).map(snapshot => snapshot.id)), status = recoveryStatus(db, config, at);
  return { runs: rows.slice(0, 50).map(row => runView(db, config, row, usable, status)), beforeOrdinal: rows.length > 50 ? Number(rows[49].ordinal) : null, status };
}

const time = (ctx: AuthContext) => ctx.now?.() ?? now();
function access(db: DatabaseSync, config: Config, token: string, ctx: AuthContext, write = false, csrf?: string) {
  if (csrf !== undefined) validateCsrf(db, token, csrf);
  const actor = readSession(db, config, token, ctx, { allowLocked: false, touch: write });
  if (!actor.capabilities.includes('backups.manage')) throw new AppError('FORBIDDEN', 403, 'Only the owner can view or create backups.');
  return actor;
}
export function readBackups(db: DatabaseSync, config: Config, token: string, before: number | undefined, ctx: AuthContext): BackupView {
  access(db, config, token, ctx);
  const at = time(ctx), { runs, beforeOrdinal, status } = backupRuns(db, config, before, at);
  const restored = db.prepare('SELECT restored_at,backup_created_at,backup_reference FROM restore_events ORDER BY restored_at DESC LIMIT 1').get();
  const restore: RestoreNotice | null = restored ? { restoredAt: String(restored.restored_at), backupCreatedAt: String(restored.backup_created_at), reference: String(restored.backup_reference) } : null;
  return { status, policy: backupPolicy(db, at), runs, beforeOrdinal, restore, canCreate: !config.maintenance, serverTime: at };
}
export async function backupOperation(db: DatabaseSync, config: Config, token: string, csrf: string, key: string, operation: string, raw: unknown, ctx: AuthContext, options: BackupOptions = {}): Promise<BackupRun> {
  if (operation !== 'create') throw new AppError('NOT_FOUND', 404, 'Backup operation not found.');
  const actor = access(db, config, token, ctx, true, csrf), at = time(ctx);
  if (config.maintenance) throw new AppError('MAINTENANCE', 503, 'Backups are paused during maintenance.');
  const command: CommandContext = { actorId: actor.staff.id, requestId: ctx.requestId, requestKey: key, now: () => at, id: ctx.id, authorize: () => { access(db, config, token, ctx, true); } };
  const { runId } = executeCommand(db, command, 'backup.create', z.object({ confirmed: z.literal(true) }).strict(), raw, () => {
    const runId = requestBackupInTransaction(db, 'manual', actor.staff.id, at);
    appendAudit(db, command, { action: 'backup.request', entityId: runId, reason: 'Owner requested a manual backup.' });
    return { runId };
  });
  await runRequestedBackups(db, config, () => time(ctx), options);
  return backupRuns(db, config, undefined, time(ctx)).runs.find(run => run.id === runId) ?? (() => { throw new AppError('NOT_FOUND', 404, 'Backup record not found.'); })();
}
