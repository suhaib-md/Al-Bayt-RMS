# M1 review record

Prepared 11 October 2026 at the end of Phase 9. **Status: ready for user review. M1 is not accepted.** No client, accountant or hardware sign-off exists, and M0 was never formally approved; development proceeded under the pre-opening exception in AGENTS Section 1.5.

M1 asks for a demonstration of staff roles, menu, tables, saved orders, basic kitchen tickets and a verified consistent backup, with core operations working without internet.

## What was demonstrated

All evidence is from the developer computer with labelled TEST/TRAINING data. Nothing below was run on client equipment.

| M1 item | How it was shown | Evidence | Equipment |
| --- | --- | --- | --- |
| Unique staff roles | Owner, operator and kitchen accounts sign in separately; the kitchen account is refused orders and backups at the server; the operator has no Settings or backup access | [P04 evidence](p04-development-evidence.md); M1 scenario in `tests/browser/backup.spec.ts` | Developer computer |
| Local service | The application, fonts and data are served from the local service; the M1 scenario recorded no request to any other address | [P09 evidence](p09-completion.md) | Developer computer; not physically disconnected |
| Catalogue | Menu with portions and extras browsed and used for order entry | [P05 evidence](p05-completion.md); M1 scenario | Developer computer |
| Tables | Table grid shown; seating, transfer and merge verified earlier | [P06 evidence](p06-completion.md); M1 scenario | Developer computer |
| Saved and held orders | A held order and an open order saved and read back | [P07 evidence](p07-completion.md); M1 scenario | Developer computer |
| Incremental kitchen tickets | Two items dispatched, one added in POS and dispatched: two tickets, the second containing only the addition | [P08 evidence](p08-completion.md); M1 scenario | **Print simulator only** — no printer |
| Verified consistent backup | Manual backup verified in the browser; scheduled, concurrent-write and failure cases in tests | [P09 evidence](p09-completion.md); [screenshot](evidence/p09/m1-backup-verified.png) | Developer disk only — **no separate destination** |
| Restore | The recovery command restored that backup into an isolated location with every record count matching | [Drill output](evidence/p09/m1-recovery-drill.txt) | Developer computer |

Automated totals at this point: 109 backend tests and 102 browser scenarios pass.

## Simulated versus actual

| Area | Simulated or development-only | Actual client evidence |
| --- | --- | --- |
| Printing | Labelled simulator; paper status always unknown | None. No printer selected (DEC-02/13) |
| Separate backup destination | TEST folder on the same drive, reported as same drive | None. Destination not chosen (DEC-08) |
| Laptop, network, second device | Developer computer, loopback only | None (DEC-01–03) |
| Staff, menu, tables, policies | Synthetic accounts and TEST settings | None. Client answers deferred to the questionnaire |
| Working without internet | No off-machine request observed; no outbound integration exists yet | Not tested with the network physically disconnected |
| Recovery drill | Automated restore with TEST data | No owner-guided restore; no timed drill |

## What M1 does not cover

These remain required for the baseline. Reaching M1 does not waive any of them.

- **Guards waiting on billing and payments.** Table release and order completion are checked against unsent and unbilled work only. Their prepaid, settlement and close conditions (TBL-05, ORD-06/08–10, AT-11) need P11–P14.
- **Kitchen display.** Preparing/ready/served states, partial readiness, timers, sound and reconnect recovery are P15. Kitchen staff currently see tickets and acknowledge amendments only.
- **Real printing.** No hardware adapter exists; width, encoding, cut and drawer are untested.
- **Recovery beyond an isolated copy.** Replacing a live installation, maintenance mode, pre-restore snapshot, invoice number reconciliation and back-entry are P18. Backup at day close needs P14.
- **A separate backup copy.** Until a destination is chosen and tested, a failure of the computer would lose all data.
- **Money.** No tax calculation, invoice, payment, refund or close exists. Totals shown are provisional menu-price sums.
- **Client decisions.** All of DEC-01 to DEC-13 that depend on the client remain open in the [questionnaire](../planning/client-questionnaire.md).

## Checks the reviewer may want to repeat

1. `npm run check` — expect 109 tests passing and a successful build.
2. `npm run test:browser:backup` — expect 10 scenarios passing, including the M1 rehearsal.
3. Disconnect the computer from the internet, run `npm start` and repeat sign-in, an order, a kitchen ticket and **Back up now**. This manual step has not been done.

## Review outcome

To be recorded by the user. Until then M1 remains unaccepted.

| Reviewer | Date | Outcome | Notes |
| --- | --- | --- | --- |
|  |  |  |  |

Next eligible subphase after review: **P10.1 — turn approved financial rules into examples**. It depends on accountant inputs (DEC-04), which are open; under the pre-opening exception it can proceed only with labelled test profiles and must not present any rate, registration or rounding rule as approved.
