import { useRef, useState, useSyncExternalStore } from 'react';
import type { ApprovalBinding, SessionView } from '../shared/auth-contracts';
import type { CorrectionResult } from '../shared/correction-contracts';
import type { DayCloseResult } from '../shared/day-close-contracts';
import type { PaymentResult } from '../shared/payment-contracts';
import { api, ApiError } from './api';

export type LedgerResult = PaymentResult | CorrectionResult | DayCloseResult;
export type PaymentIntent = { operation: string; payload: Record<string, unknown>; approvalToken: string | null; key: string; label: string };
// Credits and refunds share the held request with payments, but are sent to their own service.
const corrections = new Set(['credit', 'request-refund', 'approve-refund', 'start-refund', 'complete-refund', 'fail-refund', 'withdraw-refund']);
const dayMoney = new Set(['cash-movement', 'correct-cash-movement', 'close']);
const writer = (operation: string) => dayMoney.has(operation) ? api.dayCloseWrite : corrections.has(operation) ? api.correctionWrite : api.paymentWrite;
const outcome = (operation: string) => dayMoney.has(operation) ? api.dayCloseOutcome : corrections.has(operation) ? api.correctionOutcome : api.paymentOutcome;
// One unconfirmed payment, credit, refund, cash or day-close request per staff account in this tab. Every money screen shows the same one, and nothing new can be sent until it is settled.
const held = new Map<string, PaymentIntent>(), listeners = new Set<() => void>();
const hold = (staffId: string, intent: PaymentIntent | null) => { if (intent) held.set(staffId, intent); else held.delete(staffId); listeners.forEach(listener => listener()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function usePaymentRequest(session: SessionView, connected: boolean, onSessionChanged: () => void, onDone: (result: LedgerResult, intent: PaymentIntent) => void | Promise<void>) {
  const attempt = useSyncExternalStore(subscribe, () => held.get(session.staff.id) ?? null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [code, setCode] = useState(''), [fields, setFields] = useState<Record<string, string>>({});
  const latch = useRef(false);
  function report(caught: unknown) {
    if (caught instanceof ApiError) { setCode(caught.code); setFields(caught.fieldErrors); if ([401, 423].includes(caught.status) || caught.code === 'CSRF_REJECTED') onSessionChanged(); }
    setError(caught instanceof TypeError ? 'The local service could not confirm this action. Reconnect and review.' : caught instanceof Error ? caught.message : 'The local service could not confirm this action.');
  }
  const clear = () => { setError(''); setCode(''); setFields({}); };
  async function guarded(work: () => Promise<void>) { if (latch.current || !connected) return; latch.current = true; setBusy(true); clear(); try { await work(); } catch (caught) { report(caught); } finally { latch.current = false; setBusy(false); } }
  async function send(intent: PaymentIntent) {
    hold(session.staff.id, intent);
    let result: LedgerResult;
    try { result = await writer(intent.operation)(intent.operation, intent.payload, intent.approvalToken, session.csrfToken, intent.key); }
    catch (caught) {
      // A committed request always returns its stored result, so these refusals prove that nothing was recorded.
      if (caught instanceof ApiError && ([404, 409, 422].includes(caught.status) || (caught.status === 403 && caught.code !== 'CSRF_REJECTED'))) { hold(session.staff.id, null); throw caught; }
      if (caught instanceof ApiError && ([401, 423].includes(caught.status) || caught.code === 'CSRF_REJECTED')) onSessionChanged();
      setError('Not confirmed. The original request is held unchanged. Check its outcome or retry the same request; do not take, return or record the money again.'); return;
    }
    hold(session.staff.id, null); await onDone(result, intent);
  }
  return {
    attempt, busy, error, code, fields, clear, report,
    submit: (operation: string, payload: Record<string, unknown>, label: string, approval?: { approver: string; password: string; binding: ApprovalBinding } | null) => guarded(async () => {
      if (held.get(session.staff.id)) return;
      const approvalToken = approval ? (await api.approve(approval.approver, approval.password, approval.binding, session.csrfToken)).approvalToken : null;
      await send({ operation, payload, approvalToken, key: crypto.randomUUID(), label });
    }),
    retry: () => guarded(async () => { if (attempt) await send(attempt); }),
    check: () => guarded(async () => {
      if (!attempt) return; const found = await outcome(attempt.operation)(attempt.key);
      if (found) { hold(session.staff.id, null); await onDone(found, attempt); } else setError('No record was found for this request yet. Keep it and retry the same request.');
    }),
  };
}
