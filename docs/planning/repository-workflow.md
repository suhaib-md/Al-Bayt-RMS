# P00.4 — Local repository discipline

Recorded 16 September 2026 under the user's request to complete P00. These conventions apply to this RMS folder only. They do not initialise, modify or publish the sibling website.

## Repository state

- Local Git repository exists at the RMS workspace root, on `main`.
- At the original P00 review on 16 September 2026, no remote or source commit existed. That statement is historical, not the current repository state.
- Current update, 30 September 2026: `origin` is configured, `main` is based on the initial 17 September checkpoint, and the reviewed P03 close-out is being recorded as the next local checkpoint. No push or publication is implied.
- Current update, 2 October 2026: P03 is committed as `ab77ca6`. The user requested a local checkpoint of all completed P04 development work and an assessment of the next client-independent slice. P04 client acceptance and owner-dependent configuration remain pending; no push or publication was requested.
- Current update, 5 October 2026: P04 is committed as `068db3f`. The user requested review and a local P05 checkpoint followed by P06.1. The reviewed P05 source is committed locally as `5748303`; P06.1 remains the next reviewable working-tree slice. P05 review fixes and fresh checks are recorded in [the review](../testing/p05-review.md). No push or production activation is authorised.
- Current update, 9 October 2026: P06.1 is reviewed and committed as `4a99b7d`, including its date-rejection recovery correction. P06.2 is the next reviewable working-tree slice; no push or deployment. See [review](../testing/p06-1-review.md).
- Current update, 11 October 2026: Phase 6 is committed as `5df0515` and Phase 7 as `5a0260b`. The user requested completion of Phase 8; its reviewed development work is recorded as the local checkpoint `feat(p08): complete kitchen dispatch and print recovery`. See [Phase 8 evidence](../testing/p08-completion.md). No push or deployment.
- Current update, 11 October 2026 (later): Phase 8 is committed as `becd87d`. The user requested completion of Phase 9; its reviewed development work and the M1 review record are the local checkpoint `feat(p09): add verified backups and isolated restore`. Application backups are now a separate mechanism from Git: Git still protects source only, and backup folders stay out of source control. See [Phase 9 evidence](../testing/p09-completion.md). No push or deployment.
- Update, 25 October 2026: Phase 9 is committed as `fcab812` with review fixes as `82e99a4`. The user requested review and commit of Phase 9, then the next phase; Phase 10 is the local checkpoint `feat(p10): add exact money and tax calculation engine`. See [Phase 10 evidence](../testing/p10-completion.md). No push or deployment.
- Update, 22 December 2026: Phase 10 is committed as `e0fe4b4` with its review fix as `a10a734`. The user asked for Phase 11 to be finished and committed; it is the local checkpoint `feat(p11): add draft bills, immutable invoices and receipts`. See [Phase 11 evidence](../testing/p11-completion.md). No push or deployment.
- Update, 22 December 2026: at the user's request `eac4d28` was pushed to `origin/main`; local, tracking and remote heads matched. Phase 12 is the local checkpoint `feat(p12): add payments and settlement`. See [Phase 12 evidence](../testing/p12-completion.md). It was later pushed (next entry); no deployment.
- Update, 22 December 2026: at the user's request `6330a6d` was pushed to `origin/main`; local, tracking and remote heads matched. Phase 13 is the local checkpoint `feat(p13): add cancellations, credit notes and refunds`. See [Phase 13 evidence](../testing/p13-completion.md). It was later pushed (next entry); no deployment.
- Current update, 22 December 2026: at the user's request `8e12bf1` was pushed to `origin/main`; local and remote heads matched. Phase 14 is the local checkpoint `feat(p14): add cash control and business-day close`. See [Phase 14 evidence](../testing/p14-completion.md). It is not pushed; no deployment.
- Git checkpoints protect reviewed source history only. They are **not** backups of the live SQLite database, generated builds or ignored local operational data.

## Branches and checkpoints

1. Keep `main` for reviewed local checkpoints. Before each checkpoint, review the exact included files, confirm appropriate author identity and exclude private/client material.
2. Use bounded branches such as `phase/p04-1-owner-setup` for later implementation when useful. Do not switch branches over unrelated uncommitted changes without preserving them.
3. A checkpoint should cover one reviewed subphase or coherent fix. Use a descriptive message such as `docs(p00): establish planning records` or `fix(p03.2): isolate training data`.
4. Review diffs and stage named intended paths. Avoid blanket `git add .` when databases, generated artifacts or private evidence might be present.
5. Record verification and requirement/design evidence with the slice. Do not label a scaffold checkpoint a production release.
6. Create/push remotes or release tags only within explicit user-authorised scope. No automatic public publishing or force pushes.

## What belongs in source control

Include application source, tests, scripts, dependency manifests/lockfile, safe configuration examples, requirements source, authored planning documents and design specifications/resources with their provenance. Preserve the original requirements deliverables and reference evidence intentionally selected for the project.

Existing ignore rules exclude dependency installations, compiled builds, coverage, environment files except `.env.example`, logs, SQLite/database files and sidecars, local `data/` contents except `.gitkeep`, backups and internal requirements QA. `.env.example` must remain non-secret. Design-system QA screenshots are design reference material, not live restaurant evidence; they are not blanket-excluded.

No ignore rule is a full secret scanner. Before a future commit inspect candidate files for credentials, customer records, signed/private acceptance material and machine-specific secrets. Store sensitive client evidence outside the repository in its approved protected location. Do not stage copied real restaurant data as test fixtures.

## Safe source recovery

- Inspect `git status`, diffs and the intended checkpoint before any restore.
- Preserve unrelated uncommitted edits; prefer a narrow source-file correction or revert of a known committed change over a destructive reset.
- Untracked or ignored files are not recoverable from Git. Include intended source/evidence explicitly and keep operational data under the separate backup process.
- Never use `git clean`, broad recursive deletion or hard reset as routine troubleshooting. Confirm exact scope and data consequences before destructive operations.
- Git is not a live SQLite backup. Application/schema rollback requires matching compatible backup and operational reconciliation, especially after new financial writes.
- Do not overwrite an applied migration or reset a database just to make the current source run.

## Verification record

The original P00 checks covered the repository root/branch, then-absence of remotes/staged files, representative excluded paths and source files that must remain eligible. On 30 September 2026 the current `main`/`origin` relationship, candidate P03 files, ignore rules and secret/data boundaries were rechecked before the P03 checkpoint. No reset, database change, push or remote mutation was performed.

Repository conventions are established. Each subsequent phase or coherent slice still requires review, verification and an explicit checkpoint; a local commit is not a release, deployment or client acceptance record.
