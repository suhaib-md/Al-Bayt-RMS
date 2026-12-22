# Project progress

Updated: 22 December 2026. Phase 13 (`8e12bf1`) is accepted for development progression and was pushed to GitHub at the user's request. Under the same request, all P14.1–P14.5 development is implemented and verified, ready for user phase review. Verification: 245 backend tests, TypeScript/build/manifest and 141 browser scenarios; [Phase 14 evidence](../testing/p14-completion.md) and [M2 review record](../testing/m2-review.md). Schema 16. DEC-02, DEC-04, DEC-05, DEC-07 and Q11/Q13/Q26/Q28/Q32/Q34–Q36 remain open: limits, permissions and carry-forward are TEST proposals and nothing is client- or accountant-approved. No reports exist. M1 and M2 are ready for review, not accepted. Client configuration, accountant/hardware/client acceptance and production activation remain pending. Next eligible after phase review: P15.1 only.

| Step | Status | Evidence / limits |
| --- | --- | --- |
| P00.1 Inventory | Reviewed for project continuation | [Inventory](current-state.md); user subsequently answered retain/correct questions; no client acceptance implied |
| P00.2 Baseline assessment | Complete under confirmed user direction | [Assessment](baseline-review.md), [decisions](decisions.md); stack retained, corrections assigned, no application fixes yet |
| P00.3 Tracking records | Complete; ready for review | [Decisions](decisions.md), [risks](risks.md), this progress record and [208 individual SRS mappings](requirements-traceability.md) |
| P00.4 Repository discipline | Complete | [Repository conventions](repository-workflow.md); `main`, exclusions and `origin` verified; P03 is committed and the user requested the P04 source checkpoint on 2 October; Git is not a database backup |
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
| P04.1 Owner setup | Reviewed for development progression; production setup deferred | One-time loopback bootstrap, salted adaptive hash and no anonymous reset/backdoor; real owner identity and verified recovery procedure remain suspended |
| P04.2 Staff lifecycle | Reviewed for development progression | Named synthetic operator/kitchen accounts, disable/reset/unlock/revoke and historical attribution covered; no real staff accounts created |
| P04.3 Sessions | Reviewed for development progression | Protected cookie/session, CSRF/origin, expiry/idle lock/logout/revocation and authenticated staff socket boundary covered; LAN HTTPS remains later work |
| P04.4 Roles/approvals | Reviewed for development progression | Exact approval infrastructure; P05.1 now consumes grants atomically for settings. Final DEC-05 operational matrix remains open |
| P04.5 Failure handling/UI | Reviewed for development progression | Durable five-failure lockout, source limit and access/recovery states verified with synthetic accounts |
| P05.1 Configuration | Reviewed for development progression | [Settings contract](../architecture/restaurant-settings.md), [evidence](../testing/p05-1-configuration-evidence.md); immutable revisions, pending/test profiles, owner-confirmed writes and settings/history UI |
| P05.2 Items/portions | Reviewed for development progression | Stable source/category/item/portion IDs, exact prices, English fields and archive retention; [P05 evidence](../testing/p05-completion.md) |
| P05.3 Modifiers/charges | Reviewed for development progression | Required/optional bounds, explicit extra/charge amounts/taxes and printable notes; synthetic alternate configurations tested |
| P05.4 Imports/overrides | Reviewed for development progression | Approved atomic validated imports, durable replay/conflicts, retained local authority and audited override expiry/removal |
| P05.5 Availability/UI | Reviewed for development progression | Owner maintenance/history, operator browse/review, server availability checks and P07 snapshot contract; client AT-03 pending |
| P06.1 Business-day opening | Reviewed for development progression | [Opening contract](../architecture/business-day-opening.md), [evidence](../testing/p06-1-business-day-evidence.md); explicit date/counted cash, one active day, durable retry, reminder only |
| P06.2 Table configuration/grid | Reviewed for development progression; local checkpoint a3fa776 | [Table-grid contract](../architecture/table-grid.md), [review](../testing/p06-2-review.md); effective configurable labels/seats/zones/order |
| P06.3 Safe seating | Reviewed for development progression; checkpoint 5df0515 | Durable attributed snapshots/assignments, two-device conflicts, replay/restart and committed hints; [P06 evidence](../testing/p06-completion.md) |
| P06.4 Transfer/group/merge | Reviewed for development progression; financial acceptance conditional | Preview/revalidation, atomic merge and retained identities; P07 real order merge now verified, issued-document regression remains P11/P12 |
| P06.5 Release/clearance | Reviewed for development progression; integrated acceptance conditional | Actual P07 unsent/unbilled order guards now verified; kitchen/settlement/close integration remains P08/P11–P14 |
| P07.1 Records/snapshots | Implemented/verified, ready for phase review | Immutable accepted IDs/prices/choices, actual session links, strict server validation and additive schema 9 preservation |
| P07.2 POS entry | Implemented/verified, ready for phase review | Categories/search/portions/extras, anonymous takeaway/manual WhatsApp/parcel, configurable quantities and provisional sums |
| P07.3 Save/hold/resume | Implemented/verified, ready for phase review | Durable saved/held records survive refresh/restart; no dispatch; explicit unsaved/pending/confirmed/rejected/disconnected states |
| P07.4 Concurrency/retry | Implemented/verified, ready for phase review | Actual two-device conflicts, current-versus-attempted review, atomic failure/replay and actor-scoped uncertain outcome recovery |
| P07.5 Cancellation/history | Generic guards/history implemented/verified, ready for phase review; financial/kitchen acceptance conditional | Exact fresh approval and retained quantity/history/references; sent changes/corrections/completion remain P08/P11–P14 |
| P08.1 Incremental dispatch | Implemented/verified, ready for phase review | [Kitchen/print contract](../architecture/kitchen-printing.md), [evidence](../testing/p08-completion.md); permanent KOT identity, unsent-only batches, atomic ticket/quantity/print request and exact replay |
| P08.2 Kitchen amendments | Implemented/verified, ready for phase review; KDS/financial acceptance conditional | Linked amendments retain the original KOT; fresh approval, prepared loss/waste reason and immutable acknowledgement; no stock deduction |
| P08.3 Print job states | Implemented/verified with TEST simulator, ready for phase review | Durable pending/sending/adapter-accepted/failed/uncertain/manually-resolved revisions; bounded definite pre-send retry only; paper status unknown |
| P08.4 English output/adapter | Simulator output implemented/verified; hardware adapter deferred under Section 1.5 | 32/42/48-column English KOT/amendment/TEST output without prices/contacts; actual model, encoding, cut and drawer remain DEC-02/13 |
| P08.5 Print recovery | Implemented/verified, ready for phase review; device matrix remains P15 | Owner-only reviewed DUPLICATE reprint/manual resolution with reason; saved document and order remain viewable; no new KOT |
| P09.1 Consistent snapshot | Implemented/verified, ready for phase review | [Backup/recovery contract](../architecture/backup-recovery.md), [evidence](../testing/p09-completion.md); live online-backup copy, manifest with checksum and counts, read-back verification, incomplete output removed |
| P09.2 Manual/scheduled backup | Implemented/verified, ready for phase review; close trigger is an interface only | Owner-only audited manual backup with exact replay; due/retry/catch-up schedule; durable intent for a later day close (P14) |
| P09.3 Separate copy/retention | Implemented/verified with a same-drive TEST folder; real destination pending DEC-08 | Checksum-verified copies, pending work while disconnected, lost-copy detection, separate recovery times, hour/day/month retention that never removes the newest copy |
| P09.4 Isolated restore | Implemented/verified, ready for phase review; in-place restore remains P18 | [Runbook](../operations/backup-restore.md); restores only into a new empty location, compares counts, quarantines unfinished printing, signs out sessions, records the event |
| P09.5 M1 demonstration | Rehearsed with TEST data; **M1 ready for review, not accepted** | [M1 review record](../testing/m1-review.md); roles, menu, tables, saved/held orders, incremental tickets, verified backup and restore drill; simulator and developer-disk limits listed |
| P10.1 Financial rules and examples | Development rules and fixtures ready for review; **accountant approval pending (DEC-04)** | [Financial cases](../testing/financial-cases.md) with seven accountant questions; 26 hand-derived cases in `tests/fixtures/financial-cases.json` |
| P10.2 Exact money primitives | Implemented/verified, ready for phase review | Integer paise with exact intermediates, one rounding module, INR 1,00,00,000.00 ceiling, exact text conversion |
| P10.3 Line, tax and charge calculation | Implemented/verified with TEST profiles, ready for phase review | [Calculation contract](../architecture/billing-calculation.md); inclusive/exclusive components, explicit rounding, server-only input from accepted snapshots |
| P10.4 Discount allocation and authority | Implemented/verified, ready for phase review; consumption in a document is P11 | Largest-remainder allocation, eligible-amount bound, operator limits and exact once-only approval binding |
| P10.5 Split and adjustment arithmetic | Implemented/verified, ready for phase review | Quantity splits and partial credits conserve every paisa; equal shares; [calculation report](../testing/evidence/p10/calculation-report.md) |
| P11.1 Draft bill preview | Implemented/verified with TEST configuration, ready for phase review | [Invoicing contract](../architecture/invoicing.md), [evidence](../testing/p11-completion.md); stores nothing; printed drafts use no invoice number |
| P11.2 Final issue and sequences | Implemented/verified with TEST series, ready for phase review; **approved series pending (Q32)** | One transaction per issue, India-time financial year, no reuse after refusal or restart; reconciliation after restore is P18.3 |
| P11.3 Item-quantity splits | Implemented/verified, ready for phase review | One invoice per bill in one transaction; every quantity placed once; equal shares are P12.4 |
| P11.4 Customer particulars | Implemented/verified with development rules, ready for phase review; **required particulars pending (Q33)** | Business invoices only under registered billing; GSTIN format-checked, not verified |
| P11.5 Final and duplicate receipts | Implemented/verified with TEST simulator, ready for phase review; device output remains P15 | Stored snapshot reprinted, marked DUPLICATE, with a reason; wording is Q36 |
| P11.6 Links to later additions | Implemented/verified, ready for phase review; payment scenarios are P12 | Later items go on a new invoice; invoiced quantities cannot be cancelled; an unpaid invoice keeps the table occupied |
| P12.1 Payment and allocation model | Implemented/verified with TEST data, ready for phase review | [Payments contract](../architecture/payments.md), [evidence](../testing/p12-completion.md); balance worked out from immutable records |
| P12.2 Cash tender and change | Implemented/verified, ready for phase review; **drawer hardware pending (DEC-02)** | Change is not collection; drawer is a TEST simulation |
| P12.3 Pending and confirmed UPI | Implemented/verified, ready for phase review; **verifier policy pending (Q11/Q34)** | Pending never settles; reused references need a reviewed owner approval |
| P12.4 Split payments and equal shares | Implemented/verified, ready for phase review | Mixed cash/UPI; no card records (DEC-06) |
| P12.5 Corrections and finance links | Implemented/verified, ready for phase review; order completion itself needs P15 | Linked reversal and replacement; money back is P13 |
| P12.6 Payment exceptions | Implemented/verified, ready for phase review | Unresolved cases stay visible for the P14 close |
| P13.1 Separate cancellation actions | Implemented/verified with TEST data, ready for phase review; **approval policy pending (DEC-05/Q26)** | [Corrections contract](../architecture/corrections.md), [evidence](../testing/p13-completion.md); cancelling needs kitchen, invoice and money settled |
| P13.2 Credit documents | Implemented/verified with TEST series, ready for phase review; **accountant process and numbering pending (DEC-04/Q32)** | Bounded by remaining quantity and value; never says money was returned |
| P13.3 Refund request and approval | Implemented/verified, ready for phase review | Exact fresh owner approval used once; limited by the original payment |
| P13.4 Execution evidence and retries | Implemented/verified, ready for phase review; **no bank or drawer connected (DEC-02)** | A failed refund stays owed; one completion |
| P13.5 Full correction journeys | Implemented/verified, ready for phase review | AT-12 passes as a development scenario |
| P14.1 Cash put in and taken out | Implemented/verified with TEST data, ready for phase review; **limits pending (DEC-07/Q13)** | [Close contract](../architecture/business-day-close.md), [evidence](../testing/p14-completion.md); never a sale or a payment |
| P14.2 Expected cash and difference | Implemented/verified, ready for phase review; **limit pending (DEC-07)** | F12 matches to the paisa; earlier-day corrections do not change today's drawer |
| P14.3 Check before closing and exceptions | Implemented/verified, ready for phase review; **carry-forward policy pending (DEC-07/Q28)** | Blocks, or carries over with owner approval, reason and a named person |
| P14.4 Close and backup | Implemented/verified, ready for phase review; separate backup destination pending (DEC-08) | One immutable close; a failed backup stays visible until a later copy covers it |
| P14.5 M2 demonstration and review | Demonstrated, ready for user review; **M2 not accepted** | [M2 review record](../testing/m2-review.md) |
| P15 onward | Not started | No kitchen display, real printing, reports or live trading |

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

P03 is implemented, verified and accepted for development progression. The owner-independent P04 development slice is implemented and ready for user review; owner-dependent configuration remains suspended. P05 through P23 remain pending; O01-O09 remain excluded. Client milestone acceptance is separate.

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

## P04.1-P04.5 development record - 2 October 2026

- User-authorised scope: complete every Phase 4 item that does not depend on unavailable owner information; suspend owner-dependent work rather than inventing it.
- Status: owner-independent P04.1-P04.5 development work is implemented, verified and ready for user review. Owner-owned configuration remains suspended. This is not M1, client, production or go-live acceptance.
- Requirements: ACC-01 through ACC-07, with Phase 4 contributions to SEC-01 through SEC-03 and SEC-07; development subsets of AT-02 and AT-21. Later P19/P21 security and client evidence remain required.
- Changes: additive schema migrations 3-4; authentication/session/approval domain; database-worker commands; protected HTTP and `/staff` socket boundaries; typed client API; owner-pending setup, sign-in, lock/unlock and staff-lifecycle interfaces; isolated synthetic browser fixture setup. See the [access-control boundary](../security/access-control.md) and [P04 evidence](../testing/p04-development-evidence.md).
- Account boundary: one-time loopback owner bootstrap; salted scrypt credentials; named operator/kitchen accounts; disable, reset, audited unlock and session revocation; no ordinary owner-reset route, default admin or developer backdoor.
- Session boundary: random hashed session tokens, a session-derived CSRF value whose hash is persisted, an `HttpOnly`/`SameSite=Strict` cookie, allowed-origin and CSRF checks, absolute expiry, idle lock, explicit logout/switch-by-sign-out, credential-version invalidation and frequent staff-socket revalidation. The authenticated namespace uses a fresh transport after sign-in so it receives the new cookie. Staff-socket checks neither extend idle activity nor replace the browser's session-bound CSRF value. The service remains localhost-only; HTTPS/LAN trust is not claimed.
- Authorisation boundary: server-side capability checks protect every implemented staff/approval operation. A fresh owner credential can mint a two-minute one-use grant bound to requester, action, entity, version, optional paise amount and reason. Final DEC-05 role/action/limit values and consumption by future discount/refund/cancellation endpoints remain deferred.
- Failure handling: failed login, unlock and approval reauthentication share the durable five-attempt timed account lock and per-source request limit. Authentication attempts are append-only, responses avoid account/credential disclosure and entered credentials are absent from audit data.
- Schema/configuration: current schema version 4. `RMS_AUTH_IDLE_MINUTES`, `RMS_AUTH_LOCKOUT_MINUTES` and `RMS_AUTH_SESSION_HOURS` are validated, adjustable development defaults; five account failures is the present SRS rule. No existing database is reset and no production values are selected.
- Verification: `npm test` passes 24/24 backend tests; `npm run build` passes both TypeScript checks, the client build and server compilation; `npm run test:browser` passes 13/13 Microsoft Edge scenarios. Coverage includes direct role bypass, CSRF/origin rejection, shared login/unlock/approval lockout, disable/reset/revoke, absolute expiry/idle lock, approval mismatch/replay/expiry/immutability, migration 3-to-4 compatibility, credential-log safety, protected-socket origin/live revocation, responsive layouts, focus/keyboard/touch/reduced-motion behavior and loading/unavailable/disconnected states. Retained artifacts are listed in the [P04 evidence](../testing/p04-development-evidence.md).
- Design sources: design-system README; RMS handoff authentication/setup, shell/state, responsive and accessibility guidance; visual specification; components/interactions; audit/differences; brand/RMS/Tailwind/JSON tokens. Affected states are setup pending, identified login, password/PIN entry, invalid/locked/pending, idle lock/unlock, connectivity, staff list/create/lifecycle actions and permission denial. No design exception is approved.
- Deferred owner items: real owner/staff accounts, recovery identity and approved verification evidence, executable owner-recovery rehearsal, final DEC-05 permission/approval limits, production bootstrap and activation. These remain in the [decision register](decisions.md) and [client questionnaire](client-questionnaire.md).
- User review outcome: pending. Next eligible action is user review of this owner-independent P04 slice. Do not begin P05 or claim client acceptance from synthetic evidence.

## Source checkpoint and next-work assessment - 2 October 2026

- User-authorised scope: commit all work completed so far and assess what can proceed while awaiting client answers. This is a source checkpoint and planning task; no P05 application implementation is authorised or started by this assessment.
- Checkpoint scope: owner-independent P04 implementation, tests, retained synthetic visual evidence, security/planning documentation and the unanswered temporary owner questionnaire. Keep ignored databases, credentials, logs, dependencies and builds outside Git. No push, deployment or client acceptance is implied.
- Fresh verification before checkpoint: `npm run check:all` passed 24/24 backend tests, both TypeScript checks, client/server builds and 13/13 Microsoft Edge browser scenarios (35.7 seconds for the browser suite). The initial sandbox run could not spawn test processes (`EPERM`); the approved retry outside the sandbox passed. Environment: developer Windows workspace, isolated TEST/TRAINING data, 2 October 2026; detailed fresh browser output is in ignored `test-results/browser-results.json`. Previously retained P04 screenshots remain the slice's visual evidence.
- Next implementation candidate: **P05.1 effective-dated restaurant configuration**, after review of the P04 development slice. The pre-opening exception allows its generic development without waiting for final client values.
- Requirements: MEN-07/08 and DAT-07, using ACC-03/06 and ORD-09/10 access, audit, idempotency and conflict foundations. Prerequisites are the P02 configuration/snapshot design, P03 transaction infrastructure and P04 protected settings capability.
- Proposed deliverable: typed, validated settings with explicit unconfigured/test/configured states; owner-only audited writes; versioned, effective-dated financial settings; retained historical revisions; and a settings surface that clearly reports pending, saved, invalid and disconnected states.
- Expected files: a shared settings contract, server settings domain, additive migration and database-worker/API wiring, a client settings screen, focused settings/API/browser tests, and progress/traceability/evidence updates. Reuse the existing stack and design tokens.
- Verification approach: reject unauthorised direct API writes and invalid/contradictory settings; test durable retry and stale-version rejection; exercise alternate synthetic policies, effective dates, restart/migration preservation and historical revision reads. For the settings screen, compare the relevant design references at desktop/tablet/mobile sizes, including 1366x768, and check keyboard focus, touch targets, overflow and failure/connectivity states.
- Deferred inputs: DEC-04 registration/tax approval, DEC-05 permission/approval limits, DEC-07 day/clearance policy, DEC-02 print routing/equipment and DEC-10/13 menu/identity text. Link them to the existing questionnaire and keep affected production activation pending. P05.1 stores validated configuration boundaries; operational day, table, printing and financial execution remain in their later subphases.
- Later P05 candidates in order: P05.2 stable categories/items/portions using synthetic catalogue data; P05.3 modifiers and explicit charges; P05.4 atomic validated import/override infrastructure; P05.5 availability and maintenance/browsing UI. These are future candidates, not work started in this checkpoint.
- P04 owner recovery, real accounts and production activation remain suspended as recorded. Client answers are not needed to prototype the next settings slice, but are required before live configuration and acceptance.
- Design impact of this assessment: no user-facing design change. Design-system README scope/evidence labels and AGENTS.md Section 1.4 apply; future settings implementation must read the handoff, visual, component, audit and relevant token/reference specifications before UI changes.
- Review outcome: the commit request authorises preserving the current work; it does not establish client approval or close open DEC entries. P04 development review remains pending in the existing record.

## P05.1 completion record - 2 October 2026

- Subphase/status: P05.1 effective-dated restaurant configuration; implemented, verified and ready for user review. No P05.2 work started.
- User-authorised scope/prerequisites: after the P04 checkpoint/assessment the user directed "proceed with it". This records P04 development progression review and authorises only the next settings subphase under the pre-opening exception. P02 configuration/snapshot designs and P03/P04 persistence/authentication foundations supply technical prerequisites; client acceptance is not inferred.
- SRS IDs: MEN-07/08 and settings-history contribution to DAT-07; ACC-03/06, ORD-09/10 and SEC-01/07 contributions for protected, audited, durable writes. Full operational/financial/restore acceptance remains with later owning subphases.
- Changes/files: shared settings validation/contract, server settings domain, migration 5, worker/executor/API integration, atomic approval consumption, owner Settings UI, typed client API, settings domain/API/browser tests, [contract](../architecture/restaurant-settings.md) and [evidence](../testing/p05-1-configuration-evidence.md). Existing Setup notes remain available; owner-only settings drafts survive internal navigation.
- Schema/configuration: additive schema 5; immutable revision ID/version/effective date/payload format/actor/approver/reason. Existing schema/data preserved; no tax or restaurant values seeded. Pending values remain null/explicit pending; test configuration is labelled and rejected in production. Tables/day/print/policy values are stored proposals and do not open sessions, connect equipment or enable business endpoints.
- Financial integrity: exact integer paise/basis-point input; explicit registration/price basis/final rounding/tie profiles; approved profiles require actual accountant/evidence/date fields. Historical settings do not change after new revisions. No invoice series, financial calculation engine or live tax collection is enabled.
- Security/reliability: all settings reads/writes require an unlocked owner session; writes additionally enforce origin/CSRF, fresh bound owner approval, optimistic version and UUID replay identity. Approval consumption, revision, requester/approver audit and replay result commit atomically; secret approval tokens/credentials stay outside stored settings/replay/audit results.
- Verification: `npm run check:all` passed 32/32 backend tests, both TypeScript checks, client/server builds and 21/21 Edge browser scenarios. After final human-readable history labels and screenshot alignment, `npm run build` and 8/8 focused settings browser scenarios passed. Documentation checks passed for 12 Markdown files/238 local links and all 208 unique traceability IDs remain present in the source baseline. Detailed commands/results and 16 retained screenshots are in the evidence report. All data is isolated TEST/TRAINING in the developer Windows workspace.
- Design sources/components: design-system README; RMS handoff sections 1-5/7 (Settings, states, layout, accessibility); visual identity/typography/spacing/motion; component form/state/reuse rules; audit/contrast adaptations; brand/RMS/Tailwind/JSON tokens; visual reference control/RMS specimens and `qa/1440-settings.png`. Affected components are owner navigation, section chips, validated forms, pending/test/scheduled badges, save/error/conflict/disconnected feedback, read-only history and snapshot details. Existing shell drift corrected to 208px navigation/64px desktop header.
- Design evidence: rendered comparisons and screenshots at 1366x768, 1024px, 768px and 390px; keyboard focus, linked errors, 44px targets, selected text contrast, no page overflow, reduced motion, 200%-equivalent reflow, loading/unavailable, disabled, pending, saved, unconfirmed retry, conflict, disconnected/reconnected, history and scheduled states. No approved design exception or new theme.
- Assumption/question links: Q21/Q28 for tables/hours/day; Q06/Q25/Q26 for policies; Q30-Q33/Q36 for identity/accountant/rounding; Q05/Q17 for print routing. DEC-02/03/04/05/07/10/13 remain open/partial; no client answer is fabricated. Current single-interval hours and narrow policy/format bounds need final review. Accountant evidence, actual printers, real identities and activation remain deferred.
- Limits: configuration storage does not implement catalogue, pricing execution, invoice numbering, KOTs, printer success, day close, backup/restore or production activation. A scheduled revision is corrected by another immutable revision at the same/later effective time, not by deleting history. The change is not a production release or M1 acceptance.
- User review outcome: P05.1 review pending. Next eligible subphase: P05.2 categories/items/portions after this review, using synthetic catalogue fixtures while final DEC-10 data is unavailable. Stop at P05.1 boundary.

## P05 phase completion records — 3 October 2026

The latest explicit user scope, "complete phase 5", supersedes the earlier P05.1-only boundary and authorises P05.2–P05.5. P05.1 is reviewed for development progression under that direction; final phase/client acceptance remains pending. Shared evidence: [P05 completion](../testing/p05-completion.md), [catalogue contract](../architecture/local-catalogue.md), [settings evidence](../testing/p05-1-configuration-evidence.md). Environment: developer Windows/Node 24.18.0/Edge, isolated TEST/TRAINING fixtures. Final development checks: 44 backend tests, TypeScript/client/server build, 21 original browser scenarios and 9 catalogue scenarios; final focused catalogue verification and screenshots recorded in the evidence summary.

### P05.2 — Items, categories and portions

- Status/user scope: implemented, verified, ready for phase review; complete P05 authorised. Prerequisites: P04/P05.1 foundations available; DEC-10/13 client data deferred under the pre-opening exception.
- SRS: MEN-01/02/04, SYN-01/06, DAT-07 catalogue subset.
- Changes/files: `catalogue-contracts.ts`, `catalogue.ts`, additive migration 6; stable globally unique/source IDs, English fields, exact nonnegative prices, categories, active/archive records and explicit portion choice.
- Schema/configuration: immutable full catalogue revisions in payload format 1; legacy menu/settings/staff/audit preserved. Missing tax references remain pending. No source ID/parent replacement or silent deletion.
- Verification/expected/actual: domain tests reject duplicate/missing/invalid records, reserved IDs, incomplete exports and unstable mappings; migration/reopen tests retain records. All expected rejection/preservation cases pass; commands/counts/evidence in shared report.
- Design: README, RMS handoff 1–5 Menu/POS/Settings, visual identity/typography/spacing, component fields/panels/status, audit readability and supplied tokens/reference. Affected browse cards, English labels, portions/archive/pending states; rendered desktop/tablet/mobile/reflow screenshots in `docs/testing/evidence/p05/`. No design exception.
- Assumptions/limitations: Q22/Q24/Q29 and DEC-04/10/13 cover final catalogue/source fields, volume/quantity bounds and tax mapping. No client menu or production trading implied.
- User review: phase review pending; proceeded to P05.3 within explicit whole-phase scope.

### P05.3 — Modifier groups and explicit charges

- Status/user scope: implemented, verified, ready for phase review; prerequisite P05.2 complete for development.
- SRS: MEN-02/03/04/09 and snapshot contribution to MEN-06.
- Changes/files: shared group/option/charge schemas; server selection snapshot; client labelled options/charges/notes; domain/browser tests.
- Schema/configuration: required/optional min/max, active choices, independent exact prices/tax references, explicit item/order charge scope/applicability and 200-character printable notes in immutable catalogue payloads. No default discretionary charge.
- Verification/expected/actual: alternate min/max settings, duplicate/foreign options, inactive/unknown charges, 0/29-paise prices, quantity/note limits and unsupported English-print characters tested; explicit selections alone appear in snapshots. All expected results pass. Calculation/totals stay P10.
- Design: same approved handoff/component/token sources; affected fieldsets, visible min/max, paid-price labels, explicit charge selection and readable note/error states. Rendered selection/invalid-state evidence and focus/touch/contrast/reflow checks recorded; no exception.
- Assumptions/limitations: Q22/Q23/Q29/Q31, DEC-04/10/13. P07 must attach order charges once to the order; no final bill or authoritative order exists here.
- User review: phase review pending; proceeded to P05.4 within authorised phase.

### P05.4 — Validated import and local overrides

- Status/user scope: implemented, verified, ready for phase review; P05.2/3 contracts and P04 atomic bound approvals available.
- SRS: SYN-01/05/06, MEN-04/06, DAT-07 subset.
- Changes/files: staged report/import/override/history APIs through worker; owner import UI; immutable revision/expiry audit tables; domain/API/browser evidence.
- Schema/configuration: complete-source declaration, retain/archive every previous ID, optimistic revision/UUID command result, approval ID/binding in audit; separate local maps survive source changes. Future override expiry or explicit removal is mandatory; secret tokens/credentials excluded from persisted payloads/results/audit.
- Verification/expected/actual: malformed/incomplete input preserves last valid catalogue; two HTTP imports produce one save and one conflict; rollback preserves unused approval and no replay result; identical retry returns original result. Override master separation, exact expiry, deduplicated observed expiry audit, approval mismatch/expiry and explicit removal pass.
- Design: RMS Menu administration/Settings guidance plus existing inline form/chip/banner/button/token patterns. Pending/invalid/staged/saved/unconfirmed retry/conflict/history/local override/master difference states rendered; screenshots and no-drift comparison recorded.
- Assumptions/limitations: Q24/Q25 and DEC-05/10. Local JSON interchange requires final Sanity adapter review; no live credentials, polling, publication queue or successful website update claimed. Expiry is enforced at the deadline; audit observation is recorded on the next authenticated catalogue read/review.
- User review: phase review pending; proceeded to P05.5 within authorised phase.

### P05.5 — Availability and catalogue UI

- Status/user scope: implemented, verified, ready for phase review; P05.1–4 development prerequisites complete.
- SRS: MEN-05/06, AT-03 catalogue subset, SYN-05/06, DAT-07 snapshot contribution.
- Changes/files: owner maintenance/import/history and operator search/category browse, explicit portion/modifier/charge review, local availability controls, worker/API boundaries and internal `snapshotSelection` handoff.
- Schema/configuration: current effective `availabilityWriter` controls operator writes; pending means conservative owner-only. Source refresh cannot overwrite local state; archive dominates availability. Snapshot contains exact prices/tax components/catalogue/settings revisions and detached English fields; later edits cannot rewrite it.
- Verification/expected/actual: stale/unavailable/archived selections reject; source/local price changes, tax changes and archives preserve original snapshots; direct role/CSRF/locked/revoked checks pass. UI retains a frozen identical retry after response loss, drafts across navigation and last loaded browse data during disconnection. Expected results pass.
- Design: all common design files/tokens plus `qa/1440-menu.png`/POS card conventions. Affected shell menu navigation, search/category fields, cards/selection, maintenance/history, approval, semantic badges and persistent loading/error/empty/disabled/pending/disconnected states. Actual 1366×768, 1024, 768, 390 and 683px screenshots; focus, sampled contrast, ≥44px controls/checkbox-label rows, overflow and reduced motion verified. No added exception.
- Assumptions/limitations: Q22–Q26/Q29/Q31, DEC-04/05/10/13 remain final-configuration obligations. AT-03 development subset passes; actual saved-order integration in P07, calculation in P10 and live Sanity in P16 remain pending. Hardware/owner recovery/accountant/client acceptance still open.
- User review outcome: complete development deliverable ready for phase review, no invented client approval. Next eligible step: P06.1 business-day opening after review. P06 has not started; stop at P05 boundary.

## P05 review/checkpoint — 5 October 2026

The user requested review, a local commit and the next eligible slice. Review found and corrected archived-override cleanup, raw import dirty-state detection and writes during reload. [P05 review](../testing/p05-review.md) records 45 backend/31 browser passes. Local checkpoint `5748303` contains P05.1–P05.5. All five subphases are reviewed for development progression; the earlier ready-for-review entries are historical. Client acceptance, M1 and final configuration remain pending. No push/deployment.

## P06.1 completion record — 5 October 2026

Subphase: P06.1 — explicit business-day opening.
Status: Ready for review as a development implementation.
User-authorised scope: Review/commit P05 and proceed to the next eligible subphase only.
SRS requirement IDs: DAY-01/02; opening contributions to DAT-01–03, ACC-03 and SEC-01/07; AT-14 opening/midnight subset.
Design-system files/sections and affected components/states: README evidence/integration; rms-ui-handoff Sections 2–5 (day context, Overview, forms, feedback, responsive/accessibility); visual-spec identity/typography/spacing/motion; components-and-interactions forms/reuse/states; audit-and-differences interaction fixes; brand/RMS/Tailwind/JSON tokens, visual reference and qa/1440-overview.png/1440-settings.png. Overview/header, owner policy fields, empty/loading/invalid/disabled/pending/unconfirmed/retry/error/disconnected/saved/reminder states.
Prerequisite decisions and evidence: Reviewed P05 checkpoint, P04 sessions/roles and P03 worker/commands. Pre-opening exception and Q26/Q28 allow typed adjustable assumptions while DEC-05/07 remain open.
Changes / files: Shared business-day/settings contracts; business-day domain, worker/executor/API; Overview component/header; owner policy inputs/history; shared browser offline-state correction; focused tests and [opening contract](../architecture/business-day-opening.md).
Schema/configuration impact: Additive migration 7; immutable opening facts and unique active location marker. Optional legacy-compatible opener/date-window settings. Old settings JSON/request fingerprints survive; no database reset or applied migration change.
Verification command or manual procedure: Backend stage of npm run check:all (52/52); final npm run build; npm run test:browser (21 core + 10 catalogue + 9 opening); focused final opening rerun after the visually observed cash-colour correction. Reopen/migration, two-client race, forced rollback, exact/zero cash, alternate policy windows, scheduled/current settings conflicts, locked/revoked/CSRF/role/production denial and midnight/cutoff tests.
Expected result / actual result: One concurrent save/one conflict; failed transaction saves nothing; identical durable retry returns original facts; midnight/reminder never reassign or close; historical policy/facts unchanged; expected cases pass.
Evidence path and environment: [P06.1 evidence](../testing/p06-1-business-day-evidence.md), evidence/p06-1 screenshots/summary; developer Windows, pinned Node 24.18.0, Edge and isolated TEST/TRAINING installations.
Design verification evidence: Actual 1366×768, 1024, 768, 390 and 683px screenshots; ≥44px inputs/buttons/checkbox labels, visible focus, normal-text contrast, overflow, reduced motion and state checks. Desktop/mobile visually compared with specified references; counted cash corrected to midnight text. Owner policy surfaces checked across four widths. No user-facing mock sales.
Approved design additions/exceptions (if any): None; existing conventions extended.
Known limitations / defects / blockers: No unresolved defect within P06.1. Final opener/date/float/cutoff rules remain Q26/Q28/DEC-05/07 obligations. Production opening is disabled, all nonproduction days are TEST; no cash movements, close, backup or table sessions. P14 must add guarded close by a new migration; P20/P21 supply real activation. Actual devices/client acceptance pending.
User review outcome: Concrete implementation ready for review; no client approval invented. P06.1 remains uncommitted for review.
Next eligible subphase: P06.2 — table configuration and grid, after P06.1 review. Stop here.

## P06.1 review/checkpoint - 9 October 2026

The user requested review, a local commit and the next eligible slice. The reviewed date-rejection recovery correction, fresh npm run check:all pass (52 backend tests, build and 40 browser checks) and safe synthetic evidence are recorded in [review](../testing/p06-1-review.md). P06.1 is reviewed for development progression and authorised for a local source checkpoint. P06.2 is the next authorised subphase. Client acceptance, final configuration, hardware and production activation remain pending; no remote push.

## P06.2 completion record — 9 October 2026

Subphase: P06.2 — table configuration and simple grid.
Status: Ready for review as a development implementation; session integration acceptance remains pending.
User-authorised scope: Review/commit P06.1 and proceed with the next eligible subphase only. P06.1 is reviewed and committed as `4a99b7d`.
SRS requirement IDs: TBL-01; display/internal projection contribution to TBL-02; DAT-01–03, ACC-03/SEC safeguards; AT-04/11/14 integration remains later.
Design-system files/sections and affected components/states: README scope/evidence; rms-ui-handoff Sections 1–5 (global shell, Tables, tile/field/button contracts, focus and responsive states); visual-spec identity/typography/spacing/breakpoints/motion; components-and-interactions RMS reuse/forms; audit-and-differences readable cues/focus/persistence; brand/RMS/Tailwind/JSON tokens, visual reference, qa/1440-tables.png and Settings reference. Table navigation, settings move controls, adaptive tiles, filters/details, empty/loading/error/disabled/disconnected and labelled simulated session-status states.
Prerequisite decisions and evidence: P05 immutable approved settings; reviewed P06.1 opening; retained P03/P04 API/worker/access boundaries. Pre-opening exception keeps Q21/DEC-03/13 and Q12/DEC-07 pending without inventing client inventory/clearance rules.
Changes / files: Shared table/session projection contracts, tables domain read/projection, worker/executor/API, Tables screen/nav, owner reorder/unsaved-removal controls, saved-ID retention, focused tests/browser fixture/config and [table-grid contract](../architecture/table-grid.md).
Schema/configuration impact: Schema remains 7. Existing settings array order defines the grid, with stable IDs and archive instead of removal for saved rows. No parallel master or migration reset; old JSON/audit/results and legacy scaffold table rows preserved. The actual grid never infers the count from a seed or QR.
Verification command or manual procedure: npm run check — 55/55 backend tests plus TypeScript/build/manifest; npm run test:browser — 54/54 scenarios (21 core, 10 catalogue, 9 opening, 14 tables); final npm run build and focused 14/14 table rerun after accessible-name correction. [Evidence](../testing/p06-2-table-grid-evidence.md) and summary retain command/results and synthetic screenshots.
Expected result / actual result: Approved reorder/rename/archive appears only at its effective time; historical settings and detached snapshots unchanged; missing/replaced IDs reject; exact same save replays after restart. Protected/minimal grid reads, invalid-assignment rejection, five conservative state projections and no payment/food-triggered release pass. Expected cases pass.
Evidence path and environment: docs/testing/evidence/p06-2/; Windows developer workspace, Node 24.18.0, pinned dependencies, Edge, independent TEST/TRAINING installations. No live session or financial record.
Design verification evidence: Actual 1366×768, 1024, 768, 390 and 683px screenshots for empty/configured grid and all five visibly simulated states. ≥140×116px tiles, ≥44px controls, focus/Enter/detail-focus return, guest/time in accessible names, long labels/100-seat bounds, no horizontal overflow, reduced motion and sampled text contrast ≥4.5:1. Desktop/mobile visually compared with supplied reference. Loading/error/disconnection and settings reorder/archive states retained.
Approved design additions/exceptions (if any): None; existing table-tile/panel/form conventions extended.
Known limitations / defects / blockers: No unresolved defect within configuration/grid scope. Actual API has no assignment facts and seating disabled. P06.3 must persist sessions/unique assignments/table snapshots and feed committed facts; P11/P12/P06.5 complete billing/settlement/clearance. Actual persisted session history and full TBL-02/04/05 acceptance are not claimed. Final count/labels/capacities/zones/order, policies and hardware/client validation remain pending. No optional floor plan.
User review outcome: Concrete P06.2 development deliverable ready for review; P06.2 remains uncommitted. No client approval or go-live implied.
Next eligible subphase: P06.3 — safe table sessions across devices, after P06.2 review. Stop here.


## Phase 6 completion records - 9 October 2026

The user explicitly requested review/commit and completion of the entire P06. P06.2 review/checkpoint `a3fa776` passed 55 backend/54 browser checks before this implementation. P06.1-P06.2 earlier records are historical; their statements that sessions were unavailable are superseded by these records. Shared verification/environment: [completion report](../testing/p06-completion.md), [session contract](../architecture/table-sessions.md), 65 backend tests/build and 66 browser scenarios, isolated TEST/TRAINING installations on developer Windows/Node 24.18.0/Edge. No applied earlier migration or operational data was reset.

### P06.3 - Safe session opening

- Status: implemented, verified, ready for phase review. User-authorised scope: whole Phase 6; P05/P06.1/2 and P03/P04 command/access prerequisites reviewed for development progression.
- SRS: TBL-02/04, DAT-01-03, SEC-01/07; AT-04 seating subset. DEC-03/05/07/13 remain deferred via Q03/12/21/26/29; no client approval invented.
- Changes/files: shared session/table/auth contracts; table-sessions domain; additive migration 8; worker/executor/protected API/committed socket hints; Tables/SessionActions UI; unit/HTTP/browser fixtures and evidence.
- Schema/configuration: immutable headers/revisions/events, unique current assignment per table, snapshot identity/attribution and active day linkage. Optional writer setting preserves omitted legacy JSON/fingerprints; pending means owner-only. All session origins TEST; production writes reject.
- Verification procedure and actual result: strict guest/capacity/free-table/staff/current-version rejection, simultaneous real HTTP seating (one 201/one 409), restart/replay/immutability, migration 7 to 8 record preservation and authenticated version-only hints pass. Browser seating/group attribution/refresh/identical uncertain retry, role policy and stale/disconnected review pass. Expected results match actual; paths/commands in shared evidence.
- Design sources/states: README evidence labels; handoff global/Tables/dialog/forms/accessibility; visual-spec typography/geometry/motion; components reuse/states; audit adaptations; brand/RMS/Tailwind/JSON tokens, visual reference and qa/1440-tables.png. Affected table details, seat modal, confirmation, linked guest errors, loading/failed/disabled/uncertain/stale/disconnected/saved/history. Actual 1366x768, 1024, 768, 390 and 683px renders, focus wrap/Escape/return, at least 44px targets, no overflow, reduced motion and sampled at least 4.5:1 text contrast; screenshots in docs/testing/evidence/p06/. No design exception.
- Known limits: guest technical bound 1000, combined configured capacity, 500 staff choices and conservative global conflicts require final scale review. No authoritative order writer yet. User review outcome: concrete deliverable ready for phase review; client acceptance pending. Next within authorised phase: P06.4, completed below.

### P06.4 - Transfer/group/merge

- Status: implemented, verified, ready for phase review; real financial acceptance conditional. Whole-phase scope allows progression after P06.3 development checks.
- SRS: TBL-03/04, DAT-01-03, issued-identity contribution to AT-04; prerequisite immutable references/command transaction and attributed sessions available.
- Changes/files: server preview/token/revalidation and merge lineage, assignment/history changes, dependency-reference types, operator transfer/group/merge dialog, focused domain/HTTP/browser tests.
- Schema/configuration: source becomes merged, target keeps identity and combined tables/guests. Original order/session links and invoice reference pairs are immutable. Combined capacity/1000-guest bound validated; stricter captured clearance wins. Linked unknown/conflicting evidence blocks merge.
- Verification expected/actual: stale proposals reject; failure rolls back both revisions/pointers/lineage/audit/result; two-device merge gives one success; no orphan/double occupancy. Grouped transfer retains identity and old labels. Chained merge, deduplicated consistent invoice references and later source work invalidate target previews. TEST identity preview and actual empty-session UI merge pass. Shared commands/evidence document every result.
- Design: same source files and viewport gate as P06.3; affected reasons, free/occupied target choices, source/target/table/guest preview, linked order/invoice IDs and simulation labels, confirmation/error/pending/conflict/history. Desktop previews and responsive seat/dialog conventions visually checked; no new pattern/exception.
- Known limits: these are internal reference/simulator regressions, not actual issued invoices. P11/P12 must prove split/issued-document/payment identities and allocations without rewriting them. Q03/21/26/29 and DEC-03/05/07 remain final configuration. User review: phase review pending. Next within authorised phase: P06.5, completed below.

### P06.5 - Release/clearance and dependency guards

- Status: generic contract/guards implemented and verified, ready for phase review; integrated financial/kitchen acceptance conditional as AGENTS P06.5 requires. Whole P06 scope; current session/preview/approval primitives available.
- SRS: TBL-05, DAT-01-03, SEC-01/07 and AT-11 prepaid dine-in contract subset. Q12/26/28, DEC-05/07 remain unanswered. Pending policy requires staff clearance and disables owner exceptions; departure-confirmed alternative and explicitly permitted owner exception are typed settings, not client approvals.
- Changes/files: internal atomic order/work producer boundary, exact work summaries, release previews/guards, fresh exact approval consumption/audit, departure/clearance/exception UI, retained work/history and domain/HTTP/browser evidence.
- Schema/configuration: internal order refs/work revisions contain identity and verification coverage, not an implemented ledger. No browser state-injection route. Release closes only the session/removes current assignments; work and balances remain. Snapshot clearance survives settings changes; effective exception policy/grant checked at write. Simulation rejected for production verification; production sessions blocked.
- Verification expected/actual: simulated prepaid kitchen work stays occupied and blocks release; resolved work still needs explicit departure/required clearance. Unknown/conflicting verification cannot be bypassed. A permitted exact fresh owner grant with 29-paise unresolved balance is consumed atomically; failure preserves grant/occupancy; replay gives original result without re-consuming. After exception, work/balance/invoice identity remains unchanged. Alternate departure policy suppresses awaiting-clearance but never frees occupancy automatically. Expected results pass; shared report/PNG evidence and masked approval screen retained.
- Design: same source files; affected readable dependency counts/amounts, required/optional clearance, blockers, owner reauthentication, disabled/pending/error/confirmed/retry states and recorded outstanding work. Actual renders inspected, focus/contrast/touch/reflow/reduced-motion checks pass. No exception.
- Known limits/blockers: actual order/KOT/invoice/payment/refund producers and full prepaid/settlement/day-close guards must be integrated in P07/P08/P11/P12/P13/P14, with real financial regression and client/accountant review. They remain explicitly conditional, not marked accepted. No automatic close or cash/billing/production workflow introduced.
- User review outcome: complete Phase 6 development deliverable ready for phase review; final acceptance/M1/go-live not claimed. Next eligible subphase: P07.1 after review. Stop at Phase 6 boundary.

## Phase 7 completion records — 11 October 2026

The user's whole-phase request and subsequent continuation authorise all five records below. Phase 6 checkpoint `5df0515` is reviewed for development progression. Shared prerequisite evidence: P03 durable worker/commands, P04 identity/approval, P05 immutable settings/catalogue and P06 active day/sessions. Q07/08/26/29/40 and DEC-03/05/10/11/13 remain deferred under the pre-opening exception. [Order contract](../architecture/orders.md), [completion report](../testing/p07-completion.md) and [sanitized evidence](../testing/evidence/p07/verification-summary.json) record implementation, test results and limitations. No client policy or milestone approval is inferred.

### P07.1 — Records and immutable accepted snapshots

- Status: implemented, verified, ready for phase review. User-authorised scope: all P07.1–P07.5. SRS requirement IDs: ORD-01, MEN-04–06, DAT-01–04/07; record/snapshot contributions to ORD-06 and AT-03/04/17.
- Design-system files/sections and affected components/states: README evidence labels; RMS handoff POS/global/save-feedback/quantity; visual-spec identity/typography; components-and-interactions forms; audit-and-differences; brand/RMS/Tailwind/JSON tokens. Backend slice provides English labels, provisional sums and distinct quantities/states to the POS; its rendered verification is recorded in P07.2. No independent visual change from the record schema.
- Prerequisite decisions and evidence: shared prerequisites above; TEST fixtures and production rejection preserve deferred client/accountant decisions. Changes/files: shared order contracts, orders domain, additive migration 9, catalogue transaction snapshot/order-charge validation, internal session linkage and worker/API reads.
- Schema/configuration impact: immutable order headers/accepted lines, append-only revisions/dependency facts/events; migrations 1–8 unchanged. UUIDs and transactional TEST order references remain distinct from invoice/KOT numbering. Optional max quantity/writer/cancellation settings preserve old omitted JSON and fingerprints.
- Verification command/procedure and expected/actual result: `npm run check` passes all 76 backend tests plus TypeScript/build/manifest. Master rename/reprice/availability does not rewrite accepted lines; additions revalidate, price/actor/quantity-state injection rejects, actual dine-in linkage and reference allocation roll back together. Populated version-8 records survive version 9 and restart. Exact provisional sums and alternate/lowered quantity settings pass.
- Evidence path/environment: shared report/summary, `tests/orders.test.ts` and `tests/orders-api.test.ts`; developer Windows, Node 24.18.0 and isolated TEST/TRAINING data. Design verification evidence: P07.2 actual POS consumes the tested contracts. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect within this slice; TEST references and provisional menu-price sums are not live invoice/tax/settlement results. Future financial/KOT reference producers and final bounds require the named later phases/questions.
- User review outcome: concrete deliverable ready for phase review; no client acceptance claimed. Next eligible subphase within authorised phase: P07.2, completed below.

### P07.2 — Dine-in and takeaway POS entry

- Status: implemented, verified, ready for phase review. User-authorised scope: whole Phase 7. SRS requirement IDs: ORD-02/03, MEN-04/05 and AT-03 menu/order subset. Prerequisite decisions/evidence: P07.1 contracts and shared prerequisites; anonymous counter entry and manual WhatsApp use the recorded pre-opening model.
- Design-system files/sections and affected components/states: README; rms-ui-handoff POS/global/dialog/forms/quantity/accessibility; visual-spec identity/typography/spacing/breakpoints/motion; components-and-interactions ordering/forms/adaptation; audit-and-differences; brand/RMS/Tailwind/JSON tokens, visual-reference and qa/1440-pos.png, 768-pos.png, 390-pos.png. Menu/search/categories, portion/modifier modal, quantities/notes, source/party selection, optional contact/packing, order charges and provisional summary; loading/empty/invalid/unavailable/disabled/disconnected states.
- Changes/files: POS screen, item picker and reusable native modal; workspace/nav/save warnings, lazy local POS import, styles, settings quantity/permission fields and browser fixture/config. Schema/configuration impact: consumes schema 9; optional quantity 1–999, default 99; 100-line/100-charge/64KB-line/1MB-order technical bounds. Personal fields are optional; supplied phone has correction/removal. Parcel remains packaging, manual WhatsApp remains an entry source.
- Verification command/procedure and expected/actual result: full `npm run test:browser` passes 81 scenarios, then final `npm run build` and `npm run test:browser:orders` pass all 16 POS scenarios, totalling 82 distinct verified scenarios with other suites. Anonymous entry, portions/extras/charges, invalid contact correction, current server validation and no authoritative browser amounts pass.
- Evidence path/environment: shared report and docs/testing/evidence/p07/25 PNGs; developer Windows/Edge, isolated TEST/TRAINING settings/menu. Design verification evidence: actual 1366×768, 1024, 768, 390 and 683px renders compared with references; desktop total/save rail and explicit narrow summary, native focus/trap/Escape/return, ≥44px controls, sampled ≥4.5:1 text contrast, no horizontal overflow, reduced motion and state checks pass. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect within slice; final names/phone/pickup/note/quantity/scale and permission values remain Q07/08/26/29/40 obligations. No real messages, kitchen dispatch or final billing controls.
- User review outcome: ready for phase review; client/device acceptance pending. Next eligible within authorised phase: P07.3, completed below.

### P07.3 — Durable save, hold and resume

- Status: implemented, verified, ready for phase review. User-authorised scope: whole Phase 7. SRS requirement IDs: ORD-04/05, DAT-02/03, AT-17 order subset. Prerequisite decisions/evidence: implemented P07.1/2 and shared command/auth/day/session boundaries.
- Design-system files/sections and affected components/states: same P07.2 sources, especially handoff persistent save/connectivity feedback and independent actions. Affected save/review/hold/resume, saved-order dialog, pending/unconfirmed/confirmed/rejected/disconnected, lock recovery and navigation warnings.
- Changes/files: create/save/hold/resume commands and protected API/worker/cursor hints; authoritative list/detail/outcome reads; POS saved-record selection, immutable snapshot summary and actor-scoped in-memory pending requests. Schema/configuration impact: append-only accepted revisions/results; original session identity survives merge; current session work is updated in the same transaction. Browser memory stores pending work only in its current tab; no personal data or grant secret in browser storage.
- Verification command/procedure and expected/actual result: shared 76 backend/82 distinct browser gates pass. Actual held order survives refresh/server restart; repeated same intent produces one order/result, no KOT. Dine-in unsent/unbilled work blocks release, cancellation retains explicit departure/clearance. Pending/disconnected states never imply acknowledgement; warned navigation preserves in-tab drafts.
- Evidence path/environment: shared report/summary, orders-saved-held.png, orders-unconfirmed.png and orders-disconnected-draft.png, isolated TEST/TRAINING Windows/Edge. Design verification evidence: shared responsive gate plus actual saved/held/uncertain/disconnected and warned navigation checks. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect within slice; full browser reload/closure may lose unsaved memory after its warning, while accepted server records/results remain durable and discoverable. Actual dispatch/finance and final retention are later obligations.
- User review outcome: ready for phase review; no client acceptance. Next eligible within authorised phase: P07.4, completed below.

### P07.4 — Concurrent editing and retry recovery

- Status: implemented, verified, ready for phase review. User-authorised scope: whole Phase 7. SRS requirement IDs: ORD-05, DAT-02/03 and AT-04/17 subsets. Prerequisite decisions/evidence: shared transaction/auth primitives and P07.1–3 authoritative state; no client decision blocks generic concurrency.
- Design-system files/sections and affected components/states: P07.2 sources, handoff explicit saved/pending/disconnected/conflict feedback and modal review. Affected current-versus-attempted comparison, explicit reload/review, frozen identical retry, actor outcome lookup and lock/unlock recovery.
- Changes/files: actor/UUID/operation/canonical-intent replay, optimistic order/settings/root checks, no-store actor-scoped result lookup, commit-only hints and POS current-state comparison/pending cache. Schema/configuration impact: durable command results retained without pruning in P07; order/session/audit/result commit together. No auto-merge or duplicated client price authority.
- Verification command/procedure and expected/actual result: actual two-device HTTP/browser edits produce one success and one conflict; only one addition commits. Before-commit/after-session-link failure leaves no partial record/reference; exact retry after lost acknowledgement/restart returns original. Changed intent, another actor's outcome, locked/revoked/pending writer reject. The final 16th browser scenario proves that a later permission-denied retry keeps the original request unconfirmed until its actor's durable outcome confirms it.
- Evidence path/environment: shared 76 backend/82 distinct browser gates/report; orders-concurrent-review.png and orders-unconfirmed.png; separate TEST HTTP/browser devices on developer Windows/Edge. Design verification evidence: actual comparison/retry/focus/connected-disconnected states under shared gate. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect within slice; no load/client-network benchmark or full P19 crash/financial acceptance claimed. Final retention must preserve retry/restart windows in P18/P19.
- User review outcome: ready for phase review. Next eligible within authorised phase: P07.5, completed below.

### P07.5 — Controlled cancellation and history

- Status: generic guards/history implemented and verified, ready for phase review; full financial/kitchen acceptance conditional. User-authorised scope: whole Phase 7. SRS requirement IDs: ORD-06/07/08/09/10 subsets, DAT-04/07, SEC-01/07 and AT-11 contract subset. Prerequisite decisions/evidence: existing exact fresh approval plus P07.1–4 snapshots/version/atomic commands; Q26/DEC-05 remains a final policy obligation.
- Design-system files/sections and affected components/states: same P07.2 sources, especially independent kitchen/bill/payment actions, explicit reasoned confirmation and accessible approval modal/history. Affected cancellation quantity/reason, blockers, masked fresh owner credential, disabled confirmation, pending/rejected/confirmed and original/current quantity/actor/approval history. Simulation links visibly labelled; future finance actions unavailable.
- Changes/files: bound server cancellation preview, fresh exact approval consumption and audit/history, unsent-only reduction/whole-cancel guards and internal dependency adapter. Schema/configuration impact: original headers/lines/KOT/invoice/payment/refund/adjustment identities retained. Missing cancellation policy requires owner approval; explicit none is a labelled proposal. Sent/allocated quantity resets need later audited correction. No browser dependency-injection endpoint or generic completion endpoint.
- Verification command/procedure and expected/actual result: shared gates pass. Equal-value different-line intent cannot reuse approval; failed cancellation preserves grant/quantities/history/audit/work/result; replay consumes once. Quantity cannot reduce below sent/allocated facts; sent note edits and whole cancellation with linked money/kitchen evidence reject. Internal TEST references cannot disappear/renumber or be presented as production. Prior quantities/notes and approving actor/provisional amount remain visible; no editable outstanding amount.
- Evidence path/environment: shared report/summary and orders-cancel-preview.png, orders-cancellation-history.png, orders-sent-finance-block.png; isolated Windows/Edge TEST fixtures, with explicit internal dependency simulations. Design verification evidence: shared modal/contrast/touch/focus/reflow checks and inspected masked preview/history/blocker screens. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect within generic slice. Sent amendments remain P08; final calculation, actual issued invoices/allocations, payments/refunds/corrections and completion remain P10–P14. Full ORD-06/08–10 and AT-05/11 are not accepted from simulations. Client/accountant/hardware configuration, recovery, M1 and activation remain pending.
- User review outcome: complete Phase 7 development deliverable ready for user phase review/local source checkpoint; no client approval claimed. Next eligible subphase: P08.1 after phase review. Stop at the Phase 7 boundary.

### Phase 7 source checkpoint

The local `main` checkpoint titled `feat(p07): complete durable order entry` contains the Phase 7 implementation, focused tests, safe evidence and these completion records. Source review found no unresolved defect within the authorised generic scope; user/client acceptance remains as recorded above. Databases, credentials, raw browser reports/traces and generated build output are excluded. No remote push or deployment is part of this checkpoint.

## Phase 8 completion records — 11 October 2026

The user's "finish phase 8 next" and "complete phase 8" requests authorise all five records below. Phase 7 checkpoint `5a0260b` is reviewed for development progression. Shared prerequisite evidence: P03 durable worker/commands, P04 identity/approval, P05 immutable settings, P06 active day/sessions and P07 saved orders. DEC-02/05/13 and Q04–06/15/17–20/26/29 remain deferred under the pre-opening exception. [Kitchen/print contract](../architecture/kitchen-printing.md), [completion report](../testing/p08-completion.md) and [sanitized evidence](../testing/evidence/p08/verification-summary.json) record implementation, test results and limitations. Shared final gates: `npm run check` passes 85 backend tests plus TypeScript/build/manifest; `npm run test:browser` passes 92 scenarios across seven suites, including 10 kitchen scenarios. Environment: developer Windows, Node 24.18.0, Microsoft Edge and isolated TEST/TRAINING data. No client policy, hardware result or milestone approval is inferred.

### P08.1 — Ticket identity and incremental dispatch

- Status: implemented, verified, ready for phase review. User-authorised scope: all P08.1–P08.5. SRS requirement IDs: KIT-01–03, DAT-02/03 and AT-05/17 development subsets.
- Design-system files/sections and affected components/states: README evidence labels; RMS handoff POS/Kitchen, dialog, save/connectivity feedback and independent kitchen/billing/payment actions; visual-spec typography/spacing/geometry/motion; components-and-interactions; audit-and-differences; brand/RMS/Tailwind/JSON tokens; qa/1440-kitchen.png and POS references. POS Send KOT review dialog, pending/unconfirmed/confirmed/disconnected states and Kitchen ticket cards.
- Prerequisite decisions and evidence: shared prerequisites above; current configured order writer dispatches, with final authority Q26/DEC-05. Changes/files: shared kitchen contracts, kitchen domain, additive migration 10, order synchronisation, worker/API routes and POS dispatch review.
- Schema/configuration impact: immutable kitchen documents with UUID plus unique per-day sequence/reference; migrations 1–9 unchanged. TEST KOT references are distinct from order and invoice numbering.
- Verification command/procedure and expected/actual result: shared gates pass. Two accepted items then a later addition produce exactly two batches; competing HTTP dispatches give one success and one conflict; same actor/key/intent returns the original KOT; failure before the print request rolls back sequence, ticket, sent quantity, session work, audit and replay. Populated schema 9 survives schema 10 and restart.
- Evidence path/environment: shared report/summary, `tests/kitchen.test.ts`, `tests/kitchen-api.test.ts`, `tests/browser/kitchen.spec.ts`; dispatch-unconfirmed.png and kitchen-1366/1024/768/390/683.png. Design verification evidence: recorded under P08.5. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect within this slice. Preparing/ready/served state and the full queue are P15; final dispatch authority is a client answer.
- User review outcome: ready for phase review; no client acceptance claimed. Next eligible within authorised phase: P08.2, completed below.

### P08.2 — Kitchen amendments

- Status: implemented, verified, ready for phase review; KDS and financial acceptance conditional. User-authorised scope: whole Phase 8. SRS requirement IDs: KIT-04, ORD-07 and AT-06 amendment subset.
- Design-system files/sections and affected components/states: P08.1 sources, especially explicit reasoned confirmation, masked fresh approval and accessible modal. Sent-amendment dialog, preview, invalid/disabled/pending states, awaiting-acknowledgement warning badge and prepared loss banner.
- Prerequisite decisions and evidence: existing exact fresh approval; pending/owner sent-cancellation policy requires owner approval, including owner-initiated changes. Changes/files: amendment preview/commit, acknowledgement, kitchen screen dialog.
- Schema/configuration impact: linked immutable amendment documents and acknowledgements; original tickets/items never updated or deleted. No stock or inventory record.
- Verification command/procedure and expected/actual result: shared gates pass. Sent reduction and note-only change retain the original KOT and create a linked amendment; remaining-sent and invoice-allocation bounds reject; a prepared reduction requires a loss/waste reason; a failed amendment restores grant, quantity, history, queue and result; a changed note cannot reuse its preview or grant.
- Evidence path/environment: shared report/summary; amendment-approved-preview.png and amendment-awaiting-ack.png. Design verification evidence: recorded under P08.5. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect within slice. Partial readiness, KDS addition/cancellation distinction and dismissal are P15; issued-document correction is P13. Approval limits and loss wording remain Q26/DEC-05.
- User review outcome: ready for phase review. Next eligible within authorised phase: P08.3, completed below.

### P08.3 — Durable print job states

- Status: implemented, verified with the TEST simulator, ready for phase review. User-authorised scope: whole Phase 8. SRS requirement IDs: PRN-03, PRN-04 generic policy, DAT-02/03 and AT-13/17 subsets.
- Design-system files/sections and affected components/states: P08.1 sources plus handoff recovery and printing sections. Print request rows, danger/info badges for failed/uncertain/other states and the truthful "paper status unknown" wording.
- Prerequisite decisions and evidence: DEC-02 open, so only labelled simulator routes deliver. Changes/files: printing domain, print service, worker/executor hooks, configuration pause flag.
- Schema/configuration impact: immutable print jobs with append-only revisions for pending, sending, adapter-accepted, failed, uncertain and manually-resolved. `RMS_PRINT_PAUSED` suppresses automatic delivery; production and maintenance never deliver.
- Verification command/procedure and expected/actual result: shared gates pass. Definite pre-transmission failure retries at most three attempts with persisted spacing; possible-send timeout and restart-while-sending become uncertain with no blind retry; late callbacks cannot overwrite a newer state; a printer failure never rolls back the saved order or KOT.
- Evidence path/environment: shared report/summary; print-uncertain-review.png. Design verification evidence: recorded under P08.5. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect within slice. Simulator acceptance is not paper evidence; restore-time queue suppression must be proven in P09/P18.
- User review outcome: ready for phase review. Next eligible within authorised phase: P08.4, completed below.

### P08.4 — English kitchen output and test adapter

- Status: simulator output implemented and verified; the single verified hardware adapter is explicitly deferred under AGENTS Section 1.5 because no printer is selected. User-authorised scope: whole Phase 8. SRS requirement IDs: KIT-02, KIT-09 routing contribution, PRN-01 and PRN-02 generic contribution.
- Design-system files/sections and affected components/states: handoff printing section and visual-spec identity as far as plain-text output allows; Settings printing fields. Raw saved output preview in the print review dialog.
- Prerequisite decisions and evidence: DEC-02/13 open; width and copies are adjustable TEST proposals. Changes/files: renderer, simulator adapter, settings contracts/screen.
- Schema/configuration impact: optional printing width 32/42/48 (omission keeps old settings JSON and uses the labelled 42-column proposal), role references and copies.
- Verification command/procedure and expected/actual result: shared gates pass. Long names/modifiers and 999 quantities wrap at each width; unsupported characters reject before dispatch commit; output carries KOT/amendment/NOTE CHANGE/TEST/DUPLICATE labels and no prices or unnecessary contacts.
- Evidence path/environment: shared report/summary; print-review-1366/1024/768/390/683.png. Design verification evidence: recorded under P08.5. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: actual model, interface, encoding, font, 80mm legibility, cut and drawer cannot be accepted without equipment. Station routing stays outside baseline.
- User review outcome: ready for phase review; hardware acceptance pending. Next eligible within authorised phase: P08.5, completed below.

### P08.5 — Print recovery controls

- Status: implemented, verified, ready for phase review; comprehensive device matrix remains P15. User-authorised scope: whole Phase 8. SRS requirement IDs: PRN-05, PRN-06 generic contribution, KIT-03 reprint identity, SEC-01/07 and AT-13 subset.
- Design-system files/sections and affected components/states: P08.1 sources. Print review dialog, saved-order view, reason/confirmation fields, danger confirm, duplicate and manually-resolved rows, loading/read-error/disconnected states.
- Prerequisite decisions and evidence: owner-only recovery under the pending policy; permitted redirect remains a DEC-02 answer. Changes/files: reprint/resolve/test-print commands and kitchen screen.
- Schema/configuration impact: duplicate requests reference the same document and number; job and effective-settings versions are checked before recovery.
- Verification command/procedure and expected/actual result: shared gates pass. An uncertain request shows the saved output and order, then queues a DUPLICATE for the same KOT without a new ticket or changed sent quantity; operators can inspect but cannot resolve, reprint or test; stale job/settings versions and changed routing reject.
- Evidence path/environment: shared report/summary; print-duplicate-queued.png, kitchen-loading.png, kitchen-read-error.png and kitchen-disconnected.png.
- Design verification evidence: actual 1366×768, 1024, 768, 390 and 683px renders inspected against qa/1440-kitchen.png and the POS/Settings references. Focus trap/Escape/return, ≥44px controls, sampled ≥4.5:1 text contrast, no horizontal overflow, reduced motion and loading/empty/error/disabled/pending/disconnected states pass. Close-out render review corrected five presentation defects: full-width status badges now match the compact reference badge; print history shows the staff ID and IST time instead of an internal identifier and UTC text; an unconfirmed dispatch is named as a dispatch rather than a save; a failed kitchen read shows plain English instead of the browser's raw error; a manual-resolution note is punctuated. Evidence screenshots wait for the settled confirm-button colour. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect within the generic slice. Physical status is always unknown; paper-out/disconnection detection and real redirect compatibility need actual equipment.
- User review outcome: complete Phase 8 development deliverable ready for user phase review; no client approval claimed. Next eligible subphase: P09.1 after phase review. Stop at the Phase 8 boundary.

### Phase 8 source checkpoint

The local `main` checkpoint titled `feat(p08): complete kitchen dispatch and print recovery` contains the Phase 8 implementation, focused tests, safe evidence and these completion records. Databases, credentials, raw browser reports/traces and generated build output are excluded. No remote push or deployment is part of this checkpoint.

## Phase 9 completion records — 11 October 2026

The user's "complete phase 9" request authorises all five records below. Phase 8 checkpoint `becd87d` is reviewed for development progression. Shared prerequisite evidence: P03 single database owner, durable commands and audit; P04 owner identity; P05 versioned settings; P07/P08 orders, tickets and print requests as realistic data. DEC-08 and Q37–Q39 remain deferred under the pre-opening exception. [Backup/recovery contract](../architecture/backup-recovery.md), [runbook](../operations/backup-restore.md), [completion report](../testing/p09-completion.md) and [sanitized evidence](../testing/evidence/p09/verification-summary.json) record implementation, results and limits. Shared final gates: `npm run check` passes 109 backend tests plus TypeScript/build/manifest; `npm run test:browser` passes 102 scenarios across eight suites, including 10 backup scenarios. Environment: developer Windows, Node 24.18.0, Microsoft Edge and isolated TEST/TRAINING data in temporary folders. No client policy, destination, recovery target or milestone approval is inferred.

### P09.1 — Consistent snapshot creation

- Status: implemented, verified, ready for phase review. User-authorised scope: all P09.1–P09.5. SRS requirement IDs: BKP-01 live-method clause, BKP-02, DAT-06 version recording, SEC-03 and AT-18 validation subset.
- Design-system files/sections and affected components/states: no user-facing change in this slice; its states (requested, running, verified, failed, missing) and English outcome sentences are consumed by the Backup section recorded under P09.3. Checked that API-provided labels contain no paths or internal identifiers beyond the backup reference.
- Prerequisite decisions and evidence: DEC-08 open; nothing in a snapshot depends on the undecided destination. Changes/files: shared backup contracts, backup domain, additive migration 11, schema-history digest helper, configuration for the local backup folder.
- Schema/configuration impact: `backup_runs`, append-only `backup_revisions` and `restore_events`; migrations 1–10 unchanged. `RMS_BACKUP_PATH` optional, local folders only. The manifest holds no path or secret.
- Verification command/procedure and expected/actual result: shared gates pass. A copy taken while orders and tickets were being committed contains them whole; altered, truncated, manifest-less and mislabelled output is rejected; a failed or interrupted run leaves no partial output and keeps earlier copies. Populated schema 10 survives schema 11.
- Evidence path/environment: shared report/summary; `tests/backup.test.ts`. Design verification evidence: no user-facing design change in this slice. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect. The database owner serves no other request during a copy; unmeasured at the agreed workload (P19). No encryption (Q38).
- User review outcome: ready for phase review; no client acceptance claimed. Next eligible within authorised phase: P09.2, completed below.

### P09.2 — Authorised manual and scheduled backup

- Status: implemented, verified, ready for phase review; close-triggered backup is an interface only. User-authorised scope: whole Phase 9. SRS requirement IDs: BKP-01, SEC-03, DAY-06 trigger interface.
- Design-system files/sections and affected components/states: README evidence labels; RMS handoff Settings backup and day close, persistent banner, save/connectivity feedback and accessibility; visual-spec typography/spacing/motion; components-and-interactions forms and buttons; audit-and-differences; brand/RMS/Tailwind/JSON tokens; qa/1440-settings.png. Back up now action, pending/unconfirmed/confirmed/failed states and the policy fields in Settings.
- Prerequisite decisions and evidence: owner-only access follows the existing role model; the interval is a labelled 60-minute proposal until the owner saves a policy. Changes/files: owner capability, backup command and view, backup service, worker/executor/routes, optional settings policy and its Settings section.
- Schema/configuration impact: optional `backup` policy in versioned settings (interval 5–60 minutes, hourly/daily/monthly counts); omission preserves old settings JSON and uses the labelled proposal.
- Verification command/procedure and expected/actual result: shared gates pass. Operator, kitchen, wrong CSRF, untrusted origin, malformed key and extra fields are refused; replay returns the same run without a second copy; the schedule runs when due, waits after success or failure and catches up after a missed interval; a failure does not move the last-success time; an intent committed in another transaction is carried out and its failure stays visible.
- Evidence path/environment: shared report/summary; `tests/backup.test.ts`, `tests/backup-api.test.ts`, `tests/browser/backup.spec.ts`; backup-unconfirmed.png, backup-manual-verified.png, backup-policy.png. Design verification evidence: recorded under P09.3. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect. Day close does not exist, so the post-close trigger is untested end to end (P14.4).
- User review outcome: ready for phase review. Next eligible within authorised phase: P09.3, completed below.

### P09.3 — Separate-destination copy and retention

- Status: implemented and verified with a same-drive TEST folder; an actual separate destination is pending DEC-08. User-authorised scope: whole Phase 9. SRS requirement IDs: BKP-03, BKP-04, BKP-05 reporting subset, SEC-04 and AT-19 development scenario.
- Design-system files/sections and affected components/states: P09.2 sources plus handoff Overview persistent backup alerts. Backup section in Settings (local and separate copy cards with separate times, policy summary, history list), Overview alert, health card; verified, failed, overdue, not configured, disconnected, pending, same drive, missing, removed-by-retention, loading, read-error and service-disconnected states.
- Prerequisite decisions and evidence: destination, retention and custody are Q37/Q38. The destination is machine configuration and is reported as not configured until set; 24 hourly/30 daily/12 monthly is a labelled proposal. Changes/files: external work/finish domain functions, backup service copy and probe, retention, health, Backup panel, Overview alert, styles.
- Schema/configuration impact: `RMS_BACKUP_EXTERNAL_PATH` optional and required to be outside the data and local backup folders; external outcomes are append-only revisions.
- Verification command/procedure and expected/actual result: shared gates pass. Copies are verified by checksum before being named; a mismatch is discarded and retried; with the destination away copies stay pending and the separate time stays older than the local time; a copy missing from the destination stops counting; retention keeps hour/day/month tiers in India time, never removes the newest and never prunes after a failure; a same-drive destination is never healthy.
- Evidence path/environment: shared report/summary; backup-1366/1024/768/390/683.png, backup-policy-form-*.png, backup-separate-verified.png, backup-separate-disconnected.png, overview-backup-alert.png, backup-loading.png, backup-read-error.png, backup-service-disconnected.png.
- Design verification evidence: actual 1366×768, 1024, 768, 390 and 683px renders inspected against qa/1440-settings.png and the Overview reference. Focus, ≥44px controls, sampled ≥4.5:1 text contrast, no horizontal overflow, reduced motion and the listed states pass. Render review changed Back up now to the outline button used in the reference, moved the Overview alert directly under the page notice and made the alert name the last separate copy. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect. No real separate device, so no protection against loss of the computer exists yet; physical separation cannot be proved by software; copies at rest are checked by presence and size between full verifications.
- User review outcome: ready for phase review; actual destination pending. Next eligible within authorised phase: P09.4, completed below.

### P09.4 — Isolated restore

- Status: implemented, verified, ready for phase review; in-place restore remains P18. User-authorised scope: whole Phase 9. SRS requirement IDs: BKP-06 isolated subset, BKP-08 print-replay subset, BKP-09 development drill, DAT-06 compatibility check and AT-18 development subset.
- Design-system files/sections and affected components/states: handoff restore guidance (recovery consequences shown before use; no easy destructive reset). The restore itself is a command on the RMS computer; the only screen change is the restored-installation notice in the Backup section and the Recovery label in print history.
- Prerequisite decisions and evidence: maintenance mode, pre-restore snapshot and sequence reconciliation are specified for P18 in the contract; no invoices exist yet. Changes/files: restore module, recovery command and npm scripts, print quarantine, operations runbook.
- Schema/configuration impact: `restore_events` records each restore. No in-place overwrite path exists.
- Verification command/procedure and expected/actual result: shared gates pass. Counts match the manifest and key rows equal the live records; work after the recovery point is absent; the live database is unchanged; occupied targets, another environment, damaged copies and newer schemas are refused; unfinished print requests become uncertain and cannot be claimed; sessions are signed out; a real service on the restored copy opens the order and ticket and prints nothing.
- Evidence path/environment: shared report/summary; `tests/restore.test.ts`; m1-recovery-drill.txt. Design verification evidence: restored-installation notice uses the existing banner; no separate render beyond the Backup section evidence. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no identified unresolved defect. No labelled test print from a restored copy (no printer), no timed drill, no owner-guided demonstration; those are P18.6/P21.
- User review outcome: ready for phase review. Next eligible within authorised phase: P09.5, completed below.

### P09.5 — M1 demonstration and review

- Status: rehearsed with TEST data; M1 is ready for user review and is not accepted. User-authorised scope: whole Phase 9. SRS requirement IDs: M1 gate; AT-18/19 development subsets; OBJ/ENV offline-operation intent.
- Design-system files/sections and affected components/states: all screens already recorded in P03–P09; no new surface.
- Prerequisite decisions and evidence: M0 was never formally approved; development continues under Section 1.5. Changes/files: M1 browser scenario and the [M1 review record](../testing/m1-review.md).
- Schema/configuration impact: none.
- Verification command/procedure and expected/actual result: shared gates pass. One scenario shows three roles, menu, tables, held and open orders, two incremental tickets, role denial for kitchen, a verified backup and a matching restore drill, with every page request going to the local service.
- Evidence path/environment: m1-backup-verified.png, m1-recovery-drill.txt and the review record. Design verification evidence: covered by the phase evidence above. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: printing is simulator-only; no separate backup destination; the computer was not physically disconnected from the internet; table-release and order-completion guards still await P11–P14; KDS is P15. These are listed in the review record and are not excused by M1.
- User review outcome: pending. Complete Phase 9 development deliverable and M1 review record ready for user review; no client approval claimed. Next eligible subphase: P10.1 after phase review. Stop at the Phase 9 boundary.

### Phase 9 source checkpoint

The local `main` checkpoint titled `feat(p09): add verified backups and isolated restore` contains the Phase 9 implementation, focused tests, safe evidence, the runbook and these completion records. Databases, backup folders, credentials, raw browser reports/traces and generated build output are excluded. No remote push or deployment is part of this checkpoint.

## Phase 9 review — 25 October 2026

The user asked for a review and commit of Phase 9 before the next phase. A fresh code review of checkpoint `fcab812` found four defects, each reproduced by a failing test before its fix: a stalled separate destination could stop local backups and shutdown; a crash after naming a backup folder left an unrecorded orphan; the restore tool accepted a production target in maintenance mode; and backup-state lookups grew with every run ever taken (244 ms per health check with a year of hourly history, now 30 ms) while restore read the whole database into memory. Fixes add additive migration 12 (an index only). Gates after the fixes: 111 backend tests, build/manifest (schema 12) and 102 browser scenarios pass. [Review record](../testing/p09-review.md). Phase 9 limits are unchanged; M1 remains ready for review, not accepted. The review checkpoint is `fix(p09): address review findings in backups and restore`. Next: Phase 10 under the user's same request.

## Phase 10 completion records — 25 October 2026

The user's "review and commit this then complete the next phase" request authorises all five records below, after the Phase 9 review checkpoint `82e99a4`. Shared prerequisite evidence: P05 versioned financial settings and tax profiles, P07 immutable accepted line snapshots, P04 fresh owner approvals. M1 is ready for review but not accepted; DEC-04, DEC-05 and Q26/Q31–Q33 remain deferred under the pre-opening exception. [Calculation contract](../architecture/billing-calculation.md), [financial cases](../testing/financial-cases.md), [calculation report](../testing/evidence/p10/calculation-report.md), [completion report](../testing/p10-completion.md) and [sanitized evidence](../testing/evidence/p10/verification-summary.json) record implementation, results and limits. Shared final gates: `npm run check` passes 150 backend tests plus TypeScript/build/manifest; `npm run test:browser` passes 102 scenarios across eight suites; `npm run report:calculations` reports 26 of 26 cases matching. Environment: developer Windows, Node 24.18.0, Microsoft Edge and isolated TEST data. No accountant, client or milestone approval is inferred.

### P10.1 — Financial rules turned into examples

- Status: development rules and hand-derived fixtures ready for review; accountant approval pending. User-authorised scope: all P10.1–P10.5. SRS requirement IDs: BIL-07, BIL-10, MEN-08 and AT-08 development subset.
- Design-system files/sections and affected components/states: no user-facing change; the report and fixtures are review documents. Bill labels will be checked against the design-system bill and payment handoff when P11 builds the screens.
- Prerequisite decisions and evidence: DEC-04/Q31 open, so the rules are labelled AB-CALC-1 development proposals with seven explicit accountant questions. Changes/files: financial cases document, fixture file, calculation report script and generated report.
- Schema/configuration impact: none; the rule-set identifier is carried in every result so a later approved profile can differ without changing earlier figures.
- Verification command/procedure and expected/actual result: shared gates pass. Every expected figure was derived by hand before the engine ran; SRS BIL-10 gives 180.00 taxable, 9.00 tax and 189.00 payable as stated.
- Evidence path/environment: `tests/fixtures/financial-cases.json`, docs/testing/evidence/p10/calculation-report.md. Design verification evidence: no user-facing design change. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: nothing is accountant-approved; real profiles and cases are required before any invoice is issued.
- User review outcome: ready for phase review. Next eligible within authorised phase: P10.2, completed below.

### P10.2 — Exact monetary primitives

- Status: implemented, verified, ready for phase review. User-authorised scope: whole Phase 10. SRS requirement IDs: MEN-04 and BIL-07 arithmetic.
- Design-system files/sections and affected components/states: no user-facing change; amounts are formatted as plain two-decimal INR text for later screens.
- Prerequisite decisions and evidence: none beyond the SRS integer-paise requirement. Changes/files: shared money module.
- Schema/configuration impact: none.
- Verification command/procedure and expected/actual result: shared gates pass. Half-up and half-even ties, largest-remainder sharing with stable ties, cumulative shares, equal shares, text round-trips and the amount ceiling behave as specified; no floating-point value takes part in a money decision.
- Evidence path/environment: `tests/calculation.test.ts`. Design verification evidence: no user-facing design change. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: none identified.
- User review outcome: ready for phase review. Next eligible within authorised phase: P10.3, completed below.

### P10.3 — Line, tax and charge calculations

- Status: implemented and verified with TEST profiles, ready for phase review. User-authorised scope: whole Phase 10. SRS requirement IDs: MEN-04, MEN-07–09, BIL-07, BIL-09, DAT-02 read path.
- Design-system files/sections and affected components/states: no screen; the read-only API returns English labels, plain refusal messages, TEST origin and separate rounding so P11 screens need not recalculate.
- Prerequisite decisions and evidence: P07 accepted snapshots carry price, extras, charges, tax profile and financial basis. Changes/files: calculation engine, billing module, billing contracts, worker/executor/route.
- Schema/configuration impact: none. POST `/api/v1/billing/preview` is read-only.
- Verification command/procedure and expected/actual result: shared gates pass. Every bill case matches to the paisa and reconciles across lines, tax summary and totals; inclusive prices are never taxed again; pending configuration, mixed settings on one order, invalid profiles and over-limit amounts are refused; prices, rates or totals sent by the browser are rejected; four deliberate rule breakages were each detected.
- Evidence path/environment: `tests/calculation.test.ts`, `tests/billing.test.ts`, `tests/billing-api.test.ts`, calculation report. Design verification evidence: no user-facing design change; API labels and refusal text checked. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: rules are TEST proposals; an order whose lines were accepted under different settings needs a P11 review path.
- User review outcome: ready for phase review. Next eligible within authorised phase: P10.4, completed below.

### P10.4 — Discount allocation and approval limits

- Status: implemented, verified, ready for phase review; consumption inside a stored document is P11. User-authorised scope: whole Phase 10. SRS requirement IDs: BIL-08, BIL-09.
- Design-system files/sections and affected components/states: no screen; the authority result gives a plain reason for any approval needed.
- Prerequisite decisions and evidence: Q26/DEC-05 open; operator limits are existing owner settings, and both unset means every discount needs fresh owner approval. Changes/files: discount authority and approval binding in the billing module.
- Schema/configuration impact: none; existing `limits.operatorDiscountPaise` and `limits.operatorDiscountBps` are read.
- Verification command/procedure and expected/actual result: shared gates pass. Allocations add up exactly; discounts above the discountable amount or without a reason are refused; amount and percentage limits are applied exactly at their boundaries; an approval fits only the exact order version, calculation, amount and reason and is used once.
- Evidence path/environment: `tests/billing.test.ts`, `tests/calculation.test.ts`. Design verification evidence: no user-facing design change. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: line-level discounts are not part of AB-CALC-1; approvals are not yet consumed by a draft or invoice.
- User review outcome: ready for phase review. Next eligible within authorised phase: P10.5, completed below.

### P10.5 — Split and adjustment arithmetic

- Status: implemented, verified, ready for phase review. User-authorised scope: whole Phase 10. SRS requirement IDs: BIL-11, BIL-12 and BIL-14 arithmetic; AT-09 development subset.
- Design-system files/sections and affected components/states: no user-facing change.
- Prerequisite decisions and evidence: split and credit allocation hierarchy from the P02 test design. Changes/files: split, credit and equal-share functions; calculation report.
- Schema/configuration impact: none.
- Verification command/procedure and expected/actual result: shared gates pass. Splits place every quantity exactly once and conserve amount, discount, taxable and tax; final rounding is applied per bill; successive credits add up to the original line and over-credit is refused; equal shares differ by at most a paisa; 40-line generated bills reconcile under every price basis, tie rule and rounding.
- Evidence path/environment: `tests/calculation.test.ts`, calculation report (26 of 26 cases). Design verification evidence: no user-facing design change. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: value-based credits, credit documents and posting periods are P13.
- User review outcome: complete Phase 10 development deliverable ready for user phase review; no accountant or client approval claimed. Next eligible subphase: P11.1 after phase review. Stop at the Phase 10 boundary.

### Phase 10 source checkpoint

The local `main` checkpoint titled `feat(p10): add exact money and tax calculation engine` contains the Phase 10 implementation, tests, fixtures, report and these records. No database, credential, raw report or build output is included. No remote push or deployment is part of this checkpoint.

## Phase 10 review — 25 October 2026

The user asked for a review and commit of Phase 10 before Phase 11. A fresh review of `e0fe4b4` found one defect, reproduced by a failing test before its fix: the engine refused tax profiles with no components, which Settings allow for unregistered billing, so such a restaurant could never be billed. Registered billing still requires components. Gates after the fix: 151 backend tests, build/manifest and 26 of 26 calculation cases. [Review record](../testing/p10-review.md). The review checkpoint is `fix(p10): accept component-free tax profiles for unregistered billing`. Next: Phase 11 under the same request.

## Phase 11 — Draft bills, immutable invoices and receipts

The user requested “review and commit this then complete phase 11” after the Phase 10 checkpoint `e0fe4b4`. The Phase 10 review fix is committed separately (`a10a734`). This authorises P11.1–P11.6 only. Shared gates for every subphase below are recorded in the [Phase 11 evidence](../testing/p11-completion.md); the contract is [draft bills, invoices and receipts](../architecture/invoicing.md). DEC-04, DEC-13 and Q30–Q33/Q36 remain open: the series, financial-year rule, wording and particulars are TEST development proposals. Schema 13.

### P11.1 — Draft bill preview

- Status: implemented and verified with TEST configuration, ready for phase review. User-authorised scope: whole Phase 11. SRS requirement IDs: BIL-01, ORD-06, PRN-01.
- Design-system files/sections and affected components/states: RMS handoff §3 Billing and payment (prominent draft label; exact lines, taxes, discounts, charges and rounding), §4 Dialog, Field, Button, Status badge and Data table contracts, §5 focus and accessibility; visual spec money and typography; components document. Bill review dialog: loading, calculated, stale-after-edit, approval-needed, unavailable-issue, error, disconnected and held-request states at 1366/1024/768/683/390 px.
- Prerequisite decisions and evidence: P10 AB-CALC-1 and discount authority. Changes/files: `src/server/invoicing.ts` (preview moved here and extended), `src/server/billing.ts` (only uninvoiced quantities and charges are billable), `src/client/bill-dialog.tsx`, `src/client/pos-screen.tsx`, `src/client/modal.tsx`, styles.
- Schema/configuration impact: none for the preview, which stores nothing. Printed drafts use the widened document kinds of migration 13.
- Verification command/procedure and expected/actual result: shared gates pass. The draft shows only what is not yet invoiced, including a partly invoiced line; printing it twice gives `DRAFT/<order>/1` and `/2`, allocates no number, consumes no approval and leaves the order version unchanged; a stale preview token is refused.
- Evidence path/environment: `tests/invoices.test.ts`, `tests/browser/bills.spec.ts`, screenshots in `docs/testing/evidence/p11/`. Design verification evidence: rendered dialog compared with the handoff billing guidance at all five widths; focus starts at the dialog top; contrast, 44 px targets, overflow and reduced motion checked. Approved design additions/exceptions: none (the wide two-column dialog extends the existing Dialog contract).
- Known limitations/defects/blockers: an order accepted under different tax settings still cannot be billed; wording is Q36.
- User review outcome: ready for phase review. Next eligible within authorised phase: P11.2, completed below.

### P11.2 — Atomic final issue and sequences

- Status: implemented and verified, ready for phase review. User-authorised scope: whole Phase 11. SRS requirement IDs: BIL-02, BIL-03, DAT-01–03.
- Design-system files/sections and affected components/states: handoff §5 (persistent save feedback; an unconfirmed request is held with retry and outcome check); issue confirmation, pending, unconfirmed and success notice states.
- Prerequisite decisions and evidence: Q32 open; development series `TEST`, first number 1, April year start. Changes/files: migration 13 (`invoices`, `invoice_allocations`, widened `kitchen_documents`), migration runner support for rebuild steps, `src/server/invoicing.ts`, `src/server/orders.ts` (linked-work label, invoiced charges), settings contract and Settings › Tax invoice numbering, worker/executor/routes.
- Schema/configuration impact: additive schema 13 with a verified table rebuild; existing documents, jobs and revisions preserved; new optional `invoicing` settings block.
- Verification command/procedure and expected/actual result: shared gates pass. Numbers follow `TEST/2627/000001`; the year changes at 00:00 IST on 1 April; a refused attempt consumes no number; numbers survive a restart; raising the first number moves forward without reuse; two simultaneous issues give one invoice and one 409; a lost response is recovered with the same key; invoices and allocations cannot be updated or deleted; the migration preserves records and rolls back completely on failure.
- Evidence path/environment: `tests/invoices.test.ts`, `tests/invoices-api.test.ts`, `tests/invoice-migration.test.ts`, browser lost-acknowledgement scenario. Design verification evidence: unconfirmed-issue screenshot. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: sequence reconciliation after restore is P18.3; the accountant-approved series is Q32.
- User review outcome: ready for phase review. Next eligible within authorised phase: P11.3, completed below.

### P11.3 — Item-quantity draft splitting

- Status: implemented and verified, ready for phase review. User-authorised scope: whole Phase 11. SRS requirement IDs: BIL-11, BIL-12 (no invoice split by rewriting).
- Design-system files/sections and affected components/states: handoff §3 split by item with quantities and a continuously reconciled remainder; quantity fields, unplaced/too-many/all-placed badges, per-bill previews.
- Prerequisite decisions and evidence: P10 split arithmetic. Changes/files: split plan in preview and issue; bill dialog split controls.
- Schema/configuration impact: allocations per invoice line in `invoice_allocations`.
- Verification command/procedure and expected/actual result: shared gates pass. A plan that leaves quantity unplaced is refused before anything is stored; a valid split issues one numbered invoice per bill in one transaction; payables equal the previewed split bills and add up to the whole bill; each quantity is allocated exactly once; each invoice shows "Bill n of m".
- Evidence path/environment: `tests/invoices.test.ts`, browser split scenario. Design verification evidence: split screenshot. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: equal monetary shares are payment allocations in P12.4.
- User review outcome: ready for phase review. Next eligible within authorised phase: P11.4, completed below.

### P11.4 — Customer document particulars

- Status: implemented and verified with development rules, ready for phase review. User-authorised scope: whole Phase 11. SRS requirement IDs: BIL-06.
- Design-system files/sections and affected components/states: Field contract (visible label, hint, linked error); invoice type select with the business option disabled and explained when billing is not registered.
- Prerequisite decisions and evidence: Q33/DEC-04 open. Changes/files: particulars contract, issue validation, receipt rendering.
- Schema/configuration impact: particulars kept in the invoice snapshot.
- Verification command/procedure and expected/actual result: shared gates pass. Missing or malformed business particulars are refused; business invoices are refused under unregistered billing; anonymous standard invoices still work.
- Evidence path/environment: `tests/invoices.test.ts`, browser duplicate scenario (business invoice). Design verification evidence: bill dialog states. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: the registration number is format-checked only; required particulars and their retention are Q33/DEC-11.
- User review outcome: ready for phase review. Next eligible within authorised phase: P11.5, completed below.

### P11.5 — Final and duplicate receipt output

- Status: implemented and verified with the TEST simulator, ready for phase review. User-authorised scope: whole Phase 11. SRS requirement IDs: BIL-04, BIL-05, PRN-01, PRN-05.
- Design-system files/sections and affected components/states: handoff §6 printing style (English, black on white, aligned amounts, prominent DRAFT BILL and DUPLICATE, INR) and §3 Bills and reports; Bills data table, invoice detail dialog, duplicate preview and reasoned confirmation.
- Prerequisite decisions and evidence: P08 durable print queue; DEC-02/13 open. Changes/files: `src/server/printing.ts` bill rendering, `src/client/bills-screen.tsx`, workspace navigation.
- Schema/configuration impact: bill documents share `kitchen_documents` and `print_jobs`; counter route and bill copies come from settings.
- Verification command/procedure and expected/actual result: shared gates pass. Receipts carry identity, registration, number, date, destination, lines, discount, tax breakup, rounding, total and amount due; a duplicate after a settings change still shows the original identity and number, is marked DUPLICATE, needs a reason and creates no sale; an invoice is issued even when printing is skipped or the route is unconfigured; kitchen staff cannot list, read or reprint invoices and the kitchen queue never shows bills.
- Evidence path/environment: `tests/invoices.test.ts`, `tests/invoices-api.test.ts`, browser Bills scenarios. Design verification evidence: Bills list and invoice detail screenshots at all five widths; loading, error, empty-filter and disconnected states. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: actual printer output, encoding and wording are DEC-02/13 and Q36.
- User review outcome: ready for phase review. Next eligible within authorised phase: P11.6, completed below.

### P11.6 — Invoices linked to orders and later additions

- Status: implemented and verified, ready for phase review. User-authorised scope: whole Phase 11. SRS requirement IDs: ORD-06, ORD-09, ORD-10; AT-11 invoice subset.
- Design-system files/sections and affected components/states: POS order summary shows invoiced quantities and an "every item invoiced" state; the bill review lists invoices already issued for the order.
- Prerequisite decisions and evidence: P07 linked-work contract. Changes/files: linked-work update inside the issue transaction, session facts from invoiced charges, refusal of a charge with nothing left to bill.
- Schema/configuration impact: none beyond schema 13.
- Verification command/procedure and expected/actual result: shared gates pass. Items added after an invoice are billed on a new invoice and the first is unchanged; order charges are billed once and a later charge goes on the next invoice; invoiced quantities cannot be cancelled; an invoiced dine-in table shows the unpaid balance and cannot be released.
- Evidence path/environment: `tests/invoices.test.ts`. Design verification evidence: POS states in the browser scenarios. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: payment and prepaid scenarios are P12; corrections are P13.
- User review outcome: complete Phase 11 development deliverable ready for user phase review; no accountant or client approval claimed. Next eligible subphase: P12.1 after phase review. Stop at the Phase 11 boundary.

### Phase 11 finishing record — 22 December 2026

The user asked for Phase 11 to be finished and committed. The evidence report and screenshots cited above had not been written; they now exist. All gates were run again. Two problems were fixed: an unconfirmed invoice issue now brings its explanation and retry into view, and the 390 px bill scenario no longer races the app’s own switch to the order summary. No contract, schema or calculation change. Details are in the [Phase 11 evidence](../testing/p11-completion.md).

### Phase 11 source checkpoint

The local `main` checkpoint titled `feat(p11): add draft bills, immutable invoices and receipts` contains the Phase 11 implementation, tests, evidence and these records. No database, credential, backup or build output is included. No remote push or deployment is part of this checkpoint.

## Phase 12 — Payments and settlement

The user requested “yes push it to github then complete the next phase” on 22 December 2026. The push of `eac4d28` was checked against the remote. The phase request authorises P12.1–P12.6 only. Shared gates for every subphase are recorded in the [Phase 12 evidence](../testing/p12-completion.md); the contract is [payments and settlement](../architecture/payments.md). DEC-02, DEC-04, DEC-05 and Q11/Q34–Q36 remain open. Schema 14.

### P12.1 — Payment and allocation model

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 12. SRS requirement IDs: PAY-01, PAY-05, DAT-02.
- Design-system files/sections and affected components/states: RMS handoff §3 Billing and payment (24–30 px amount due, method choice, rows with method, amount and status), §4 Dialog, Field and Status badge, §5 save feedback and accessibility; visual spec money and typography.
- Prerequisite decisions and evidence: DEC-06 decided; P11 invoices. Changes/files: `src/shared/payment-contracts.ts`, `src/server/payments.ts`, migration 14, executor/worker/routes, `src/server/invoicing.ts` (settlement state and filter), `src/client/payment-dialog.tsx`, `src/client/payment-request.ts`.
- Schema/configuration impact: additive schema 14; earlier records unchanged; rolls back completely on failure.
- Verification command/procedure and expected/actual result: Shared gates pass. Two simultaneous settlements give one payment and one conflict; a repeat posts nothing; an interruption leaves nothing behind; the database itself refuses an amount above the invoice.
- Evidence path/environment: `tests/payments.test.ts`, `tests/payments-api.test.ts`, `tests/payment-migration.test.ts`, `tests/browser/payments.spec.ts` (lost response, second device). Approved design additions/exceptions: none.
- Known limitations/defects/blockers: an order holds at most 200 payment records.
- User review outcome: ready for phase review. Next eligible within authorised phase: P12.2, completed below.

### P12.2 — Cash tender and change

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 12. SRS requirement IDs: PAY-02.
- Design-system files/sections and affected components/states: handoff §3 cash tender and change; states: short tender, exact, change due, confirmed.
- Prerequisite decisions and evidence: DEC-06 decided; P11 invoices. Changes/files: cash operation, cash form, simulated drawer.
- Schema/configuration impact: optional `printing.cashDrawer` setting.
- Verification command/procedure and expected/actual result: Shared gates pass. INR 230.50 paid with INR 500 collects 230.50 and shows 269.50 change; short tender is refused; the drawer opens once per payment; a drawer-only opening needs a reason and fresh owner approval.
- Evidence path/environment: `tests/payments.test.ts`, `tests/browser/payments.spec.ts`, cash screenshots at five widths. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no drawer hardware is selected or tested (DEC-02); float and cash movements are P14.
- User review outcome: ready for phase review. Next eligible within authorised phase: P12.3, completed below.

### P12.3 — Pending and confirmed manual UPI

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 12. SRS requirement IDs: PAY-03, PAY-04.
- Design-system files/sections and affected components/states: handoff §3 explicit UPI verification; “Awaiting verification” never uses the success style.
- Prerequisite decisions and evidence: DEC-06 decided; P11 invoices. Changes/files: upi, confirm and reject operations; verification form; Payments to check.
- Schema/configuration impact: optional `limits.upiVerifier`; unset means owner only.
- Verification command/procedure and expected/actual result: Shared gates pass. Pending UPI leaves the balance and collections unchanged; verification stores who, when and where; a reused reference is shown and needs a reason and fresh owner approval.
- Evidence path/environment: `tests/payments.test.ts`, `tests/browser/payments.spec.ts`, pending and verification screenshots. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: who may verify is Q11/Q34; the RMS has no bank connection.
- User review outcome: ready for phase review. Next eligible within authorised phase: P12.4, completed below.

### P12.4 — Split payments and equal shares

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 12. SRS requirement IDs: PAY-01, PAY-05, BIL-12.
- Design-system files/sections and affected components/states: handoff §3 split payment rows and remaining balance.
- Prerequisite decisions and evidence: DEC-06 decided; P11 invoices. Changes/files: equal-share helper in the payment form using the P10 share arithmetic.
- Schema/configuration impact: none.
- Verification command/procedure and expected/actual result: Shared gates pass. INR 430.50 for four people in cash and UPI settles exactly as 107.63, 107.63, 107.62 and 107.62; split invoices settle separately and an underpaid one is never shown as paid.
- Evidence path/environment: `tests/payments.test.ts`, `tests/browser/payments.spec.ts`, shares screenshot. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no card-terminal records, because DEC-06 did not select them.
- User review outcome: ready for phase review. Next eligible within authorised phase: P12.5, completed below.

### P12.5 — Payment correction and finance links

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 12. SRS requirement IDs: PAY-06, ORD-06, ORD-09, ORD-10, TBL-05.
- Design-system files/sections and affected components/states: handoff §4 reasoned confirmation and approval; order completion list.
- Prerequisite decisions and evidence: DEC-06 decided; P11 invoices. Changes/files: reverse operation, order/table links, completion readiness.
- Schema/configuration impact: none beyond schema 14.
- Verification command/procedure and expected/actual result: Shared gates pass. A correction needs fresh approval and keeps the original, reversal and replacement linked; a prepaid takeaway keeps its kitchen work; a paid dine-in table stays occupied until clearance; a later addition gets a new invoice.
- Evidence path/environment: `tests/payments.test.ts`, `tests/browser/payments.spec.ts`, correction screenshot. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: the order completion action needs kitchen fulfilment (P15); returning money is P13.
- User review outcome: ready for phase review. Next eligible within authorised phase: P12.6, completed below.

### P12.6 — Payment exceptions

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 12. SRS requirement IDs: PAY-03, PAY-08 (development part), PAY-09 (record part).
- Design-system files/sections and affected components/states: Bills section chips, list, empty, error and disconnected states.
- Prerequisite decisions and evidence: DEC-06 decided; P11 invoices. Changes/files: exception operations and `src/client/payment-review.tsx`.
- Schema/configuration impact: none beyond schema 14.
- Verification command/procedure and expected/actual result: Shared gates pass. Statement differences keep their history and never change a payment; a reused reference closes only when its payment is decided; unresolved cases stay listed.
- Evidence path/environment: `tests/payments.test.ts`, `tests/browser/payments.spec.ts`, exception screenshots. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: the close report itself is P14; no automatic bank reconciliation is claimed.
- User review outcome: ready for phase review. Complete Phase 12 development deliverable ready for user phase review; no client or accountant approval claimed. Next eligible subphase: P13.1 after phase review. Stop at the Phase 12 boundary.

### Phase 12 source checkpoint

The local `main` checkpoint titled `feat(p12): add payments and settlement` contains the Phase 12 implementation, tests, evidence and these records. No database, credential, backup or build output is included. Pushing it needs a separate request.

## Phase 13 — Cancellations, credit notes and refunds

The user again requested “yes push it to github then complete the next phase” on 22 December 2026. The push of `6330a6d` was checked against the remote. The phase request authorises P13.1–P13.5 only. Shared gates for every subphase are recorded in the [Phase 13 evidence](../testing/p13-completion.md); the contract is [cancellations, credit notes and refunds](../architecture/corrections.md). DEC-02, DEC-04, DEC-05, DEC-07 and Q11/Q26/Q32/Q34–Q36 remain open. Schema 15.

### P13.1 — Separate cancellation action types

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 13. SRS requirement IDs: ORD-07, ORD-08, ORD-10.
- Design-system files/sections and affected components/states: RMS handoff §4 reasoned confirmation and approval; numbered list of what cancelling needs; blocked and ready states.
- Prerequisite decisions and evidence: P12 records; DEC-04/05 are open, so this is a pre-opening development proposal. Changes/files: `src/server/orders.ts`, `src/shared/order-contracts.ts`, `src/client/pos-screen.tsx`.
- Schema/configuration impact: none beyond schema 15.
- Verification command/procedure and expected/actual result: Shared gates pass. A sent, billed and paid order cannot be cancelled until the invoice is credited, the kitchen amendment is recorded and the refund is completed; every original record stays.
- Evidence path/environment: `tests/corrections.test.ts` (AT-12), `tests/browser/corrections.spec.ts`, cancellation screenshots. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: an order from an earlier business day needs P14 before it can be amended or cancelled.
- User review outcome: ready for phase review. Next eligible within authorised phase: P13.2, completed below.

### P13.2 — Credit documents

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 13. SRS requirement IDs: BIL-04, BIL-13, BIL-14.
- Design-system files/sections and affected components/states: handoff §3 billing and §4 Dialog, Field, Status badge; preview, issued, held and refused states.
- Prerequisite decisions and evidence: P12 records; DEC-04/05 are open, so this is a pre-opening development proposal. Changes/files: `src/server/corrections.ts`, `src/server/ledger.ts`, `src/server/calculation.ts`, `src/server/printing.ts`, `src/shared/correction-contracts.ts`, `src/client/correction-dialog.tsx`, Settings field.
- Schema/configuration impact: additive schema 15; optional `invoicing.creditPrefix`; earlier records unchanged.
- Verification command/procedure and expected/actual result: Shared gates pass. Three devices crediting the same items at once give one credit note and two conflicts; credits stop at the remaining quantity and value; the message says that no money was returned.
- Evidence path/environment: `tests/corrections.test.ts`, `tests/corrections-api.test.ts`, `tests/correction-migration.test.ts`, credit screenshots at five widths. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: process, numbering and wording are not accountant-approved; a credit note issued without printing cannot be printed later.
- User review outcome: ready for phase review. Next eligible within authorised phase: P13.3, completed below.

### P13.3 — Refund request and approval

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 13. SRS requirement IDs: PAY-07.
- Design-system files/sections and affected components/states: handoff §4 approval; request, waiting, approved and withdrawn states.
- Prerequisite decisions and evidence: P12 records; DEC-04/05 are open, so this is a pre-opening development proposal. Changes/files: refund operations and forms.
- Schema/configuration impact: `refunds` and `refund_events` in schema 15.
- Verification command/procedure and expected/actual result: Shared gates pass. Missing, reused or changed approvals are refused; requests together cannot exceed the payment, in the service and in the database.
- Evidence path/environment: `tests/refunds.test.ts`, `tests/browser/corrections.spec.ts`. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: only the owner can approve (DEC-05).
- User review outcome: ready for phase review. Next eligible within authorised phase: P13.4, completed below.

### P13.4 — Execution evidence and retries

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 13. SRS requirement IDs: PAY-07, PAY-09.
- Design-system files/sections and affected components/states: handoff §3 explicit verification; a sent or failed refund never uses the success style.
- Prerequisite decisions and evidence: P12 records; DEC-04/05 are open, so this is a pre-opening development proposal. Changes/files: start, complete, fail and withdraw operations; Refunds to finish list.
- Schema/configuration impact: none beyond schema 15.
- Verification command/procedure and expected/actual result: Shared gates pass. Failure, retry and completion give one completed refund and nothing left owing; a reference already in use is refused; a lost response is found again without a second record.
- Evidence path/environment: `tests/refunds.test.ts`, `tests/browser/corrections.spec.ts`, failed-refund and list screenshots. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: the RMS cannot see the bank or the drawer; confirmation is manual.
- User review outcome: ready for phase review. Next eligible within authorised phase: P13.5, completed below.

### P13.5 — Full correction journeys

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 13. SRS requirement IDs: ORD-06, ORD-10, PAY-06, PAY-08, PAY-09.
- Design-system files/sections and affected components/states: Bills list, filters, Payments to check and day totals; empty, error and disconnected states.
- Prerequisite decisions and evidence: P12 records; DEC-04/05 are open, so this is a pre-opening development proposal. Changes/files: `src/client/bills-screen.tsx`, `src/client/payment-review.tsx`, `src/server/payments.ts`, `src/server/invoicing.ts`.
- Schema/configuration impact: none beyond schema 15.
- Verification command/procedure and expected/actual result: Shared gates pass. AT-12 passes with separate kitchen, credit, payment and refund histories; a prepared cancellation keeps its loss reason; corrections after the day closed count on the day they are made.
- Evidence path/environment: `tests/corrections.test.ts`, `tests/refunds.test.ts`, `tests/browser/corrections.spec.ts`. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: float, expected cash and day close are P14.
- User review outcome: ready for phase review. Complete Phase 13 development deliverable ready for user phase review; no client or accountant approval claimed. Next eligible subphase: P14.1 after phase review. Stop at the Phase 13 boundary.

### Phase 13 source checkpoint

The local `main` checkpoint titled `feat(p13): add cancellations, credit notes and refunds` contains the Phase 13 implementation, tests, evidence and these records. No database, credential, backup or build output is included. Pushing it needs a separate request.

## Phase 14 — Cash control and business-day close

The user requested “push to github and start tge nex5t phase” on 22 December 2026. The push of `8e12bf1` was checked against the remote. The phase request authorises P14.1–P14.5 only. Shared gates for every subphase are recorded in the [Phase 14 evidence](../testing/p14-completion.md); the contract is [cash control and business-day close](../architecture/business-day-close.md). DEC-02, DEC-04, DEC-05, DEC-07 and Q11/Q13/Q26/Q28/Q32/Q34–Q36 remain open. Schema 16.

### P14.1 — Cash paid-in and paid-out

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 14. SRS requirement IDs: DAY-03.
- Design-system files/sections and affected components/states: RMS handoff §4 fields, reasoned approval and held request; drawer panel on Overview.
- Prerequisite decisions and evidence: P13 records; DEC-07 is open, so this is a pre-opening development proposal. Changes/files: `src/server/day-close.ts`, `src/shared/day-close-contracts.ts`, `src/client/day-close.tsx`, Settings fields.
- Schema/configuration impact: additive schema 16 (`cash_movements`); optional `day.cashMovementApprovalPaise`; earlier records unchanged.
- Verification command/procedure and expected/actual result: Shared gates pass. Movements change the drawer and never sales or payments; a repeated request records one entry; a mistake is cancelled by one linked entry.
- Evidence path/environment: `tests/day-close-cash.test.ts`, `tests/browser/day-close.spec.ts`, cash screenshots at five widths. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: purposes and limit are proposals (Q13).
- User review outcome: ready for phase review. Next eligible within authorised phase: P14.2, completed below.

### P14.2 — Expected cash and counted variance

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 14. SRS requirement IDs: DAY-04, PAY-02, PAY-07.
- Design-system files/sections and affected components/states: amounts in the document style; difference written as short, over or exact.
- Prerequisite decisions and evidence: P13 records; DEC-07 is open, so this is a pre-opening development proposal. Changes/files: drawer calculation, close dialog.
- Schema/configuration impact: `day.varianceLimitPaise` now takes effect.
- Verification command/procedure and expected/actual result: Shared gates pass. F12 and the M2 scenario match hand figures exactly; change, unverified UPI and failed refunds are left out; a day past midnight stays one day.
- Evidence path/environment: `tests/day-close-cash.test.ts`, `tests/day-close.test.ts`, close-review screenshots. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: one total count; no count by note, person or shift.
- User review outcome: ready for phase review. Next eligible within authorised phase: P14.3, completed below.

### P14.3 — Close preflight and exceptions

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 14. SRS requirement IDs: DAY-05, PAY-09, TBL-05, ORD-06, ORD-10.
- Design-system files/sections and affected components/states: list of open work with status badges; blocked, approval and carried states.
- Prerequisite decisions and evidence: P13 records; DEC-07 is open, so this is a pre-opening development proposal. Changes/files: `src/server/day-scope.ts`, `src/server/day-close.ts`, orders, tables, kitchen and payments day checks.
- Schema/configuration impact: `business_day_close_items`; `day.carryForward` now takes effect.
- Verification command/procedure and expected/actual result: Shared gates pass. An operator cannot pass open work; the approval fits only that exact close; carried work stays visible with its first date and can be finished the next day.
- Evidence path/environment: `tests/day-close-carry.test.ts`, open-work and next-day screenshots. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: food handover is a notice only until P15; carry-forward policy is pending (Q28).
- User review outcome: ready for phase review. Next eligible within authorised phase: P14.4, completed below.

### P14.4 — Close snapshot and backup

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 14. SRS requirement IDs: DAY-06, BKP-01, DAT-01, DAT-02, DAT-04.
- Design-system files/sections and affected components/states: success only after the saved reply; failed backup as a danger notice with an action.
- Prerequisite decisions and evidence: P13 records; DEC-07 is open, so this is a pre-opening development proposal. Changes/files: close operation, backup coverage, close records, `day.changed` message.
- Schema/configuration impact: `business_day_closes`; a day ends only through a recorded close; optional `limits.businessDayCloser`.
- Verification command/procedure and expected/actual result: Shared gates pass. Three devices at once give one close; a retry after a restart returns it; a failed backup keeps the close and warns until a later copy contains it.
- Evidence path/environment: `tests/day-close.test.ts`, `tests/day-close-backup.test.ts`, `tests/day-close-api.test.ts`, `tests/day-close-migration.test.ts`, failed-backup screenshots. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: the copy stays on this computer until DEC-08 is decided.
- User review outcome: ready for phase review. Next eligible within authorised phase: P14.5, completed below.

### P14.5 — Demonstrate and review M2

- Status: implemented and verified with TEST data, ready for phase review. User-authorised scope: whole Phase 14. SRS requirement IDs: OBJ-03, PAY-08, DAY-01, DAY-02.
- Design-system files/sections and affected components/states: no new component.
- Prerequisite decisions and evidence: P13 records; DEC-07 is open, so this is a pre-opening development proposal. Changes/files: `tests/m2-scenario.test.ts`, [M2 review record](../testing/m2-review.md).
- Schema/configuration impact: none beyond schema 16.
- Verification command/procedure and expected/actual result: Shared gates pass. One full day matches figures worked out by hand; net sales equal money held plus money owed; AT-08–14 results are listed with what is missing.
- Evidence path/environment: `tests/m2-scenario.test.ts`, M2 review record. Approved design additions/exceptions: none.
- Known limitations/defects/blockers: no accountant or client has reviewed the outputs.
- User review outcome: ready for phase review. Complete Phase 14 development deliverable ready for user phase review; M2 is not accepted. Next eligible subphase: P15.1 after phase review. Stop at the Phase 14 boundary.

### Phase 14 source checkpoint

The local `main` checkpoint titled `feat(p14): add cash control and business-day close` contains the Phase 14 implementation, tests, evidence and these records. No database, credential, backup or build output is included. Pushing it needs a separate request.
