# P00.2 — What to retain, correct and review later

Date: 16 September 2026. Based on the [P00.1 inventory](current-state.md) and [recorded user decisions](decisions.md).

The user selected retaining the existing stack and correcting it incrementally. This assessment records that direction without implementing future feature phases or claiming client acceptance.

| Area | Disposition | Reason and next work |
| --- | --- | --- |
| React / TypeScript / Tailwind / Vite | Retain | Fits the selected SRS approach; review reproducibility in P03.1 rather than scaffolding again |
| Node / Express / Socket.IO | Retain | Local HTTP and update foundation; add staff authentication and authoritative operational events in their phases |
| SQLite single-server model | Retain | Selected local storage model; prove workload, recovery and independent installation before release |
| Built-in Node SQLite driver | Retain provisionally; validate | No replacement warranted from this inventory alone. P02/P03 review runtime support, transaction behaviour, packaging and live backup; reassess only with evidence |
| Folder layout/shared contracts | Retain and extend | Existing boundaries suffice for foundation; add domain modules incrementally rather than generating all future files |
| Versioned migrations/WAL/FKs | Retain; strengthen verification | Preserve existing applied migration. Add future-schema and failed-migration checks in P03.3; do not reset the development database |
| Initial schema | Retain as foundation only | Staff/catalogue/table records do not implement auth, modifiers, sessions or financial transactions; evolve through reviewed new migrations |
| Environment separation | Correct in P03.2 | Include explicit isolated training support; production must not receive development/training fixtures |
| Setup-only UI/health capability | Retain limited purpose | Do not fake operational screens or counts; replace setup navigation as real modules become available |
| Existing green styling | Correct in P02.5/P03.6 | User chose design-system compliance. Integrate midnight/gold/cream, Inter/Playfair, semantic tokens, `.ab-rms`, specified density/layout and states |
| Health and fetch failure handling | Review/fix in P03.4/P03.6 | Validate installation presence and honest degraded/retry states; do not equate a nonthrowing query with complete integrity |
| Current tests | Retain and extend | Six scaffold tests are useful but do not certify SRS workflows; cover known gaps and add feature tests alongside implementation |
| Build scripts | Retain; review packaging boundaries | Separate production runtime deliverables from tests/development tools when preparing release packaging; `dist/` alone is not an installer |
| Development fixture/data | Preserve | No reset or new production assumptions. Later synthetic table fixtures may use the provisional 10–12 × 4 estimate |
| Git | Initialise now as explicitly authorised | Local `main` repository created; no staging, commit or remote publishing requested/performed |
| Public website | Keep separate | Reference snapshots are not permission to modify the sibling repository |

## Selected scope

Cash and manually verified direct UPI are the initial payment methods. SRS baseline features, including local operation, Sanity menu sync, kitchen work, reporting and recovery, remain planned. Optional gateway, remote access, cloud backup, inventory and other add-ons remain excluded.

Windows 11 is the selected target, but general hardware assumptions do not close inspection/compatibility requirements. Table inventory remains adjustable. Printers have not been purchased; taxes and backup destination are unknown. These decisions do not authorise live trading or satisfy M0.

## Evidence and completion

- Source evidence: P00.1 inventory and the files linked there; no new complete code/security audit claimed.
- User evidence: explicit answers 1–11 recorded in `decisions.md`; stack/design/scope choices need not be re-asked.
- Design applicability: assessment references `design-system/README.md`, RMS handoff and brand tokens through the inventory; no UI change or new visual verification in this slice.
- Changes: planning documentation/progress plus explicitly authorised local Git initialisation. No application/schema/dependency change.
- Status: assessment complete under the user's selected direction; this does not mark P03 fixes implemented or any client milestone accepted.
- Next subphase: P00.3 — complete progress, risk and individual-requirement tracking. Progress/decision records were started here to retain the user's answers; full P00.3 work remains pending.
