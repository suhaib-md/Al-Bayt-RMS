# Al Bayt Restaurant Management System

Local-first RMS development foundation based on **AB-RMS-SRS-002 v2.0**. This repository stays separate from the public website in `../albayt/`.

## Development plan

Follow [AGENTS.md](AGENTS.md) for the complete phased plan, dependencies, subphase tasks, review gates and SRS acceptance mapping. P00 preparation is complete, including risks, individual requirements and repository conventions; see [progress](docs/planning/progress.md). P03 engineering foundation is complete and accepted for development progression; next is P04.1 owner setup. See the [P03 completion evidence](docs/testing/p03-completion.md) and [foundation guide](docs/development-foundation.md). Client milestones remain unaccepted.

## Quick start

The restaurant is pre-opening. Development can proceed with configurable assumptions under AGENTS.md Section 1.5; unresolved business questions are collected in the [client questionnaire](docs/planning/client-questionnaire.md) for final configuration before go-live. See [pre-opening workflows](docs/planning/preopening-workflows.md). Next planned subphase is P04.1; client approvals remain pending.

Requires Node.js **24.18.0 or later in the 24.x line** and npm. Dependencies are pinned in `package-lock.json`.

```powershell
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

Open **http://127.0.0.1:5173**. API health: **http://127.0.0.1:4310/api/health**. Stop with Ctrl+C; Windows watch termination can leave an ownership lock, so follow the [guarded recovery procedure](docs/development-foundation.md) if restart reports ownership unavailable. Seed is optional and repeatable: it creates a TEST-labelled menu item and table, with no users, passwords or sales. The setup screen shows health and scope, not a catalogue editor.

Defaults work without `.env`. Copy `.env.example` to `.env` to customise configuration. All services bind to localhost until authentication and LAN HTTPS are implemented.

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
- Installation, staff, menu, variant, table and append-only audit schema primitives; prices stored in integer paise.
- Development/training labelled fixtures, environment validation, tests and reproducible build commands.
- Explicit unconfigured status for printers, backups and Sanity.

**This is project setup, not completed M1 or a system ready for trading.** Staff authentication, operational APIs, orders, KOT/KDS, billing/payments, print adapters, reports, backups/restore and Sanity sync remain unimplemented. Tax and client-policy decisions remain open.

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

This folder is a separate Git repository on `main` with an `origin` remote. P03 is recorded as a reviewed local checkpoint; no push, release or deployment is implied. See [recorded decisions](docs/planning/decisions.md) and [current progress](docs/planning/progress.md).
