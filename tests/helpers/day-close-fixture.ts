import { randomUUID } from 'node:crypto';
import { openBusinessDay, readBusinessDay } from '../../src/server/business-day.js';
import { dayCloseOperation, previewClose, readCash, readClose, readCloses } from '../../src/server/day-close.js';
import { closeBinding, movementBinding, movementCorrectionBinding, type DayCloseResult, type MovementInput, type MovementKind } from '../../src/shared/day-close-contracts.js';
import { login } from '../../src/server/auth.js';
import { kitchenOperation } from '../../src/server/kitchen.js';
import type { KitchenResult } from '../../src/shared/kitchen-contracts.js';
import { correctionsFixture } from './corrections-fixture.js';

type Moved = Extract<DayCloseResult, { kind: 'movement' }>;
export type Closed = Extract<DayCloseResult, { kind: 'close' }>;
/** A TEST installation that can count, close and reopen. The first day opens with no float; openDay starts another. */
export function dayCloseFixture(path = ':memory:', at = '2026-10-25T10:00:00.000Z', options: Parameters<typeof correctionsFixture>[2] & { carry?: boolean; variance?: number | null; movementLimit?: number | null; operatorCloses?: boolean } = {}) {
  const c = correctionsFixture(path, at, { ...options, change: settings => {
    settings.day.carryForward = options.carry ? 'approved-exceptions' : 'block'; settings.day.varianceLimitPaise = options.variance === undefined ? 0 : options.variance;
    if (options.movementLimit !== undefined) settings.day.cashMovementApprovalPaise = options.movementLimit;
    if (options.operatorCloses) settings.limits.businessDayCloser = 'operator';
    options.change?.(settings);
  } });
  const act = (operation: string, payload: unknown, actor = c.owner, key: string = randomUUID(), approvalToken: string | null = null) => dayCloseOperation(c.db, c.config, actor.sessionToken, actor.csrfToken, key, operation, { payload, approvalToken }, c.ctx);
  const day = (actor = c.owner) => readBusinessDay(c.db, c.config, actor.sessionToken, c.ctx);
  const cashView = (actor = c.owner) => readCash(c.db, c.config, actor.sessionToken, c.ctx);
  const movement = (kind: MovementKind, amountPaise: number, extra: Partial<MovementInput> = {}): MovementInput => ({ dayId: c.today(), kind, category: kind === 'paid-in' ? 'extra-change' : 'supplies', amountPaise, reason: 'TEST cash moved', confirmed: true, ...extra });
  /** Records a movement with the owner's approval, which the default (unset) limit always needs. */
  const move = (kind: MovementKind, amountPaise: number, extra: Partial<MovementInput> = {}, actor = c.owner, key?: string) => { const input = movement(kind, amountPaise, extra); return act('cash-movement', input, actor, key, c.grant(movementBinding(input))) as Moved; };
  const undo = (movementId: string, reason = 'TEST entered by mistake') => act('correct-cash-movement', { movementId, reason, confirmed: true }, c.owner, undefined, c.grant(movementCorrectionBinding({ id: movementId, amountPaise: Number(c.db.prepare('SELECT amount_paise n FROM cash_movements WHERE id=?').get(movementId)!.n) }, reason))) as Moved;
  const check = (countedPaise: number | null = null, responsibleId: string | null = null, actor = c.owner) => previewClose(c.db, c.config, actor.sessionToken, actor.csrfToken, { dayId: c.today(), countedPaise, responsibleId }, c.ctx);
  const closePayload = (countedPaise: number, extra: { responsibleId?: string | null; varianceReason?: string | null; carryReason?: string | null } = {}, actor = c.owner) => {
    const responsibleId = extra.responsibleId ?? null, preview = check(countedPaise, responsibleId, actor), varianceReason = extra.varianceReason ?? null, carryReason = extra.carryReason ?? null;
    return { payload: { dayId: preview.dayId, countedPaise, responsibleId, varianceReason, carryReason, previewToken: preview.token, confirmed: true as const }, binding: closeBinding(preview, varianceReason, carryReason), preview };
  };
  const close = (countedPaise: number, extra: Parameters<typeof closePayload>[1] = {}, approved = false, actor = c.owner, key?: string) => { const { payload, binding } = closePayload(countedPaise, extra, actor); return act('close', payload, actor, key, approved ? c.grant(binding) : null) as Closed; };
  /** Counts exactly what is expected. */
  const closeExact = () => close(check().drawer.expectedPaise);
  /** The owner approves carrying everything still open to the named account. */
  const closeCarrying = (responsibleId = c.owner.staff.id, reason = 'TEST finish tomorrow') => close(check().drawer.expectedPaise, { responsibleId, carryReason: reason }, true);
  const openDay = (openingFloatPaise = 0, at?: string, tradingDate?: string) => {
    if (at) { c.setClock(at); c.relogin(); } const v = day();
    return openBusinessDay(c.db, c.config, c.owner.sessionToken, c.owner.csrfToken, randomUUID(), { tradingDate: tradingDate ?? v.serverLocalDate, openingFloatPaise, confirmed: true, expectedVersion: v.version, expectedSettingsVersion: v.settingsVersion, expectedEffectiveSettingsVersion: v.effectiveSettingsVersion }, c.ctx);
  };
  // Uses the current sign-in, so it still works after the clock has moved to another day.
  const send = (orderId: string) => kitchenOperation(c.db, c.config, c.owner.sessionToken, c.owner.csrfToken, randomUUID(), 'dispatch', { payload: c.base(orderId), approvalToken: null }, c.ctx) as KitchenResult;
  const signIn = (loginId: string) => login(c.db, c.config, { loginId, credential: '246810', deviceLabel: 'TEST next day' }, c.ctx);
  /** An order sent, billed and paid in cash: nothing left to do on it. */
  const settled = (quantity = 2) => { const a = c.invoice(quantity); send(a.orderId); const amount = c.view(a.invoiceId).balancePaise, paid = c.cash(a.invoiceId, amount); return { ...a, paymentId: paid.paymentId, amount }; };
  /** A print job whose delivery failed for good, as the delivery service would record it. */
  const failPrint = (jobId: string, state: 'failed' | 'uncertain' = 'failed') => { const last = c.db.prepare('SELECT version,payload_json FROM print_revisions WHERE job_id=? ORDER BY version DESC LIMIT 1').get(jobId)!; c.db.prepare('INSERT INTO print_revisions VALUES (?,?,?,?,?,?)').run(jobId, Number(last.version) + 1, state, c.ctx.now(), 'delivery-service', String(last.payload_json)); };
  const closes = (actor = c.owner) => readCloses(c.db, c.config, actor.sessionToken, undefined, c.ctx);
  const closed = (id: string, actor = c.owner) => readClose(c.db, c.config, actor.sessionToken, id, c.ctx);
  const rows = (table: string) => Number(c.db.prepare(`SELECT COUNT(*) n FROM ${table}`).get()!.n);
  return Object.defineProperties({ ...c, act, day, cashView, movement, move, undo, signIn, check, closePayload, close, closeExact, closeCarrying, openDay, send, settled, failPrint, closes, closed, rows }, { owner: { get: () => c.owner } });
}
