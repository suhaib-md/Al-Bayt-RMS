# P04 owner-independent development evidence

Date: 2 October 2026

Status: **Implemented, verified and ready for user review as a development slice.** This is not production activation, client acceptance, M1 acceptance or permission to trade.

## Authorised boundary

The user authorised every Phase 4 task that can be completed without unavailable owner information and directed owner-dependent work to be suspended. This evidence covers ACC-01 through ACC-07 and the Phase 4 development subsets of SEC-01 through SEC-03, SEC-07, AT-02 and AT-21.

| Subphase | Development result | Deferred owner/client boundary |
| --- | --- | --- |
| P04.1 | One-time loopback owner bootstrap, strong password hash, no default credential/backdoor, and an honest setup-pending screen | Real owner identity, production bootstrap and verified recovery authority/process |
| P04.2 | Named operator/kitchen lifecycle, disable, reset, unlock, revoke and preserved attribution using synthetic identities | Real staff roster and owner-approved responsibilities |
| P04.3 | Revocable cookie sessions, absolute expiry, idle lock, logout/switch, CSRF/origin controls and protected staff sockets | Final idle/KDS policy, LAN HTTPS/trust and actual-device validation |
| P04.4 | Server-side capabilities and exact, short-lived, one-use approval grants | Final DEC-05 action/limit matrix and future business-endpoint integration |
| P04.5 | Durable five-failure account lockout, source throttling, generic errors, safe audit/auth-attempt data and rendered failure/recovery states | Client/P19 security validation and approved owner recovery rehearsal |

Schema version 4 is reached through additive migrations 3 and 4. No existing database was reset, no applied migration was rewritten and no real credential or client record was introduced.

## Automated verification

Environment: developer Windows workspace; Node 24 line; compiled local service; Microsoft Edge through Playwright; isolated temporary/in-memory databases and a separately generated TEST/TRAINING browser database. Browser credentials are random per run and kept in an ignored local file.

| Command | Actual result |
| --- | --- |
| `npm test` | 24 of 24 domain/API/database tests passed |
| `npm run build` | Client and server TypeScript checks passed; Vite client build, server compilation and release manifest generation passed |
| `npm run test:browser` | 13 of 13 Microsoft Edge scenarios passed in 30.1 seconds |

The tests cover direct API role bypass, malformed input, CSRF and origin rejection, shared login/unlock/approval failure accounting, five-failure lockout, idle lock, absolute expiry, disable/reset/revoke behavior, approval binding/expiry/replay/immutability, migration 3-to-4 compatibility, credential-safe logs, accepted/rejected socket origins and disconnection of a live protected workspace after revocation.

## Design and interaction verification

Design sources applied: `design-system/README.md`; RMS handoff authentication, setup, operational shell, state, responsive and accessibility guidance; visual specification; component/interactions rules; audit/differences; brand, RMS, Tailwind and JSON tokens; visual reference and relevant QA examples. No design exception was introduced.

The browser suite checks the access and authenticated workspace at 1366, 1024, 768 and 390 CSS pixels; 200%-equivalent reflow; no horizontal overflow; local fonts; visible focus; keyboard navigation and Escape behavior; 44px touch targets; selected rendered-text contrast; reduced motion; setup pending; invalid/locked/recovery; staff lifecycle feedback; and loading, unavailable, disconnected and reconnected states.

Retained screenshots:

- [Desktop sign-in](evidence/p04/sign-in-1366.png) and [desktop workspace](evidence/p04/workspace-1366.png)
- [Tablet sign-in](evidence/p04/sign-in-1024.png), [tablet workspace](evidence/p04/workspace-1024.png), [compact sign-in](evidence/p04/sign-in-768.png) and [compact workspace](evidence/p04/workspace-768.png)
- [Mobile sign-in](evidence/p04/sign-in-390.png) and [mobile workspace](evidence/p04/workspace-390.png)
- [Owner setup pending](evidence/p04/owner-setup-pending.png), [locked recovery](evidence/p04/locked-recovery.png) and [staff access](evidence/p04/staff-access.png)
- [Keyboard focus](evidence/p04/keyboard-focus.png), [disconnected state](evidence/p04/disconnected.png), [loading](evidence/p04/loading.png), [unavailable service](evidence/p04/unavailable.png) and [200%-equivalent reflow](evidence/p04/reflow-200-percent-equivalent.png)

Machine-readable run summary: [browser-summary.json](evidence/p04/browser-summary.json).

## Known limits and suspended work

- The accounts and policies used here are synthetic development fixtures, not a real owner/staff configuration.
- The owner must later approve the DEC-05 permission, discount, cancellation, refund, availability and approval-limit matrix.
- Recovery identity, verification evidence, maintenance reset implementation and recovery rehearsal are suspended until the owner is available.
- Localhost HTTP remains a development exception. Trusted HTTPS, private-network/firewall scope, installation permissions and actual LAN-device testing remain P20/P21 work.
- Phase 4 contains no operational discount, refund or cancellation endpoint; later endpoints must consume and enforce the approval grant server-side.
- Full AT-02/AT-21, integrated security review and client UAT remain later gates. This evidence cannot satisfy them alone.

User review outcome: pending. P05 has not started.
