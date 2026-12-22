# P06.1 — Explicit business-day opening

5 October 2026. Development implementation for DAY-01/02, with DAT-01–03, ACC-03 and SEC-01/07 safeguards. This slice supplies the opening foundation only; table sessions, orders, cash movements, closing and client acceptance remain later work.

## Authoritative opening

`GET /api/v1/business-day` returns the current active opening, latest day version, current/latest settings versions, server UTC timestamp, Asia/Kolkata date, allowed opening dates and reminder status. Owner and operator sessions may read it; kitchen accounts receive 403 and no cash data. Reads do not extend idle sessions.

`POST /api/v1/business-day/open` requires a live unlocked session, allowed origin, CSRF and UUID `Idempotency-Key`. The strict body contains an explicitly selected ISO trading date, integer counted opening float in paise, `confirmed: true` and expected day/latest-settings/effective-settings versions. Blank cash is not zero; zero must be entered explicitly. A configured float is only a reference and never fills the counted cash field.

The default pending permission allows only the owner during development. Effective `limits.businessDayOpener` may allow operators. Production requests always reject with `ACTIVATION_REQUIRED`; there is no bypass or production activation flag in this slice. Every nonproduction opening is permanently labelled `test`, even with configured settings. P20/P21 must implement and verify the genuine activation boundary and additive production schema before live trading.

The worker runs an atomic command: recheck access, reject another active day, validate expected versions and opening date, insert immutable opening facts and the unique location marker, append staff-attributed audit and commit the durable result. Same actor/key/body retries return the original result after restart; changed bodies conflict. Replays still require current access. Competing requests return one success and one `DAY_ALREADY_OPEN`. Failed persistence rolls back facts, marker, audit and result together.

## Configuration and explicit assumptions

Settings add two validated fields without rewriting old revisions:

- `limits.businessDayOpener`: optional legacy field; new proposals start `pending`, with `owner`/`operator` choices.
- `day.openingDateWindowDays`: optional nullable integer 0–30. Zero allows only the current server IST date; no future date is allowed. Pending/missing uses a labelled development window of today/yesterday.

Legacy omissions stay omitted during validation/storage so prior settings request fingerprints and immutable JSON remain compatible. Effective consumers use conservative fallback values. New settings/history UI shows these values and pending state; changes use the existing fresh owner approval and effective-dated revisions. New saves and both current/scheduled policy changes invalidate a stale opening review.

Each day snapshots effective settings revision, policy and pending assumptions. Later edits cannot change its date, counted float, opener, timestamp or reminder. Dates support 2000–9998, and counted float is bounded to 1,000,000,000 paise for this development contract. Confirm actual backdate/permission/cash bounds with Q26/Q28 and DEC-05/07 before activation.

Cutoff is nullable; no unanswered 04:00 value is silently assumed. An explicit 04:00 setting schedules a reminder at 04:00 IST on the calendar day after the selected trading date. The authenticated API computes whether the reminder is due, and the active panel refreshes every 30 seconds. Midnight, the cutoff and elapsed days never close, reset or reassign a day. Confirm reminder/calendar policy in Q28. No tax or accounting approval is implied by an opening.

## Persistence and migration

Additive migration 7 creates immutable `business_days` and the single-location `active_business_day` marker. Opening facts contain UUID/version, location `main`, explicit date, exact float, staff FK/name snapshot, canonical UTC opening time, optional settings FK and policy JSON. The location primary key enforces at most one active day. Migration preserves schema-6 settings/catalogue/audit and durable results; no applied migration changed.

P06.1 exposed no close, delete or reset operation. Since P14 (migration 16) the marker can be removed only by a recorded [close](business-day-close.md), and a closed day cannot become active again. The next opening date cannot be before the last closed date; the same date may be used for a separate day. Changing the opening record to represent a close is prohibited. Rehearsal tests use independent temporary installations; do not erase an existing database to open another day. Existing production installs require the established stopped-service maintenance migration, environment check and later recovery/release gate.

## UI and design verification contract

Overview adds an empty opening panel and a saved-day panel, with day context in the staff header. Dates/amounts remain explicit, focusable and labelled. The component remains mounted across workspace navigation. Loading freezes fields/actions, a failed read cannot authorize a new opening, disconnection freezes writes, conflict requires reload, and an uncertain save holds identical body/key for retry. Reload warns before discarding edits or an uncertain request; browser exit warns while edits remain. A reload can verify a saved opening without a second mutation.

Design sources: `design-system/README.md` evidence labels; `rms-ui-handoff.md` Sections 2–5 (navigation/day context, Overview empty-day guidance, forms, semantic statuses and responsive/accessibility); `visual-spec.md` identity/typography/spacing/motion; `components-and-interactions.md` forms and RMS reuse/states; `audit-and-differences.md` interaction fixes; brand/RMS/Tailwind/JSON tokens, visual reference and `qa/1440-overview.png`/`1440-settings.png`. Existing `.ab-rms` shell, white/sand panels, gold actions, midnight exact amounts, 400-weight Playfair titles, 16px Inter panel headings, strong control borders/focus, ≥44px hit areas and reduced motion are retained. No new asset or materially different pattern.

Actual rendered comparisons and state evidence belong in [P06.1 verification](../testing/p06-1-business-day-evidence.md). Overview financial summary cards remain deferred until their authoritative features exist; no synthetic sales/collections are presented as operational data. This is not client/device acceptance.
