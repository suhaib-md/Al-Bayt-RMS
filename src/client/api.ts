import type { SessionView, SetupStatus, StaffSummary, StaffRole } from '../shared/auth-contracts';
import type { SaveSettingsInput, SettingsView, SettingsRevision, SettingsHistory } from '../shared/settings-contracts';
import type { ApprovalBinding } from '../shared/auth-contracts';
import type { CatalogueView, CatalogueValidation, LineSnapshot } from '../shared/catalogue-contracts';
import type { BusinessDay, BusinessDayView, OpenBusinessDayInput } from '../shared/business-day-contracts';
import type { TableGridView } from '../shared/table-contracts';
import type { SessionDetail, SessionMutationResult, SessionPreview } from '../shared/session-contracts';
import type { OrderDetail, OrderList, OrderResult, CancellationPreview } from '../shared/order-contracts';
import type { KitchenView, KitchenResult, AmendmentPreview } from '../shared/kitchen-contracts';
import type { BackupRun, BackupView } from '../shared/backup-contracts';
import type { InvoicePayments, PaymentResult, PaymentReview } from '../shared/payment-contracts';
import type { CashView, CloseHistory, ClosePreview, ClosePreviewInput, CloseRecord, DayCloseResult } from '../shared/day-close-contracts';
import type { CorrectionResult, CreditPreview, CreditRequest, InvoiceCorrections } from '../shared/correction-contracts';
import type { BillingPreview, BillingResult, InvoiceDetail, InvoiceList } from '../shared/billing-contracts';

interface Envelope<T> { data: T }
interface ErrorEnvelope { error?: { code?: string; message?: string; fieldErrors?: Record<string, string> } }

export class ApiError extends Error {
  constructor(public code: string, public status: number, message: string, public fieldErrors: Record<string, string> = {}) { super(message); }
}

async function request<T>(path: string, options: { method?: string; body?: unknown; csrf?: string; requestKey?: string } = {}) {
  const response = await fetch(path, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(options.csrf ? { 'X-CSRF-Token': options.csrf } : {}),
      ...(options.requestKey ? { 'Idempotency-Key': options.requestKey } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const payload = await response.json().catch(() => ({})) as Envelope<T> & ErrorEnvelope;
  if (!response.ok) throw new ApiError(payload.error?.code ?? 'REQUEST_FAILED', response.status, payload.error?.message ?? 'The request could not be completed.', payload.error?.fieldErrors);
  return payload.data;
}

export const api = {
  paymentWrite: (operation: string, payload: unknown, approvalToken: string | null, csrf: string, requestKey: string) => request<PaymentResult>(`/api/v1/payments/${operation}`, { method: 'POST', body: { payload, approvalToken }, csrf, requestKey }),
  paymentOutcome: (key: string) => request<PaymentResult | null>(`/api/v1/payments/operations/${encodeURIComponent(key)}`),
  invoicePayments: (id: string) => request<InvoicePayments>(`/api/v1/payments/invoice/${encodeURIComponent(id)}`),
  paymentReview: () => request<PaymentReview>('/api/v1/payments/review'),
  correctionWrite: (operation: string, payload: unknown, approvalToken: string | null, csrf: string, requestKey: string) => request<CorrectionResult>(`/api/v1/corrections/${operation}`, { method: 'POST', body: { payload, approvalToken }, csrf, requestKey }),
  correctionOutcome: (key: string) => request<CorrectionResult | null>(`/api/v1/corrections/operations/${encodeURIComponent(key)}`),
  invoiceCorrections: (id: string) => request<InvoiceCorrections>(`/api/v1/corrections/invoice/${encodeURIComponent(id)}`),
  creditPreview: (input: CreditRequest, csrf: string) => request<CreditPreview>('/api/v1/corrections/credit-preview', { method: 'POST', body: input, csrf }),
  billingPreview: (body: unknown, csrf: string) => request<BillingPreview>('/api/v1/billing/preview', { method: 'POST', body, csrf }),
  billingWrite: (operation: 'issue' | 'print-draft' | 'duplicate', payload: unknown, approvalToken: string | null, csrf: string, requestKey: string) => request<BillingResult>(`/api/v1/billing/${operation}`, { method: 'POST', body: { payload, approvalToken }, csrf, requestKey }),
  billingOutcome: (key: string) => request<BillingResult | null>(`/api/v1/billing/operations/${encodeURIComponent(key)}`),
  invoices: (filter: { query?: string; tradingDate?: string; status?: string; before?: number }) => request<InvoiceList>(`/api/v1/billing/invoices?${new URLSearchParams({ ...(filter.query ? { q: filter.query } : {}), ...(filter.tradingDate ? { tradingDate: filter.tradingDate } : {}), ...(filter.status ? { status: filter.status } : {}), ...(filter.before ? { beforeOrdinal: String(filter.before) } : {}) })}`),
  invoice: (id: string) => request<InvoiceDetail>(`/api/v1/billing/invoices/${encodeURIComponent(id)}`),
  approve: (loginId: string, credential: string, binding: ApprovalBinding, csrf: string) => request<{ approvalToken: string }>('/api/v1/approvals', { method: 'POST', csrf, body: { approverLoginId: loginId, approverCredential: credential, binding } }),
  backups: (before?: number) => request<BackupView>(`/api/v1/backups${before ? `?beforeOrdinal=${before}` : ''}`),
  backupCreate: (csrf: string, requestKey: string) => request<BackupRun>('/api/v1/backups', { method: 'POST', body: { confirmed: true }, csrf, requestKey }),
  kitchen: (before?: number, jobsBefore?: number) => request<KitchenView>(`/api/v1/kitchen?${new URLSearchParams({ ...(before ? {beforeOrdinal:String(before)}:{}),...(jobsBefore ? {jobsBeforeOrdinal:String(jobsBefore)}:{}) })}`),
  kitchenWrite: (operation: string, payload: unknown, approvalToken: string | null, csrf: string, requestKey: string) => request<KitchenResult>(`/api/v1/kitchen/${operation}`,{method:'POST',body:{payload,approvalToken},csrf,requestKey}),
  amendmentPreview: (payload: unknown, csrf: string) => request<AmendmentPreview>('/api/v1/kitchen/amend-preview',{method:'POST',body:{payload,approvalToken:null},csrf}),
  kitchenOutcome: (key: string) => request<KitchenResult | null>(`/api/v1/kitchen/operations/${key}`),
  orders: (filter = 'active', before?: number) => request<OrderList>(`/api/v1/orders?filter=${encodeURIComponent(filter)}${before ? `&beforeOrdinal=${before}` : ''}`),
  order: (id: string, before?: number) => request<OrderDetail>(`/api/v1/orders/${encodeURIComponent(id)}${before ? `?beforeVersion=${before}` : ''}`),
  orderWrite: (operation: string, payload: unknown, approvalToken: string | null, csrf: string, key: string) => request<OrderResult>(`/api/v1/orders/${operation}`, { method: 'POST', body: { payload, approvalToken }, csrf, requestKey: key }),
  orderOutcome: (key: string) => request<OrderResult | null>(`/api/v1/orders/operations/${encodeURIComponent(key)}`),
  orderCancelPreview: (operation: string, payload: unknown, csrf: string) => request<CancellationPreview>('/api/v1/orders/cancel-preview', { method: 'POST', body: { operation, payload }, csrf }),
  sessionPreview: (body: unknown, csrf: string) => request<SessionPreview>('/api/v1/tables/sessions/preview', { method: 'POST', body, csrf }),
  sessionWrite: (operation: string, payload: unknown, approvalToken: string | null, csrf: string, requestKey: string) => request<SessionMutationResult>(`/api/v1/tables/sessions/${operation}`, { method: 'POST', body: { payload, approvalToken }, csrf, requestKey }),
  sessionDetail: (id: string, before?: number) => request<SessionDetail & { beforeVersion: number | null }>(`/api/v1/tables/sessions/${encodeURIComponent(id)}${before ? `?beforeVersion=${before}` : ''}`),
  sessionHistory: (before?: number) => request<{ entries: { seq: number; sessionId: string; action: string; at: string }[]; beforeSeq: number | null }>(`/api/v1/tables/sessions/history${before ? `?beforeSeq=${before}` : ''}`),
  approveTableException: (loginId: string, credential: string, binding: ApprovalBinding, csrf: string) => request<{ approvalToken: string }>('/api/v1/approvals', { method: 'POST', csrf, body: { approverLoginId: loginId, approverCredential: credential, binding } }),
  tableGrid: () => request<TableGridView>('/api/v1/tables'),
  cash: () => request<CashView>('/api/v1/business-day/cash'),
  closePreview: (input: ClosePreviewInput, csrf: string) => request<ClosePreview>('/api/v1/business-day/close-preview', { method: 'POST', body: input, csrf }),
  dayCloseWrite: (operation: string, payload: unknown, approvalToken: string | null, csrf: string, requestKey: string) => request<DayCloseResult>(`/api/v1/business-day/${operation}`, { method: 'POST', body: { payload, approvalToken }, csrf, requestKey }),
  dayCloseOutcome: (key: string) => request<DayCloseResult | null>(`/api/v1/business-day/operations/${encodeURIComponent(key)}`),
  closes: (beforeOrdinal?: number) => request<CloseHistory>(`/api/v1/business-day/closes${beforeOrdinal ? `?beforeOrdinal=${beforeOrdinal}` : ''}`),
  closeRecord: (id: string) => request<CloseRecord>(`/api/v1/business-day/closes/${encodeURIComponent(id)}`),
  businessDay: () => request<BusinessDayView>('/api/v1/business-day'),
  openBusinessDay: (body: OpenBusinessDayInput, csrf: string, requestKey: string) => request<BusinessDay>('/api/v1/business-day/open', { method: 'POST', body, csrf, requestKey }),
  catalogue: () => request<CatalogueView>('/api/v1/catalogue'),
  catalogueValidate: (body: unknown, csrf: string) => request<CatalogueValidation>('/api/v1/catalogue/validate', { method: 'POST', body, csrf }),
  catalogueWrite: (operation: string, body: unknown, csrf: string, requestKey: string) => request<{ version: number }>(`/api/v1/catalogue/${operation}`, { method: 'POST', body, csrf, requestKey }),
  cataloguePreview: (body: unknown, csrf: string) => request<LineSnapshot>('/api/v1/catalogue/preview', { method: 'POST', body, csrf }),
  catalogueHistory: (beforeVersion?: number) => request<{ revisions: { version: number; createdAt: string; action: string; reason: string }[]; beforeVersion: number | null }>(`/api/v1/catalogue/history${beforeVersion ? `?beforeVersion=${beforeVersion}` : ''}`),
  approveCatalogue: (loginId: string, credential: string, binding: ApprovalBinding, csrf: string) => request<{ approvalToken: string }>('/api/v1/approvals', { method: 'POST', csrf, body: { approverLoginId: loginId, approverCredential: credential, binding } }),
  settings: () => request<SettingsView>('/api/v1/settings'),
  settingsHistory: (beforeVersion?: number) => request<SettingsHistory>(`/api/v1/settings/history${beforeVersion ? `?beforeVersion=${beforeVersion}` : ''}`),
  settingsRevision: (id: string) => request<SettingsRevision>(`/api/v1/settings/revisions/${encodeURIComponent(id)}`),
  saveSettings: (body: SaveSettingsInput & { approvalToken: string }, csrf: string, requestKey: string) => request<SettingsRevision>('/api/v1/settings', { method: 'POST', body, csrf, requestKey }),
  approveSettings: (loginId: string, credential: string, version: number, reason: string, csrf: string) => request<{ approvalToken: string }>('/api/v1/approvals', { method: 'POST', csrf, body: { approverLoginId: loginId, approverCredential: credential, binding: { action: 'settings.update', entityId: 'restaurant-settings', entityVersion: version + 1, reason } } }),
  setupStatus: () => request<SetupStatus>('/api/v1/setup/status'),
  bootstrapOwner: (body: { loginId: string; displayName: string; credential: string; deviceLabel: string }) => request<SessionView>('/api/v1/setup/owner', { method: 'POST', body }),
  login: (body: { loginId: string; credential: string; deviceLabel: string }) => request<SessionView>('/api/v1/auth/login', { method: 'POST', body }),
  me: () => request<SessionView>('/api/v1/auth/me'),
  logout: (csrf: string) => request<{ signedOut: boolean }>('/api/v1/auth/logout', { method: 'POST', body: {}, csrf }),
  lock: (csrf: string) => request<{ locked: boolean }>('/api/v1/auth/lock', { method: 'POST', body: {}, csrf }),
  unlock: (credential: string, csrf: string) => request<SessionView>('/api/v1/auth/unlock', { method: 'POST', body: { credential }, csrf }),
  listStaff: () => request<StaffSummary[]>('/api/v1/staff'),
  createStaff: (body: { loginId: string; displayName: string; role: Exclude<StaffRole, 'owner'>; credentialKind: 'pin'; credential: string }, csrf: string) => request<StaffSummary>('/api/v1/staff', { method: 'POST', body, csrf }),
  setStaffActive: (id: string, active: boolean, reason: string, csrf: string) => request<{ updated: boolean }>(`/api/v1/staff/${encodeURIComponent(id)}/status`, { method: 'POST', body: { active, reason }, csrf }),
  unlockStaff: (id: string, reason: string, csrf: string) => request<{ unlocked: boolean }>(`/api/v1/staff/${encodeURIComponent(id)}/unlock`, { method: 'POST', body: { reason }, csrf }),
  resetStaffCredential: (id: string, credential: string, csrf: string) => request<{ reset: boolean }>(`/api/v1/staff/${encodeURIComponent(id)}/reset-credential`, { method: 'POST', body: { credential }, csrf }),
  revokeStaffSessions: (id: string, reason: string, csrf: string) => request<{ revoked: boolean }>(`/api/v1/staff/${encodeURIComponent(id)}/revoke-sessions`, { method: 'POST', body: { reason }, csrf }),
};
