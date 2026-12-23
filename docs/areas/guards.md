# guards   owner: L (Lead)   pattern: Chain of rules (each rule → allow / ask / deny)   updated: TASK-002
Purpose: enforce the agent rules (spec §11–§14) in three layers: Claude hooks, git hooks, CI.
Entry points: `scripts/guards/guard.sh <mode>` → `guard.mjs` (modes: claude-pre/post/session, pre-commit, commit-msg, pre-push, ci) and `guard.sh check-all`
Depends on: Node.js ≥ 24 (no npm packages), git.   Used by: `.claude/settings.json`, `.githooks/`, `.github/workflows/guards.yml`, `guards-branch.yml`
Flow: hook input → `lib/actions.mjs` (normalise) → `lib/engine.mjs` runs `rules/*.mjs` → any deny ⇒ deny, else any ask ⇒ ask, else allow
Key decisions: Node instead of bash+jq (runs the same on Windows Git Bash, Linux, CI); Claude Code only for now (TASK-001).
**Trusted copy:** hooks and CI run the guard code from **main** (exact `refs/remotes/origin/main`, else `refs/heads/main`; a main without guards or a failed extraction fails closed; `guard.sh` extracts it to `~/.cache/breakpoint-guards/<sha>`), never the branch's own copy, so a branch cannot weaken the checks on itself. Guard changes take effect after merge. Until main has guards, the working tree is used.
**Fail closed for unclear commands:** anything the parser cannot follow (`$(…)`, backticks, `eval`, nested shells, inline interpreter code, `git apply`, symlinks, agent CLIs…) is denied for subagents and asks the Lead (rule `opaque`).

## Approved plans (fewer prompts, TASK-002)
- Without a plan every allowed action falls back to Claude Code's normal permission prompt.
- Orchestrator writes `docs/decisions/plans/TASK-NNN.yml` ([TEMPLATE](../decisions/plans/TEMPLATE.yml)): `write` globs, `commands` (exact leading words, e.g. `./mvnw`, `npm run`, `git commit -m`), `agents`, exact `dependencies`.
- User approves **typing "yes" in an interactive terminal** (PowerShell, cmd, or `winpty bash …` in Git Bash — mintty is not a TTY for Node): `bash scripts/guards/guard.sh approve NNN` · `revoke NNN` · `approvals`. Refused inside Claude (any Claude env marker) or from a pipe; agents are denied any `approve`/`revoke` word, terminal emulators (`script`, `expect`, `tmux`…) and any mention of `breakpoint-approvals*`.
- Stored in `<git common dir>/breakpoint-approvals.json` (shared by worktrees) with the plan's SHA-256; any plan edit voids it; only on the plan's `task/NNN-…` branch; plans with control/invisible characters are refused.
- Auto-allowed (explicit allow, no prompt) only when every rule allows **and** the action is: a Claude Write/Edit inside `write`; a Read inside the repo; a listed agent; or a Bash command in plain form — words of letters/digits/`._-/:=@+,%`, quotes only around such words, parts joined by `&&`, each part `cd <folder in repo>` or a listed command followed only by plain words or `-q -B -ntp -e -D<prop>=…`. A dependency pause is covered only when every package is listed as `name@version` (npm) or `groupId:artifactId@version` (Maven).
- Never auto-allowed: shell writes (redirects, `cp`, `tee`, `sed -i`…), any other command (Claude Code itself runs simple read-only commands without asking), PowerShell, protected files, unverifiable commands, the stage-8 push, other registries. Every deny stays. CI is not affected.
- A session that reads content the scanner flags (other than plain `scripts/guards` mentions) loses auto-allow until it ends (`breakpoint-approvals.flagged`).
- `cd` only into an existing folder inside `write` (not `node_modules/`, `downloads/`, `.git`); Maven commands take no extra `a:b` goals; Windows short names (`MVN~1`) are never auto-allowed; nested `.npmrc`/`.yarnrc*` and `mvnw` files are protected; a `pom.xml`/`package.json` edit that changes repositories/registry always pauses.
- Trade-off accepted by the user (SEC-011, SEC-018): listed build/test commands run project code with no prompt — it can do anything the account can, even change approvals; the approval screen says so.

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
| plan (engine) | not a rule: turns in-scope allows into explicit allows while the task's plan is approved; agents running `approve`/`revoke`, terminal emulators or touching the approvals file → deny (protect); `fetch`/`update-ref`/`tag` onto main or origin/main → deny (git) |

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
- (TASK-002) Shell writes to `package.json`/`pom.xml`/lockfiles skip the dependency pause and lockfile deny (BUG-006, older gap; they still prompt and CI checks approvals) — sprint 1.
- (TASK-002) Not yet confirmed on the user's machine: whether a hook's explicit allow also overrides `permissions.deny` in settings (`.env` reads stay denied by rule secrets either way).
- (TASK-002, deferred) Shell parser: `>&file` targets and the directory after a failed `cd …;` are not tracked (SEC-001 rest) — such commands only prompt, never auto-allow; Grep/Glob output and `node_modules` reads are not scanned as untrusted (SEC-021 rest); `git reset/merge` while on main and `git config remote.origin.*` can still move origin/main (SEC-015 rest; guard.sh fails closed if the result has no guards).
