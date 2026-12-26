# guards   owner: L (Lead)   updated: TASK-004
Purpose: stop the few mistakes that are hard to undo. Everything else is a convention (AGENTS.md), checked in review.
Entry point: `scripts/guards/guard.sh <mode>` → `guard.mjs` (modes: claude-pre, pre-commit, pre-push, ci)
Depends on: Node.js ≥ 22 (no npm packages), git.   Used by: `.claude/settings.json`, `.githooks/`, `.github/workflows/guard-checks.yml`

## The three guards (`scripts/guards/rules/`)
| Guard | Blocks | Where |
|---|---|---|
| secrets | reading or writing `.env`, keys, credentials; secret-looking values; non-local databases; database passwords on the command line. Asks before Docker commands that print passwords | Claude hook; pre-commit and CI (secret files and values) |
| destructive | `rm -r` outside `target/ dist/ node_modules/`; `compose down -v`; Docker volume rm/prune; `DROP`/`TRUNCATE` sent to a database; `flyway clean` | Claude hook |
| push (`git-push`) | pushes to `main`, force pushes, deleting remote branches. Any other branch can be pushed at any time | Claude hook, pre-push |

A guard that crashes, or a missing Node, blocks the action.

## Setup (once per clone)
`git config core.hooksPath .githooks` — Claude sessions set it automatically at start.

## CI
`guard-checks.yml`, job **pipeline complete**: guard tests + secret scan of the pull request. The name is kept because the ruleset on `main` requires it.
Rules on `main` (set on GitHub): pull request required (0 approvals), **pipeline complete** must pass, no force push or deletion.
Only the repository owner may bypass them, because a single member cannot approve their own pull request; revisit when teammates join.

## Changing guards
Skill `guard-maintenance`. Tests: `node --test "scripts/guards/tests/*.test.mjs"`.

## Known limits
- The Claude hook reads commands as text: variables, scripts and inline code can hide an action. It stops mistakes, not a determined attacker.
- Git hooks can be skipped with `--no-verify`; the ruleset on `main` is the real lock.
- Guard code runs from the checked-out branch, so a branch can change it: review changes to `scripts/guards/`, `.githooks/` and `.github/`.
