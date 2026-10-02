import type { SessionView, SetupStatus, StaffSummary, StaffRole } from '../shared/auth-contracts';

interface Envelope<T> { data: T }
interface ErrorEnvelope { error?: { code?: string; message?: string } }

export class ApiError extends Error {
  constructor(public code: string, public status: number, message: string) { super(message); }
}

async function request<T>(path: string, options: { method?: string; body?: unknown; csrf?: string } = {}) {
  const response = await fetch(path, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(options.csrf ? { 'X-CSRF-Token': options.csrf } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const payload = await response.json().catch(() => ({})) as Envelope<T> & ErrorEnvelope;
  if (!response.ok) throw new ApiError(payload.error?.code ?? 'REQUEST_FAILED', response.status, payload.error?.message ?? 'The request could not be completed.');
  return payload.data;
}

export const api = {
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
