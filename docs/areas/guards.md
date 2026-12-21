# guards   owner: L (Lead)   pattern: Chain of rules (each rule → allow / ask / deny)   updated: TASK-001
Purpose: enforce the agent rules (spec §11–§14) in three layers: Claude hooks, git hooks, CI.
Entry points: `scripts/guards/guard.sh <mode>` → `guard.mjs` (modes: claude-pre/post/session, pre-commit, commit-msg, pre-push, ci)
Depends on: Node.js ≥ 24 (no npm packages), git.   Used by: `.claude/settings.json`, `.githooks/`, `.github/workflows/guards.yml`
Flow: hook input → `lib/actions.mjs` (normalise) → `lib/engine.mjs` runs `rules/*.mjs` → any deny ⇒ deny, else any ask ⇒ ask, else allow
Key decisions: Node instead of bash+jq (runs the same on Windows Git Bash, Linux, CI); Claude Code only for now (TASK-001).

## Setup (once per clone)
- Node.js 24+ on PATH (Windows: Git Bash must find `node`).
- Git hooks: `git config core.hooksPath .githooks` — Claude sessions set it automatically at start.
- Run every CI check locally (commit first — it checks commits, not uncommitted files): `bash scripts/guards/check-all.sh` (Windows: in Git Bash). Same script as CI; pre-push runs it too.
- GitHub (Lead, once): ruleset "main protection" — require PR (0 approvals), require status check **pipeline complete**, block force push and deletion, bypass: repository owner only ([ADR-003](../decisions/ADR-003-main-ruleset.md)); enable secret scanning push protection.

## Layers
| Layer | Where | What it checks |
|---|---|---|
| Agent hook | `.claude/settings.json` → `guard.sh claude-pre` on every tool call | all rules below; `claude-post` marks fetched content untrusted; every decision logged to `logs/guards.jsonl` |
| Git hooks | `.githooks/pre-commit`, `commit-msg`, `pre-push` | secrets, skipped/empty tests, frozen migrations, downloads; one writer per commit (`Role:` trailer); push gate + all CI checks |
| CI | `guards.yml` → job **pipeline complete** = `check-all.sh` | guard tests, skills up to date, per-commit ownership, test integrity (counts), migrations, dependency approvals, secrets, changelog, script scan |

## Rules (`scripts/guards/rules/`)
| Rule | Blocks (deny) / pauses (ask) |
|---|---|
| protect | agents editing guards, hooks, CI, agents, skills, AGENTS.md (lead session: ask); `--no-verify`; changing `core.hooksPath`; writes to `backups/` |
| git | push before pipeline complete (ask when complete); force/+/delete pushes; push to main; commits on main; `reset --hard`; `clean -f`; non-`task/NNN-…` branches; subagents running history-changing git |
| ownership | writes outside the role's paths in `ownership.yml` (Write/Edit and shell redirects, `cp`, `mv`, `sed -i`, `tee`…) |
| tests | `@Disabled`, `.skip`, `.only`, `xit`, `fit`… in test files |
| secrets | reading/writing `.env`, keys, credentials; secret-looking values; non-local database hosts |
| destructive | `rm -r` outside `target/ dist/ node_modules/`; `compose down -v`; volume rm/prune; DROP/TRUNCATE sent to a DB client; `flyway clean` |
| migrations | editing a migration that exists on main; new DROP TABLE/COLUMN → ask |
| dependencies | adding/upgrading packages → ask with npm/Maven Central existence + age + install scripts; non-existent package → deny; hand-edited lockfiles |
| downloads | output outside `downloads/`; piping into an interpreter; running, `chmod +x` or committing downloads |
| scripts | scans a script before it runs (files, `npm run` commands) with `scan.mjs`: block / ask / allow |

## Ownership
Roles and paths: `scripts/guards/ownership.yml`. The task's module comes from `Module: X` in its `docs/TASKS.md` record. Commits carry `Role: <role>`; the commit-msg hook adds `Role: lead` when missing.

## Changing guards
Skill `guard-maintenance`: fixtures first (`scripts/guards/tests/fixtures/<rule>.json`), then the rule, then `node --test scripts/guards/tests/`. Skills: edit Appendix A of the spec, then `node scripts/skills/generate.mjs`.

## Known limits (TASK-001)
- `ask` is a real pause only when Claude Code runs with permission prompts; in `bypassPermissions` mode (the sandbox) an `ask` is not shown.
- Shell write detection is heuristic: files written by an interpreter (`python -c`, `node -e`) are not seen by the hook; the commit-msg hook and CI ownership check catch them.
- Script scanner: pattern scan only; the isolated model review (skill `script-review`) is not wired yet (sprint 1).
- "Pass-1 tests fail first" is recorded by the Orchestrator at stage 1a; CI automation comes with the backend build.
- Sprint-1 guards not built yet: code rules, handoff required, run-time limits, network allow-list.
