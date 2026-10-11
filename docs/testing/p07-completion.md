# Phase 7 development evidence

Completed/reviewed 11 October 2026; test runs retained from 10 October UTC. User scope: “complete the next phase” after Phase 6 checkpoint `5df0515`, authorising all P07.1–P07.5. Saved dine-in/takeaway orders, POS entry, hold/resume, shared-edit recovery and controlled cancellation/history are implemented and verified for development review. Production, actual dispatch/finance, client sign-off and P08 implementation remain outside this delivery.

## Gates and environment

Developer Windows, Node 24.18.0, pinned dependencies, Microsoft Edge, isolated TEST/TRAINING fixtures. Existing installed operational databases were not reset. Raw credentials/traces/reports, databases and builds remain ignored; retain only safe PNGs and the [verification summary](evidence/p07/verification-summary.json).

| Gate | Actual result |
| --- | --- |
| `npm run check` | 76 backend/domain/HTTP tests pass; TypeScript/client/server build and manifest pass |
| Final `npm run build` | Validation/UI corrections and lazy POS chunk compile; main JS remains below the existing 500KB warning threshold |
| `npm run test:browser` | All 81 scenarios pass: 21 core, 10 catalogue, 9 day-opening, 14 tables, 12 sessions and 15 POS |
| Final `npm run test:browser:orders` | 16/16 pass after the final uncertain-retry correction; combined with the other suites, 82 distinct scenarios pass, zero skipped/flaky/unexpected |
| Documents/traceability/whitespace | All 208 SRS IDs retain individual mappings; changed documentation links, evidence checksums and `git diff --check` pass |

## Domain and HTTP proof

- Exact 43,029/66,558-paise provisional cases, free/29-paise prices, paid extras, per-item and once-per-order charges; no browser-provided amount/actor/sent/allocation accepted.
- Actual accepted snapshots survive renamed/repriced masters and later availability changes. New additions reject stale price/catalogue/settings or unavailable choices; old prices/notes and tax identities remain immutable.
- Anonymous takeaway and explicit manual-WhatsApp/parcel metadata work; malformed supplied phone has a correction/removal route. Quantity default/alternate/lowered settings preserve historical accepted quantities.
- Actual dine-in order creation links order/session/work/audit/result together. Failure after linking restores everything, including reference availability; retry creates one outcome. Real table merge keeps original order linkage and resolves its current root.
- Hold/resume has no KOT side effect. Same actor/key/intent replays after restart, changed intent conflicts, revoked/pending permission and locked replay reject; production always rejects. Actor outcome lookup exposes only that actor's result.
- Two actual HTTP devices editing the same version get one 201 and one 409, one accepted addition and only committed hints. Direct role, CSRF, origin, unknown-field, cursor and minimal-list/no-store checks pass.
- Preview/approval is bound to exact line identities as well as quantities/value/reason/version. Another equal-priced line cannot reuse it. Failed cancellation restores quantity, grant/history/audit/work/result; identical replay does not consume again. History exposes prior quantities/notes and approver/amount attribution without secret tokens.
- Internal TEST sent/invoiced references block sent note changes, excessive reduction and whole cancellation. Unsent/unallocated remainder may be cancelled. Original financial/reference identities cannot disappear or be renumbered; generic sent/allocated resets reject.
- Version 8→9 preserves real prior staff/auth/settings/catalogue/open-day/session/audit/replay rows. Earlier applied migration SQL is unchanged. Header/snapshot/history deletion or mutation rejects through normal SQLite operations.

## Rendered UX evidence

Read design-system README, RMS handoff global/POS/dialog/forms/quantity/accessibility, visual-spec identity/typography/geometry/motion, component adaptation rules, audit corrections and supplied tokens. Visually compare with POS QA references at desktop/tablet/mobile; they are reference samples, not new verification.

Actual renders at 1366×768, 1024, 768, 390 and 683px cover menu/empty order, portion/quantity errors, native dialog focus/trap/Escape/return, explicit narrow-screen summary, unavailable items and long names. Automated checks cover ≥44px controls, focus outlines, no horizontal overflow, reduced motion and sampled text contrast ≥4.5:1. The corrected desktop item/history scroller keeps total/save actions stable; the bottom summary action reserves safe-area/content clearance. No design exception or new theme.

Retained 25 safe PNGs in [the evidence directory](evidence/p07/verification-summary.json), including anonymous-contact correction, saved held order after refresh, exact uncertain retry through lock/unlock, real second-device current-versus-attempted review, masked fresh owner cancellation and quantity/approval history, visibly simulated sent/finance blockers, disconnected draft and loading/failed read states. Automated browser tests also prove actor-scoped result verification, actual dine-in release blockers and warned navigation. No successful KOT, payment or paper output is claimed.

## Review and conditional scope

Code and rendered review corrected API test header types, modal focus return on unmount, stale-review presentation, actor-scoped pending request restoration through lock, history attribution and desktop/narrow-screen action placement. A previously unconfirmed save remains unconfirmed even if a later identical retry is denied under changed permission; only its actor-scoped durable outcome lookup or acknowledgement confirms the original save. The added browser regression proves this case. Splitting POS into a lazy local chunk keeps initial JS at 492.14KB (142.75KB gzip), with the local POS chunk 41.45KB (11.12KB gzip). No unresolved defect was identified within this generic phase scope.

Final Q07/08/26/29/40 and DEC-03/05/10/11/13 remain client-configuration obligations; proposed fields/bounds/permission fixtures are not client approvals. Actual kitchen amendment/dispatch, final calculation, issued invoice/payment/refund and completion acceptance remains P08/P10–P14. Full ORD-06/08–10 and AT-05/11 are explicitly conditional. M1 still requires P08/P09 and its recovery evidence. Next after phase review: P08.1 only.
