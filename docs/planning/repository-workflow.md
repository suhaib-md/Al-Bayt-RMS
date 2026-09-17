# P00.4 — Local repository discipline

Recorded 16 September 2026 under the user's request to complete P00. These conventions apply to this RMS folder only. They do not initialise, modify or publish the sibling website.

## Repository state

- Local Git repository exists at the RMS workspace root, on `main`.
- No remote is configured. No commit or staged baseline exists yet; current project source is untracked.
- Initialisation alone is **not a recoverable source checkpoint**. Do not claim the current files are backed up by Git.
- P00 establishes conventions and verifies exclusions; it does not require publishing, inventing an author identity or committing every unreviewed scaffold file.

## Branches and checkpoints

1. Keep `main` for reviewed local checkpoints. Before the first source commit, review the exact included files, confirm appropriate author identity and exclude private/client material.
2. Use bounded branches such as `phase/p03-2-training-isolation` for later implementation after a baseline commit exists. Do not switch branches over unrelated uncommitted changes without preserving them.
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
- Without a baseline commit, Git cannot recover current untracked files. Obtain a reviewed initial checkpoint before relying on history for recovery.
- Never use `git clean`, broad recursive deletion or hard reset as routine troubleshooting. Confirm exact scope and data consequences before destructive operations.
- Git is not a live SQLite backup. Application/schema rollback requires matching compatible backup and operational reconciliation, especially after new financial writes.
- Do not overwrite an applied migration or reset a database just to make the current source run.

## Verification record

P00 checks cover the repository root/branch, absence of remotes/staged files, representative excluded paths and source files that must remain eligible. Check paths with `git check-ignore --no-index`; inspect only metadata/status for this slice. No reset, commit, service change, database change or remote operation is performed.

The remaining first source commit is a future checkpoint action, not an unreported completion claim. Repository conventions are established; user/project review of subsequent checkpoints remains required.
