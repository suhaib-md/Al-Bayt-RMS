# Al Bayt Restaurant Management System

Local-first RMS development foundation based on **AB-RMS-SRS-002 v2.0**. This repository stays separate from the public website in `../albayt/`.

## Development plan

Follow [AGENTS.md](AGENTS.md) for phased scope, dependencies and acceptance gates. P03–P09 are reviewed for development progression; Phases 10–13 are accepted for development progression (`8e12bf1`). All P14.1–P14.5 development is implemented, verified and ready for review; see [progress](docs/planning/progress.md), [close contract](docs/architecture/business-day-close.md), [Phase 14 evidence](docs/testing/p14-completion.md) and the [M2 review record](docs/testing/m2-review.md). Next eligible after review is P15.1. Final client configuration, accountant-approved tax rules, owner recovery, hardware, a separate backup destination and production activation remain pending; client milestones remain unaccepted.

## Quick start

The restaurant is pre-opening. Development can proceed with configurable assumptions under AGENTS.md Section 1.5; unresolved business questions are collected in the [client questionnaire](docs/planning/client-questionnaire.md) for final configuration before go-live. See [pre-opening workflows](docs/planning/preopening-workflows.md). The owner is currently unavailable, so real owner/staff accounts, verified owner recovery, the final DEC-05 permission/approval matrix and production activation are suspended. P04 uses isolated synthetic identities only; client approvals remain pending.

Requires Node.js **24.18.0 or later in the 24.x line** and npm. Dependencies are pinned in `package-lock.json`.

```powershell
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

Open **http://127.0.0.1:5173**. API health: **http://127.0.0.1:4310/api/health**. Stop with Ctrl+C; Windows watch termination can leave an ownership lock, so follow the [guarded recovery procedure](docs/development-foundation.md) if restart reports ownership unavailable. Seed is optional and repeatable: it creates a TEST-labelled menu item and table, with no users, passwords or sales. The seed remains legacy scaffold data; the protected Settings and Menu screens maintain the versioned configuration/catalogue. With explicit TEST configuration, Overview opens a test day, Tables manages seated parties and POS saves dine-in/takeaway orders without dispatch.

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
- Durable TEST order references and immutable accepted prices/choices, optional anonymous takeaway/manual WhatsApp/parcel details, configured quantity bounds, save/hold/resume, exact retry/outcome recovery, explicit concurrent-edit review and reasoned approved unsent cancellation/history. [Phase 7 evidence](docs/testing/p07-completion.md) records 76 backend tests and 82 distinct browser scenarios; totals remain provisional menu-price sums.
- Incremental TEST kitchen tickets for unsent quantities only, linked approved amendments with acknowledgement, durable print requests with honest failed/uncertain states and owner-reviewed DUPLICATE reprints. [Phase 8 evidence](docs/testing/p08-completion.md) records 85 backend tests and 92 browser scenarios; delivery uses a labelled simulator and paper status is always unknown until a real printer is selected and tested.
- Verified backups at least hourly and on request, policy-based retention, checksum-verified copies to a separate destination with truthful alerts when it is away, and a recovery command that restores only into a new isolated location. [Phase 9 evidence](docs/testing/p09-completion.md) records 109 backend tests and 102 browser scenarios; no separate destination or recovery target is client-approved yet.
- An exact integer-paise calculation engine for line amounts, bill discounts, tax-exclusive and tax-inclusive TEST profiles, final rounding, item-quantity splits and partial credits, with operator discount limits and a read-only server-side bill preview. [Phase 10 evidence](docs/testing/p10-completion.md) records 150 backend tests and 26 hand-derived cases; nothing is accountant-approved.
- TEST draft bills, immutable numbered invoices, item-quantity splits, business particulars and final/DUPLICATE receipts, with a Bills screen. Issuing is one transaction, so a refused or failed issue uses no number. [Phase 11 evidence](docs/testing/p11-completion.md) records 172 backend tests and 113 browser scenarios.
- TEST payments: cash with change, UPI that stays unpaid until someone checks the restaurant's own account, mixed and equal-share payments, corrections with owner approval, and a Payments to check list for unverified UPI, reused references and statement differences. [Phase 12 evidence](docs/testing/p12-completion.md) records 195 backend tests and 126 browser scenarios. No bank, gateway, card terminal or real drawer is connected.
- TEST credit notes in their own number series, refunds that need owner approval and evidence and can be retried after a failure, and whole-order cancellation that is refused until the kitchen, invoice and money are settled. [Phase 13 evidence](docs/testing/p13-completion.md) records 218 backend tests and 136 browser scenarios.
- TEST cash put in and taken out, expected against counted cash, and one permanent business-day close that lists open work, lets the owner carry it over to a named person, and asks for a backup. [Phase 14 evidence](docs/testing/p14-completion.md) records 245 backend tests and 141 browser scenarios.
- Development/training labelled fixtures, environment validation, tests and reproducible build commands.
- Explicit unconfigured status for printers, the separate backup destination and Sanity.

**This is not completed M1 or a system ready for trading.** Staff/session/order writes are TEST development implementations with production activation blocked. The full kitchen display, real printing, reports, in-place restore and live Sanity workflows remain unimplemented. Owner recovery, tax and client-policy decisions remain open.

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

This folder is a separate Git repository on `main` with an `origin` remote. Phase 13 (`8e12bf1`) is pushed; Phase 14 development is complete for review, with accountant approval (DEC-04) and the close policy (DEC-07) still pending. No release or deployment is implied. See [recorded decisions](docs/planning/decisions.md) and [current progress](docs/planning/progress.md).
