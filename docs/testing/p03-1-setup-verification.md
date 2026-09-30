# P03.1 - Setup reproduction evidence

17 September 2026. Status: ready for review. Scope: first P03 subphase only; no application implementation change was needed.

## Environment and prerequisites

Windows developer workspace at a path containing spaces; Node v24.18.0, npm 10.9.0. Existing package versions and lockfile retained. P02 design pack and recorded pre-opening decisions supplied prerequisites; proceeding to this slice does not imply client approval. Relevant requirements: ENV-01 through ENV-06 and DEP-01 through DEP-04; this is foundation evidence, not acceptance of their complete deployment requirements.

## Commands and actual results

| Check | Actual result |
| --- | --- |
| node --version / npm --version | v24.18.0 / 10.9.0 |
| npm ci --offline --no-audit --no-fund | Clean locked install: 168 packages added; no dependency updates |
| npm run check | Six tests passed; both TypeScript checks, Vite client build, server compilation and release-manifest generation passed |
| npm run dev | API watch and Vite started; direct API and proxied health returned 200; both HTML endpoints returned 200; proxied WebSocket emitted system:health |
| Ctrl+C development stop | Windows wrapper exited 1 with batch termination prompts; subsequent compiled launch reused API port successfully, and final TCP checks confirmed both ports closed |
| npm start | Compiled startup using the same isolated test DB succeeded; health 200/no-store, HTML and built JS asset 200, unimplemented POST /api/orders 404; WebSocket health passed |
| Ctrl+C compiled stop | Windows wrapper exited 1 after interruption; API port closed |
| Post-stop checks | Ports 14310 and 5173 refused connections; read-only PRAGMA integrity_check on isolated test DB returned ok |
| Ignore checks | Test database and generated release manifest ignored by Git |

First sandboxed install failed with spawn EPERM, a subprocess permission restriction. The identical offline command succeeded outside the sandbox. Tests/build and startup also ran with authorised subprocess access. This is not an application failure or a reason to change dependencies. No remote fetch/audit or upgrade was performed.

## Reproduce startup checks safely

From the repository root, use the following session-local variables before either startup command:

~~~powershell
$env:RMS_ENV='test'
$env:RMS_PORT='14310'
$env:RMS_DATABASE_PATH='data/p03 setup verification/test.sqlite'
npm run dev
# Stop with Ctrl+C before running the compiled application.
npm start
~~~

Build first with npm run check. Do not run the two modes concurrently on the same database. Ensure ports are free before starting; do not stop unrelated processes. Vite uses port 5173. No .env was present; the documented optional-file fallback worked. Environment overrides and a DB path with spaces worked in both modes. Existing development data was not opened or migrated by these startup checks. The isolated database remains ignored for inspection.

Assertions used HTTP fetch and socket.io-client against local endpoints. Existing automated database tests separately cover records surviving reopen, rollback, constraints, migration drift and environment mismatch. Startup probes introduced no business transactions.

## Design and remaining limits

No user-facing design change: only reproduction, transport checks and documentation. Design-system README/package evidence rules and AGENTS section 1.4 apply; no labels, states or API contracts changed. No screenshots or visual acceptance claimed. Existing scaffold drift and DS-01 remain for P03.6.

This is not proof of a graceful Windows service shutdown, crash recovery, browser interaction, production isolation, installer readiness or client-device performance. Ctrl+C process termination and subsequent integrity were observed; P20 service lifecycle verification remains required. Dedicated DB executor, training isolation and other P02 targets are future slices. Next: P03.2 configuration and environment isolation.
