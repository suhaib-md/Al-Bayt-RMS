import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { AppError } from '../errors.js';
import { transaction } from './database.js';

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => JSON.stringify(k) + ':' + canonical(v)).join(',') + '}';
  return JSON.stringify(value);
}
export interface CommandContext {
  actorId: string; requestKey: string; requestId: string;
  authorize: () => void; now?: () => string; id?: () => string;
}
// Validated JSON-only payloads; authorization MUST run even for an already committed replay.
export function executeCommand<T, R>(db: DatabaseSync, context: CommandContext, action: string, schema: z.ZodType<T>, raw: unknown, work: (payload: T) => R): R {
  if (work.constructor.name === 'AsyncFunction') throw new Error('Command work must be synchronous.');
  context.authorize();
  if (!z.string().uuid().safeParse(context.requestKey).success) throw new AppError('INVALID_REQUEST', 422, 'A valid request key is required.');
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new AppError('INVALID_REQUEST', 422, 'Check the submitted fields.');
  const fingerprint = createHash('sha256').update(canonical({ action, payload: parsed.data })).digest('hex');
  return transaction(db, () => {
    const saved = db.prepare('SELECT fingerprint, result_json FROM command_results WHERE actor_id = ? AND request_key = ?').get(context.actorId, context.requestKey);
    if (saved) {
      if (saved.fingerprint !== fingerprint) throw new AppError('IDEMPOTENCY_CONFLICT', 409, 'This request key was used for different data.');
      return JSON.parse(String(saved.result_json)) as R;
    }
    const result = work(parsed.data);
    if (result && typeof (result as { then?: unknown }).then === 'function') throw new Error('Command work must be synchronous.');
    db.prepare('INSERT INTO command_results VALUES (?, ?, ?, ?, ?)').run(context.actorId, context.requestKey, fingerprint, JSON.stringify(result), (context.now ?? (() => new Date().toISOString()))());
    return result;
  });
}
export function requireVersion(actual: number, expected: number) {
  if (!Number.isSafeInteger(expected) || expected < 1) throw new AppError('INVALID_REQUEST', 422, 'A valid record version is required.');
  if (actual !== expected) throw new AppError('VERSION_CONFLICT', 409, 'This record changed. Reload it before retrying.');
}
interface ApprovalAuditBinding {
  approvalId: string;
  action: string;
  entityVersion: number;
  amountPaise: number | null;
}
export function appendAudit(db: DatabaseSync, context: CommandContext, entry: { action: string; entityId: string; approverId?: string; reason: string; approval?: ApprovalAuditBinding }) {
  // No arbitrary payload, credential or customer object is accepted into business audit.
  const checked = z.object({
    action: z.string().regex(/^[a-z][a-z0-9_.-]{1,63}$/),
    entityId: z.string().min(1).max(128),
    approverId: z.string().min(1).optional(),
    reason: z.string().min(1).max(500),
    approval: z.object({
      approvalId: z.string().min(1).max(128),
      action: z.string().regex(/^[a-z][a-z0-9_.-]{1,63}$/),
      entityVersion: z.number().int().positive(),
      amountPaise: z.number().int().nonnegative().safe().nullable(),
    }).strict().optional(),
  }).strict().parse(entry);
  db.prepare('INSERT INTO audit_events (id, actor_id, approver_id, action, entity_id, request_id, details_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run((context.id ?? randomUUID)(), context.actorId, checked.approverId ?? null, checked.action, checked.entityId, context.requestId, JSON.stringify({ reason: checked.reason, ...(checked.approval ? { approval: checked.approval } : {}) }), (context.now ?? (() => new Date().toISOString()))());
}

export async function retryBusy<T>(work: () => T, now = Date.now): Promise<T> {
  const start = now();
  for (let attempt = 0; ; attempt++) {
    try { return work(); }
    catch (error) {
      const busy = typeof error === 'object' && error !== null && 'errcode' in error && [5, 6].includes(Number(error.errcode));
      if (!busy) throw error;
      if (attempt >= 2 || now() - start >= 700) throw new AppError('DATABASE_BUSY', 503, 'The service is busy. Retry the same request.', true);
      await new Promise(resolve => setTimeout(resolve, 25));
    }
  }
}
