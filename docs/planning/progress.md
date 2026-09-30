# Project progress

Updated: 30 September 2026. **P03 engineering foundation is complete and accepted for development progression; next is P04.1.** This is a project-phase review only. Formal client acceptance and M1 remain pending.

| Step | Status | Evidence / limits |
| --- | --- | --- |
| P00.1 Inventory | Reviewed for project continuation | [Inventory](current-state.md); user subsequently answered retain/correct questions; no client acceptance implied |
| P00.2 Baseline assessment | Complete under confirmed user direction | [Assessment](baseline-review.md), [decisions](decisions.md); stack retained, corrections assigned, no application fixes yet |
| P00.3 Tracking records | Complete; ready for review | [Decisions](decisions.md), [risks](risks.md), this progress record and [208 individual SRS mappings](requirements-traceability.md) |
| P00.4 Repository discipline | Complete | [Repository conventions](repository-workflow.md); `main`, exclusions and `origin` verified; the reviewed P03 close-out is the next local checkpoint and is not a database backup |
| P01.1 Workflow discovery | Development model complete; ready for review | [Pre-opening workflows](preopening-workflows.md); [45 deferred questions](client-questionnaire.md); no observed operations or client acceptance claimed |
| P01.2 Scope baseline | Complete; ready for review | [Included scope and exclusions](scope-baseline.md); all SCP/OPT entries checked; no client signature or implementation claim |
| P01.3 Feasibility | Planning complete | [Hardware/network plan](hardware-feasibility.md); actual inspection/testing deferred |
| P01.4 Policies | Planning complete | [Configuration contract](configuration-contract.md); client/accountant values deferred |
| P01.5 Responsibilities | Planning complete | [Delivery framework](delivery-responsibilities.md); nominees/commercial agreement deferred |
| P01.6 Readiness | Complete for development | [Review pack](p01-readiness-review.md); formal M0/client approval not claimed |
| P02.1 Deployment | Ready for review | [Deployment decisions](../architecture/deployment-decisions.md) |
| P02.2 Lifecycles | Ready for review | [Transitions and invariants](../architecture/lifecycles.md) |
| P02.3 Data | Ready for review | [Records and transactions](../architecture/data-transactions.md) |
| P02.4 Interfaces | Ready for review | [API/realtime contracts](../architecture/api-contracts.md) |
| P02.5 Screens/print | Ready for review; DS-01 resolved in P03 | [Wireframes/specification](../design/rms-screen-spec.md); no rendered implementation acceptance |
| P02.6 Verification design | Ready for review | [Fixtures/scenarios](../testing/design-test-plan.md); feature tests not yet run |
| P03.1 Setup reproduction | Complete; user reviewed | [Fresh install/build/startup evidence](../testing/p03-1-setup-verification.md); no code fix needed |
| P03.2 Configuration | Complete; user reviewed | Four environments, training identity/seed isolation, safe configuration errors |
| P03.3 Database boundaries | Complete; user reviewed | Migration 2, worker ownership, bounded locks, rollback/maintenance verification |
| P03.4 API/audit primitives | Complete; user reviewed | Durable replay, optimistic version helper, safe HTTP errors, immutable audit and rotating logs |
| P03.5 Quality | Complete; user reviewed | 16 backend tests, typecheck/build, 8 browser checks, licence/manifest inventory |
| P03.6 Shell | Complete; user reviewed | Design tokens/fonts, resolved DS-01, responsive/accessibility/state evidence |
| P04 onward | Not started | Next P04.1 owner setup; no trading or client acceptance |

## Working process

Apply agreed fixes one subphase at a time. Ask only for new decisions that materially affect the selected work; do not request the same stack/design/scope approval again. The user prefers one numbered list of questions and one consolidated chat answer. Prior answers remain authoritative until changed.

## P00.2 record

- Scope: record the user's 11 answers, finish P00.2 retention assessment, initialise local Git as separately authorised.
- Requirements: ENV-01–06, DEP-01, SUP-03; DEC-01–04/06/08/09/13 planning implications.
- Design: exact design-system compliance selected; scaffold deviations remain assigned to P02.5/P03.6. No visual code changed.
- Schema/configuration impact: none; existing database preserved.
- Verification: Git root/branch/remote status and ignore rules checked; documentation links checked. Application tests not rerun for documentation/Git-only changes.
- User decisions: recorded, with unknown/provisional answers distinguished from final approval.
- Remaining limits: actual hardware, printer compatibility, tax and backup policy unresolved; client/commercial/UAT approvals not inferred.
- Next: complete P00.3 when continuing; do not treat the entire roadmap as a single implementation batch.

## P00.3 / P00.4 completion record

- User-authorised scope: “ok lets complete P00”; complete both remaining preparation subphases.
- SRS coverage: every one of the 208 numbered entries mapped to a primary subphase and verification route; optional items explicitly excluded, decisions refer to recorded answers, functional acceptance still pending.
- Deliverables: risk register, individual traceability, repository conventions and updated progress/AGENTS/README pointers.
- Verification: exact SRS ID coverage, uniqueness, valid owner subphase and acceptance references, local documentation links; Git root/main/no-remote/no-staged-file checks and representative ignored versus eligible paths.
- Design applicability: no user-facing change. Design-system rules remain required throughout; D01–D08 corrections stay assigned to P02.5/P03.6. No new visual acceptance claimed.
- Schema/runtime impact: none. No migrations, data resets, dependency updates or service changes.
- Application testing: not rerun for planning-only changes; previous results remain historical evidence.
- Remaining decisions: actual hardware, printer choice, workloads, tax, backup and other open DEC rows remain visible and are not required to fabricate a P00 result.
- Phase exit: inventory reviewed for continuation, retention choices recorded, tracking and repository discipline established. P00 is ready for user phase review; P01.1 is identified but has not begun or received client workflow answers.
- Next: P01.1 service walkthrough. Ask one consolidated set of new workflow questions when that subphase starts; do not repeat confirmed stack/design/payment/scope choices.

## Status of subsequent phases

P03 is implemented, verified and accepted for development progression. P04 through P23 remain pending; O01-O09 remain excluded. Client milestone acceptance is separate.

## P01.1 revised completion record — 17 September 2026

- User direction: restaurant has not opened; defer questions and proceed with flexible/adjustable implementations.
- Deliverables: all 15 asked questions plus related client setup questions retained as Q01–Q45; proposed workflow, synthetic examples and configurable-policy boundaries documented.
- Requirement coverage: ORD/TBL/KIT/BIL/PAY/DAY workflow planning, linked DEC-01–13 questions; source requirements remain unaccepted until implemented/verified.
- Explicit plan change: AGENTS.md Section 1.5 takes precedence over decision-before-development gates; technical dependencies and production confirmation remain.
- Verification: original questions retained, unique question IDs and local document links checked. No application code, database or UI changes; no app tests or visual acceptance claimed.
- Design applicability: design-system README and RMS handoff remain authority for all eventual screens/states; no new design exception.
- Next: P01.2 scope/exclusions using the already confirmed baseline; do not repeat the deferred client interview.

## P01.2 completion record ? 17 September 2026

- Scope: user requested the next part; freeze confirmed baseline and exclusions without repeating deferred client questions.
- Deliverable: [scope-baseline.md](scope-baseline.md), including all SCP-01?08, OPT-01?09, conditional items, website/Sanity/WhatsApp boundaries and change procedure.
- Evidence: existing user baseline-only and cash/manual UPI decisions; SRS Section 2 comparison. No new client sign-off inferred.
- Verification: scope identifier coverage, preserved 208-row traceability and local document links.
- Design applicability: design-system README and AGENTS.md mandatory rules retained; no visual surface changed.
- Runtime/schema/configuration impact: none; application tests not rerun for documentation-only changes.
- Next: P01.3 feasibility planning using simulated/deferred hardware evidence under the pre-opening exception.

## P01.3?P01.6 completion record ? 17 September 2026

- Authorised scope: user requested completion of P01; all four remaining planning subphases completed together.
- Evidence: hardware-feasibility.md, configuration-contract.md, delivery-responsibilities.md and p01-readiness-review.md.
- SRS focus: ENV, NFR, PRN, BKP, SUP, DEP, UAT and DEC-01?13; all individually mapped requirements preserved.
- Assumptions: restaurant pre-opening; hardware, accountant and client policy evidence intentionally deferred, not invented.
- Verification: local links, P01 artifact presence, 45 unique questionnaire IDs, 208 exact traceability IDs and valid subphase references checked.
- Design: design-system README and recorded RMS handoff guidance applied to future screen/print criteria; no new UI/design change.
- Runtime/schema impact: none; no app tests rerun for documentation-only work.
- Outcome: P01 development planning complete; formal M0 client approval remains pending under Section 1.5.
- Next: P02.1 local deployment architecture; not started in this batch.

## P02.1-P02.6 completion record - 17 September 2026

- User-authorised scope: complete P02, all six design subphases; no P03 implementation.
- Status: deliverables ready for user review. Review outcome pending; no client or visual acceptance inferred.
- Prerequisites: P01 design inputs and the authorised pre-opening exception; deferred decisions remain open.
- SRS coverage: ENV-02 through ENV-08, DAT-01 through DAT-07, ORD-09/10, NFR-05/06 and SEC; screen/domain contracts cover the baseline families and AT-01 through AT-22 verification routes.
- Changes: [design pack index](../architecture/README.md) links deployment ADRs, lifecycle transitions, record/transaction model, HTTP/socket contracts, screen/print wireframes and synthetic test plan.
- Design sources: design-system README, RMS handoff layouts/states/responsiveness/accessibility/printing, visual-spec typography/spacing/motion, components-and-interactions, audit-and-differences, brand/RMS/Tailwind/JSON tokens and visual reference. Affected future components: shell, tables, POS, modifiers, KDS, invoices/payments, approvals, close, reports, settings/recovery and printed documents.
- Design verification: documentation only; no rendered UI changed, so screenshots cannot demonstrate an implementation. DS-01 handoff/CSS heading discrepancy recorded in the screen specification; no approved exception. Resolve before affected P03.6 visual work. Representative service layouts are textual wireframes awaiting review.
- Schema/configuration impact: proposed contracts only; no runtime configuration, migration, source code, dependency or data changes.
- Verification: local Markdown links, exact source/matrix ID coverage, questionnaire IDs, six deliverables and monetary example arithmetic checked; results recorded below after execution.
- Limits: synthetic financial cases are not accountant approval. Hardware, load, installer, browser and recovery tests remain future executable work; app tests/build not rerun for this documentation-only slice.
- Next eligible subphase: P03.1 reproduce and verify setup, after user review/continuation. Stop at P02 boundary.

P02 validation result: Node documentation checks passed across 23 Markdown files and 177 local links; all 208 source IDs match 208 unique traceability rows; all 45 deferred question IDs retained. Integer arithmetic sanity checks for the F01-F14 examples passed. This checks documented expectations, not an implemented financial engine. Environment: developer Windows workspace, 17 September 2026. No application tests, browser rendering or hardware tests were run.

## P03.1 completion record - 17 September 2026

- Scope: user requested the next phase; started its first subphase under the one-subphase working agreement.
- Status: complete; user phase review recorded 30 September 2026. P03.1 evidence remains bounded to setup reproduction.
- Prerequisites: P02 design deliverables and retained-stack/pre-opening directions.
- Requirements: ENV-01 through ENV-06, DEP-01 through DEP-04; only setup-related evidence provided.
- Changes: [verification report](../testing/p03-1-setup-verification.md), progress/traceability and entry-point pointers. No application source/dependency/schema changes required.
- Verification: clean offline install; six tests; type checks; client/server builds and manifest; development/compiled HTTP and sockets; restart with isolated DB; shutdown port checks; post-stop integrity check all passed. Initial sandbox subprocess restriction resolved through approved execution outside sandbox.
- Design: design-system README evidence labels and AGENTS section 1.4; no user-facing design change or API label/state changes. No visual acceptance; existing drift and DS-01 remain assigned to P03.6.
- Environment/data: Node 24.18.0/npm 10.9.0 on developer Windows; test DB path contains spaces. Existing development data untouched; ignored dist and isolated test DB generated.
- Limits: Windows Ctrl+C wrapper exit 1 is documented, not described as a verified service graceful shutdown. Production packaging/hardware and later foundation corrections remain pending.
- Next: P03.2 configuration and environment isolation. No further subphase started.

## P03.2-P03.6 completion records - 18 September 2026

Shared authorisation: user requested "complete P03" and then continuation. P02 development designs and the pre-opening exception supply prerequisites. Full evidence: [P03 report](../testing/p03-completion.md). Review outcome: on 30 September 2026 the user explicitly requested that P03 be completed, verified and committed; P03 is accepted for development progression. DS-01 typography was previously approved in chat. Next eligible subphase: P04.1, not started.

### P03.2 - Configuration and environments

- Status: complete; user reviewed. SRS: ENV-01/03/05, DAT-07, SEC-04, DEP-01/03.
- Changes: config.ts, shared health environment type, migration 2 installation CHECK, fixture permissions and .env.example.
- Verification: invalid-input sanitisation, all four environment identities, mismatch rejection, training fixtures and production fixture/path guards passed.
- Design: README/handoff setup state guidance; environment labels affect shell, validated in P03.6. No independent visual change in this backend slice.
- Schema: version 2; copied version-1 identity without changing its timestamp or domain records. Production settings remain unconfigured.

### P03.3 - Database and recovery boundaries

- Status: complete; user reviewed. SRS: DAT-01/02/03/06, ENV-04/06, DEP-02/03.
- Changes: migration 2, database helpers, dedicated executor/worker, ownership lock and maintenance CLI.
- Verification: version-1 preservation, repeat migration, checksum/future-schema rejection, failed migration rollback, real SQLite WAL/FK/FULL/250ms lock contention, worker close/reopen and production maintenance tests passed.
- Design: no independent user-facing change; busy/unavailable contract uses English retryable errors.
- Limits: Windows npm/watch Ctrl+C may leave a stale ownership file; guarded offline recovery documented. Automatic backup/restoration and service lifecycle remain P09/P18/P20.

### P03.4 - Request, command and audit primitives

- Status: complete; user reviewed. SRS: ORD-09/10, DAT-01/02/06, SEC-01/04/07 foundations only.
- Changes: errors, request IDs/body bounds, diagnostic allowlist/rotation, command fingerprint/replay, version and append-only audit helpers.
- Verification: controlled internal test operation rejects invalid/stale/changed retries, replays after reopen, rolls back failures, preserves audit immutability and reruns authorization before replay. HTTP malformed/oversized input and safe error response assertions passed.
- Design: no visual surface; future error/status contracts remain separate from operational business UI. No anonymous mutation endpoint was introduced.
- Limits: actual identity/capabilities/approval enforcement belongs to P04; these primitives do not claim staff authentication.

### P03.5 - Repeatable quality

- Status: complete; user reviewed. SRS: ENV-05, DEP-01/02/04, SEC-04.
- Changes: pinned Playwright dependency/config/tests, check:all, release schema/version/lockfile digest, dependency/font licence metadata/notices, isolated browser startup and ignored artifacts.
- Verification: npm run check:all passed 16 backend + 8 browser tests, both TypeScript checks and client/server build; no missing licence metadata in final inventory. CI remains absent because hosting is not selected.
- Design: no user-facing change in build/test tools; bundled font notices retained. Exact client release and hardware tests remain later gates.

### P03.6 - Shell and health

- Status: complete; user reviewed. SRS: NFR-01/02, ENV-06, SEC-04; health is a coarse unauthenticated setup contract only.
- Changes: .ab-rms shell, shared tokens/local fonts, 208px/64px/24px desktop layout, compact navigation, English setup notes, disabled future modules, TEST/TRAINING label, loading/stale/disconnected/reconnected feedback and reduced-motion/focus behavior.
- Design sources: package README; handoff sections 1-5/7; visual-spec identity/typography/spacing/motion; components/state rules; audit-and-differences; brand/RMS/Tailwind/JSON tokens; visual reference and overview QA reference; asset provenance.
- Approved change: user selected handoff 400/16px typography; RMS reusable CSS aligned, DS-01 resolved. No extracted website snapshot edited.
- Verification: screenshots and browser assertions at 1366, 1024, 768 and 390px; focus/navigation/Escape/return, 44px targets, selected text contrast, reduced motion, loading/empty/disabled/unavailable/disconnected/reconnected states and 200%-equivalent CSS reflow. [Evidence](../testing/p03-completion.md).
- Limits: no POS/KDS/financial state is implemented yet; no whole-product accessibility or client-hardware acceptance inferred.
