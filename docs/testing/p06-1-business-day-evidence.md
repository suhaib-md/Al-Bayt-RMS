# P06.1 — Business-day opening evidence

5 October 2026. User scope: review/commit P05, then the next eligible subphase. P05 is committed locally as `5748303`; this P06.1 deliverable is ready for development review. P06.2–P06.5 have not started. Client acceptance, M1 and production activation remain pending.

## Delivered behavior and requirements

DAY-01: explicit IST trading date, exact counted cash, opener/UTC timestamp, one active day per location, server permission/configuration checks and durable atomic opening. DAY-02: midnight/cutoff preserve date/state; explicitly configured cutoff displays a reminder only. DAT-01–03 and SEC/ACC safeguards contribute immutable persistence, audit, replay, live authorization, rollback and environment isolation. AT-14 covers the opening/midnight subset only; cash movements, reconciliation, close and backup remain P09/P14.

Files/contracts: [opening architecture](../architecture/business-day-opening.md), shared opening/settings contracts, `business-day.ts`, worker/executor/API, migration 7, Overview/header panel, owner policy fields and focused domain/HTTP/browser tests. No applied migration changed; no existing database was erased or activated.

## Environment and verification

Developer Windows workspace, Node 24.18.0, pinned dependencies and Microsoft Edge via Playwright. Backend tests use in-memory/temporary TEST databases; each browser suite uses a distinct temporary TRAINING installation with synthetic identities/settings. No real owner/client data, Sanity, printer, public site, remote push or deployment. Production rejection is verified against the service policy; actual production installation/activation remains unperformed.

| Check | Actual result |
| --- | --- |
| Backend `npm run check:all` stage | 52/52 tests pass, including 7 new domain/HTTP scenarios; unchanged existing checks retain their scope |
| Final `npm run build` | Both strict TypeScript checks, client/server build and release manifest pass |
| Final `npm run test:browser` | 21 access/settings + 10 catalogue + 9 business-day scenarios; final results in [summary](evidence/p06-1/verification-summary.json) |
| Persistence/upgrade | Reopen preserves opening and exact replay; migration 6→7 retains settings JSON, catalogue, audit and old settings command fingerprints/results |
| Race/rollback | Concurrent owner/operator HTTP opens produce 201/409 with one day/marker/audit; forced audit failure leaves no partial facts/marker/result |
| Date/float/policy | Invalid dates/future dates/blank or fractional paise/missing confirmation reject; explicit zero and 29-paise boundaries pass; alternate 0/3/30-day windows and effective/scheduled settings conflicts pass |
| Midnight/cutoff | 23:59→00:01 and 03:59:59→04:00 IST preserve the same opening/date/float; no automatic close, reset or repeat audit; later settings cannot rewrite the opening snapshot |
| Access/failure | Kitchen cash access, bad origin/CSRF, missing UUID, locked/revoked replay and production activation reject; read polling does not extend idle sessions |
| Static documentation/source checks | 14 Markdown files / 271 local links pass, all 208 SRS IDs remain mapped, Git diff whitespace check passes |

The initial new unit checks needed corrections to their lock-message expectation and to use another device for revocation (the established revocation action preserves its invoking session). Subsequent backend runs pass. Browser regression also exposed delayed websocket disconnection: the shared health hook now clears connection state on a browser offline event and probes/reconnects the local service. It does not infer internet availability as a prerequisite for local operation. Access/settings offline/reconnect checks pass with this correction. A catalogue test was scoped to its visible screen because the opening panel remains mounted while hidden. No unresolved defect from these failures remains in the delivered slice.

## Rendered design evidence

Design sources/sections and affected states are recorded in the [opening contract](../architecture/business-day-opening.md). Current screenshots use synthetic data in [evidence/p06-1](evidence/p06-1/). Comparison references are `design-system/qa/1440-overview.png`, `1440-settings.png` and the handoff/component/token specifications, with the existing approved typography adaptation. No design exception.

- Empty/invalid and saved-day panels at 1366×768, 1024×768, 768×768, 390×844 and 683px reflow: no horizontal page overflow, wrapped dates/labels, desktop shell retained and mobile drawer/one-column controls.
- Opening inputs/buttons ≥44px, checkbox label ≥44px, visible keyboard focus, labelled native date/decimal fields, linked errors, persistent masked-free ordinary opening confirmation and reduced-motion transitions.
- Rendered saved-day text contrast ≥4.5:1 in the sampled panel; midnight money at 20px with exact decimals; cream canvas, white/sand panels, gold actions and readable semantic reminder/error states.
- Empty, invalid, loading, service error, disconnected, conflict, saving, unconfirmed frozen same-body/key retry, saved/reminder and kitchen-exclusion states. Owner date-window/permission controls are rendered at desktop/tablet/mobile, validated and saved; the prior opening snapshot remains unchanged.
- Desktop empty and mobile saved panels visually inspected against the references: no clipped controls, no whole-panel fading or invented transaction totals. Opening creates no sale, payment or table session.

## Remaining obligations and next slice

Q26/Q28 and DEC-05/07 remain pending: final opening authority, allowed trading-date window, actual float/bounds and reminder/calendar convention. The pending development policy is owner-only and today/yesterday, visibly labelled; no cutoff is assumed. Every nonproduction day is TEST. Production opening is disabled until the reviewed setup/go-live gate. Closing is deliberately unavailable until P14 adds a validated audited transition; do not reset data for another demonstration.

Next eligible subphase after this review: **P06.2 table configuration/grid**. Table sessions/transfer/clearance, financial cash/close, backup, hardware and final client UAT remain separate work.

9 October review update: the user requested review and a local checkpoint followed by P06.2. The [development review](p06-1-review.md) records the date-window recovery correction and fresh verification; the 5 October evidence above remains historical.
