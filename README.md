# Al Bayt Restaurant Management System

Local-first RMS development foundation based on **AB-RMS-SRS-002 v2.0**. This repository stays separate from the public website in `../albayt/`.

## Development plan

Follow [AGENTS.md](AGENTS.md) for phased scope, dependencies and acceptance gates. P03/P04/P05 and P06.1 are reviewed local checkpoints; P06.1 is committed as `4a99b7d`. P06.2 table configuration/grid is implemented; see [progress](docs/planning/progress.md), [table-grid contract](docs/architecture/table-grid.md) and [P06.2 evidence](docs/testing/p06-2-table-grid-evidence.md). Final client configuration, owner recovery, hardware and production activation remain pending. P06.3 onward has not started; client milestones remain unaccepted.

## Quick start

The restaurant is pre-opening. Development can proceed with configurable assumptions under AGENTS.md Section 1.5; unresolved business questions are collected in the [client questionnaire](docs/planning/client-questionnaire.md) for final configuration before go-live. See [pre-opening workflows](docs/planning/preopening-workflows.md). The owner is currently unavailable, so real owner/staff accounts, verified owner recovery, the final DEC-05 permission/approval matrix and production activation are suspended. P04 uses isolated synthetic identities only; client approvals remain pending.

Requires Node.js **24.18.0 or later in the 24.x line** and npm. Dependencies are pinned in `package-lock.json`.

```powershell
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

Open **http://127.0.0.1:5173**. API health: **http://127.0.0.1:4310/api/health**. Stop with Ctrl+C; Windows watch termination can leave an ownership lock, so follow the [guarded recovery procedure](docs/development-foundation.md) if restart reports ownership unavailable. Seed is optional and repeatable: it creates a TEST-labelled menu item and table, with no users, passwords or sales. The seed remains legacy scaffold data; the protected Settings and Menu screens maintain the versioned configuration/catalogue. Overview supports isolated test-day opening; Tables displays saved configuration with seating still unavailable.

Defaults work without `.env`. Copy `.env.example` to `.env` to customise configuration. All services remain bound to localhost until LAN HTTPS, installation controls and actual-device validation are completed.

## Verify and build

```powershell
npm run check
npm start
```

`check` runs database/API tests, strict TypeScript checks and the build. `npm run check:all` additionally verifies the shell using locally installed Microsoft Edge. `start` serves compiled UI/API at **http://127.0.0.1:4310**; the default environment remains development. Built assets have no CDN dependency. `dist/release-manifest.json` records runtime and dependency versions. `dist/` alone is not an installer: Node and runtime dependencies are still required.

Production-mode validation requires `RMS_ENV=production`, an explicit separate `RMS_DATABASE_PATH`, and `npm run db:migrate` with `RMS_MAINTENANCE=true` while the service is stopped. Clear maintenance mode before startup. Production startup validates migrations without applying them and never seeds data. Database environment markers reject accidental cross-environment use.

## Setup status

- React, TypeScript, Vite and Tailwind responsive English interface.
- Express API and Socket.IO health updates/reconnect handling.
- SQLite with WAL, full synchronous writes, foreign keys, strict tables and transactional migrations with checksums.
- Installation, staff, session, authentication-attempt, approval, menu, variant, table and append-only audit records; prices stored in integer paise.
- One-time local owner bootstrap, named staff lifecycle, salted adaptive credential hashes, revocable/idle-lockable sessions, CSRF/origin protection, server-side capabilities, five-failure lockout and exact short-lived approval grants.
- Owner-only versioned settings, fresh save confirmation, immutable history, scheduled effective dates, safe retry/conflict handling and explicit pending/test tax configuration. Saving settings does not activate trading.
- Local catalogue with stable portions, validated modifiers and explicit charges, staged atomic imports, approved expiring local price overrides, permission-controlled availability and responsive owner/operator menu screens. [P05 evidence](docs/testing/p05-completion.md) records verification; selection review does not save an order.
- Explicit day opening and durable attributed table sessions, grouped transfer, reviewed atomic merge, bill request and explicit guarded departure/clearance. [Phase 6 evidence](docs/testing/p06-completion.md) records development verification; actual kitchen/financial producer acceptance remains conditional on later phases.
- Development/training labelled fixtures, environment validation, tests and reproducible build commands.
- Explicit unconfigured status for printers, backups and Sanity.

**This is not completed M1 or a system ready for trading.** The P04 access boundary is a development implementation, not a real-account or LAN activation. Operational order, KOT/KDS, billing/payment, print, report, backup/restore and Sanity workflows remain unimplemented. Owner recovery, tax and client-policy decisions remain open.

See [development/deployment notes](docs/development.md) and [implementation plan and decision register](docs/implementation-plan.md).

## UI design reference

The [offline visual reference](design-system/visual-reference.html) contains the extracted website palette, typography, components and layout specimens, plus proposed RMS screens. The [package guide](design-system/README.md) links the full visual specification, component inventory, RMS handoff, reusable CSS and machine-readable tokens. These are design deliverables; they do not mark an application implementation phase as accepted.

## Requirements documents

- Current client review SRS: [PDF](docs/requirements/Al%20Bayt%20RMS%20Software%20Requirements%20Specification%20v2.0.pdf) and [HTML](docs/requirements/Al%20Bayt%20RMS%20Software%20Requirements%20Specification%20v2.0.html).
- Editable specification and document generator: `docs/requirements/source/`.
- Document checks, preview renders and unverified Word drafts: `docs/requirements/qa/`. These are internal working files, not client deliverables.
- Earlier requirements: `docs/archive/`.

## Working folders

| Folder | Purpose |
| --- | --- |
| `src/client/` | Staff UI and styles |
| `src/server/` | Local API, configuration, database and migrations |
| `src/shared/` | Shared contracts and SRS scope metadata |
| `tests/` | Isolated database and HTTP integration tests |
| `scripts/` | Database commands and release manifest generation |
| `data/` | Local development data only; database files must not be committed |
| `docs/` | Requirements and project documentation |

## Confirmed constraints

- Al Bayt is a Muslim halal restaurant.
- All operational printing is in English.
- Develop and test on the developer's laptop, then install locally on the client's laptop.
- The client installation must operate independently of the developer's laptop.
- Keep the existing `../albayt/` webapp repository separate.

Resolve SRS Section 19 decisions before production configuration; generic development follows the pre-opening exception. Windows 11 is the selected target; actual client hardware remains unverified. Use test data locally and keep production credentials and customer records out of source control.

This folder is a separate Git repository on `main` with an `origin` remote. Reviewed P05 (`5748303`), P06.1 (`4a99b7d`) and P06.2 (`a3fa776`) are local checkpoints. Phase 6 development is complete for review, with actual financial/kitchen integration acceptance conditional on the later producer phases. P07 has not started. No push, release or deployment is implied. See [recorded decisions](docs/planning/decisions.md) and [current progress](docs/planning/progress.md).
