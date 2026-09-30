# P03 completion evidence

Implemented and verified 18 September 2026; phase review recorded 30 September 2026. **P03.1–P03.6 are complete and accepted for development progression.** P04 has not started. Client acceptance and M1 are not implied.

| Subphase | Delivered | Evidence and limits |
| --- | --- | --- |
| P03.1 | Reproduced install, checks and source/compiled startup | [Original reproduction](p03-1-setup-verification.md); fresh P03 source HTTP/socket and compiled browser tests below |
| P03.2 | Typed four-environment configuration, training identity and seed guard | Invalid values, mismatched database, training seed and production exclusion tests |
| P03.3 | Version-2 migration, dedicated worker, ownership and bounded contention | Version-1 data preservation, failed migration rollback, checksum/future-schema rejection, real lock contention and maintenance CLI tests |
| P03.4 | Request IDs, safe errors/logging, durable idempotency, version and audit helpers | Controlled test operation; replay after reopen, changed-payload conflict, stale edit, rollback, audit immutability, malformed/oversized HTTP, log allowlist/rotation |
| P03.5 | Repeatable backend/browser checks and licence/manifest records | 16 backend tests, both type checks, build, 8 Edge browser tests; pinned Playwright 1.63.0; CI intentionally absent |
| P03.6 | Design-system shell, local fonts, accurate setup notes and health feedback | Four viewport captures, keyboard, touch size, reduced motion, text contrast, loading/error/disconnected/reconnected states |

## Execution

Developer Windows workspace with spaces; Node 24.18.0, npm 10.9.0. `npm run check:all` passed: **16 backend tests, 8 browser tests, TypeScript and client/server builds**. The new strict test-response typing was corrected after an intermediate typecheck failure; final checks passed. No known test failures remain.

Fresh `npm run dev` used an isolated development database and port 14312; direct API and Vite proxy health returned schema 2 and development identity, and the proxied WebSocket accepted the local development origin. Compiled startup was exercised by the browser suite on port 14311 using isolated training data. After stop, 14311/14312/5173 refused connections. Worker close/reopen tests verify normal ownership release. The Windows source/watch Ctrl+C stop left a stale ownership file: this fails closed and requires the [guarded recovery procedure](../development-foundation.md), not a database reset. Service-wrapper lifecycle acceptance remains P20.

No existing development or production database was migrated during these checks. Tests create temporary/isolated records only. No operational API or live transaction was introduced. The schema upgrade will apply to development/training on their next normal startup; production needs explicit stopped-service maintenance.

## Design verification

Sources: design-system README/evidence labels; RMS handoff sections 1–5/7; visual specification identity, typography, spacing and motion; component interaction/state rules; audit-and-differences contrast/adaptation rules; brand/RMS/Tailwind/JSON tokens; visual-reference and `qa/1440-overview.png`; asset provenance/local font declarations. Existing reference images were used for comparison, not claimed as implementation evidence.

DS-01 resolved by the user's explicit answer: follow the handoff, page-title weight 400 and panel headings 16px. Shared RMS CSS now agrees; extracted website snapshots are unchanged. The shell uses .ab-rms, Inter/Playfair, midnight/gold/cream, 208px desktop navigation, 64px header, 24px desktop/16px mobile padding and 0–4px ordinary radii. Below 1280px the navigation uses a labelled disclosure. Future POS summary/KDS/payment patterns remain future feature work.

Fresh evidence:

- [1366×768 desktop](evidence/p03/shell-1366.png), [1024px tablet](evidence/p03/shell-1024.png), [768px portrait](evidence/p03/shell-768.png), [390px mobile](evidence/p03/shell-390.png).
- [Keyboard focus](evidence/p03/keyboard-focus.png), [loading](evidence/p03/loading.png), [unavailable](evidence/p03/unavailable.png), [disconnected](evidence/p03/disconnected.png).
- [200%-equivalent reflow](evidence/p03/reflow-200-percent-equivalent.png): 683×384 CSS viewport represents the available CSS space of 1366×768 at 200%; native browser zoom itself was not automated.
- [Browser result summary](evidence/p03/browser-summary.json), [dependency licence inventory](evidence/p03/dependency-licenses.json).

Screenshots visually compared for hierarchy, palette, spacing, wrapping and explicit state labels. Automated checks confirm no page-width overflow, heading styles, loaded fonts, keyboard focus/return, minimum 44px visible buttons, reduced-motion overrides and at least 4.5:1 contrast for the selected rendered text/control samples. This is a focused shell check, not whole-product accessibility certification. Empty/no-service and disabled feature states remain explicit; no sample sales masquerade as restaurant records. No operational pending/conflict/payment state exists yet to verify.

## Remaining gates

Authentication, CSRF/role policy, business operations, actual print/sync/backup implementations, validated production settings, service packaging and hardware/performance UAT remain their planned phases. The safe generic foundations do not close unknown client/accountant decisions. Full financial allocation/idempotency tests will be required at each feature integration.

User review outcome: on 30 September 2026 the user explicitly requested final verification, completion and a Git checkpoint for P03. The phase is accepted for development progression; this does not accept client hardware, production configuration or M1.

Final close-out verification on 30 September 2026: `npm run check:all` passed 16 backend tests, both TypeScript checks, client/server build and 8 Microsoft Edge browser tests. Candidate files were reviewed for phase scope, real credentials/customer data and unintended generated artifacts; no such material was identified.

Next eligible subphase: **P04.1 — one-time owner setup**. It has not started.
