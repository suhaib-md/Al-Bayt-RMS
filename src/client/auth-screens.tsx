import { type FormEvent, useId, useRef, useState } from 'react';
import type { SessionView, SetupStatus } from '../shared/auth-contracts';
import { api, ApiError } from './api';
import type { SystemHealthState } from './use-system-health';

const deviceLabel = 'This RMS computer browser';

function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'The local service could not be reached. Check the RMS service and retry.';
}

function Brand() {
  return <div className="auth-brand" aria-label="Al Bayt Restaurant Management">
    <span>AL BAYT</span>
    <small>RESTAURANT MANAGEMENT</small>
  </div>;
}

export function ConnectionSummary({ system }: { system: SystemHealthState }) {
  const text = system.fresh
    ? 'Local service connected'
    : system.health
      ? 'Disconnected · status may be outdated'
      : system.failed
        ? 'Local service unavailable · retrying'
        : 'Connecting to local service…';
  return <span className="connection" data-online={system.fresh} role="status">{text}</span>;
}

function AuthFrame({ children, system }: { children: React.ReactNode; system: SystemHealthState }) {
  return <div className="ab-rms auth-shell">
    <a className="skip-link" href="#auth-card">Skip to access form</a>
    <header className="auth-masthead"><Brand /><span className="ab-badge">SETUP / PRE-OPENING</span></header>
    <main className="auth-layout">
      <section className="auth-intro" aria-labelledby="welcome-title">
        <p className="eyebrow">LOCAL RESTAURANT SYSTEM</p>
        <h1 id="welcome-title">One secure workspace for service.</h1>
        <p>Staff access is identified, time-limited and recorded on this installation. Core work remains local to the restaurant.</p>
        <dl className="device-summary">
          <div><dt>Device</dt><dd>{deviceLabel}</dd></div>
          <div><dt>Environment</dt><dd>{system.health?.environment === 'training' ? 'Test / training' : system.health?.environment ?? 'Checking…'}</dd></div>
          <div><dt>Service</dt><dd><ConnectionSummary system={system} /></dd></div>
        </dl>
      </section>
      <section className="auth-card" id="auth-card">{children}</section>
    </main>
    <footer className="auth-footer">English interface · INR · Asia/Kolkata <span>No production activation is implied by setup.</span></footer>
  </div>;
}

export function StartupError({ message, retry, system }: { message: string; retry: () => void; system: SystemHealthState }) {
  return <AuthFrame system={system}>
    <p className="eyebrow">ACCESS UNAVAILABLE</p>
    <h2 className="auth-title">The local service did not respond.</h2>
    <div className="ab-banner auth-error" role="alert">{message}</div>
    <p className="ab-muted">No credentials were submitted. Start or reconnect the local RMS service, then try again.</p>
    <button className="ab-btn ab-btn--primary auth-submit" type="button" onClick={retry}>Retry connection</button>
  </AuthFrame>;
}

interface SetupProps {
  setup: SetupStatus;
  system: SystemHealthState;
  onConfigured: (session: SessionView) => void;
}

export function OwnerSetup({ setup, system, onConfigured }: SetupProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [loginId, setLoginId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [credential, setCredential] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const errorId = useId();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (displayName.trim().length < 2) {
      setError('Enter the owner display name.');
      return;
    }
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/i.test(loginId.trim())) {
      setError('Enter a valid owner staff ID using 3–32 supported characters.');
      return;
    }
    if (credential !== confirmation) {
      setError('The owner passwords do not match.');
      return;
    }
    const passwordClasses = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(pattern => pattern.test(credential)).length;
    if (credential.length < 12 || credential.length > 128 || passwordClasses < 3) {
      setError('Use 12–128 characters with at least three character types.');
      return;
    }
    if (!acknowledged) {
      setError('Confirm that the authorised owner is completing this one-time step.');
      return;
    }
    setPending(true);
    try {
      onConfigured(await api.bootstrapOwner({ loginId, displayName, credential, deviceLabel }));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  }

  return <AuthFrame system={system}>
    <p className="eyebrow">OWNER SETUP PENDING</p>
    <h2 className="auth-title">Owner information is not available yet.</h2>
    <p className="auth-lead">The RMS can remain safely unconfigured until the verified owner is present. There is no shared default owner or developer backdoor.</p>
    <div className="ab-banner notice-banner">
      <strong>Production access remains disabled</strong>
      <span>Final owner identity, recovery verification and permission limits are handover items.</span>
    </div>
    {!open ? <>
      <dl className="policy-summary">
        <div><dt>Failed attempts</dt><dd>{setup.defaults.maxFailures} before temporary lock</dd></div>
        <div><dt>Lock duration</dt><dd>{setup.defaults.lockoutMinutes} minutes</dd></div>
        <div><dt>Idle session</dt><dd>{setup.defaults.idleMinutes} minutes</dd></div>
      </dl>
      <button className="ab-btn auth-submit" type="button" onClick={() => setOpen(true)}>Open local owner setup</button>
      <p className="form-note">Only use this on the RMS computer with the authorised owner. Synthetic credentials are for isolated test data only.</p>
    </> : <form className="form-stack" onSubmit={submit} noValidate>
      <div className="ab-field">
        <label className="ab-label" htmlFor="owner-name">Owner display name</label>
        <input className="ab-input" id="owner-name" value={displayName} onChange={event => setDisplayName(event.target.value)} minLength={2} maxLength={80} autoComplete="name" required disabled={pending} />
      </div>
      <div className="ab-field">
        <label className="ab-label" htmlFor="owner-id">Owner staff ID</label>
        <input className="ab-input" id="owner-id" value={loginId} onChange={event => setLoginId(event.target.value)} minLength={3} maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9._-]{2,31}" autoCapitalize="none" autoComplete="username" aria-describedby="owner-id-hint" required disabled={pending} />
        <span className="ab-hint" id="owner-id-hint">3–32 letters, numbers, full stops, dashes or underscores.</span>
      </div>
      <div className="ab-field">
        <label className="ab-label" htmlFor="owner-password">Owner password</label>
        <input className="ab-input" id="owner-password" type="password" value={credential} onChange={event => setCredential(event.target.value)} minLength={12} maxLength={128} autoComplete="new-password" aria-describedby="owner-password-hint" required disabled={pending} />
        <span className="ab-hint" id="owner-password-hint">12–128 characters using at least three character types.</span>
      </div>
      <div className="ab-field">
        <label className="ab-label" htmlFor="owner-confirmation">Confirm owner password</label>
        <input className="ab-input" id="owner-confirmation" type="password" value={confirmation} onChange={event => setConfirmation(event.target.value)} autoComplete="new-password" required disabled={pending} />
      </div>
      <label className="check-row">
        <input type="checkbox" checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} disabled={pending} />
        <span>I understand this creates the one-time initial owner account on this local installation.</span>
      </label>
      {error && <p className="ab-error form-error" id={errorId} role="alert">{error}</p>}
      <div className="form-actions">
        <button className="ab-btn ab-btn--primary" type="submit" disabled={pending} aria-describedby={error ? errorId : undefined}>{pending ? 'Creating owner…' : 'Create owner account'}</button>
        <button className="ab-btn" type="button" onClick={() => { setOpen(false); setError(''); }} disabled={pending}>Keep setup pending</button>
      </div>
    </form>}
  </AuthFrame>;
}

interface SignInProps {
  setup: SetupStatus;
  system: SystemHealthState;
  onSignedIn: (session: SessionView) => void;
}

export function SignIn({ setup, system, onSignedIn }: SignInProps) {
  const [kind, setKind] = useState<'staff' | 'owner'>('staff');
  const [step, setStep] = useState<'identify' | 'credential'>('identify');
  const [loginId, setLoginId] = useState('');
  const [credential, setCredential] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const credentialRef = useRef<HTMLInputElement>(null);

  function identify(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/i.test(loginId.trim())) {
      setError('Enter your staff ID using 3–32 letters, numbers, full stops, dashes or underscores.');
      return;
    }
    setLoginId(loginId.trim().toLowerCase());
    setStep('credential');
    window.setTimeout(() => credentialRef.current?.focus(), 0);
  }

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!credential) {
      setError(`Enter your ${kind === 'owner' ? 'owner password' : 'staff PIN'}.`);
      return;
    }
    setPending(true);
    try {
      onSignedIn(await api.login({ loginId, credential, deviceLabel }));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  }

  function choose(next: typeof kind) {
    setKind(next);
    setStep('identify');
    setCredential('');
    setError('');
  }

  return <AuthFrame system={system}>
    <p className="eyebrow">STAFF ACCESS</p>
    <h2 className="auth-title">{step === 'identify' ? 'Identify your account.' : kind === 'owner' ? 'Enter your owner password.' : 'Enter your staff PIN.'}</h2>
    <p className="auth-lead">{step === 'identify' ? 'Choose the correct access route, then enter your individual staff ID.' : <>Signing in as <strong>{loginId}</strong>. Your credential remains private.</>}</p>
    <div className="ab-banner notice-banner access-stage">
      <strong>{setup.productionActivation === 'development-only' ? 'Development access only' : 'Production configuration required'}</strong>
      <span>Owner recovery verification, final permissions and activation checks remain deferred until handover.</span>
    </div>
    <div className="route-switch" role="group" aria-label="Access route">
      <button className="ab-chip" type="button" aria-pressed={kind === 'staff'} onClick={() => choose('staff')} disabled={pending}>Staff PIN</button>
      <button className="ab-chip" type="button" aria-pressed={kind === 'owner'} onClick={() => choose('owner')} disabled={pending}>Owner password</button>
    </div>
    {step === 'identify' ? <form className="form-stack" onSubmit={identify} noValidate>
      <div className="ab-field">
        <label className="ab-label" htmlFor="staff-id">Staff ID</label>
        <input className="ab-input" id="staff-id" value={loginId} onChange={event => setLoginId(event.target.value)} autoComplete="username" autoCapitalize="none" maxLength={32} aria-invalid={Boolean(error)} aria-describedby={error ? 'sign-in-error' : 'staff-id-hint'} required />
        <span className="ab-hint" id="staff-id-hint">Use the ID assigned to you. Accounts must not be shared.</span>
      </div>
      {error && <p className="ab-error form-error" id="sign-in-error" role="alert">{error}</p>}
      <button className="ab-btn ab-btn--primary auth-submit" type="submit">Continue</button>
    </form> : <form className="form-stack" onSubmit={signIn} noValidate>
      <input type="hidden" name="username" value={loginId} />
      <div className="ab-field">
        <label className="ab-label" htmlFor="credential">{kind === 'owner' ? 'Owner password' : 'Staff PIN'}</label>
        <input ref={credentialRef} className="ab-input credential-input" id="credential" type="password" inputMode={kind === 'staff' ? 'numeric' : undefined} pattern={kind === 'staff' ? '[0-9]*' : undefined} value={credential} onChange={event => setCredential(event.target.value)} autoComplete="current-password" maxLength={128} aria-invalid={Boolean(error)} aria-describedby={error ? 'sign-in-error' : undefined} required disabled={pending} />
      </div>
      {error && <p className="ab-error form-error" id="sign-in-error" role="alert">{error}</p>}
      <button className="ab-btn ab-btn--primary auth-submit" type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
      <button className="text-button" type="button" onClick={() => { setStep('identify'); setCredential(''); setError(''); }} disabled={pending}>Use a different staff ID</button>
    </form>}
    <p className="form-note">After {setup.defaults.maxFailures} failed attempts, access is temporarily locked for {setup.defaults.lockoutMinutes} minutes. Staff can ask the owner for an audited unlock; owner recovery requires the verified handover procedure.</p>
    <details className="recovery-help"><summary>Access and recovery help</summary><p>Staff should ask the owner to unlock or reset their individual account. Owner access has no screen-level reset or default credential; use the verified local recovery procedure during handover.</p></details>
  </AuthFrame>;
}

interface LockedProps {
  session: SessionView;
  system: SystemHealthState;
  onUnlocked: (session: SessionView) => void;
  onSignedOut: () => void;
}

export function LockedSession({ session, system, onUnlocked, onSignedOut }: LockedProps) {
  const [credential, setCredential] = useState('');
  const [pending, setPending] = useState<'unlock' | 'switch' | null>(null);
  const [error, setError] = useState('');
  const isPin = session.staff.credentialKind === 'pin';

  async function unlock(event: FormEvent) {
    event.preventDefault();
    if (!credential) {
      setError(`Enter your ${isPin ? 'staff PIN' : 'owner password'}.`);
      return;
    }
    setPending('unlock');
    setError('');
    try {
      onUnlocked(await api.unlock(credential, session.csrfToken));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(null);
    }
  }

  async function switchStaff() {
    setPending('switch');
    setError('');
    try {
      await api.logout(session.csrfToken);
      onSignedOut();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) onSignedOut();
      else setError(errorMessage(caught));
    } finally {
      setPending(null);
    }
  }

  return <AuthFrame system={system}>
    <p className="eyebrow">WORKSPACE LOCKED</p>
    <h2 className="auth-title">Welcome back, {session.staff.displayName}.</h2>
    <p className="auth-lead">Your workspace is preserved. Re-enter your {isPin ? 'staff PIN' : 'owner password'} to continue.</p>
    <dl className="policy-summary compact-summary">
      <div><dt>Staff ID</dt><dd>{session.staff.loginId}</dd></div>
      <div><dt>Role</dt><dd>{session.staff.role}</dd></div>
    </dl>
    <form className="form-stack" onSubmit={unlock} noValidate>
      <div className="ab-field">
        <label className="ab-label" htmlFor="unlock-credential">{isPin ? 'Staff PIN' : 'Owner password'}</label>
        <input className="ab-input credential-input" id="unlock-credential" type="password" inputMode={isPin ? 'numeric' : undefined} pattern={isPin ? '[0-9]*' : undefined} value={credential} onChange={event => setCredential(event.target.value)} autoComplete="current-password" autoFocus required disabled={pending !== null} aria-invalid={Boolean(error)} aria-describedby={error ? 'unlock-error' : undefined} />
      </div>
      {error && <p className="ab-error form-error" id="unlock-error" role="alert">{error}</p>}
      <button className="ab-btn ab-btn--primary auth-submit" type="submit" disabled={pending !== null}>{pending === 'unlock' ? 'Unlocking…' : 'Unlock workspace'}</button>
      <button className="text-button" type="button" onClick={() => void switchStaff()} disabled={pending !== null}>{pending === 'switch' ? 'Ending session…' : 'Switch staff'}</button>
    </form>
    <details className="recovery-help"><summary>Access and recovery help</summary><p>Forgotten owner access is not reset from this screen. Follow the documented owner-verification and recovery process during handover.</p></details>
  </AuthFrame>;
}
