# P00.1 — Existing project inventory

Date: 16 September 2026. Status: **Ready for review**, not accepted.

Subsequent update: the user reviewed the retain/correct choices and confirmed directions; see [baseline assessment](baseline-review.md), [decisions](decisions.md) and [progress](progress.md). Local Git was initialised after this inventory. The observations below remain the original point-in-time record, not current Git status or a claim of client acceptance.

This is an inventory of the current workspace, not an architecture approval, a fresh full test run or completion of M0/M1. No application source, configuration, database, dependency, running service or design-system file was changed for this subphase.

## Scope and evidence boundaries

The selected step is P00.1 in [AGENTS.md](../../AGENTS.md). Relevant SRS requirements are ENV-01 (isolated development), DEP-01 (development/test environment) and SUP-03 (controlled changes). The [SRS source](../requirements/source/Al%20Bayt%20RMS%20SRS.md) remains the business authority.

Fresh evidence consists of file/source inspection, declared/locked/installed package comparison, runtime version queries, Git detection, filesystem metadata and read-only localhost HTTP/listener probes. Prior test/build results are listed separately below. No customer rows or credential hashes were queried, and no production configuration was supplied.

## 1. Workspace and version control

| Area | Observed state | Meaning |
| --- | --- | --- |
| Workspace | This `rms/` folder | Separate from sibling public website |
| Git | `git rev-parse --show-toplevel` reports not a Git repository | No repository-local history/branches/remote to inspect; nothing initialised here |
| Node | v24.18.0 | Matches `.node-version`; package engine permits >=24.18.0 and <25 |
| npm | 10.9.0 | Installed runtime evidence, not an upgrade recommendation |
| Package | `al-bayt-rms`, version 0.1.0, private, ES modules | Development foundation |
| `.npmrc` | `save-exact=true`, `engine-strict=true` | Exact dependency declarations and engine enforcement |
| Environment files | `.env.example` found; no root `.env` found | Defaults can start the scaffold; process environment was not dumped or inspected for secrets |
| Planning records | No `docs/planning/` records existed before this inventory | This document is the first inventory; formal tracking templates remain P00.3 |

`.gitignore` covers node_modules, dist/build, coverage, environment files except the example, logs, database files/sidecars, local data except `.gitkeep`, backups and internal requirements QA. Since there is no Git repository, these are intended exclusion rules, not proof of a clean tracked history. No remote was configured and no files were committed.

## 2. Source versus generated/reference files

| Path | Classification | Contents / limits |
| --- | --- | --- |
| `AGENTS.md` | Authored instructions | 24 baseline phases, 130 subphases, optional plans and mandatory design-system rules |
| `README.md`, `docs/development.md`, `docs/implementation-plan.md` | Authored documentation | Run commands, foundation limitations, summary linking to full plan |
| `docs/requirements/source/` | Requirements source and generator | Editable SRS Markdown and Python document generator |
| `docs/requirements/` | Requirements deliverables | SRS HTML/PDF; not executable requirements tests |
| `docs/requirements/qa/`, `docs/archive/` | QA and historical material | Preview renders, drafts, checks and earlier requirements; not live application code |
| `src/client/` | Application source | React entry, overview/decision screen and custom CSS |
| `src/server/` | Application source | Configuration, health API, Socket.IO bootstrap and SQLite helpers |
| `src/shared/` | Shared source | Health contract, app version and static module/decision metadata |
| `scripts/` | Development source | Database migrate/seed CLI and release manifest generator |
| `tests/` | Test source | One API test and five database/configuration tests |
| `package.json`, `package-lock.json` | Dependency/build configuration | Exact direct versions and resolved dependency graph |
| `tsconfig*.json`, `vite.config.ts`, `index.html` | Build source | Strict client/server TypeScript and browser entry/proxy configuration |
| `.editorconfig`, `.node-version`, `.npmrc`, `.env.example` | Development configuration | Formatting, runtime and local environment defaults |
| `node_modules/` | Generated installation | Present; direct package metadata matches declarations and lockfile |
| `dist/` | Generated build | Compiled browser/server outputs and prior release manifest; not an installer |
| `data/` | Local runtime data | Existing development SQLite file and sidecars; not source or a backup |
| `design-system/docs/`, `tokens/`, `assets/` | Design specifications/resources | Required authority for future UI; extracted brand and proposed RMS adaptation are distinguished |
| `design-system/visual-reference.html`, `preview.*` | Design prototype | Sample interactions, not an operational POS |
| `design-system/reference/` | Reference evidence/snapshots | Includes read-only website source copies; not the active app implementation |
| `design-system/qa/`, `tools/` | Design evidence/tooling | Existing preview checks/screenshots and extraction/document tools; not run or refreshed here |

The design reference has more screens and interactions than the actual application. Its existence does not implement orders, accounts, KDS or finance.

## 3. Dependencies and command inventory

All **18 direct dependencies/devDependencies** were compared across package.json, package-lock.json and their installed package metadata; all versions matched. This does not verify every transitive file, prove a clean reinstall or constitute a vulnerability review.

| Runtime packages | Installed/locked version |
| --- | --- |
| React / React DOM | 19.3.0 / 19.3.0 |
| Express / Helmet | 5.2.1 / 8.3.0 |
| Socket.IO server / client | 4.8.3 / 4.8.3 |
| Zod | 4.6.5 |

| Development packages | Installed/locked version |
| --- | --- |
| TypeScript / Vite | 7.0.2 / 8.3.0 |
| Tailwind / Tailwind Vite plugin | 4.3.3 / 4.3.3 |
| React Vite plugin | 6.1.1 |
| tsx / concurrently | 4.23.13 / 10.0.5 |
| Node types / Express types | 24.13.5 / 5.0.6 |
| React types / React DOM types | 19.3.0 / 19.3.0 |

| Command | Current behaviour from scripts | Inventory execution |
| --- | --- | --- |
| `npm run dev` | Concurrent API watcher and Vite | Not started; existing listeners inspected |
| `npm run dev:api` | tsx watch with optional `.env` | Not run |
| `npm run dev:web` | Vite on localhost:5173 | Not run |
| `npm run typecheck` | Client then server/scripts/tests TypeScript checks | Not rerun |
| `npm test` | tsx/Node test runner over `tests/*.test.ts` | Not rerun |
| `npm run build` | Typecheck, Vite build, server compile, manifest | Not rerun; existing generated output inspected |
| `npm run check` | Tests followed by build | Prior pass only |
| `npm start` | Compiled API serving compiled browser assets | Not started/restarted |
| `npm run db:migrate` | Transactional migrations using configured environment | Not run; would write database |
| `npm run db:seed` | Development-only labelled item/variant/table | Not run; would write database |

Clean installation, fresh test/build execution and startup/shutdown reproduction remain P03.1. No dependency updates were made during inventory.

## 4. Existing backend and database behaviour

Source inspection found:

- Configuration permits development/test/production, defaults API to 4310 and binds to 127.0.0.1. Production requires an explicit database path and rejects the default development path.
- Nonproduction startup invokes migration; production startup validates schema/checksums and environment marker instead of automatically migrating.
- The only business-facing HTTP API currently defined is `GET /api/health`; other `/api` routes return 404. Compiled UI files are served when available.
- Socket.IO emits health on connection and every 15 seconds. Browser origins are limited to the configured local app origins/development UI; no staff authentication exists yet.
- Helmet headers and noncached health responses exist. HTTPS/HSTS for LAN operation is not implemented; the current configuration is for localhost.
- SQLite uses the built-in Node driver. Connection setup requests foreign keys, WAL, FULL synchronous writes and a 5-second busy timeout.
- Synchronous transaction helper uses BEGIN IMMEDIATE / COMMIT / ROLLBACK. Migration records include SQL checksums, version and applied time.
- Schema version 1 defines `installation`, `staff`, `menu_items`, `menu_variants`, `restaurant_tables` and `audit_events`, plus `schema_migrations`. Tables are strict; variant price is nonnegative integer paise; audit update/delete triggers exist.
- Seed source inserts one TEST-labelled item, variant and table, with no staff credentials or transactions. Existing file contents were not queried, so source fixtures are not asserted to be the complete current database contents.

The staff table is not a login system, table master records are not active sessions, and a version column is not a complete optimistic concurrency implementation. Durable operational idempotency, atomic KOT/invoice/payment workflows, backup and production security remain future work.

### Local database file metadata

| File | Observed size |
| --- | --- |
| `data/development.sqlite` | 69,632 bytes |
| `data/development.sqlite-shm` | 32,768 bytes |
| `data/development.sqlite-wal` | 0 bytes |

These are point-in-time filesystem observations, not database integrity or restoration evidence. The live database was not opened by a separate inspection process, copied, migrated, seeded or reset. No backup destination or usable backup was established by this inventory.

## 5. Running local services and prior build

Fresh read-only checks returned HTTP 200 from `http://127.0.0.1:4310/api/health` and `http://127.0.0.1:5173/`. `netstat -ano -p tcp` showed localhost listeners:

| Port | Address | Observed owning PID |
| --- | --- | --- |
| 4310 | 127.0.0.1 | 23304 |
| 5173 | 127.0.0.1 | 13828 |

PIDs are transient inventory evidence. Process command lines/credentials were not captured; listeners were not started, stopped or modified. A 200 response verifies reachability only, not correct rendering, production readiness or the complete service lifecycle. The PowerShell connection query yielded no usable rows; the subsequent netstat/HTTP probes supplied positive evidence.

Existing `dist/release-manifest.json` records version 0.1.0, Node v24.18.0, build time `2026-09-16T06:41:27.463Z`, and status `development-foundation-not-for-trading`. This is previous build metadata, not proof that every current source file matches the artifact. No installer or managed Windows service package is present in the inspected project structure.

## 6. Tests: what exists versus what has been demonstrated

The current six named tests cover:

1. Health HTTP response, absent business routes and unavailable-database response.
2. Repeated migration/seed and persistence after reopening.
3. Foreign keys, integer money constraints and audit update/delete rejection.
4. Transaction rollback and environment mismatch/seed protections.
5. Migration checksum drift rejection.
6. Explicit production database configuration and port validation.

The fifth test's title also mentions future schema versions, but its inspected body changes a checksum; a distinct newer-schema case is not present. Record that coverage gap for P03.3/P03.5 instead of assuming the title proves it.

Earlier session evidence reported all six tests, typechecks, build and compiled/development HTTP/socket smoke checks passed. **Those checks were not rerun in P00.1.** Fresh checks here verified inventory consistency and HTTP reachability only. No new test files were written for a documentation-only slice.

There is no observed automated/browser/hardware evidence for auth roles, invoice calculations, financial allocations, sequence races, refund execution, operational idempotency, sync conflicts, printer recovery, backup restoration or workload acceptance. SRS AT-01–22 remains unaccepted. Design QA describes the prototype and must not be reused as app verification.

## 7. Design-system alignment inventory

Sources used: [package README](../../design-system/README.md), [RMS handoff sections 1–3](../../design-system/docs/rms-ui-handoff.md), [brand tokens](../../design-system/tokens/brand.css), and [prototype QA scope](../../design-system/qa/README.md), compared with `src/client/App.tsx` and `src/client/styles.css`. The visual specification and audit instructions remain governing references from AGENTS.md.

This is a source-level comparison, not a rendered visual/accessibility audit. No user-facing design change was made; screenshot verification of the app is therefore not claimed. Existing deviations are recorded for later review/correction, not approved as exceptions.

| ID | Design requirement | Existing app source | Follow-up owner |
| --- | --- | --- | --- |
| D01 | Midnight/gold/cream brand and semantic RMS tokens | Green `#173e35` sidebar, `#f6f7f3` canvas and manually specified colours | P00.2 assessment; P03.6 implementation |
| D02 | Inter controls and Playfair Display titles, bundled fonts | Segoe UI body and Georgia headings; no design font import | P03.6 |
| D03 | `.ab-rms` scope; documented token integration | Root `app-shell`; CSS imports Tailwind only; global element styling | P03.6 |
| D04 | Wide layout: 208px navigation, 64px header, 24px content padding | 250px navigation, 76px minimum header, 40px content padding | P02.5/P03.6 |
| D05 | Dense labels/body generally >=14px; noncritical metadata 12px | Navigation 13px, status 9px and various 10–12px labels/descriptions | P02.5/P03.6 |
| D06 | Mostly 0–4px corners | Common cards 8px; navigation 7px; other controls 5–6px | P03.6 |
| D07 | Documented 1280/1024/768 layout transitions | Custom max-width 1100/760/420 rules | P02.5/P03.6; later screen phases |
| D08 | Operational navigation/header and workflow states | Overview and setup decisions only; no staff/business-day/lock flow | P04 onward; scope gap rather than permission to fake features |

Existing favourable primitives include English labels, a global 44px minimum button height, visible focus styles, aria-current navigation and textual connection/status cues. These source observations do not prove complete touch-target sizing, contrast, keyboard behaviour, overflow or responsiveness.

## 8. Capability and gap map

| Area | Existing foundation | Still required / planned ownership |
| --- | --- | --- |
| Scope and client decisions | SRS and 13 static open decision entries | Actual approved answers/hardware/commercial evidence: P01 |
| Architecture | Candidate stack and folder layout | Reviewed lifecycle/data/API decisions: P02 |
| Development platform | Dependencies, scripts, build output | Reproducibility and hardening: P03 |
| Staff/security | Staff schema, local binding, response headers | Owner bootstrap, auth/session/RBAC/approvals: P04 |
| Catalogue/settings | Item/variant/table primitives and seed source | Real settings, modifiers, import, authority and approved profiles: P05 |
| Trading/tables/orders | No operational APIs | Days/sessions/orders, snapshots/conflicts/retries: P06/P07 |
| Kitchen/printing | Health reports unconfigured | KOT, durable queue, adapters, KDS: P08/P15 |
| Recovery | No implemented backup workflow | Consistent backups/restore, external copies, financial recovery: P09/P18 |
| Finance | Integer price storage only | Calculations, immutable invoices, payments, credits/refunds/close: P10–P14 |
| Website/Sanity | Design/source reference copies | Authorised operational sync/handoff: P16; sibling project remains separate |
| Reports | Static scope cards only | Reconciled dashboard/CSV/PDF: P17 |
| Release/client operation | Compiled development build | Full verification, service packaging, LAN setup, UAT, training and handover: P19–P22 |
| Maintenance | Planning instructions | Agreed operational support/change process: P23 |

## 9. Review items for the next step

P00.2 should decide what to retain, correct or reconsider based on this inventory. No such decisions are pre-approved here.

- Review existing stack, built-in SQLite driver, schema placeholders and build/package boundaries against the SRS.
- Record the design mismatch explicitly and plan an authorised correction; do not promote the current green scaffold as the design baseline.
- Review training-environment support: current configuration/schema permits only development/test/production, while the delivery plan needs isolated training.
- Review migration test coverage versus titles and require concrete future-schema/failed-migration evidence later.
- Review health semantics: current database check treats a nonthrowing SELECT as healthy without checking whether the installation row exists; detailed integrity/configuration health is not established by it.
- Review client error-state handling: initial HTTP health failures are swallowed while socket state drives connection display; degraded/retry behaviour needs later feature-level verification.
- Review production artifact boundaries: server TypeScript configuration currently includes tests and scripts; `dist/` is not a client installer.
- Establish version-control conventions in P00.4; no Git protection or remote is currently configured.

These are bounded follow-up items, not a complete security/code audit. No fix or architecture replacement was performed during inventory.

## 10. Subphase completion record

| Field | Record |
| --- | --- |
| Subphase | P00.1 — Inventory files and previous work |
| Status | Ready for review |
| User-authorised scope | Start the initial phase; execute its first inventory subphase under AGENTS.md |
| SRS IDs | ENV-01, DEP-01, SUP-03; supporting design review NFR-05/06 |
| Deliverables | This current-state inventory; AGENTS.md progress pointer |
| Schema/config impact | None |
| Fresh verification | File/source inspection; runtime versions; 18 direct dependency versions match; Git detection; database metadata; HTTP 200 and localhost listeners on 4310/5173 |
| Design impact | No UI changes; source-level deviations D01–D08 documented, no design exception granted |
| Prior evidence | Six tests/typechecks/build/socket smoke checks previously passed; not rerun here |
| Limitations | No clean reinstall, fresh test/build run, rendered UI audit, DB content/integrity audit or client hardware/UAT |
| User review | Pending |
| Next eligible step | P00.2 — Review what to retain, after this inventory is reviewed |

Formal progress/decision/risk/individual-requirement tracking files are still P00.3 deliverables. P00 as a whole and milestones M0–M6 remain unaccepted. Stop here for review.
