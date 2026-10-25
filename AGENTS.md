# Al Bayt RMS — phased development instructions and delivery plan

Plan version: 1.2 · Prepared: 16 September 2026 · Updated: 17 September 2026 — pre-opening development with deferred client configuration.

This file is the working plan for humans and coding agents in this repository. It covers the entire baseline from discovery to support. It is **not permission to execute the whole plan in one session**.

## 1. Read this before doing any work

### 1.1 Working agreement: small, reviewable steps

1. Follow the user's latest requested scope. A request to plan is documentation work only; it does not authorise implementation.
2. By default, work on **one subphase at a time**, in the dependency order below. If the user explicitly requests a whole phase or a named set of subphases, work within that scope and stop at its boundary.
3. Before editing application code, identify the phase/subphase, relevant SRS IDs, prerequisites, expected files, test approach and intended deliverable in a short update.
4. Read the existing implementation first. Reuse or correct it where appropriate; do not recreate the project or introduce a different framework without a documented reason and the user's direction.
5. Complete the selected subphase, verify it and present a concrete result for review. Do not start the next implementation subphase automatically.
6. A generic “continue” means continue the active incomplete subphase, or take the next eligible subphase if the previous one has been reviewed. It never means “finish the entire RMS.”
7. Resolve technical details within the agreed subphase without repeatedly requesting permission. Ask only for missing business decisions or scope choices that materially affect the work. Do not invent client/accountant approvals.
8. If a decision blocks an affected task, state the exact DEC ID, consequence and remaining independent work. Record the blocker; do not silently choose a production policy.
9. Do not mark phases done because files, screens or database tables exist. Completion requires the stated acceptance evidence and review.
10. Do not delegate to subagents unless the user explicitly requests delegation or parallel agent work for that task. The phase list is not a delegation instruction.
11. Do not delete the existing scaffold, reset databases, rewrite applied migrations, alter the sibling website, deploy, or perform client cutover merely because this plan mentions those activities.
12. Update progress and traceability after each subphase. Explain what changed, what was verified, what remains unresolved and the next eligible step. Keep implementation details out of restaurant-facing product copy.
13. Follow the specifications in `design-system/` throughout **every phase and subphase**, including optional modules, fixes, releases and maintenance. Apply the design requirements and verification gate in Section 1.4; they are not limited to the dedicated design phase.
14. Read [recorded user decisions](docs/planning/decisions.md) before asking questions. The user authorised keeping the stack, applying design-system corrections incrementally, local Git and baseline cash/manual UPI. Ask only for new material decisions, grouped into one numbered list for a single chat answer; do not repeat settled questions. Unknown answers stay open at the relevant gate.
15. The restaurant has not opened. Follow the explicit pre-opening exception in Section 1.5: record unanswered business questions for later client review and proceed with configurable development assumptions instead of repeatedly blocking on unavailable answers.

### 1.2 Sources and authority

- Requirements authority: [AB-RMS-SRS-002 v2.0 source](docs/requirements/source/Al%20Bayt%20RMS%20SRS.md).
- Client review copies: [SRS HTML](docs/requirements/Al%20Bayt%20RMS%20Software%20Requirements%20Specification%20v2.0.html) and [SRS PDF](docs/requirements/Al%20Bayt%20RMS%20Software%20Requirements%20Specification%20v2.0.pdf).
- Existing development commands: [README](README.md); technical notes: [development guide](docs/development.md).
- Design authority: [design-system package](design-system/README.md), especially its RMS handoff, visual specification, component rules and tokens. Follow Section 1.4 for how these sources apply together with the SRS.
- This file governs the staged working process. It does not override the user's directions or replace approved business requirements.
- If this plan and the SRS disagree, identify the conflict before implementing the affected behaviour. Update the plan through a recorded decision; do not silently reinterpret the SRS.
- The SRS is a proposed client-review baseline. No signature, hardware choice, price, delivery date, support agreement or tax approval is implied here.
- Existing framework/runtime choices are candidates to review in P02/P03, not irrevocable client decisions. Verify current official technical documentation when implementing integrations or changing dependency/runtime versions.

### 1.3 Preserve the existing graphify instruction

`graphify` (`~/.Codex/skills/graphify/SKILL.md`) converts inputs into a knowledge graph. Trigger: `/graphify`. When explicitly invoked, load the graphify skill before other task work using the available skill-loading mechanism. If a dedicated Skill tool is available, invoke it with `skill: "graphify"`; otherwise resolve and read the installed graphify `SKILL.md`. Do not run graphify merely because this file mentions it.

### 1.4 Mandatory design-system compliance — all phases

**The `design-system/` folder is the source of truth for visual and interaction design throughout P00–P23 and O01–O09.** Its rules apply to discovery, architecture, wireframes, implementation, tests, print/export presentation, acceptance, later bug fixes and maintenance. A phase does not need to repeat this instruction for it to apply.

Before starting each subphase, check which design specifications it affects. Before designing or changing a user-facing surface, read the current versions of:

1. [Package README](design-system/README.md) for scope, evidence labels and integration instructions.
2. [RMS UI handoff](design-system/docs/rms-ui-handoff.md) for operational layouts, screen states, responsive behaviour and accessibility.
3. [Visual specification](design-system/docs/visual-spec.md) for brand identity, typography, spacing, imagery and motion.
4. [Components and interactions](design-system/docs/components-and-interactions.md) for component states, behaviour and reuse boundaries.
5. [Audit and differences](design-system/docs/audit-and-differences.md) for required adaptations and known source issues that must not be copied into RMS.
6. Relevant files in `design-system/tokens/`, plus [visual reference](design-system/visual-reference.html) and relevant `design-system/qa/` examples for visual comparison. Read `design-system/assets/PROVENANCE.md` when using supplied assets.

Apply these rules:

- Preserve the documented brand palette and semantic RMS mappings, typography, spacing, density, corner radii, layout dimensions, responsive breakpoints, component states, focus styles and motion rules. Do not substitute a new visual theme because it is quicker or matches the existing scaffold.
- Reuse `tokens/brand.css`, `tokens/rms.css`, `tokens/tailwind-theme.css` and `tokens/tokens.json` as applicable to the agreed stack. Use the documented `.ab-rms` scope and bundled font/asset integration. Avoid ad hoc duplicate token values or unrelated component-library defaults that drift from the specifications.
- Follow the RMS-specific adaptations rather than copying website limitations: readable semantic colours, operational touch targets, English controls, persistent save/connectivity feedback, accessible interactions and independent kitchen/billing/payment actions.
- Preserve the package's evidence labels. “Extracted” describes website evidence; “Proposed RMS” is the project's design baseline for implementation/review under this instruction, **not proof of client approval**. Reconstructed/sample screens do not authorise mock transactions or override the SRS.
- The SRS remains authoritative for business rules, financial correctness, security, English printing and hardware constraints. Use the design system for presentation and interaction. If the sources conflict, identify the exact files/rules and resolve the affected decision with the user before deviating; do not silently choose one or alter the specs to justify an implementation.
- Treat `design-system/reference/webapp/` as reference snapshots, not application source to edit or a reason to adopt the website's framework, transient cart state, floating-point money logic or misleading WhatsApp completion behaviour. Do not refresh extraction or rewrite tokens/specifications unless that change is within the user's requested scope.
- If a required pattern is missing, first extend existing tokens and component conventions in a reviewable proposal. Record the addition or exception and obtain design direction before introducing a materially different pattern. Routine choices already specified by the design system do not need repeated approval.
- Apply relevant identity/layout rules to receipts, PDFs, training screens and operator-facing setup/recovery surfaces while respecting tested printer capabilities and SRS document requirements. Do not force web typography/colour onto hardware that cannot reproduce it.

**Verification gate for every subphase:** record the design files/sections used and the affected components/states. For visual changes, compare the rendered result with the relevant reference at the specified desktop/tablet/mobile or KDS sizes, including the 1366×768 POS target where applicable. Check focus, contrast, touch targets, overflow, reduced motion and loading/empty/error/disabled/pending/disconnected states relevant to the change. Save appropriate screenshot/manual-check evidence; passing TypeScript or a build alone is not visual verification. Existing design-system QA images are references, not evidence that the current app passes.

For a backend-only or documentation slice, record the design impact explicitly; “No user-facing design change” is valid with a short reason. Check any API-provided labels, states, errors or data contracts that affect the specified UI. Do not invent unnecessary screenshots for nonvisual changes. Unresolved design deviations prevent acceptance of the affected subphase unless the user explicitly approves and records the exception.

### 1.5 Pre-opening exception — current user direction takes precedence

On 17 September 2026 the user confirmed the restaurant is not yet open and directed development to proceed with flexible, adjustable implementations, collecting client answers near the end of the project. This is an explicit change to the development gating assumptions in this plan and SRS Section 19; it is not an assertion that the SRS has been signed or that proposed defaults are client-approved.

- Capture all unanswered and newly discovered business questions in [client-questionnaire.md](docs/planning/client-questionnaire.md), linked to DEC/SRS IDs. Do not keep asking the user for information they have said is unavailable. Consolidate review during final client configuration/handover preparation, before go-live.
- Use [preopening-workflows.md](docs/planning/preopening-workflows.md) as the P01.1 development model. Clearly label assumptions, synthetic examples and pending client validation; do not claim to have observed actual restaurant service.
- **This section overrides earlier/later instructions that require client decisions, commercial signatures, M0 approval or actual hardware before generic development can begin.** For P01–P20 development, these become tracked final-configuration/acceptance obligations. A development milestone may be evidenced against synthetic settings/simulators while client acceptance remains pending. Technical dependencies between features and tests still apply; this is not permission to skip phases or execute all phases in one turn.
- Implement configurable policy/data and adapter boundaries: editable tables/capacities, permission/approval limits, menu/charges, validated tax profiles, payment timing, day/clearance settings, print routing and backup destinations within baseline scope. Keep current approved methods cash/manual UPI and optional modules excluded.
- Maintain an assumption-to-question/configuration link per affected slice. Prefer typed validated settings, effective-dated financial rules, immutable snapshots and safe migrations over hardcoded client values or a speculative generic plugin framework. Test representative alternate settings and historical compatibility.
- Generic tax/invoice/backup/printer logic may be implemented now using labelled test profiles and simulated equipment. Unknown production profiles must stay visibly unconfigured and require explicit setup validation; no test tax, registration, invoice series, printer success or backup claim may silently become live configuration.
- SRS integrity, security and offline-operation requirements remain mandatory: exact arithmetic, durable acknowledgements, approval/audit records, immutable invoices, verified payments, controlled reprints and actual recovery evidence cannot be turned off to accommodate uncertainty.
- Live Sanity credentials, sibling-repository writes, real messages, hardware purchasing, deployment and go-live still require their actual authorisation/context. Use fixtures/adapters while unavailable; do not invent successful integration/hardware evidence.
- Client-specific tax/accountant rules, real equipment/network compatibility, recovery destination/drill, staff permissions/training and opening configuration must be confirmed and tested **before production activation**. End-of-project collection means before live trading, not after it. The original client approval and go-live records remain unsigned until truly approved.
- All design-system requirements continue across every phase. Flexibility does not authorise visual drift or optional business scope.

## 2. Current state and progress rules

### 2.1 Starting inventory — existing, not accepted as a milestone

The earlier setup created React/TypeScript/Tailwind/Vite, an Express health API, Socket.IO health updates, SQLite foundation tables/migrations, a labelled development seed, build scripts, six database/API tests and documentation. Previous verification reported passing tests, TypeScript checks, build and HTTP/socket startup smoke checks.

Those facts are **previous-run evidence**, not fresh verification or completed SRS acceptance. There is no completed staff authentication, POS order flow, KOT/KDS, billing, payments, print integration, reports, operational backup/restore, Sanity integration or client installer. M0 through M6 remain unaccepted. No production operation is authorised. Do not roll back the scaffold automatically; inspect it in P00 and decide what to retain.

### 2.2 Status vocabulary

| Status | Meaning |
| --- | --- |
| Not started | No work undertaken under this staged plan |
| Existing — needs review | Earlier scaffold is relevant, but this phase has not been accepted |
| In progress | Selected subphase is currently being worked on |
| Blocked | A named dependency or decision prevents the affected work |
| Ready for review | Deliverable and checks are complete; user review is pending |
| Accepted | Review is recorded and exit criteria are satisfied |
| Deferred / not selected | Optional scope is excluded until explicitly selected |

Never equate “implemented,” “tested,” “reviewed,” and “accepted on client hardware.” Track them separately. An automated pass cannot replace a client/accountant/hardware sign-off.

### 2.3 Subphase completion record

Use this template in `docs/planning/progress.md` once P00.3 creates it. Paths described as future deliverables below are planned files, not a claim that they already exist.

```text
Subphase:
Status:
User-authorised scope:
SRS requirement IDs:
Design-system files/sections and affected components/states:
Prerequisite decisions and evidence:
Changes / files:
Schema/configuration impact:
Verification command or manual procedure:
Expected result / actual result:
Evidence path and environment:
Design verification evidence, or reason no user-facing design change applies:
Approved design additions/exceptions (if any):
Known limitations / defects / blockers:
User review outcome:
Next eligible subphase:
```

### 2.4 Definition of done for every implementation slice

- Server rules, UI behaviour and persistence agree; a browser-only restriction is insufficient.
- Relevant success, rejection, permission, retry and failure cases pass. Test depth follows business risk.
- Existing records survive restart and the applicable migration path.
- Secrets and personal data do not leak into logs, fixtures, bundles or evidence.
- Empty, loading, invalid, disconnected and recovery states are understandable in English.
- Relevant `design-system/` specifications are followed and Section 1.4 verification is recorded; unapproved visual/interaction drift is not complete work.
- Schema changes are additive/versioned with compatibility and recovery notes; no silent database reset.
- Current subphase documentation, requirement mapping and known limitations are accurate.
- Applicable user review is recorded before progressing beyond the authorised boundary.

## 3. Non-negotiable design constraints

1. Single restaurant; independent installation on the client's laptop. No dependency on the developer's laptop after handover.
2. Core operations work without internet while the local server/LAN/peripherals remain available. This does **not** mean browsers can accept authoritative writes while disconnected from the server.
3. One server process owns the SQLite database; never place a live database in a network share or cloud-sync folder.
4. Public website and Sanity studio remain separate from RMS transactions. No public port forwarding to the laptop.
5. Localhost HTTP is allowed; staff LAN use requires HTTPS/device trust and private-network isolation.
6. Unique staff accounts; server-side roles; fresh approval for restricted actions; no shared default admin credential or developer backdoor.
7. Exact money arithmetic, immutable issued documents, append-only audit and explicit linked corrections.
8. Durable request idempotency and optimistic conflict detection are required for operational writes. Socket messages are hints; the API/database is authoritative.
9. Order fulfilment, invoice issue and payment settlement are independent lifecycles. Payment does not imply food readiness or table release.
10. Saved orders do not depend on successful physical printing. Uncertain printing requires review; never claim exactly-once paper output.
11. English operational UI and all printing; INR/Asia-Kolkata context. Halal identity must not invent independent certification.
12. Development, test, training and production data must be isolated. No demonstration invoice enters live numbering or reports.
13. Same-disk backup alone is insufficient. Consistent verified backup and demonstrated recovery precede go-live.
14. No assumed GST rate, registration status, invoice series, discount limit or external payment verification.
15. Baseline reports cover sales/collections/adjustments, not profit-and-loss, automatic statutory filing or automatic bank reconciliation.
16. Optional modules remain excluded until selected with scope, acceptance tests, cost/dependency implications and approval.
17. The design-system specifications apply across every baseline and optional phase, including later changes. Existing scaffold styling is not an exception or an alternative design authority.

## 4. Overall sequence and milestone gates

Work in numeric order by default. Earlier preparation may be referenced later, but no dependency is waived by a prototype. A later phase can be planned while a prerequisite is pending; implementation must respect the prerequisite.

| Phase | Outcome | SRS milestone | Initial status |
| --- | --- | --- | --- |
| P00 | Review existing work and establish staged tracking | Preparation | Not started |
| P01 | Resolve scope, client decisions and feasibility | M0 | Not started |
| P02 | Agree architecture, data lifecycles and UX designs | M1 preparation | Not started |
| P03 | Review and harden engineering foundation | M1 | Existing — needs review |
| P04 | Staff identity, sessions and permissions | M1 | Not started |
| P05 | Restaurant configuration and local catalogue | M1 | Not started |
| P06 | Business-day opening and table sessions | M1 | Not started |
| P07 | Durable order entry and conflict handling | M1 | Not started |
| P08 | Incremental KOTs and basic durable printing | M1 | Not started |
| P09 | Consistent backup and initial isolated recovery | M1 gate | Not started |
| P10 | Exact financial calculation engine | M2 | Not started |
| P11 | Drafts, final invoices, splits and receipts | M2 | Not started |
| P12 | Cash, manual UPI and split settlement | M2 | Not started |
| P13 | Corrections, credits and refunds | M2 | Not started |
| P14 | Cash reconciliation and business-day close | M2 gate | Not started |
| P15 | Complete KDS and printer recovery | M3 | Not started |
| P16 | Sanity synchronisation and website handoff | M3 | Not started |
| P17 | Dashboard, reports and exports | M3 gate | Not started |
| P18 | Full recovery, retention and operational controls | M4 | Not started |
| P19 | Integrated security, reliability and performance verification | M4 | Not started |
| P20 | Production packaging and deployment rehearsal | M4 gate | Not started |
| P21 | Client installation, training and UAT | M5 | Not started |
| P22 | Go-live, first service and handover | M5/M6 gates | Not started |
| P23 | Maintenance, support and controlled change | After M6 | Not started |
| O01–O09 | Separately selected optional modules | Separate gates | Deferred / not selected |

**M0:** P01 approved scope/feasibility, applicable decisions and separate commercial agreement. **M1:** P03–P09 demonstration including staff roles, menu, tables, saved orders, basic KOT and verified consistent backup. **M2:** P10–P14 complete approved financial flow and close. **M3:** P15–P17 complete baseline demonstration, with earlier requirements retained. **M4:** P18–P20 release evidence and package ready. **M5:** P21 acceptance plus P22.1–P22.2 explicit go-live approval. **M6:** P22 handover complete.

No calendar duration is promised. Estimate each phase after its prerequisites and hardware availability are known. Do not trade away data integrity, authorisation or recovery to meet an invented date.

## 5. Decision register and ownership

All entries start **open**. Record answer, approver, date, evidence, impacted requirements and changes in `docs/planning/decisions.md` during P01. Proposed defaults below are discussion inputs only.

| ID | Question / evidence required | Decision owner | Latest gate |
| --- | --- | --- | --- |
| DEC-01 | Actual laptop, supported OS/browser, CPU/RAM/storage, permissions; Windows 11 proposed | Client + developer | M0 |
| DEC-02 | Exact counter/kitchen printers, interfaces, drawer, KDS device, network layout; prove compatibility | Client + hardware supplier + developer | M0 |
| DEC-03 | Table count, daily volume, peak orders and devices; proposed 4 sessions/50 open orders | Client + developer | M0 |
| DEC-04 | Registration, inclusive/exclusive tax profiles, rounding, charges, series and credit/correction process | Client accountant + owner | Before P10/P11; feasibility recorded at M0 |
| DEC-05 | Discounts, cancellation, refund and availability permissions/approval limits | Owner | Before P04 policy and P05/P07 workflows |
| DEC-06 | Cash/direct UPI, manual card-terminal recording or separately selected gateway | Owner | M0 |
| DEC-07 | Trading date/cutoff, carry-forward, float, variance and table clearance | Owner + accountant where relevant | Before P06 opening policy/P14 close |
| DEC-08 | External destination, retention, encryption, RPO/RTO and backup responsibility | Owner + developer | Before P09 |
| DEC-09 | Selected optional modules, or explicit baseline-only selection | Owner + developer | M0 |
| DEC-10 | Approved catalogue, portions, modifiers, charges, Sanity schema and authority | Owner + website maintainer | Before P05/P16 |
| DEC-11 | Necessary customer fields, retention, anonymisation and export access | Owner + accountant where relevant | Before go-live; before implementing retention policy |
| DEC-12 | Budget, milestones, source ownership/licence, support hours/terms and maintenance | Client + developer | Before development starts |
| DEC-13 | English interface, printed identity, receipt wording and supported characters | Owner | Before relevant UI/print approval |

Nonblocking technical spikes may be proposed while business answers are pending. Label assumptions, use synthetic data, and keep dependent production behaviour disabled. A spike does not close the decision or approve its result.

## 6. Detailed phases and subphases

Each phase inherits the global definition of done. “Evidence” can be a focused automated test, a recorded manual demonstration or a client decision as appropriate; do not manufacture signatures or hardware results.

### P00 — Review the existing scaffold and establish control

**Prerequisites:** This planning document is available; no application change is needed to begin. **References:** ENV-01, DEP-01, SUP-03. **Deliverable:** trustworthy inventory and one-subphase workflow.

#### P00.1 — Inventory files and previous work

- Read README, package scripts, source structure, migrations, tests and ignore rules; identify generated versus source files.
- Record versions, existing data files, running local services and any Git/remote state without resetting or killing unrelated work.
- Separate demonstrated scaffold capabilities from missing operational workflows and unverified previous claims.
- Compare existing UI styling and interactions with `design-system/`; record deviations for a later authorised correction rather than treating current appearance as the baseline.
- **Output/check:** `docs/planning/current-state.md` with evidence and gaps; no phase claimed complete from screenshots alone.

#### P00.2 — Review what to retain

- Compare the scaffold with ENV-05 and the independence/offline constraints.
- List keep/fix/reconsider decisions for runtime, SQLite driver, folder layout, migration approach and setup-only UI.
- Identify schema placeholders that must evolve before use; preserve valid development work and avoid unnecessary rewrites.
- **Output/check:** short reviewed baseline assessment; replacement work, if needed, is a separately scoped future slice.

#### P00.3 — Establish progress and evidence records

- Create `docs/planning/progress.md`, `decisions.md`, `risks.md` and `requirements-traceability.md` with clear templates.
- Record all phases as pending except specifically reviewed work; capture the currently selected subphase.
- Map every SRS requirement ID to an implementation owner subphase and verification; carry unresolved mappings as visible gaps.
- **Output/check:** a subsequent session can identify the next step without relying on chat history; no invented client approvals.

#### P00.4 — Establish repository discipline

- Inspect whether Git exists. If repository setup is requested, initialise only this project and agree branch/checkpoint conventions; do not add a remote or publish implicitly.
- Verify ignore rules for databases, backups, secrets, logs, node_modules and generated output; preserve SRS source documents.
- Agree how reviewed slices are checkpointed and how source-only changes are recovered without deleting data.
- **Output/check:** version-control conventions and clean separation from `../albayt/`; record any still-uninitialised state honestly.

**P00 exit:** user has reviewed the inventory and agreed the first discovery subphase. Stop before feature development.

### P01 — Discovery, scope and feasibility

**Prerequisites:** P00 review. **References:** OBJ, SCP, ENV, DEC-01–13, SUP-01–04. **Deliverable:** M0 decision pack; no production implementation.

#### P01.1 — Walk through current restaurant service

- Document seating, counter/takeaway, WhatsApp requests, kitchen dispatch, changes, payment, table clearing and closing as staff actually perform them.
- Capture peak load, common errors, staff responsibilities, required paper documents and outage fallback.
- Record examples using synthetic data: prepaid takeaway, later additions, split payment, sent-item cancellation and unresolved UPI.
- **Output/check:** workflow notes and agreed terminology; unresolved business questions link to DEC IDs.

#### P01.2 — Freeze baseline and exclusions

- Review every SCP requirement and list the baseline deliverables explicitly.
- Mark OPT-01–09 not selected unless the client selects them; list other optional items such as graphical floor plans and station routing separately.
- Record website/Sanity boundaries, manual WhatsApp acceptance and historical-sales migration exclusion.
- **Output/check:** scope matrix signed/reviewed by the appropriate parties; no full ledger, P&L or filing promise in baseline copy.

#### P01.3 — Inspect hardware and network

- Record laptop/OS/browser/storage/permissions, printer model/interface/driver, KDS device and private/guest network topology.
- Test representative English ESC/POS output, line lengths, cut command and drawer only where selected; use a labelled test document.
- Review stable addressing, HTTPS trust approach, guest isolation, sleep/lid behaviour and router/peripheral power dependencies.
- **Output/check:** DEC-01–03 evidence and hardware feasibility report; unresolved incompatibility blocks hardware-dependent commitments.

#### P01.4 — Collect financial and operating decisions

- Obtain accountant inputs for registration, tax profiles, examples, financial year, invoice series, rounding and correction documents.
- Obtain owner inputs for payments, approval limits, day policies, availability authority and customer data needs.
- Define backup ownership/destination, proposed retention and recovery targets; do not silently accept defaults.
- **Output/check:** DEC-04–08/10–11 answers or dated blockers, with the exact gate at which each answer is required.

#### P01.5 — Agree delivery and acceptance responsibilities

- Record budget/schedule assumptions, source/licensing terms, support boundaries, warranty and who supplies/repairs hardware.
- Assign client, accountant, developer and hardware responsibilities; nominate staff for demonstrations/training.
- Define evidence format for AT-01–22, sign-off authority and how scope changes are approved.
- **Output/check:** DEC-09/12/13 records and separately agreed commercial/support terms; no automatic commitment derived from the SRS.

#### P01.6 — Review M0

- Assemble approved SRS version, exclusions, hardware proof, decisions, risks and commercial agreement reference.
- Identify any decisions legitimately deferred to their stated later gate, with owner and impact.
- Present the scope for review before starting implementation phases.
- **Exit evidence:** M0 review record; if M0 remains open, mark it open rather than declaring a provisional production go-ahead.

### P02 — Architecture, domain model and screen design

**Prerequisites:** M0; unresolved later decisions remain explicit. **References:** ENV-02–08, DAT-01–07, ORD-09–10, NFR-05–06, SEC. **Deliverable:** design pack before substantial feature code.

#### P02.1 — Confirm local deployment architecture

- Draw server/browser/SQLite/worker/printer/backup/Sanity boundaries, showing private LAN and outbound internet connections.
- Evaluate the proposed stack and existing driver against packaging, Windows support, concurrency and recovery; record decisions, not silent substitutions.
- Specify separate app/data/log/backup/secret directories, environments and process ownership.
- **Output/check:** architecture decision records under `docs/architecture/`; core sale has no external service dependency.

#### P02.2 — Specify state machines and invariants

- Define table session, order, kitchen item/KOT, draft, invoice, payment, refund, business day, print job, sync job and backup states.
- For every transition list actor, precondition, persisted effect, audit entry, emitted event and rejection reason.
- Work through prepayment, partial readiness, cancellation after dispatch, later additions, stale edits and restart-after-commit.
- **Output/check:** transition tables with independent fulfilment/invoice/payment lifecycles and no ambiguous universal “paid/completed” state.

#### P02.3 — Design records and transaction boundaries

- Map every SRS section 13 record group, IDs versus display sequences, foreign keys, snapshots, version fields and indexes.
- Specify atomic boundaries for order changes, KOT+sent quantity+print request, invoice+sequence+allocations, settlement and close.
- Define idempotency key scope, payload fingerprint, replay result, retention, conflict handling and crash recovery; define bounded lock retry.
- **Output/check:** ER model and transaction specifications; money, quantity and referential invariants are testable.

#### P02.4 — Design APIs and authenticated realtime updates

- Specify request/response schemas, role matrix, error codes, request IDs, stale-version responses and validation limits.
- Design authenticated socket rooms, reconnect/refetch/cursor behaviour and payload minimisation for kitchen accounts.
- Specify offline/disconnected UI behaviour; do not queue unacknowledged sales as if accepted.
- **Output/check:** API/event contract document covering normal, rejected, repeated and disconnected requests.

#### P02.5 — Design staff screens and print layouts

- Start from the current `design-system/` RMS handoff, tokens, components and visual reference; extend uncovered workflows consistently instead of inventing a second design system.
- Prepare reviewable wireframes for login, table grid, POS, modifiers, KDS, draft/payment, approvals, close, reports and settings/health.
- Include touch targets, keyboard focus, English labels, responsive layouts and loading/error/empty/disconnected states.
- Draft kitchen/amendment/draft/final/duplicate print layouts with character/width constraints and no price/customer leakage into KOTs.
- **Output/check:** reviewed representative service journey at 1366×768 and target KDS sizes; DEC-13 wording tracked.

#### P02.6 — Design test datasets and failure scenarios

- Specify synthetic catalogue, variants/modifiers, tax examples, accounts, table sessions and expected financial records.
- Design two-device races, duplicate retries, mid-commit crashes, uncertain printing, malformed sync and backup loss scenarios.
- Separate automated domain/API tests from browser, actual-hardware and client-acceptance procedures.
- **Output/check:** requirement-level verification matrix with exact expected values where financial behaviour is involved.

**P02 exit:** architecture, lifecycle and screen direction reviewed; proceed to one foundation subphase, not an all-at-once implementation.

### P03 — Review and harden the engineering foundation

**Prerequisites:** P02 decisions. **References:** ENV-01–06, DAT-01–04/06–07, SEC-01–07, DEP-01–04. **Deliverable:** dependable local development and build system.

#### P03.1 — Reproduce the existing setup

- Verify the agreed Node/npm versions, clean lockfile install, development startup, compiled startup and shutdown.
- Re-run existing tests/checks and record actual results; inspect environment defaults and path handling with spaces.
- Fix only foundation issues discovered in this slice; no feature expansion.
- **Output/check:** reproducible commands on the developer laptop without hidden global dependencies.

#### P03.2 — Establish configuration and environment isolation

- Validate typed configuration, required production values and private binding defaults; prevent secrets reaching browser configuration.
- Distinguish development, automated test, training and production database identity and fixture permissions.
- Specify app/schema versioning and fail-fast configuration messages that avoid leaking secrets.
- **Output/check:** invalid configuration and cross-environment data access are rejected; training data cannot seed production.

#### P03.3 — Review database migrations and recovery boundaries

- Verify WAL, foreign keys, synchronous durability, bounded lock behaviour and transaction rollback against the chosen driver.
- Test initial migration, repeated application, checksum drift, newer unsupported schema and failed migration.
- Define maintenance-only production migrations and compatible restoration; preserve records and display sequences.
- **Output/check:** migration report and rollback/recovery limitations; existing applied SQL is not rewritten to fix later requirements.

#### P03.4 — Add cross-cutting API and audit primitives

- Implement validated payloads, safe parameter binding, consistent errors, request IDs and sanitised diagnostic logging.
- Implement reusable transaction/idempotency/version helpers after their contracts are agreed; apply them first to a controlled test operation.
- Define append-only business audit creation with actor/approver/reason links, separately from rotating diagnostic logs.
- **Output/check:** invalid data, replay with changed payload, rollback and audit tampering tests pass without credential exposure.

#### P03.5 — Establish repeatable quality checks

- Maintain typechecking, relevant automated tests and builds; add formatting/lint conventions if chosen without noisy unrelated reformatting.
- Define test fixtures, isolated databases and deterministic clock/ID hooks where failure tests need them.
- Record dependency versions/licences and release manifest content; configure CI only when repository hosting is selected.
- **Output/check:** a clean checkout can execute the documented checks; CI absence is documented rather than implied complete.

#### P03.6 — Review the application shell and health contract

- Align the shell with the design-system token/font integration and `.ab-rms` scope; review any existing scaffold deviations before implementing the selected correction.
- Retain or refine shell navigation after P02 UI review; represent unavailable modules honestly.
- Verify health state vocabulary, reconnect indicators, keyboard navigation and screen sizes.
- Ensure future restricted health/configuration details have an authorisation boundary; no fake printer/backup success.
- **Output/check:** shell demonstration plus API checks; scaffold is still explicitly not a trading system.

### P04 — Staff authentication, sessions and authorisation

**Prerequisites:** P03, approved role policy/DEC-05. **References:** ACC-01–07, SEC-01–03/07; AT-02/21. **Deliverable:** protected identity boundary before business APIs.

#### P04.1 — Implement one-time owner setup

- Require a newly chosen strong owner credential; prevent repeated/racing bootstrap after the first owner exists.
- Use an appropriate salted adaptive password hash; keep credential input out of logs/audit.
- Define the documented owner-verification recovery procedure without a permanent master password.
- **Check:** concurrent bootstrap creates one authorised initial owner; reset cannot be invoked anonymously after setup.

#### P04.2 — Implement staff account lifecycle

- Owner creates named operator/kitchen accounts, role assignments and active/disabled status.
- Tie PIN login to an identified account/device context; define reset and owner-assisted unlock with audit.
- Preserve disabled staff references in history and revoke their active access.
- **Check:** disabled/reset accounts cannot reuse old credentials or sessions; historical attribution remains intact.

#### P04.3 — Implement sessions and browser protections

- Establish protected session cookies/tokens, expiry, revocation, logout, idle lock and staff switching.
- Apply CSRF/origin protections and local/LAN transport rules; prevent session fixation and privilege retention across switches.
- Support only the agreed restricted KDS persistence policy; proposed operator idle timeout is 10 minutes until confirmed.
- **Check:** saved orders remain after staff switch, but prior privileges do not; expired/revoked HTTP and socket access fails.

#### P04.4 — Enforce roles and approval reauthentication

- Enforce each capability on the server; minimise fields per role, especially kitchen financial/contact data.
- Implement fresh approver authentication bound to a specific action, amount/entity/version and reason.
- Record requester and approver without passwords/PINs; prevent approval replay for a different action.
- **Check:** direct API bypass, role escalation and replay fail; an authorised approval succeeds and is attributable.

#### P04.5 — Implement lockout and auth failure handling

- Apply per-account and per-source limits; five failed attempts trigger the agreed timed lockout, proposed 15 minutes.
- Provide clear recovery messaging and auditable owner unlock without leaking whether sensitive credentials are valid.
- Verify login/lock/logout screens and keyboard/touch operation.
- **Exit evidence:** AT-02/21 authentication subset including repeated attempts, disabled accounts, session theft mitigation and safe logs.

### P05 — Restaurant settings and local catalogue

**Prerequisites:** P04; DEC-10/13; accountant data for any tax-bearing sellable configuration. **References:** MEN-01–09, SYN-01/05–06, DAT-07; AT-03. **Deliverable:** approved local operational catalogue, without live invoicing yet.

#### P05.1 — Implement effective-dated restaurant configuration

- Add identity/address/contact, approved halal text, registration fields, hours, table/printing/day settings and policy limits.
- Version financial configuration and validate activation dates; preserve prior versions referenced by records.
- Keep tax profiles explicitly pending until accountant approval; support registered/unregistered configuration without inferred tax collection.
- **Check:** unauthorised changes fail; old snapshots remain interpretable after configuration changes.

#### P05.2 — Implement items, categories and portions

- Use stable source/item/variant IDs, English names, categories, descriptions, active/archive and availability states.
- Require explicit portion choice where necessary; validate nonnegative exact prices and consistent item/variant references.
- Archive referenced records instead of deleting; keep source-owned fields distinguishable from local authority.
- **Check:** invalid/duplicate IDs and missing sellable fields are rejected; archived data remains readable historically.

#### P05.3 — Implement modifier groups and explicit charges

- Support required/optional groups, min/max selections, paid extras, their tax profiles and free preparation instructions.
- Configure packaging/order/item charges explicitly; never silently add discretionary charges.
- Validate note limits and printable characters; proposed notes maximum is 200 characters, subject to the agreed policy.
- **Check:** modifier count/price/character boundaries reject invalid selections with useful English messages.

#### P05.4 — Implement validated local import and overrides

- Stage and validate the whole approved import, show per-record errors and commit atomically only when accepted.
- Preserve the last valid catalogue after malformed or incomplete input; define handling of source archives.
- Add owner-approved emergency price overrides with reason, expiry/removal and visible origin; never silently publish over Sanity master prices.
- **Check:** failed import cannot empty the catalogue; effective overrides expire deterministically and are audited.

#### P05.5 — Implement availability and catalogue UI

- Enforce allowed availability writers and check current availability when accepting a new line.
- Preserve previously accepted lines if availability changes; require explicit cancellation/fulfilment decisions.
- Build owner maintenance and staff browsing/search states; prepare snapshot contracts for P07 and sync ownership for P16.
- **Exit evidence:** AT-03 catalogue subset; unavailable, archived, multi-portion and modifier cases demonstrated.

### P06 — Business-day opening and table sessions

**Prerequisites:** P05; DEC-03/07. **References:** DAY-01–02, TBL-01–05, DAT-01–03; AT-04/11/14. **Deliverable:** reliable seating and trading-date foundation.

#### P06.1 — Implement explicit business-day opening

- Create one active business day per location with trading date, opening float, opener and timestamps.
- Store timestamps consistently and display Asia/Kolkata; do not derive every record's business day from calendar midnight.
- Make opening atomic/idempotent and validate duplicate/racing requests.
- **Check:** two simultaneous opens cannot create conflicting active days; proposed 04:00 reminder does not silently close transactions.

#### P06.2 — Implement table configuration and grid

- Add labels, capacities, optional zones and a reorderable simple grid using the approved actual table count.
- Show free/occupied/bill requested/awaiting settlement/awaiting clearance states based on domain state.
- Keep graphical floor-plan editing outside baseline unless selected.
- **Check:** usable grid at target size; changing a label does not damage session history.

#### P06.3 — Open sessions safely across devices

- Create guest-count/staff-attributed sessions and transactional table assignments.
- Enforce unique active occupancy and optimistic versions; return a reviewable conflict to the losing device.
- Persist sessions across refresh/restart and publish only committed changes.
- **Check:** two-device simultaneous seating yields one valid session and no lost update.

#### P06.4 — Transfer, group and merge sessions

- Transfer to free tables and group free tables with validation of every assignment.
- Preview occupied-session merges, linked orders/financial identities and conflicts before explicit confirmation.
- Preserve issued invoice identity; add full financial merge regression cases once P11/P12 exists.
- **Check:** failed/racing merge is atomic; no table is orphaned or doubly occupied.

#### P06.5 — Define release and clearance guards

- Implement table release only through the explicit agreed departure/clearance flow.
- Check unresolved kitchen and financial work; require documented administrator exception where permitted.
- Wire dependency contracts now and complete prepaid/settlement guards with P12/P14, leaving phase acceptance conditional where necessary.
- **Check:** no payment-triggered automatic release; unresolved dependent guards remain tracked, not marked complete.

### P07 — Durable order capture

**Prerequisites:** P06, P03 write primitives and P04 permissions; DEC-05/10/11 field needs. **References:** ORD-01–10, MEN-04–06, DAT-01–04/07; AT-03–05/11/17. **Deliverable:** saved dine-in/takeaway orders.

#### P07.1 — Implement order/line records and snapshots

- Store internal ID, display reference, source, business day, actor, timestamps and optimistic version.
- Snapshot accepted English names, portions, modifiers, unit prices, tax-profile identity/version and catalogue revision.
- Keep quantities, sent quantities and later financial allocations distinguishable; reject invalid or stale input server-side.
- **Check:** later master edits do not alter accepted lines; authoritative prices are not taken from browser payloads.

#### P07.2 — Implement dine-in and takeaway entry

- Provide categories/search, portions, modifiers, quantities, notes and clearly labelled provisional totals.
- Support optional name/phone, pickup estimate and packing notes without requiring personal information for counter sales.
- Treat parcel as packaging and WhatsApp as a manually accepted source/reference; revalidate current price/availability.
- **Check:** anonymous takeaway works; malformed supplied contact data gets a clear correction route; max quantity is configurable, proposed 99.

#### P07.3 — Implement save, hold and resume

- Persist accepted edits before success acknowledgement; explicitly distinguish unsaved, pending, saved, rejected and disconnected states.
- Save/hold without kitchen dispatch; resume from authoritative records after refresh/restart.
- Protect navigation with unsaved edits and avoid implying server success during connectivity loss.
- **Check:** saved held order survives reload; repeated save returns the same result and creates no extra order.

#### P07.4 — Implement concurrent editing and retries

- Bind idempotency keys to operation/user/entity/payload as designed; retain replay results across restart.
- Detect stale versions and present current-versus-attempted changes for explicit review rather than silent overwrite.
- Exercise failures before commit, after commit before response and during a competing edit.
- **Check:** AT-04/17 subset proves one durable outcome and truthful client acknowledgement.

#### P07.5 — Implement controlled cancellation and history

- Cancel unsent lines with actor/reason; route sent-line changes to P08 amendment logic.
- Prevent whole-order closure with unresolved kitchen or money; show future finance links as unavailable until implemented.
- Provide order history of changes/approvals without editable derived outstanding amounts.
- **Exit evidence:** saved order flow plus rejection/retry demonstrations; full ORD-06/08–10 acceptance remains linked to P11–P14.

### P08 — Incremental KOT and basic print processing

**Prerequisites:** P07; hardware proof/DEC-02 and English approval/DEC-13. **References:** KIT-01–04/09, ORD-07, PRN-01–06, DAT-02–03; AT-05/06/13/17. **Deliverable:** atomic kitchen dispatch and honest printing outcomes.

#### P08.1 — Implement ticket identity and incremental dispatch

- Allocate permanent KOT IDs and business-day display sequences transactionally.
- Dispatch only unsent quantities; atomically create ticket/items, update sent quantities and enqueue durable print work.
- Preserve the original result for duplicate request IDs; guard simultaneous dispatch attempts.
- **Check:** sending two items then one new item yields exactly the intended two batches; repeated dispatch does not duplicate preparation.

#### P08.2 — Implement kitchen amendments

- Preserve original KOT and add linked amendments for sent quantity reductions, cancellations and changed notes.
- Record reason, actor, approval where needed and prepared-item loss/waste reason without inventing stock deduction.
- Make acknowledgement and visibility requirements available to the later KDS.
- **Check:** partial cancellation retains original history and changes only remaining relevant quantities.

#### P08.3 — Implement durable print job states

- Persist pending/sending/adapter-accepted/failed/uncertain/manually-resolved states and attempt metadata.
- Retry only definite pre-transmission failures with bounds; classify restart/timeout after possible send as uncertain.
- Separate document creation from delivery; never roll back a saved order because a printer failed.
- **Check:** simulated adapter failures at each boundary produce the correct durable state, without blind duplicate transmission.

#### P08.4 — Implement English kitchen output and test adapter

- Render snapshot-based KOT/amendment content with quantities, modifiers, notes, references/time/staff; omit prices and unnecessary contacts.
- Provide a simulator and one verified hardware adapter selected by P01, with separate role configuration hooks.
- Validate printable characters before dispatch and show test output as TEST; keep station routing outside baseline.
- **Check:** long names/modifiers fit the selected width and original ticket sequence survives reprints.

#### P08.5 — Implement print recovery controls

- Show queue failures/uncertainty and underlying saved document; offer permissioned review/reprint with actor/reason/time.
- Mark duplicate output and preserve document identity; recovery cannot create another order/KOT.
- Display status as unknown when hardware cannot report paper/physical completion.
- **Exit evidence:** basic AT-05/06/13/17 demonstration; comprehensive device matrix continues in P15.

### P09 — Consistent backup foundation and M1 review

**Prerequisites:** P08 and DEC-08. **References:** BKP-01–06/08–09, DAT-06, SEC-03–04; AT-18/19. **Deliverable:** recoverable operational foundation before financial development.

#### P09.1 — Implement consistent snapshot creation

- Use the selected supported SQLite live-backup method; do not copy an open main database while ignoring WAL.
- Include creation time, app/schema/configuration compatibility, checksum and required non-secret assets in a manifest.
- Verify readability and database integrity before reporting success; clean incomplete output safely.
- **Check:** a concurrent-write backup restores a consistent committed state; truncated/corrupt output is rejected.

#### P09.2 — Implement authorised manual and scheduled backup

- Add owner-triggered backup and at-least-hourly scheduling while the service runs, with persisted run history.
- Avoid overlapping runs; show latest verified success/failure and permissioned diagnostics.
- Define the post-close trigger interface for P14, without claiming close integration already works.
- **Check:** restart does not hide missed/stale backups; failed runs do not update the last-success timestamp.

#### P09.3 — Implement separate-destination copy and retention

- Copy only completed verified snapshots to the approved physically separate destination and verify copied checksums.
- Keep pending copy work during disconnection; distinguish latest local and external usable recovery timestamps.
- Apply approved retention safely; proposed tiers are 24 hourly/30 daily/12 monthly, not assumed approval.
- **Check:** destination loss/reconnect and disk-full simulations give truthful alerts and preserve the last usable recovery copy.

#### P09.4 — Demonstrate isolated restore

- Restore into a separate test installation, validate compatibility and compare catalogue/order/ticket/audit counts and content.
- Suppress automatic printer/sync queue replay; document safe inspection of unfinished work.
- Specify maintenance mode, pre-restore snapshot and future financial sequence reconciliation for P18.
- **Check:** documented recovery evidence proves usable restored state; a CSV is never presented as equivalent backup.

#### P09.5 — Demonstrate and review M1

- Show unique staff roles, local service, catalogue, tables, saved/held orders, incremental KOT and consistent backup/restore.
- Repeat core operations without internet; record simulated versus actual-hardware evidence separately.
- Review gaps, including any P06/P07 guards awaiting finance; no M1 label excuses those from final baseline.
- **Exit evidence:** M1 review and explicit next-subphase selection. Financial features remain unimplemented until P10 is requested.

### P10 — Exact money and tax calculation engine

**Prerequisites:** M1, accountant-approved DEC-04 and approved discounts/charges under DEC-05/10. **References:** MEN-04/07–09, BIL-07–10, DAT-02; AT-08/09. **Deliverable:** independently verified calculation rules before final invoice issue.

#### P10.1 — Turn approved financial rules into examples

- Record registered/unregistered modes, inclusive/exclusive prices, tax components, discount eligibility/order, charges and rounding stages.
- Obtain accountant-approved inputs and expected paise outputs for normal, boundary, discount, modifier, packaging and inclusive cases.
- Keep hypothetical SRS BIL-10 separate from real configuration: INR 200.00 less 10%, plus hypothetical 5% exclusive tax gives INR 189.00 before final rounding.
- **Output/check:** financial rules specification and expected-value fixtures approved for the selected restaurant configuration.

#### P10.2 — Implement exact monetary primitives

- Use integer paise or reviewed exact decimal/rational intermediates; prohibit binary floating-point decisions for financial totals.
- Define parsing, formatting, precision, maximum supported amounts, overflow protection and allowed quantity units.
- Specify deterministic rounding and remainder handling once, with explicit document rounding values.
- **Check:** boundary values, repeated operations and serialisation round-trips preserve exact amounts.

#### P10.3 — Implement line, tax and charge calculations

- Calculate portions, paid modifiers, eligible charges and inclusive/exclusive tax without double-taxing inclusive prices.
- Apply versioned tax profiles to accepted snapshots, with correct behaviour for unregistered configuration.
- Produce inspectable line base/tax/discount/charge/rounding components for later invoices and reports.
- **Check:** every approved expected-value fixture matches exactly; browser input cannot substitute arbitrary rates or totals.

#### P10.4 — Implement discount allocation and approval limits

- Support fixed/percentage discounts with reason and server-side authority limits.
- Distribute whole-bill discounts deterministically over eligible lines, including remainder paise.
- Reject negative/excess discounts and bind approvals to the calculation/entity/version being authorised.
- **Check:** line sums equal bill totals; stale or reused approvals cannot authorise a different amount.

#### P10.5 — Verify split and adjustment mathematics

- Define how quantities, discounts, charges and tax residues move into item-based child drafts and partial credits.
- Test conservation of totals and remaining eligible quantities/value across successive splits/credits.
- Test many small values, zero tax, mixed approved profiles, final rounding and retries with unchanged inputs.
- **Exit evidence:** accountant-reviewable calculation report; no final invoice numbering or payment posting before P11/P12.

### P11 — Draft bills, immutable invoices and receipts

**Prerequisites:** P10, approved series/financial year/document fields and DEC-13 receipt wording. **References:** BIL-01–06/11–12, DAT-01–03/07, PRN-01/05; AT-08/09/11. **Deliverable:** durable financial documents independent of payment/printing.

#### P11.1 — Implement draft bill preview

- Build drafts from accepted non-cancelled chargeable quantities using server calculations and current authorised changes.
- Show items/modifiers, explicit charges, discounts, tax, rounding and total; label any printed preview DRAFT BILL.
- Do not allocate a final number or claim payment when previewing; guard stale preview versus changed order.
- **Check:** repeated previews/prints consume no invoice numbers; removed/cancelled quantities do not silently remain billable.

#### P11.2 — Implement atomic final issue and sequences

- Validate required fields, current version, unallocated quantities and approved effective configuration before issue.
- Allocate unique financial-year/series sequence and persist invoice/lines/tax/allocations/audit in one transaction.
- Keep internal IDs distinct; prevent sequence reuse after cancellation/restart, and block unsupported series/configuration.
- **Check:** concurrent issuance and lost-response retry create one immutable document per authorised operation, with traceable numbering.

#### P11.3 — Implement item-quantity draft splitting

- Let staff select whole-item quantities into child drafts before final issue; preview allocation and totals.
- Allocate every chargeable quantity exactly once and preserve deterministic discount/charge/tax rounding.
- Prevent splitting issued invoices by rewriting; implement equal sharing later as payments against one invoice.
- **Check:** child totals reconcile, races cannot double-allocate, and cancelled split attempts leave no partial allocation.

#### P11.4 — Implement customer document particulars

- Add optional ordinary-sale customer data and required B2B particulars according to the approved document type.
- Validate required name/address/GSTIN/other approved fields before issue; do not imply statutory validation beyond implemented checks.
- Keep historical particulars as financial snapshots and restrict access/export appropriately.
- **Check:** incomplete required B2B documents cannot issue; anonymous ordinary sales still work when permitted.

#### P11.5 — Implement final and duplicate receipt output

- Render stored identity, number/date, order/table, lines, discounts, charges, tax components, rounding, total and truthful balance/payment details.
- Queue output durably through P08; physical printer failure must not unissue the invoice.
- Reprints use immutable snapshots, retain numbers and visibly state DUPLICATE; log actor/reason/time.
- **Check:** changing master menu/identity/prices cannot rewrite old receipts; duplicate output creates no new sale.

#### P11.6 — Link invoices to orders and later additions

- Show invoice relationships and derive unbilled quantities without editable arbitrary outstanding values.
- Add new accepted items through additional financial documents, preserving paid or unpaid issued documents.
- Keep preparation independent and expose remaining work needed for order completion.
- **Exit evidence:** AT-08/09 invoice subset and later-addition demo; settle/prepaid cases complete with P12.

### P12 — Payments and settlement

**Prerequisites:** P11 and DEC-06; authorised payment verification policy. **References:** PAY-01–06/08–09, ORD-06/09–10, BIL-12; AT-09–11/17. **Deliverable:** reliable recorded cash and manual direct UPI collections.

#### P12.1 — Implement payment and allocation model

- Persist method, amount, status, source/reference, recorder, confirmer/time and invoice allocation links.
- Distinguish pending entries from confirmed collections; derive invoice balance from eligible postings.
- Enforce exact allocation limits, request idempotency and concurrency protection transactionally.
- **Check:** simultaneous settlement cannot over-allocate or close an underpaid invoice; crash/retry cannot duplicate collection.

#### P12.2 — Implement cash tender and change

- Let staff enter tender, see change and explicitly confirm receipt; apply only the invoice allocation as collection.
- Distinguish excess tender returned as change from business income and cash float/movements.
- Trigger selected supported drawer after confirmed receipt; restrict and audit drawer-only opening.
- **Check:** tender/allocation/change reconcile, insufficient tender is handled clearly, and repeated confirmation does not post again.

#### P12.3 — Implement pending and confirmed manual UPI

- Capture amount/reference and leave it pending until authorised verification through a trusted merchant/bank channel.
- Record confirmer/time and verification context; customer screenshot alone is not sufficient.
- Detect reused references and require a review path; record uncertainty without describing UPI as an offline transfer service.
- **Check:** pending entries do not settle balances or inflate confirmed collections; duplicate-reference review is visible.

#### P12.4 — Implement split payments and equal shares

- Support multiple methods/allocations on one invoice and equal-share payment amounts with deterministic paise remainders.
- Recalculate remaining balance after each confirmed allocation and handle concurrent operators.
- Include manual external card-terminal records only if DEC-06 selected them; store no card details or invented terminal integration.
- **Check:** mixed cash/UPI, partial confirmation, last-share remainder and repeated requests reconcile exactly.

#### P12.5 — Implement payment correction and finance links

- Correct mistaken entries via authorised linked reversal/replacement with reason, preserving original records.
- Distinguish payment reversal from invoice credit and customer refund; route genuine money-return cases to P13.
- Reconcile order/invoice/payment links and complete P06 release/P07 completion guards using actual financial balances.
- **Check:** prepaid takeaway continues in kitchen; prepaid dine-in stays occupied until clearance; later additions get a new bill.

#### P12.6 — Verify payment exceptions

- Show unverified receipts, reused references and merchant-statement discrepancies with investigation/resolution history.
- Do not claim automatic bank reconciliation or gateway settlement tracking for manual methods.
- Exercise retries before/after commit, mixed methods, stale balances and partial failure.
- **Exit evidence:** AT-09–11/17 payment cases; unresolved exceptions remain visible for P14 close.

### P13 — Cancellations, adjustments, credits and refunds

**Prerequisites:** P12 and approved DEC-04/05 correction/refund rules. **References:** BIL-13–14, PAY-06–09, ORD-07–10; AT-06/12. **Deliverable:** complete traceable correction paths.

#### P13.1 — Separate cancellation action types

- Present draft cancellation, sent-item cancellation, issued-document correction, payment correction and refund as distinct operations.
- Determine kitchen/financial consequences and required approvals before confirming whole-order cancellation.
- Preserve original documents and prevent closure while money or preparation remains unresolved.
- **Check:** cancelled order with received money cannot disappear without an authorised financial disposition.

#### P13.2 — Implement credit/adjustment documents

- Use the accountant-approved issued-document correction process and number/reference conventions.
- Link original invoice/lines, amount/quantity, reason, approver and posting date/period.
- Bound successive credits by remaining eligible original value and quantities; preserve tax snapshot logic.
- **Check:** no over-credit under concurrent requests; a credit does not falsely state money was returned.

#### P13.3 — Implement refund request and approval

- Link invoice and original payment, method/destination, requested amount and remaining refundable balance.
- Require fresh administrator approval of the exact request; record requester separately.
- Define requested/approved/pending execution/completed/failed transitions and visibility.
- **Check:** unapproved or replayed approvals fail; parallel refund requests cannot exceed refundable value.

#### P13.4 — Implement execution evidence and retries

- Complete cash refunds through the agreed cash confirmation flow; leave manual UPI refunds pending until reliable confirmation.
- Persist execution attempts, failure reasons and method-specific evidence without storing unnecessary sensitive details.
- Prevent duplicate completion; failed execution must remain actionable and must not be counted as successful money return.
- **Check:** failure→retry→completion produces one completed refund and accurate remaining obligation.

#### P13.5 — Verify full correction journeys

- Reconcile kitchen amendments, invoice credits, payment reversals/replacements and completed/pending refunds as separate histories.
- Verify full/partial cases, post-close posting periods and correct order completion guards.
- Expose clear operator/owner review screens and audit links.
- **Exit evidence:** AT-12 complete; prepared cancellation retains waste/loss reason without suggesting inventory accounting.

### P14 — Cash control and business-day close

**Prerequisites:** P13, P09 backup service and DEC-07 policy. **References:** DAY-01–06, PAY-09, TBL-05; AT-14/18/19. **Deliverable:** reconciled financial workflow and M2 review.

#### P14.1 — Implement cash paid-in and paid-out

- Record amount, category, reason, actor, business day and approval according to agreed thresholds.
- Keep movements distinct from sales and payment/refund records; prohibit silent edits to posted movements.
- Implement linked corrections where needed and protect against repeat submission.
- **Check:** movements change expected drawer cash without changing invoiced sales.

#### P14.2 — Implement expected cash and counted variance

- Calculate opening float + confirmed cash collections + paid-in − completed cash refunds − paid-out.
- Let staff enter counted cash and show signed variance; require explanation/approval outside tolerance.
- Include split cash amounts correctly and exclude returned change, pending digital receipts and failed refunds from inappropriate totals.
- **Check:** hand-calculated scenarios match exactly, including midnight-crossing business days.

#### P14.3 — Implement close preflight and exceptions

- List open orders, unbilled quantities, balances, pending refunds, unverified UPI, print failures and backup health.
- Enforce blockers or explicit owner-authorised carry-forward/exception with reason and resulting ownership.
- Avoid automatic midnight closure or date reassignment; preserve original business-date relationships.
- **Check:** ordinary operator cannot bypass unresolved financial work; approved exceptions remain visible next day.

#### P14.4 — Commit close snapshot and trigger backup

- Atomically save close totals, counted variance, known exceptions, actors and timestamp.
- Trigger durable backup work after close; if backup fails, retain the close and raise a prominent actionable alert.
- Freeze the close snapshot and show later resolution as separate history; start new day sequences only via explicit open.
- **Check:** close retry creates one record; backup failure cannot erase close or silently appear successful.

#### P14.5 — Demonstrate and review M2

- Run order→KOT→draft→invoice→cash/UPI→partial refund/adjustment→close scenarios with exact expected values.
- Include split invoice/payment, prepaid later additions, table clearance and unresolved-payment exceptions.
- Review accountant outputs and missing acceptance evidence before advancing.
- **Exit evidence:** M2 review and AT-08–14 relevant results; no M2 acceptance with unexplained money discrepancies.

### P15 — Complete KDS and printer recovery

**Prerequisites:** P14, P08 queue and P04 authenticated sockets; DEC-02 confirmed hardware. **References:** KIT-01–09, PRN-01–07, ENV-09–10; AT-05–07/13/20. **Deliverable:** dependable kitchen operation and actual-device print handling.

#### P15.1 — Build the authoritative KDS queue

- Render active tickets in dispatch order with elapsed time, table/takeaway, notes, modifiers and amendment markers.
- Keep financial/contact fields off kitchen API responses, not merely hidden in the UI.
- Display configurable attention thresholds, proposed 10/20 minutes, using text as well as colour.
- **Check:** role-restricted data and queue ordering match authoritative records; time display handles business-day boundaries.

#### P15.2 — Implement partial kitchen transitions

- Let kitchen mark items/tickets preparing and ready; let counter mark served/collected.
- Support partial readiness without resetting older items when a new KOT arrives.
- Keep served/cancelled items in history; require important amendment acknowledgement before dismissal.
- **Check:** conflicting transitions and invalid roles are rejected; partial-cancellation/readiness quantities reconcile.

#### P15.3 — Implement reconnect and missed-event recovery

- Authorise socket connections/subscriptions and publish only committed changes.
- On reconnect load authoritative queue and missed amendments; deduplicate repeated events and reject stale updates.
- Show live/reconnecting/offline states; do not keep stale UI falsely labelled current.
- **Check:** disconnect→new KOT→amendment→reconnect produces exactly the current queue and no duplicated preparation.

#### P15.4 — Implement alerts and selected operation modes

- Add visual new-ticket alerts and explicit user-enabled sound setup/test with a visual fallback.
- Verify muted tabs, suspended devices and browser sound restrictions on the selected KDS device.
- Test the chosen paper/KDS mode; baseline has one kitchen queue/printer, not unselected station routing.
- **Check:** staff can recognise new/changed work without relying solely on sound or colour.

#### P15.5 — Complete counter/kitchen printer administration

- Provide separate role configurations, connection checks, labelled test prints and administrator-approved redirection.
- Explain power/paper/cable/network troubleshooting and show failure versus unknown detection capabilities accurately.
- Check long names, large quantities, many modifiers, narrow output, totals, duplicate marks, cut commands and selected drawer.
- **Check:** actual client-model output is legible in English; paper emergence is not inferred from adapter acceptance.

#### P15.6 — Verify uncertain jobs and recovery under load

- Exercise pre-send failure, possible-send timeout, worker crash, device reconnection and manual resolution.
- Require review before uncertain reprint, preserving numbers and duplicate marking; inspect audit history.
- Measure commit-to-adapter-start separately from physical print speed; retain evidence for P19 performance tests.
- **Exit evidence:** AT-05–07/13 completion on the selected hardware, with any remaining client-site checks named.

### P16 — Sanity synchronisation and website boundary

**Prerequisites:** P15, P05 catalogue, DEC-10 and authorised access to the separate website/Sanity project. **References:** SYN-01–08, SCP-02/06–08, MEN-05–06; AT-03/16/21. **Deliverable:** durable local catalogue with controlled outbound integration.

#### P16.1 — Confirm schema mapping and field ownership

- Inspect actual Sanity schemas and stable IDs; agree portions/modifier extensions and migration of existing simple items.
- Sanity owns names/descriptions/images/categories/base prices/variants; RMS owns operational availability and local financial/printer/cash settings.
- Keep orders/invoices/payments/audit out of public CMS documents; secure server-side credentials with minimal necessary rights.
- **Check:** reviewed field map and separate-repository change scope; do not edit the sibling website without specific authorisation.

#### P16.2 — Implement staged inbound refresh

- Poll outbound from the local server, proposed every five minutes while online, plus permissioned manual refresh.
- Stage/validate all records and source revisions before atomic activation; report missing names/prices/variants/IDs.
- Preserve the last valid catalogue on failed, malformed or incomplete responses; archive source removals safely.
- **Check:** bad input cannot empty the menu and new prices never rewrite accepted line/invoice snapshots.

#### P16.3 — Implement outbound availability queue

- Commit local availability and durable publication intent atomically.
- Replay idempotently with source/version checks and bounded retries; retain local authority during remote content refresh.
- Restrict/manage Sanity availability editing after cutover; expose competing-writer conflicts rather than silently overwriting.
- **Check:** local availability survives disconnect/restart and conflicting remote edits without losing the approved local decision.

#### P16.4 — Implement sync health and overrides

- Show last success, pending operations, failures/conflicts and manual recovery actions to authorised roles.
- Keep emergency price overrides local, visible, audited and expiring; do not publish them over master prices.
- Distinguish internet loss, authentication failure, schema rejection and stale public availability.
- **Check:** core order/billing remains usable offline; stale website data is not described as immediately synchronised.

#### P16.5 — Validate WhatsApp handoff and public wording

- Preserve manual acceptance with source/reference and current local price/availability checks.
- Where separately authorised, correct misleading website order-success wording and verify absolute HTTPS QR destinations.
- Do not add automatic WhatsApp parsing, customer accounts, a website redesign or direct online orders under this baseline.
- **Exit evidence:** AT-16 outage/reconnect/conflict scenario and website boundary review; external publishing remains separately controlled.

### P17 — Dashboard, reports and accountant exports

**Prerequisites:** P16 and completed financial/close records; DEC-11 export policy. **References:** REP-01–07, SCP-03/05, PAY-08, DAT-05–06; AT-15/20/21. **Deliverable:** reconciled baseline reporting and M3 review.

#### P17.1 — Define report measures and shared queries

- Define invoiced gross/net sales, tax, confirmed collections, pending receipts, credits, completed refunds and average order value.
- Define invoice/posting date versus business-day filters and display tax-inclusion/date basis on financial views.
- Build shared query/calculation sources so screen, CSV and PDF use the same filtered records.
- **Check:** a hand-reconciled multi-day fixture has exact expected measures; revenue is not inferred only from receipts that day.

#### P17.2 — Implement local owner dashboard

- Show sales, confirmed collections, open orders/tables, kitchen work, balances and operational alerts with refresh timestamps.
- Enforce owner/operator/kitchen visibility server-side; operator own-session close summary remains appropriately restricted.
- Include loading/empty/error/stale states and truthful backup/printer/sync warnings.
- **Check:** displayed totals reconcile to details and unauthorised API calls cannot retrieve hidden metrics/customer data.

#### P17.3 — Implement required operational reports

- Add daily sales, payment totals, tax summary, item/category quantities/sales, hourly sales and discounts.
- Add cancelled items, credits/refunds by status, cash movements/variance, kitchen timing and permitted staff action history.
- Support clear ranges, filters, generation time and links to underlying records.
- **Check:** each REP-02 report is mapped/tested; cancelled/missing timing records are handled explicitly.

#### P17.4 — Implement trends and timing definitions

- Add daily/weekly/monthly sales/order counts, average order value and dine-in/takeaway mix.
- Measure dispatch→ready for kitchen timing and seating→release for table duration.
- Exclude or separately label cancellations and incomplete timings; never substitute zero for missing data.
- **Check:** known timestamps and financial fixtures produce expected trends; no profit-and-loss claim appears.

#### P17.5 — Implement CSV and printable English PDF

- Export the same filters/totals as the screen and include accountant-required references, dates, components and payment/adjustment links.
- Neutralise spreadsheet formula injection in user-entered cells while preserving stored data; minimise contact fields.
- Restrict sensitive export permission and audit action; render-check PDF pagination, headings, totals and English text.
- **Check:** CSV/PDF/screen totals match exactly; outputs are labelled for review, not filed returns or implied Tally integration.

#### P17.6 — Demonstrate and review M3

- Demonstrate complete local sale/adjustment/close, KDS, printer recovery, reporting and Sanity offline/reconnect workflows.
- Reconcile independent samples from underlying records through screen and exports; identify every remaining baseline gap.
- Update requirement traceability without treating optional integrations as baseline blockers.
- **Exit evidence:** M3 review and AT-15/16 results; a complete feature demonstration is still not production release approval.

### P18 — Full recovery and operational resilience

**Prerequisites:** P17, P09 backup foundation and approved DEC-08/11. **References:** BKP-01–10, SEC-02–04/06, DAT-05–07; AT-18/19/21/22. **Deliverable:** verified recovery with financial records and operational ownership.

#### P18.1 — Finalise backup scheduling, retention and storage controls

- Verify hourly/manual/close-triggered backups and separate-destination retry under real full-schema workloads.
- Enforce retention without deleting the only usable recovery point; verify space checks, warnings and log rotation.
- Implement approved encryption/key custody if required; keep secrets separately protected/recoverable.
- **Check:** destination loss, read-only media, disk-full and corrupted copy leave truthful local/external recovery timestamps.

#### P18.2 — Implement guarded maintenance-mode restore

- Require fresh administrator authentication, selected backup validation and explicit recovery timestamp confirmation.
- Acquire exclusive maintenance mode, stop writes/workers, take a pre-restore snapshot where possible and verify app/schema compatibility.
- Restore safely, validate integrity and record the restore event; define recovery if interruption occurs mid-process.
- **Check:** staff/browser/background writes cannot race a restore; incompatible/corrupt backups are rejected without destroying the active installation.

#### P18.3 — Reconcile financial sequences and pending queues

- Block final issuance after restore until highest issued series/numbers are checked against surviving external records.
- Reconcile invoices/payments/refunds and physical kitchen actions after the recovery point.
- Review uncertain print jobs and already-published sync work without automatic replay that duplicates paper or publication.
- **Check:** restored data cannot reuse invoice numbers or silently resubmit old kitchen/financial actions.

#### P18.4 — Implement manual fallback and recovery entry

- Agree paper order/bill/payment reference procedures with owner/accountant for server outages.
- Add authorised back-entry with original references/times and explicit back-entered status.
- Reconcile against external payment/printed evidence without automatically sending duplicate preparation tickets.
- **Check:** a rehearsed outage/recovery reconciles missing transactions and explains any unrecoverable gap.

#### P18.5 — Implement approved retention and privacy operations

- Identify optional customer fields versus required financial/audit records and approved retention dates.
- Implement permissioned anonymisation/export where required while preserving business relationships and required invoice snapshots.
- Audit privacy operations and exclude unnecessary details from diagnostic bundles, routine reports and fixtures.
- **Check:** authorised cleanup does not erase required financial history; unauthorised requests fail.

#### P18.6 — Conduct full restore drill and write runbooks

- Restore an isolated installation containing invoices, splits, partial payments, credits, refunds, open work and queue uncertainty.
- Compare counts and exact financial totals, open historical documents and print clearly labelled test output.
- Measure actual recovery duration and surviving recovery point; proposed RPO 1 hour/RTO 2 hours applies only under its approved conditions.
- **Exit evidence:** signed/reviewed recovery drill, local/external timestamps, operator runbook and remaining client-site test plan.

### P19 — Integrated verification, security and performance

**Prerequisites:** P18; full baseline available; DEC-03 workload. **References:** NFR-01–06, SEC-01–07, DAT, UAT-01–03; AT-01–22. **Deliverable:** release verification evidence, not new unrequested features.

#### P19.1 — Complete functional and regression coverage

- Expand every SRS requirement to positive/negative tests; verify the full acceptance matrix below.
- Include state/role/approval transitions, exact calculations, item allocations, numbering, print outcomes and sync ownership.
- Track test dataset, app/schema version, expected/actual result and evidence; fix defects in bounded slices.
- **Check:** no baseline requirement lacks an owner or verification; placeholders cannot count as passes.

#### P19.2 — Test concurrency and crash durability

- Run simultaneous table opening, order edits, KOT sends, invoice issues, payments, refunds and closes from multiple clients.
- Inject crash/lost-response faults before commit, after commit and during external side effects; restart and retry original operation IDs.
- Verify no partial financial writes, duplicate preparation quantities, lost acknowledged data or reused sequences.
- **Check:** invariants hold under repeated fault scenarios and bounded contention errors are understandable.

#### P19.3 — Review application security and data handling

- Test direct API role bypass, session expiry/revocation, approval replay, CSRF/origin controls and malformed payloads.
- Test SQL/XSS/CSV injection handling, customer-data minimisation, credentials in logs/bundles and protected exports/backups.
- Review dependency vulnerabilities applicable to the release, service/file permissions and no-backdoor recovery.
- **Check:** unresolved critical applicable security defects block release; evidence contains no production secrets.

#### P19.4 — Measure workload performance

- Use the approved workload; SRS proposal is 4 simultaneous sessions including KDS, 50 open orders and 100,000 order lines.
- Measure at least 100 operations per relevant action: 95% saved edits ≤1 second, KDS committed changes ≤1 second, bill calculation/history ≤2 seconds under agreed conditions.
- Measure print adapter dispatch: 95% of 100 unbacklogged jobs start ≤2 seconds; separately record physical print time.
- Measure daily report ≤5 seconds and one-year summary ≤15 seconds; exports show progress without blocking order entry.
- **Check:** store machine/dataset/network/load/percentile evidence; do not claim client performance based solely on the developer laptop.

#### P19.5 — Test outages and prolonged operation

- Separately remove internet, LAN, printer, backup destination and server availability; verify expected differences.
- Test long trading periods, midnight, business/financial-year boundaries, stale sessions, restart and storage pressure.
- Verify cancelled/pending work remains recoverable and failures do not accumulate unbounded logs/queues silently.
- **Check:** manual fallback and recovery screens are usable; no disconnected browser falsely confirms new writes.

#### P19.6 — Review usability and release defects

- Audit all implemented screens against the current design-system specifications, including consistency across phases, component states, tokens and approved exceptions.
- Run trained-staff tasks at agreed counter/KDS breakpoints; verify no horizontal scrolling for order→KOT→payment.
- Check readable English, keyboard focus, approximately 44px primary targets, error recovery and non-colour/non-sound cues.
- Categorise defects and regression-test fixes. Lost/duplicate finances, wrong totals, unauthorised access, broken orders or unusable restore are release blockers.
- **Exit evidence:** verification report with explicit pass/fail/not-run states and no hidden acceptance exceptions.

### P20 — Production package and deployment rehearsal

**Prerequisites:** P19 passes; DEC-01/02/08/12 final; compatible OS/runtime reviewed. **References:** ENV-02–10, DEP-02–08, SEC-02/05–06; AT-01/18/22. **Deliverable:** installable, maintainable release and M4 review.

#### P20.1 — Build the versioned release package

- Package compiled UI/API/workers, runtime or approved reproducible runtime setup, runtime dependencies and migrations.
- Include app/schema/runtime/dependency versions, checksums, licence notices, configuration template and release notes.
- Exclude development watch servers, test data, local absolute paths, secrets and dependence on package downloads at normal startup.
- **Check:** package runs from a clean supported environment without developer accounts or source-tree assumptions.

#### P20.2 — Implement managed service lifecycle

- Install/start/stop/restart under the agreed OS service mechanism with bounded recovery after process failure.
- Configure least-necessary service account access and writable data/log/backup paths separate from application binaries.
- Add desktop shortcut and supported uninstall/update behaviour that preserves restaurant data unless deliberately removed.
- **Check:** normal restart and simulated crash recover as designed; proposed availability target is within 2 minutes after OS/services are ready.

#### P20.3 — Package private LAN setup

- Configure stable hostname/address, HTTPS certificate/device trust and private-network firewall scope.
- Verify guest Wi-Fi cannot access staff services and only approved devices/routes are reachable.
- Document certificate renewal, network changes, browser trust and host power/lid settings.
- **Check:** localhost and approved LAN devices work; public exposure and unintended guest access do not.

#### P20.4 — Implement controlled update and rollback procedures

- Require maintenance window, verified backup, version compatibility check and explicit migration outcome before reopening.
- Test failed migration before writes and restoration of matching old app/backup; preserve current data for diagnosis.
- Define reconciliation when new live writes already exist; prohibit blind binary/database rollback that loses sales.
- **Check:** upgrade/recovery rehearsal produces evidence and retains sequence/configuration history.

#### P20.5 — Assemble operator and maintenance documentation

- Create installation, startup/shutdown, routine sale, approval, payment verification, printer recovery and close guides.
- Create backup/restore/manual fallback guides, support contact/escalation instructions and release manifest explanation.
- Include ownership, key custody, paths, supported versions and optional-feature status; remove developer-only language from staff flows.
- **Check:** a person unfamiliar with the source can follow the documented routine and identify whom to contact on failure.

#### P20.6 — Rehearse a clean install and review M4

- Install the package in an isolated supported environment, restore representative test data and run smoke/UAT rehearsal.
- Disconnect the developer's services; exercise sale-to-close, device reconnect, print uncertainty and recovery.
- Record remaining actual-client checks and review the release package/evidence before scheduling installation.
- **Exit evidence:** M4 release verification; this does not grant client go-live approval.

### P21 — Client installation, training and acceptance

**Prerequisites:** M4, authorised client maintenance visit/window, actual devices and nominated staff. **References:** DEP-01–10, ENV, UAT-01–03; AT-01–22. **Deliverable:** installed and tested client environment, still awaiting go-live gate.

#### P21.1 — Confirm site readiness and protect existing data

- Recheck actual laptop, OS/browser, permissions/storage, printers, router/KDS and power conditions against the approved record.
- Back up existing relevant client files before changes and agree directories/support route/window.
- Stop if equipment differs materially from the tested specification; record remediation and responsibility.
- **Check:** installation checklist identifies actual devices and recoverable pre-install state.

#### P21.2 — Install and configure local service/network

- Install approved package/runtime/service, restricted data paths, shortcut and local health checks.
- Configure stable address, HTTPS device trust, private firewall scope and guest isolation.
- Verify start/restart/crash, sign-in requirements, lid/sleep behaviour and required peripherals.
- **Check:** actual devices connect correctly, service survives restart, and developer laptop is not needed.

#### P21.3 — Configure accounts and business settings

- Owner creates new credentials and named staff roles; enter secrets on the client through the agreed secure process.
- Import approved catalogue; configure tables, printer roles, taxes/registration/series, discounts, day policy and backup destination.
- Verify settings against DEC evidence and accountant examples; record versioned configuration without exporting secrets.
- **Check:** no setup password, developer backdoor or unapproved financial default remains.

#### P21.4 — Train in an isolated training environment

- Rehearse seating/takeaway, portions/modifiers, held orders, incremental KOTs, amendments and partial readiness.
- Rehearse drafts/invoices, cash/change, UPI verification, splits, approvals/refunds, close and pending exceptions.
- Train print failure, backup alerts, outage/manual fallback, restore and support contact; train a second authorised person when available.
- **Check:** training prints/records are TEST-labelled and cannot consume live invoice numbers or balances.

#### P21.5 — Run actual-client acceptance tests

- Execute AT-01–22 on the installed release, actual laptop/browser/printers and representative LAN devices.
- Include internet/LAN loss, printer failure, service restart, real backup destination disconnection and isolated restore.
- Record tester/date/configuration/dataset/expected/actual/evidence; distinguish not-run cases from passed cases.
- **Check:** client staff demonstrate the agreed service flow and owner performs a guided recovery exercise.

#### P21.6 — Resolve defects and prepare acceptance record

- Fix/retest blocking defects, including data loss/duplication, money errors, unauthorised access, failed core orders or unusable restore.
- Record any permitted nonblocking exception with workaround, owner approval, responsibility and correction plan.
- Identify accepted release/schema, hardware, restore evidence, training and outstanding conditions in the SRS Section 20 form.
- **Exit evidence:** actual-client UAT pack ready for explicit go-live decision; installation alone is not acceptance.

### P22 — Cutover, go-live, first service and handover

**Prerequisites:** P21 accepted tests, no blocking defects, authorised client go-live decision. **References:** DEP-05–10, SUP-01–04, UAT, SRS Section 20. **Deliverable:** M5 go-live and M6 independent handover.

#### P22.1 — Prepare clean production cutover

- Create/validate production database and approved opening data with no demo sales, accounts or numbering contamination.
- Resolve existing open business in the old process or through an approved reconciliation list; do not import historical sales without separate scope.
- Confirm accountant-approved series/start point, menu/settings, user access, backup destination and recovery material.
- **Check:** counts, starting balances and series match the cutover record; training and production identities are unambiguous.

#### P22.2 — Obtain and record go-live approval

- Present the exact release, UAT results, accepted exceptions, verified restore date, training record and opening configuration.
- Record actual client approval; never fill signature/date fields speculatively.
- Take a verified backup, explicitly open the first production business day and record opening float under the approved procedure.
- **Gate:** M5 is complete only when the client approves go-live and required evidence is present; no user silence counts as approval.

#### P22.3 — Supervise first service and first close

- Monitor order/KOT throughput, payment verification, queue failures, pending balances and backup health under the agreed support arrangement.
- Triage defects separately from new feature requests; preserve audit/data before corrective action.
- Reconcile first business-day sales, collections, cash variance, pending exceptions and external backup.
- **Check:** operational issues have owner/workaround/resolution records; no unlogged direct database edits to “fix” totals.

#### P22.4 — Prove independence and transfer ownership

- Disconnect/shut down the developer laptop and complete the agreed operation-to-close/restart workflow locally.
- Transfer guides, support contacts, installation paths, account/service ownership, keys where applicable, versions and unresolved nonblocking defects.
- Verify owner access to documented exports, backups and recovery instructions; retain no undocumented access.
- **Check:** client can start, operate, recognise failures and find recovery/support information without developer infrastructure.

#### P22.5 — Review and close M6 handover

- Review first-service outcomes, training confidence, recovery evidence, agreed defect work and support responsibilities.
- Record handover acknowledgement, supported version and maintenance schedule under the commercial agreement.
- Archive release/acceptance evidence without customer data or secrets in source control.
- **Exit evidence:** M6 handover record; post-handover support follows P23 rather than an implied unlimited commitment.

### P23 — Ongoing support and controlled improvement

**Prerequisites:** M6 and agreed support terms. **References:** SUP-01–04, SEC-05–06, BKP, DEP-08. **Deliverable:** maintainable system with explicit change control.

#### P23.1 — Operate the support process

- Record issue, release/schema, symptoms, business impact and sanitised diagnostics.
- Classify approved-scope defect versus new feature, device change or external dependency change.
- Follow agreed severity/response/support hours and client-authorised remote/on-site access.
- **Check:** each issue has owner, next action and closure evidence without an assumed permanent support backdoor.

#### P23.2 — Review backups and maintenance health

- Schedule agreed backup age/external-copy/integrity checks, periodic restore drills and capacity review.
- Review expiring HTTPS trust/runtime support and hardware/service failures before they interrupt trading.
- Preserve maintenance evidence and educate staff when recovery responsibilities change.
- **Check:** advertised recovery targets are grounded in recent surviving verified copies, not merely scheduled jobs.

#### P23.3 — Release controlled updates

- Evaluate dependency/security fixes, regression impact and data migration compatibility.
- Prepare reviewed release notes, test results, backup and rollback/reconciliation plan; deploy only in agreed windows.
- Re-run affected acceptance flows and retain prior compatible recovery artifacts.
- **Check:** no unattended app/schema upgrade during trading and no untested client release.

#### P23.4 — Process change requests and optional expansion

- Record business reason, requirement changes, data/security/recovery effects, acceptance tests, effort and schedule impact.
- Obtain required client/developer agreement and select a new bounded phase plan before implementation.
- Reassess architecture for extra devices, multi-server/multi-branch or cloud dependencies; do not assume the single-laptop model scales unchanged.
- **Check:** baseline remains usable when optional services fail; scope and commercial commitments remain explicit.

#### P23.5 — Preserve exportability and end-of-support readiness

- Maintain documented owner-authorised data export and full recovery paths, distinct from one another.
- Record source/licence and account ownership obligations from the contract without inventing rights.
- If support ends or the system is replaced, plan verified final backup/export, credential transfer/revocation and retention obligations.
- **Check:** client retains agreed access to business records and recovery material; no destructive retirement without explicit authorisation.

## 7. Optional modules — separate selection and separate acceptance

These are planning outlines for completeness, **not selected scope**. Do not implement them during baseline phases. Selecting an option requires DEC-09/change control, detailed requirements, dependencies, acceptance tests and separate cost/schedule agreement. Revisit baseline security, backup, reporting and training for every selected option. The exact insertion point is agreed when selected; a selected option needed for go-live must complete its tests before the affected release gate.

### O01 — Payment gateway (OPT-01, OPT-PAY-01–03)

**Dependencies:** P10–P13 financial invariants, provider onboarding, client-owned accounts and authorised public hosting.

- **O01.1 — Design:** select provider/test credentials, define order/payment identity mapping, webhook threat model and transaction-versus-settlement states; agree fees/reconciliation responsibility from current provider information.
- **O01.2 — Integrate:** build a separately hosted HTTPS webhook receiver with signature verification, durable event retention/deduplication and a secure laptop retrieval channel; never expose the laptop through public forwarding.
- **O01.3 — Reconcile:** handle duplicate/delayed/out-of-order events, offline restaurant, late success after manual payment, excess collections, failed refunds and settlement differences; browser success alone cannot settle an invoice.
- **O01.4 — Accept:** run provider sandbox cases and controlled authorised production onboarding; rotate secrets, document outage fallback and prove cash/manual workflows survive gateway failure.

### O02 — Remote owner access (OPT-02)

**Dependencies:** P04 roles/sessions, P17 reporting, P19 threat assessment; explicit remote-access scope and hosting/connectivity decision.

- **O02.1 — Define:** agree users, devices, permitted reports/actions, data exposure and remote support boundaries; prefer minimum required capabilities.
- **O02.2 — Build:** implement authenticated secure connectivity or a reviewed reporting replica, freshness indicators, revocation and access logging without public laptop port forwarding.
- **O02.3 — Verify:** test unauthorised devices, lost-device revocation, stale reports and connectivity outages; kitchen/operator privileges must not expand remotely.
- **O02.4 — Handover:** transfer accounts and recovery instructions; record operating costs and explicit restrictions on remote mutations.

### O03 — Encrypted cloud backup (OPT-03)

**Dependencies:** P09/P18 verified local snapshots, approved destination, storage cost and recovery-key custody.

- **O03.1 — Design:** select client-owned destination, encryption/key recovery, retention and privacy controls; distinguish upload success from verified recovery.
- **O03.2 — Build:** encrypt/upload only consistent validated backup artifacts with resumable bounded retries, checksums and cloud recovery timestamps.
- **O03.3 — Verify:** test lost internet, partial upload, authentication expiry, corruption and restore on another machine using the owner's recovery material.
- **O03.4 — Handover:** document destination/key ownership, deletion/retention and billing; core operations/local backups cannot depend on cloud reachability.

### O04 — Accounting connector / Tally import (OPT-04)

**Dependencies:** P17 accountant exports, actual accounting software/version and accountant-approved sample records.

- **O04.1 — Map:** define accounts, tax components, invoice/credit/payment references, dates, rounding and import identity against real target requirements.
- **O04.2 — Build:** produce versioned target format/connector and an import preview/error log without claiming generic CSV is already compatible.
- **O04.3 — Reconcile:** test repeated imports, rejected records, changed periods, credits/refunds and exact ledger totals in the accountant's test environment.
- **O04.4 — Accept:** obtain accountant confirmation and operating instructions; automatic filing remains separately scoped.

### O05 — Digital notifications (OPT-05)

**Dependencies:** approved provider/accounts/templates, recipient/data policy, P11 documents and durable background jobs.

- **O05.1 — Define:** select receipt/report/readiness messages, who may trigger them, consent/contact requirements and delivery-failure semantics.
- **O05.2 — Build:** enqueue after business commit with provider credentials server-side, deduplication, retries and delivery state.
- **O05.3 — Verify:** test provider outage, bad recipient, repeated trigger and expired templates; a send failure cannot undo a sale or claim receipt delivery.
- **O05.4 — Accept:** review English wording/privacy, provider costs and recipient controls; do not send real messages during development without authorisation.

### O06 — Direct online orders (OPT-06)

**Dependencies:** separately reviewed public API/hosting, P05/P07 order rules, availability sync and staff acceptance policy.

- **O06.1 — Design:** define request versus restaurant-accepted order, price/availability recheck, payment relationship, abuse controls and disconnected-store behaviour.
- **O06.2 — Build:** implement authenticated/validated public intake as appropriate, durable request identifiers, local retrieval and staff accept/reject with customer-visible outcome.
- **O06.3 — Verify:** test stale prices, stock/availability changes, duplicate requests, shop offline and late acceptance; no unaccepted request may automatically become kitchen work.
- **O06.4 — Accept:** update website wording, operations/training and privacy expectations; preserve manual WhatsApp fallback and baseline independence.

### O07 — Customer table self-ordering (OPT-07)

**Dependencies:** P06 table sessions, guest-network design, P07 order acceptance and separate customer-facing UI approval.

- **O07.1 — Design:** define secure expiring table-session links, session/customer limits, staff acceptance, current pricing and endpoint isolation from staff services.
- **O07.2 — Build:** implement restricted menu/request UI, abuse limits and idempotent submission; do not expose staff tokens or unrelated table/customer records.
- **O07.3 — Verify:** test old/copied QR links, released/reseated tables, duplicate requests, guest connectivity and denied staff-service access.
- **O07.4 — Accept:** verify absolute HTTPS signs/links, clear request-versus-acceptance wording and staff fallback when customers cannot connect.

### O08 — Inventory and costing (OPT-08)

**Dependencies:** new inventory requirements, approved units/recipes/cost method and ownership; financial/reporting design review.

- **O08.1 — Model:** specify ingredients, purchases, units/conversions, portions, recipes, yield, waste, returns, counts and valuation method with worked examples.
- **O08.2 — Build:** implement auditable stock movements and reconciliation rules for preparation/cancellation; do not infer ingredient consumption from existing cancellation reason text.
- **O08.3 — Verify:** test conversions, partial use, negative/insufficient stock policy, recipe revisions, purchase costs and count adjustments against exact expected balances.
- **O08.4 — Accept:** validate cost reporting; any profit-and-loss claim requires agreed expense/accounting scope beyond merely adding stock counts.

### O09 — Additional operations (OPT-09)

**Dependencies:** a separate scope per selected feature; do not bundle unrelated operations into one automatic implementation.

- **O09.1 — Select:** identify loyalty, attendance, reservations, delivery, aggregator connection or multi-branch requirements independently, with data and permission boundaries.
- **O09.2 — Design:** assess whether the single-laptop model still fits; multi-server/multi-branch requires an explicit architecture and consistency decision.
- **O09.3 — Implement:** create dedicated subphases, migrations, UI/API contracts and failure/duplicate/reconciliation tests for the selected operation only.
- **O09.4 — Accept:** demonstrate isolated failures, compatibility with existing financial/backup controls and updated training/support commitments before rollout.

Other optional items mentioned outside the OPT table, including station-based kitchen routing and graphical floor-plan design, follow the same selection/change-control process.

## 8. SRS acceptance-test ownership and evidence

Implement tests alongside their feature, then rerun the integrated suite in P19 and actual-device UAT in P21. The table identifies primary build phases; it does not postpone all testing to the end. All acceptance states initially remain **not run under this plan**.

| Test | Primary phase(s) | Required demonstration / failure case |
| --- | --- | --- |
| AT-01 | P20, P21, P22 | Clean client installation, restart and sale with developer laptop disconnected |
| AT-02 | P04, P19, P21 | Direct API role bypass, kitchen billing denial, disabled accounts and 5 failed logins |
| AT-03 | P05, P07, P16 | Portions/extras, unavailable/archive, changed master price and invalid import preserve valid snapshots |
| AT-04 | P06, P07, P11 | Concurrent table opening/order edits; transfer/merge without lost links or invoice rewrites |
| AT-05 | P08, P15 | Two initial items then an addition; original-request retry/double tap produces no duplicate KOT |
| AT-06 | P08, P13, P15 | Partial sent cancellation, retained original ticket, visible amendment and partial readiness |
| AT-07 | P15 | KDS disconnect, new/amended orders, authoritative reconnect without duplication |
| AT-08 | P10, P11 | Exact accountant-approved exclusive/inclusive tax, fixed/percentage discount, extras, charges, rounding and numbering |
| AT-09 | P10–P12 | Item-quantity draft split and mixed-method settlement conserve quantities/paise and reject underpaid completion |
| AT-10 | P12 | Cash change, unverified/verified UPI, retry, reused reference and allocation race |
| AT-11 | P06, P07, P11, P12 | Prepaid takeaway keeps preparing; additions use new document; prepaid dine-in table stays occupied |
| AT-12 | P13, P17 | Separate draft cancellation, invoice correction and partial/failed refund with correct reporting impact |
| AT-13 | P08, P11, P15 | Disconnected/possibly-transmitted print, long English content and controlled duplicate reprint |
| AT-14 | P06, P14 | Midnight trading, opening float, cash/refund/movement, variance and unresolved-payment close exception |
| AT-15 | P17 | Same-filter invoice/adjustment/payment/refund totals reconcile across dashboard, CSV and PDF |
| AT-16 | P16, P19 | Internet loss during local sale, queued availability and conflicting remote edit on reconnect |
| AT-17 | P03, P07–P14, P19 | Crash/restart/lost response around commit preserve acknowledged data and idempotent outcomes |
| AT-18 | P09, P18, P21 | Validate/restore isolated backup, compare records/totals, reconcile sequences and post-backup paper activity |
| AT-19 | P09, P18 | External destination disconnect/reconnect, truthful timestamps and verified queued copies |
| AT-20 | P15, P17, P19, P21 | Agreed workload, measured latency thresholds and trained-staff usability on actual/equivalent hardware |
| AT-21 | P04, P17–P19 | Invalid payloads, unauthorised exports, CSV formula input, session expiry and safe logs |
| AT-22 | P20–P22 | Upgrade/controlled failure, manifest, compatible restore, owner recovery instructions and signed go-live |

Evidence must record release/schema, environment, dataset, device/browser/printer identifiers where applicable, tester/date, steps, expected result, actual result and artifact reference. “Not tested on the client's printer” is a limitation, not a pass. Automated test output alone cannot satisfy signed acceptance.

## 9. Requirement-family coverage map

P00.3 expands this map to **every individual requirement ID**, with primary subphase, supporting subphases, test IDs, current status and evidence. Requirement families with multiple phases require integration checks across those phases. The source SRS remains the detailed requirement text.

| SRS family / complete range | Implementation/review responsibility |
| --- | --- |
| OBJ-01–05 | P01 scope, P02 design, P19 verification, P21–P22 acceptance/independence |
| SCP-01–08 | P01 boundary, P04–P18 baseline, P16 website, P17 accounting exports, optional module control |
| ENV-01–10 | P01 hardware, P02 architecture, P03 runtime, P15 peripherals, P20–P22 installation |
| ACC-01–07 | P04 and server-side enforcement in every feature, P19/21 negative tests |
| MEN-01–09 | P05 catalogue/settings, P07 snapshots, P10 approved money/tax rules, P16 authority |
| TBL-01–05 | P06 with P07/11/12/14 integrated merge/release guards |
| ORD-01–10 | P07, P08 amendments, P11–P14 financial disposition and completion |
| KIT-01–09 | P08 atomic dispatch/identity, P15 queue/state/reconnect/alerts |
| BIL-01–14 | P10 calculations, P11 invoices/splits, P13 credits, P18 restored numbering |
| PAY-01–09 | P12 collections/corrections, P13 refunds, P14/17 exceptions/reconciliation |
| DAY-01–06 | P06 opening, P14 cash/close, P09/18 close-triggered backup |
| REP-01–07 | P17 definitions, dashboard, reports, exports and timing |
| PRN-01–07 | P08 queue/KOT, P11 receipts, P15 hardware/recovery |
| SYN-01–08 | P05 import/overrides, P16 polling/availability/website, P19 outage tests |
| DAT-01–07 | P02/P03 foundations; transactional enforcement per feature; P17 export/P18 restore/retention |
| NFR-01–06 | P02 usability design, P15/17 instrumentation, P19/21 measurements |
| SEC-01–07 | P03/P04 safeguards; P18 operations; P19 security; P20 controlled release |
| BKP-01–10 | P09 foundation, P14 close hook, P18 full recovery, P21 owner drill |
| DEP-01–10 | P03 isolated development, P20 package/update, P21 installation, P22 independence/handover |
| SUP-01–04 | P01 commercial/ownership decisions, P22 handover, P23 support/change control |
| UAT-01–03 | P19 test completeness, P21 actual-device evidence, P22 explicit approval |
| DEC-01–13 | P01 decision register; enforce each specified later gate where applicable |
| AT-01–22 | Acceptance table above, P19 regression, P21 actual-client execution |
| OPT-01–09 | O01–O09 only if selected; no baseline implementation implied |
| OPT-PAY-01–03 | O01 gateway only if selected; public receiver and trusted event reconciliation |

## 10. Artifacts to create at the appropriate phase

Do not create empty boilerplate for every future document in one turn. Create each artifact when it has concrete content and a responsible subphase. Use these intended paths or record an agreed replacement path in progress.

| Artifact | First owner | Minimum content |
| --- | --- | --- |
| `docs/planning/current-state.md` | P00.1 | Existing implementation, previous versus fresh evidence, gaps |
| `docs/planning/progress.md` | P00.3 | Current selected step and subphase completion records |
| `docs/planning/decisions.md` | P00.3/P01 | DEC status, owner, answer, approval/evidence/date and affected gates |
| `docs/planning/risks.md` | P00.3/P01 | Risk, trigger, consequence, mitigation, owner and unresolved gate |
| `docs/planning/requirements-traceability.md` | P00.3 onward | Every SRS ID → subphase → tests → evidence/status |
| `docs/architecture/` | P02 | Decisions, boundaries, lifecycle tables, data model and transaction contracts |
| `docs/design/` | P02.5 | Reviewed screens, print layouts, English copy and usability cases |
| `docs/testing/financial-cases.md` | P10.1 | Accountant-approved exact arithmetic cases and versioned assumptions |
| `docs/testing/` | Each feature/P19 | Test procedures, synthetic datasets, measured results and defect records |
| `docs/operations/` | P09/P18/P20 | Backup, restore, manual fallback, service, update and operator runbooks |
| `docs/releases/` | P20 | Release identity, manifest/checksums, compatibility, changes and known limitations |
| Client-private acceptance records | P21/P22 | Actual equipment, approvals, signatures, training and go-live evidence |

Do not commit production secrets, personal customer records, unredacted diagnostics or sensitive signed client records just to fill an evidence folder. Store protected client evidence in the agreed restricted location and keep only safe references in project documentation.

## 11. Cross-phase risks and stop conditions

| Risk / trigger | Required response | Primary owner phase |
| --- | --- | --- |
| Unresolved tax/registration/series | Block affected financial implementation/live issue until accountant decision | P01/P10/P11 |
| Unsupported printer/interface | Test actual hardware; use labelled simulator only for development, not hardware acceptance | P01/P08/P15 |
| Guest network reaches staff service | Do not enable LAN rollout until isolation/HTTPS/authentication is resolved | P02/P20/P21 |
| Retry/crash duplicates operational or money records | Block release; fix transaction/idempotency boundary and add regression evidence | P03/P07–P14/P19 |
| Uncertain print treated as definite failure | Require staff review before reprint; preserve original identity | P08/P15 |
| Financial mutation changes issued history | Reject operation; implement linked correction and restore the invariant | P11/P13 |
| Backup cannot restore or external copy is stale | Show actual recovery exposure; block go-live without approved usable recovery evidence | P09/P18/P21 |
| Sync overwrites local availability or empties catalogue | Preserve last valid revision/local authority; surface conflict | P16 |
| Performance target misses on actual workload | Diagnose and measure; do not certify based on a faster developer machine | P19/P21 |
| Test data reaches production series | Stop cutover, investigate and use approved clean opening/reconciliation; no silent renumbering | P20–P22 |
| New request expands scope | Record change, impact and acceptance before implementation; keep current authorised slice bounded | P01/P23 |
| Destructive recovery/update lacks verified backup | Pause affected action and prepare a concrete recovery plan before requesting authorisation | P18/P20/P23 |

## 12. How to start the next session

1. Read this file's working agreement and the current progress record if it exists.
2. Identify the user-requested phase/subphase. If the request is simply to begin this plan, start **P00.1 — Inventory files and previous work**.
3. Read the relevant SRS requirements, current `design-system/` specifications under Section 1.4, existing code/docs and dependency evidence for the slice. Record applicability even when no visual changes are planned.
4. State the selected scope, expected deliverable and verification. Resolve any blocking business decision before dependent code.
5. Implement/document that slice, run proportionate checks, update evidence and present it for review.
6. Stop at the selected boundary. Do not start P00.2, P01 or any feature phase merely because P00.1 is complete.

**Current progress:** P03-P09 are reviewed for development progression; Phase 9 is checkpointed locally as `fcab812` with its review fixes in `82e99a4` (four defects fixed, additive schema 12). The user authorised the Phase 9 review and all P10.1-P10.5 through "review and commit this then complete the next phase". Phase 10 development is implemented, reviewed and verified, ready for user phase review. The local source checkpoint is titled `feat(p10): add exact money and tax calculation engine`. See [calculation contract](docs/architecture/billing-calculation.md), [financial cases](docs/testing/financial-cases.md), [calculation report](docs/testing/evidence/p10/calculation-report.md), [completion evidence](docs/testing/p10-completion.md) and [progress](docs/planning/progress.md). Verification covers 150 backend tests, build/manifest, 102 browser scenarios (no screen changed) and 26 of 26 hand-derived fixture cases. Exact integer-paise primitives, the AB-CALC-1 line/discount/tax/rounding engine, item-quantity split and partial-credit arithmetic, operator discount authority with exact approval binding, and a read-only server-side bill preview are implemented. DEC-04 remains open: every rule, profile and figure is a TEST development proposal, pending configuration is refused, and nothing is accountant-approved. No invoice, number, payment or stored financial document exists; those are P11-P13. M1 remains ready for review, not accepted. P11 has not started; next eligible after phase review is P11.1 only, which also needs DEC-04/13 answers recorded as open. DS-01 and all design-system gates continue. No live trading is approved.
