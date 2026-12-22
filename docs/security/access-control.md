# Access-control boundary

Status: Phase 4 owner-independent development implementation ready for user review, 2 October 2026. This document describes the generic, local development boundary. It is not a production activation record, an approved permission matrix or client acceptance.

## What is implemented

- Additive migrations 3 and 4 add unique staff login IDs, credential type/version, durable account-failure state, revocable sessions, append-only authentication attempts, short-lived approval grants and grant immutability except the first consumption. They do not replace an applied migration or reset existing records.
- The first owner is created through a one-time, loopback-only setup request. The server checks for an existing owner inside the database transaction, accepts a newly chosen strong password and rejects repeated setup. There is no default owner credential.
- Passwords and PINs are stored as salted scrypt hashes (`N=32768`, `r=8`, `p=3`) and compared without storing or returning the entered credential. Session and approval tokens are random. The per-session CSRF value is derived from the random session token; only token hashes are persisted.
- The owner can create named operator or kitchen accounts, enable or disable them, reset staff credentials, clear a staff lockout and revoke staff sessions. Disabling or resetting an account revokes its sessions while the staff row remains available for historical attribution. Owner reset/disable is intentionally excluded from these ordinary staff routes.
- A successful sign-in creates an `HttpOnly`, `SameSite=Strict` cookie. It is marked `Secure` when served over HTTPS. State-changing requests require an allowed local origin and the session-bound CSRF token. Default policy values are an eight-hour absolute session, a ten-minute idle lock, and a 15-minute account lock after five failures; the time values are validated configuration, not final client policy.
- Sign-out revokes the current session. Idle timeout locks rather than revokes the session and blocks protected work until the same identified user reauthenticates. Credential version changes, account disablement, absolute expiry and owner revocation invalidate prior access.
- `/staff` Socket.IO connections require a valid, unlocked staff session and are revalidated every five seconds so revoked, expired, locked or disabled sessions disconnect. The client opens a fresh protected transport after authentication so a pre-login public connection cannot retain a cookie-less handshake. Socket checks do not extend browser idle activity or replace the session-bound CSRF value. The public socket carries only coarse system health and is not a business-data channel.
- Capabilities are checked in the database worker for every implemented staff-management and approval operation. Current development roles are deliberately narrow: operators receive order/billing capability markers, kitchen users receive kitchen capability markers, and only an owner receives staff/session/approval/settings/report capability markers. Later business APIs must still enforce the relevant capability and minimise their response fields.
- Phase 6 adds protected table reads for owners/operators and `tables.manage` with an effective owner/operator writer policy. Omitted/pending writer permits owner only, including replay. Kitchen reads/writes reject. Release exceptions require an explicitly permitted current policy and a fresh exact owner grant; missing verification cannot be bypassed. Session reads and version-only socket revalidation do not extend idle time. Production session writes remain blocked. See the [session boundary](../architecture/table-sessions.md) and [Phase 6 evidence](../testing/p06-completion.md).
- Fresh approval requires an active owner's credential and creates a two-minute, one-use grant bound to requester, action, entity ID, entity version, optional amount in paise and reason. A changed binding, expiry or replay is rejected. Audit records identify requester/approver and the typed bound action/version/amount/approval ID but never contain the entered password or PIN.
- Failed login, session-unlock and approval reauthentication all contribute to the identified account's durable lockout. The HTTP boundary applies the source limit to those same three credential checks. Responses use generic authentication errors and record a source hash rather than the raw credential.

The runnable development fixtures are synthetic. Unit/integration tests use `TEST` identities in isolated in-memory or temporary databases. Browser checks generate a random TEST owner password at runtime and write it only to the ignored `data/browser-checks/credentials.json` file with restricted local permissions. No real owner or staff account is present in source control.

## Owner-dependent work is suspended

The owner is currently unavailable. The following items remain explicitly unconfigured and must not be inferred from the development defaults:

- the real owner identity, login ID, password and recovery contact;
- the final DEC-05 permission, discount, cancellation, refund, availability and approval limits;
- final idle/KDS policy and responsibility for staff/session revocation;
- a verified owner-recovery identity and approved evidence/check process;
- production owner bootstrap, real staff creation, LAN enablement and production activation.

There is no anonymous owner-reset endpoint, master password or developer backdoor. An ordinary owner session cannot reset an owner through the staff-reset route. If the owner credential is lost before the recovery process is approved, privileged access remains unavailable rather than falling back to a hidden credential or direct database edit.

Before production activation, the owner and developer must complete this controlled recovery setup:

1. record who is authorised to request and approve owner recovery, the verification evidence/channel and who may operate the maintenance procedure;
2. implement or enable a maintenance-only reset operation that requires the local service to be stopped, revokes all owner sessions, rotates the credential version and writes a durable recovery audit event without recording the new credential;
3. rehearse the procedure against an isolated backup, confirm that no anonymous/network request can invoke it and retain the non-secret evidence;
4. create the real owner only on the client installation, then create named staff accounts and validate the approved permission/session matrix.

Until those steps are approved and demonstrated, owner recovery and production activation are **suspended**, not accepted.

## Current transport boundary and release limits

The service still binds to `127.0.0.1`. Localhost HTTP is a development exception; the cookie becomes `Secure` only under HTTPS. Authentication does not authorise LAN exposure. P20/P21 must still establish trusted HTTPS, firewall/private-network scope, guest isolation, restricted OS permissions and actual-device verification before any staff LAN access.

The approval-grant primitive is ready for later restricted business operations, but Phase 4 contains no discount/refund/cancellation business endpoint that consumes it. The final action-to-role/limit mapping remains DEC-05 work and must be applied server-side when those endpoints are implemented.

## Development verification

The final development run passed 24 domain/HTTP tests and 13 Microsoft Edge browser scenarios. It covers one-time owner bootstrap, hashed credentials, CSRF/origin rejection, direct API role denial, lock/unlock, five-failure lockout, staff disable/reset/session revocation, protected-socket origin and live-revocation behavior, preserved attribution, exact approval binding and replay denial, safe audit data, malformed hash rejection, responsive access screens, keyboard/touch behavior and honest disconnected/loading states. Full AT-02 and AT-21 still require later P19 security and client/UAT evidence; this development evidence does not close those acceptance tests.

The complete command results, design checks, limitations and retained screenshots are in the [P04 development evidence](../testing/p04-development-evidence.md).

Relevant implementation and tests:

- `src/server/auth.ts`, `src/server/app.ts`, `src/server/index.ts`
- `src/server/db/migrations.ts`, `src/server/db/executor.ts`, `src/server/db/worker.ts`
- `tests/auth.test.ts`, `tests/auth-api.test.ts`, `tests/browser/shell.spec.ts`

## Phase 7 order access — 11 October 2026

Owner/operator order reads require an unlocked active identity with `orders.manage`, trusted-origin checks and no-store responses without extending idle time. Kitchen is denied. Lists and committed socket hints omit contact details; hints are freshly reauthorised cursor values, with authoritative API refetch/version checks. Outcome lookup returns only the current actor's original order result.

Order writes additionally require CSRF/origin, UUID intent key, current effective writer policy and TEST environment. Missing/pending writer is owner-only; replay still rechecks current permission. Production writes reject. A denied retry after an unconfirmed save cannot establish that the original save failed, so the POS preserves the original request until acknowledgement or actor outcome lookup confirms it.

Unsent cancellation previews bind exact operation, line identities/quantities, reason, versions, dependencies, policy and provisional reduction. Missing/pending policy requires fresh owner approval even for an owner requester. Consumption, mutation, immutable history, audit and replay commit together. Grants/credentials are excluded from durable order data/audit/result; UI approval passwords are masked. Sent/allocated/money guards cannot be overridden by approval. There is no browser dependency-injection or generic completion endpoint.

The pending request cache is in-memory and actor-scoped to one browser tab; another account cannot resume it. Contacts and approval secrets are not written to local/session storage. Saved metadata/history remains TEST server data until Q40/DEC-11 retention/anonymisation is implemented and validated; no production privacy acceptance is inferred. The [P07 report](../testing/p07-completion.md) records direct role/CSRF/origin/lock/replay, approval mismatch/atomicity and browser uncertainty evidence. Final DEC-05 staff policies, owner recovery, LAN HTTPS and full P19/AT-21 verification remain pending.

## Phase 8 kitchen and print access — 11 October 2026

Owner/operator kitchen reads require an unlocked active identity with `orders.manage`; kitchen staff use `kitchen.manage` and receive ticket snapshots and acknowledgement only, with no print routes, print requests, contacts, prices or financial order access. Reads enforce trusted origin and no-store without extending idle time. Outcome lookup returns only the current actor's original kitchen result.

Dispatch and sent amendments additionally require CSRF/origin, a UUID intent key, the current effective order-writer policy and the TEST environment; replay rechecks current permission and production writes reject. Sent amendments bind an exact preview and consume a fresh owner approval in the same transaction as the amendment, audit and result. Acknowledgement is available to kitchen, operator and owner. Test prints, duplicate reprints and manual resolution are owner-only and check the current print request and settings versions.

Kitchen documents and saved print output exclude selling prices and customer contact details at the server, not only in the screen. Print history shows the staff ID rather than internal identifiers. Approval passwords are masked and never stored in documents, audit or results. The [P08 report](../testing/p08-completion.md) records role, CSRF/origin, replay, approval and operator-denial evidence; final dispatch, amendment and recovery authority remain Q26/DEC-05.

## Phase 9 backup access — 11 October 2026

Viewing backup status and history and creating a manual backup require the owner-only `backups.manage` capability with an unlocked session; operators and kitchen staff are refused at the server. Creation also requires CSRF, a trusted origin and a UUID idempotency key, is audited, and returns the same run on replay. Reads use trusted-origin checks and no-store responses.

No filesystem path is accepted from or returned to a browser. The local and separate backup locations are machine configuration; the health view and the owner view describe conditions in words only. The public health sentence reveals backup times and the destination condition, not locations or errors.

Restore is a command on the RMS computer, not a web action. It writes only to a new empty location, signs out every session in the restored copy and marks unfinished print requests for review. Backup folders hold the full database, including credential hashes and any saved customer contact fields, and are not encrypted; the folders must be protected by operating-system permissions and physical custody until Q38/DEC-08 decides otherwise. The [P09 report](../testing/p09-completion.md) records role, CSRF/origin, replay and path-exposure evidence.

## Phase 10 billing preview access — 25 October 2026

The bill preview requires a signed-in, unlocked session with `billing.manage` (owner and operator) and is refused to kitchen staff at the server. The session is checked before the CSRF token so a missing sign-in is reported as such; the request also needs a trusted origin. The request may name only the order, its expected version and an optional discount with a reason; prices, rates, lines and totals in the request are rejected. The preview is read-only and returns no customer contact fields. Discount approvals use the existing fresh-owner approval grants, bound to the action, order and calculation, version, amount and reason, and are consumed once. The [P10 report](../testing/p10-completion.md) records the role, CSRF/origin, injection and approval-binding evidence.

## Phase 11 billing access — 25 October 2026

Issuing invoices, printing drafts, printing duplicates and reading invoices need a signed-in, unlocked session with `billing.manage` (owner and operator). Kitchen staff are refused at the server and the Bills section is restricted for them; the kitchen queue never lists bill documents, though owners see bill print requests in print recovery. Writes need the CSRF token, a trusted origin and a request key; outcomes of lost responses are readable only by the account that sent the request. A discount above the operator limit needs a fresh owner approval bound to the order version, calculation, amount and reason, used once inside the issue. Production installations refuse TEST billing writes. Duplicates need a reason, kept in the audit. Invoices hold customer names and business particulars only when entered; they are not exposed to kitchen staff. The [P11 evidence](../testing/p11-completion.md) records the role, CSRF/origin, concurrency and approval evidence.

## Phase 12 payment access — 22 December 2026

Recording and reading payments needs a signed-in, unlocked session with `billing.manage` (owner and operator); kitchen staff are refused at the server and do not see Bills. Verifying UPI and resolving exceptions are owner-only until the owner allows operators in Settings. Corrections, reused references and drawer-only openings need a fresh owner approval bound to that exact payment, version, amount and reason, used once inside the transaction, even when the owner is signed in. Day totals need report access. Writes need the CSRF token, a trusted origin and a request key; a lost outcome is readable only by the account that sent it. Production refuses payment writes. No card details, bank credentials or UPI PINs are collected; only a transfer reference is stored. See the [P12 evidence](../testing/p12-completion.md).

## Phase 13 correction access — 22 December 2026

Credits and refunds need a signed-in, unlocked session with `billing.manage` (owner and operator); kitchen staff are refused at the server. Issuing a credit note, approving a refund and withdrawing an approved refund need a fresh owner approval bound to that exact preview or refund version, amount and reason, used once inside the transaction, even when the owner is signed in. The person who asks and the person who approves are recorded separately. Confirming a UPI refund is limited to whoever may verify UPI. Writes need the CSRF token, a trusted origin and a request key; a lost outcome is readable only by the account that sent it. Production refuses all correction writes. No account number, UPI ID, card detail or PIN is asked for; only a transfer reference is stored. See the [P13 evidence](../testing/p13-completion.md).

## Phase 14 cash and close access — 22 December 2026

Recording cash put in or taken out needs a signed-in, unlocked session with `billing.manage` (owner and operator); kitchen staff are refused at the server. Expected cash is shown only to people who may close or see reports, and an operator sees cash only for closes they recorded. Only the owner may close until the owner allows operators in Settings. A movement above the limit, every correction of a movement, open work at close and a cash difference outside the limit need a fresh owner approval bound to that exact movement or close, used once inside the transaction, even when the owner is signed in. Writes need the CSRF token, a trusted origin and a request key; a lost outcome is readable only by the account that sent it. The change message sent to other devices carries no amounts. Production refuses all of these writes. See the [P14 evidence](../testing/p14-completion.md).
