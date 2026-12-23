# guards   owner: L (Lead)   pattern: Chain of rules (each rule → allow / ask / deny)   updated: TASK-002
Purpose: enforce the agent rules (spec §11–§14) in three layers: Claude hooks, git hooks, CI.
Entry points: `scripts/guards/guard.sh <mode>` → `guard.mjs` (modes: claude-pre/post/session, pre-commit, commit-msg, pre-push, ci) and `guard.sh check-all`
Depends on: Node.js ≥ 24 (no npm packages), git.   Used by: `.claude/settings.json`, `.githooks/`, `.github/workflows/guards.yml`, `guards-branch.yml`
Flow: hook input → `lib/actions.mjs` (normalise) → `lib/engine.mjs` runs `rules/*.mjs` → any deny ⇒ deny, else any ask ⇒ ask, else allow
Key decisions: Node instead of bash+jq (runs the same on Windows Git Bash, Linux, CI); Claude Code only for now (TASK-001).
**Trusted copy:** hooks and CI run the guard code from **main** (`guard.sh` extracts it to `~/.cache/breakpoint-guards/<sha>`), never the branch's own copy, so a branch cannot weaken the checks on itself. Guard changes take effect after merge. Until main has guards, the working tree is used.
**Fail closed for unclear commands:** anything the parser cannot follow (`$(…)`, backticks, `eval`, nested shells, inline interpreter code, `git apply`, symlinks, agent CLIs…) is denied for subagents and asks the Lead (rule `opaque`).

## Approved plans (fewer prompts, TASK-002)
- Without a plan every allowed action falls back to Claude Code's normal permission prompt.
- Orchestrator writes `docs/decisions/plans/TASK-NNN.yml` ([TEMPLATE](../decisions/plans/TEMPLATE.yml)): `write` globs, `commands` (program or program + subcommand), `agents`, exact `dependencies`.
- User approves in **their own terminal** (refused inside Claude; agents denied): `bash scripts/guards/guard.sh approve NNN` (shows the scope, asks "yes"; `--yes` without a TTY) · `revoke NNN` · `approvals` (list, valid/changed).
- Stored in `<git common dir>/breakpoint-approvals.json` (shared by worktrees) with the plan's SHA-256; any plan edit voids it. Applies only on the plan's branch.
- While valid (`lib/plan.mjs`): an action that every rule allows **and** that is in scope gets an explicit allow (no prompt): writes inside `write`, reads inside the repo, read-only commands (`ls`, `cat`, `grep`, `git status/diff/log`…, `find` without `-exec/-delete`, `sed` without `-i`), listed commands whose shell writes stay inside `write`, listed agents. A dependency pause is covered only when every package is listed with the same version.
- Unchanged: every deny; asks for protected files, unverifiable commands, the stage-8 push, repo settings. CI is not affected.
- Limit: a script run by a listed interpreter can still write anywhere (as before); commit-msg hook and CI ownership catch what reaches a commit.

## Setup (once per clone)
- Node.js 24+ on PATH (Windows: Git Bash must find `node`).
- Git hooks: `git config core.hooksPath .githooks` — Claude sessions set it automatically at start.
- Run every CI check locally (commit first — it checks commits, not uncommitted files): `bash scripts/guards/guard.sh check-all` (Windows: in Git Bash) — main's checks on your branch, exactly like CI. `bash scripts/guards/check-all.sh` runs the branch's own guard code instead (for guard changes). Pre-push runs check-all for every pushed branch.
- GitHub (Lead, once): ruleset "main protection" — require PR (0 approvals), require status check **pipeline complete**, block force push and deletion, bypass: repository owner only ([ADR-003](../decisions/ADR-003-main-ruleset.md)); enable secret scanning push protection.

## Layers
| Layer | Where | What it checks |
|---|---|---|
| Agent hook | `.claude/settings.json` → `guard.sh claude-pre` on every tool call | all rules below; `claude-post` marks fetched content untrusted; every decision logged to `logs/guards.jsonl` |
| Git hooks | `.githooks/pre-commit`, `commit-msg`, `pre-push` | secrets, skipped/empty tests, frozen migrations, downloads; one writer per commit (`Role:` trailer); push gate + all CI checks |
| CI (the lock) | `guards.yml` (`pull_request_target`) → job **pipeline complete**: main's `check-all.sh --repo pr` with the PR checked out as data | every stage before 8 ✓ in the task record with evidence (reviews/, council/, release go, changelog); per-commit ownership; test counts (disputes only from this PR, naming the task); migrations; exact dependency approvals, lockfile hosts; secrets; changelog; script scan |
| CI (info) | `guards-branch.yml` → **guard tests (branch code)** | the same checks with the branch's own guard code — shows guard changes work before merge; not required |

## Rules (`scripts/guards/rules/`)
Rule = file name; messages show `[guard:<name>]`: protect = `guards-protected`, opaque = `unverifiable`, git = `pipeline-git`, tests = `test-integrity`, migrations = `frozen-migrations`, scripts = `script-scan`; the others match.

| Rule | Blocks (deny) / pauses (ask) |
|---|---|
| protect | agents editing guards, hooks, CI, agents, skills, AGENTS.md, `.git/`, `.npmrc`, `.mvn/` (lead session: ask); `--no-verify`; `core.hooksPath`, `include.*`, `alias.*`, `-c core.*`; `GIT_DIR`/`GIT_CONFIG*`/`GUARD_*`/`HOME` overrides; writes to `backups/` |
| opaque | commands the guard cannot fully understand: subagents deny, Lead ask |
| git | push before pipeline complete (ask when complete); force/+/delete pushes; push to main; commits on main; `reset --hard`; `clean -f`; non-`task/NNN-…` branches; subagents running history-changing git |
| ownership | writes outside the role's paths in `ownership.yml` (Write/Edit and shell redirects, `cp`, `mv`, `sed -i`, `tee`…) |
| tests | `@Disabled`, `.skip`, `.only`, `xit`, `fit`… in test files |
| secrets | reading/writing `.env`, keys, credentials; secret-looking values; non-local database hosts |
| destructive | `rm -r` outside `target/ dist/ node_modules/`; `compose down -v`; volume rm/prune; DROP/TRUNCATE sent to a DB client; `flyway clean` |
| migrations | editing a migration that exists on main; new DROP TABLE/COLUMN → ask |
| dependencies | adding/upgrading packages → ask with npm/Maven Central existence + age + install scripts; non-existent package → deny; hand-edited lockfiles |
| downloads | output outside `downloads/`; piping into an interpreter; running, `chmod +x` or committing downloads |
| scripts | scans a script before it runs (files, `npm run` commands) with `scan.mjs`: block / ask / allow |
| plan (engine) | not a rule: turns in-scope allows into explicit allows while the task's plan is approved; agents running `approve`/`revoke` or writing the approvals file → deny (protect) |

## Ownership
Roles and paths: `scripts/guards/ownership.yml`. The task's module comes from `Module: X` in its `docs/TASKS.md` record. Commits carry `Role: <role>`; the commit-msg hook adds `Role: lead` when missing on a human commit, and rejects a commit from a Claude session without an explicit trailer.

## Changing guards
Skill `guard-maintenance`: fixtures first (`scripts/guards/tests/fixtures/<rule>.json`), then the rule, then `node --test scripts/guards/tests/`. Skills: edit Appendix A of the spec, then `node scripts/skills/generate.mjs`.

## Known limits (TASK-001)
- `ask` is a real pause only when Claude Code runs with permission prompts; in `bypassPermissions` mode (the sandbox) an `ask` is not shown.
- Shell write detection is heuristic: inline interpreter code (`python -c`, `node -e`, heredocs into an interpreter) is denied for subagents but only *asks* the Lead, and a script file run by an interpreter can write anywhere; the commit-msg hook and CI ownership check catch what reaches a commit.
- Script scanner: pattern scan only; the isolated model review (skill `script-review`) is not wired yet (sprint 1).
- "Pass-1 tests fail first" is recorded by the Orchestrator at stage 1a; CI automation comes with the backend build.
- Sprint-1 guards not built yet: code rules, handoff required, run-time limits, network allow-list.
- The first PR (TASK-001) gets no **pipeline complete** check: `pull_request_target` uses main's workflow, and main has none yet. It is merged with the owner bypass (ADR-003); every later PR is checked.
