export type StaffRole = 'owner' | 'operator' | 'kitchen';
export type CredentialKind = 'password' | 'pin';
export type Capability =
  | 'tables.view'
  | 'tables.manage'
  | 'business-day.view'
  | 'business-day.open'
  | 'staff.manage'
  | 'sessions.revoke'
  | 'approvals.grant'
  | 'settings.view'
  | 'settings.manage'
  | 'orders.manage'
  | 'kitchen.manage'
  | 'billing.manage'
  | 'reports.view'
  | 'backups.manage';

export interface StaffSummary {
  id: string;
  loginId: string;
  displayName: string;
  role: StaffRole;
  credentialKind: CredentialKind;
  active: boolean;
  lockedUntil: string | null;
  activeSessions: number;
}

export interface SessionView {
  authenticated: true;
  locked: boolean;
  csrfToken: string;
  sessionId: string;
  expiresAt: string;
  idleMinutes: number;
  staff: StaffSummary;
  capabilities: Capability[];
}

export interface SetupStatus {
  ownerConfigured: boolean;
  productionActivation: 'pending-owner' | 'development-only' | 'configuration-required';
  defaults: { maxFailures: 5; lockoutMinutes: number; idleMinutes: number };
}

export interface AuthResult extends SessionView {
  sessionToken: string;
}

export interface ApprovalBinding {
  action: string;
  entityId: string;
  entityVersion: number;
  amountPaise?: number;
  reason: string;
}
