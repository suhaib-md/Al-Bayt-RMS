# P05.1 restaurant configuration contract

2 October 2026. Generic pre-opening implementation; client/accountant values and production acceptance remain pending. Requirements: MEN-07/08, DAT-07; access/audit/retry contributions to ACC-03/06 and ORD-09/10.

## Persistence and activation

Migration 5 adds `settings_revisions`. Each row has an immutable ID, increasing revision number, UTC effective/creation timestamps, actor, approver, reason, a validated JSON snapshot and payload format version 1. Update/delete triggers and staff foreign keys preserve historical attribution. Existing migrations and existing master records are untouched. The empty installation has no settings row, version 0 and state `unconfigured`; it is not implicitly unregistered or zero-rated.

A save appends the complete snapshot. `effectiveAt: null` applies at server commit time; an explicit timestamp must be canonical UTC with milliseconds and cannot be backdated. New effective times must be at or after the latest saved revision's effective time. Equal times select the greater revision number. A scheduled revision does not become current before its effective time. The editor explicitly loads the latest saved revision, while the status separately identifies the active revision. Scheduled rows cannot be edited/deleted; a reviewed replacement is another revision at the same or a later effective time.

Financial and nonfinancial settings share the snapshot so a later accepted order/document can reference a single immutable revision ID. Future P07/P10/P11 features must persist that reference and their immutable calculation/document inputs, rather than resolving historical records against current settings. New payload formats must retain a decoder for earlier stored formats. This slice creates no order, invoice, live tax collection or numbering series.

## Validated settings and pending questions

| Domain | Implemented boundary | Deferred client inputs |
| --- | --- | --- |
| Identity | English printable name/address/contact, receipt and optional halal wording; email validation; no certification inferred | Q30/Q36; DEC-04/13 |
| Hours/tables | Unique weekday, explicit closed days, one opening interval per weekday with overnight closing; stable table IDs, unique labels, capacity/zone and archive state | Q21/Q28; DEC-03/07/13; confirm whether split service intervals are needed |
| Printing | Counter/kitchen references, bounded copy counts, pending/simulated/device-verification-pending modes; no device connection or healthy claim | Q05/Q17; DEC-02/13 |
| Day | Optional cutoff reminder, explicit staff clearance, block/approved-exception close proposals, exact optional float/variance values | Q12/Q13/Q28; DEC-07 |
| Permissions | Optional operator discount amount/percentage and narrow owner/operator availability and owner approval proposals | Q06/Q25/Q26; DEC-05; no new operational endpoint is enabled |
| Financial | Explicit registration, number, price basis, final-bill rounding/tie rule and named tax components using integer basis points | Q30-Q33; DEC-04; financial execution and accountant expected examples remain P10/P11 |

`origin: test` labels synthetic data. `origin: configured` records client values supplied by the owner; it does not assert whole-project acceptance. Production rejects test-origin settings. Financial profiles are `pending`, `test` or `approved`: test requires test origin; approval requires configured origin, accountant identity, evidence reference and a nonfuture approval date in Asia/Kolkata. Registered profiles require registration fields and explicit tax components, including explicit zero rates. Unregistered profiles cannot collect a positive tax. Missing registration, price basis or rounding/tie choices prevent a test/approved financial profile. No rate or registration is seeded.

Rupee and percentage entry converts decimal digits to integer hundredths; empty means unanswered, never zero. Safe integer bounds, duplicate identifiers/components, unsupported printable characters, contradictory registration/printing states and combined tax rates above 100% are rejected. Bounds are development validation safeguards, not owner-approved monetary limits. Only core cash/manual UPI remains selected. Backup, sync, invoice numbering, session policy and operational table/day/printer execution remain with their existing owning subphases.

`liveInvoicingEnabled` is always false in this slice. Recording an approval evidence reference is a manual configuration record; it cannot authenticate an accountant or activate production. Final setup must verify that evidence and run approved examples and hardware/UAT checks.

## HTTP and command boundary

All settings routes use the live, unlocked owner session and `settings.manage`. Operators/kitchen receive no settings/contact/financial data, including history or individual revisions. Reads are no-store and use the existing trusted-fetch boundary. Writes additionally require allowed origin and session-bound CSRF.

| Route | Result |
| --- | --- |
| `GET /api/v1/settings` | Active/latest revisions, latest version, pending domains and disabled live-invoicing status |
| `GET /api/v1/settings/history?beforeVersion=N` | Descending read-only snapshots, 20 per page and next cursor |
| `GET /api/v1/settings/revisions/:id` | A retained immutable snapshot |
| `POST /api/v1/settings` | Newly saved revision, or original durable replay result |

The owner reauthenticates through the existing rate-limited approval API. The one-use grant binds `settings.update`, `restaurant-settings`, the intended next revision number (`expectedVersion + 1`) and the exact reason. Version 0 therefore binds the first intended revision, 1. The service checks current permissions and optimistic version before mutation. Grant consumption, settings insertion, requester/approver audit and durable result commit in one SQLite transaction; rollback preserves the unused grant. The consumption helper requires an active transaction and rechecks the approver's active owner/lock state.

Writes require a UUID `Idempotency-Key`. The persisted fingerprint covers validated expected version, effective time, reason and settings; the secret approval token is excluded from both fingerprint and result. A same-key/same-intent retry returns the original revision after current session/access checks, even after grant consumption/expiry or process restart. A changed intent conflicts. Failed/stale writes create no successful result. There is no printing or network work inside the transaction.

## Operator interaction and design

Owner Settings navigation uses the existing shell. Sections reuse semantic panels, fields, chips, badges and persistent feedback; no new design theme is introduced. Pending values stay visible. English field errors link to the controls and appear in a focused summary. Save requires fresh masked owner confirmation, shows pending, and announces success only after the persisted acknowledgement. A lost response freezes the submitted body and retains its retry identity; disconnected edits cannot be submitted. Internal workspace navigation preserves the current draft; browser departure warns about unsaved/unconfirmed work. Reload replaces the draft only after explicit confirmation when needed. Read-only history shows previous values without silently restoring them.

Sources: design-system README/evidence labels; RMS handoff sections 1-5/7 and Settings guidance; visual specification identity/typography/spacing/motion; components sections 1/4/6; audit interaction/contrast fixes; brand/RMS/Tailwind/JSON tokens; visual reference RMS/control specimens and `qa/1440-settings.png`. The shared shell is aligned to the prescribed 208px desktop navigation and 64px header. Verification and limitations: [P05.1 evidence](../testing/p05-1-configuration-evidence.md).

P06.1 extension (5 October 2026): optional legacy-compatible day.openingDateWindowDays (nullable 0–30) and limits.businessDayOpener (pending/owner/operator) are validated and exposed in the owner form/history. Missing fields stay omitted in immutable legacy payloads and durable request fingerprints; effective consumers use explicit pending development fallbacks. See [business-day opening](business-day-opening.md) for exact policy, production gate, snapshot and verification behavior.

P06.2 extension (9 October 2026): table array order drives the simple grid. Move controls alter draft order without replacing IDs, and saved table IDs cannot be removed/replaced in a new revision; archive them. Owner approval, effective times, old payload/result compatibility and immutable history remain the existing settings boundary. See [table-grid contract](table-grid.md) for projection and later session-history obligations.

P14 extension (22 December 2026): optional `day.cashMovementApprovalPaise` (blank means that every movement needs the owner) and `limits.businessDayCloser` (pending/owner/operator; pending means the owner only) are in the owner form and history. `day.varianceLimitPaise` and `day.carryForward` now take effect. Older saved settings are unchanged. See [day close](business-day-close.md).
