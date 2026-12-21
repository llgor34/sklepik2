# Bug review — TASK-001 (round 1)

Reviewer: bug-reviewer · Stage 2 · Scope: guard engine, git hooks, CI workflow, settings, skill generator.

Saved by the Lead (the reviewer's own Write was blocked by the secrets guard, see BUG-023). With the user's approval the one invented example secret in BUG-008 is reworded to "a password set to a 12+ character literal"; the text is otherwise unchanged.

The reviewer could not run commands: every finding comes from reading the code. "Unverified" means the finding depends on how Claude Code, git or Node behave.

## Findings

**BUG-001 | high | bug.** `scripts/guards/guard.mjs:130-153` (`ci()`). The CI check "pipeline complete" never checks the task's stage record. `ci()` reads `docs/TASKS.md` only to get `Module:` and never calls `pipelineProblems()`.
- Evidence: take a fresh clone with no Claude session (so `core.hooksPath` is unset and no pre-push hook runs), or a human pushing with `--no-verify`. Push `task/002-x` with the record `0 ✓ 1a – 1b – …` plus a CHANGELOG entry. CI passes. Expected: it fails with "stage 1a not passed".
- Spec §11 says branch protection enforces the push rule; this layer currently does not.
- Fix: in `ci()`, add `pipelineProblems(parseTasks(git show head:docs/TASKS.md), branch)`.
- Tag `critic`: does §11's "set by CI, not read from a file" mean CI should not read the record?

**BUG-002 | high | bug.** `lib/checks.mjs:105-110` (calls `approvedDecision` at `:33-39` with needle=null). Once any `TD-*` file anywhere has "Status: accepted", the test-count check is turned off for every later task.
- Evidence: TD-001 is accepted in TASK-005. In TASK-014, tests drop from 120 to 110 and CI still passes.
- Fix: require that the TD names the current task, and ideally the files it covers.

**BUG-003 | high | bug.** `lib/shell.mjs:6-7, 125-157`. The parser does not see through shell keywords, subshells, unlisted wrappers, combined shell flags or `$()`. The resulting segment name is wrong, so every rule that matches on the command name skips it. Each of these is allowed but should be denied:
- `if …; then rm -rf backend/src; fi` (the name becomes "then")
- `for …; do rm -rf x; done`
- `(rm -rf backend)` and `{ git reset --hard; }`
- `timeout 60 rm -rf src`, `nice rm …`, `xargs -n 1 rm -rf`, `sudo -u x rm …`
- `bash -lc "git reset --hard"` and `sh -ec …`: the `-c` regex does not match `-lc`, so `bash -lc "git commit --no-verify"` also passes
- `echo $(git reset --hard)`

`rm -rf`, `reset --hard` and `clean -f` have no git-hook or CI backstop, so this is real data loss.
- Fix: skip keywords and leading `(` / `{`; add `timeout`, `nice`, `stdbuf` and value-taking wrapper options; treat any `-…c` shell flag as `-c`; parse `$()` and backticks; add a test fixture for each case.

**BUG-004 | high | bug (unverified Claude Code timeout behaviour).** `.claude/settings.json:12` sets a 30 s timeout. `lib/dependencies.mjs` runs `npmInfo` (8 s) and `mavenInfo` (6 s) one after another.
- Evidence: `npm install a b c d` while the registry is slow takes 32 s, or one `pom.xml` edit adds 5+ dependencies (30 s+). The hook is killed, Claude Code treats that as a non-blocking error, and the install runs, including postinstall scripts. This fails open.
- Fix: run the lookups in parallel under one deadline below the hook timeout, and return "ask" when the deadline runs out.

**BUG-005 | medium | bug (unverified on Windows).** `.claude/settings.json:6,12,18`. If the hook cannot start (`bash` missing from PATH, `bash` resolving to the WSL `bash.exe`, or a bad `$CLAUDE_PROJECT_DIR`), the exit code is 127 or 1. Claude Code treats that as non-blocking, so every tool call is allowed.
- Fix: append `|| exit 2` to the hook command.

**BUG-006 | medium | bug.** `lib/checks.mjs:20-31` and `check-all.sh:33-36`. Git's default `core.quotePath` puts non-ASCII paths in quotes with octal escapes.
- Example: a staged `…/catalog/zamówienia.spec.ts` containing `it.only(` appears as `"…zam\303\263wienia.spec.ts"`.
- Results:
  - `isTestFile` fails, so the skip-marker check is skipped.
  - `addedLines` gets an empty diff, so the secret scan is skipped.
  - The implementer's ownership check fails (false positive).
  - check-all's `[ -f ]` fails, so the file is never scanned.
- Fix: use `-c core.quotePath=false`, or `-z` output.

**BUG-007 | medium | bug (unverified).** `guard.mjs:93-102`. With `git commit -v` (or `commit.verbose`), the `Role: lead` line is added after the scissors line. Git's cleanup then removes it, so the stored commit has no trailer and CI fails.
- Fix: insert the trailer before the scissors and comment lines, or use `git interpret-trailers --if-missing add`.

**BUG-008 | medium | bug.** `lib/repo.mjs:28-35` uses `execFileSync`, whose default maxBuffer is 1 MiB. With `allowFail`, an output over 1 MiB becomes null and then an empty string.
- Example: a staged file with a diff over 1 MiB, such as a generated lockfile or a SQL seed containing a password set to a 12+ character literal. `addedLines` returns empty and the secret check passes silently. The same happens for test files over 1 MiB read through `snapshot.read`.
- Fix: raise maxBuffer, and do not treat a failed read as a pass.

**BUG-009 | medium | bug.** `lib/glob.mjs:10-17`. A pattern `dir/**` does not match `dir` itself.
- Lead `mv backups /tmp/x` is allowed although `backups/` is read-only.
- Lead `mv .githooks x` triggers no ask.
- Implementer `mkdir -p frontend/src/app/features/catalog` (its own module root) is denied, a false positive.
- Fix: also match the glob's folder prefix.

**BUG-010 | medium | bug.** `lib/actions.mjs:73-88` and `lib/repo.mjs:15-26`. Paths are resolved against the hook's working directory and ignore an earlier `cd`, `~` or `$VAR` in the same command.
- `cd frontend && echo x > src/app/features/catalog/a.ts` is denied for the implementer (false positive).
- Lead `cd …/db/migration/core && sed -i … V1__init.sql` misses the frozen-migration deny (pre-commit still catches it).
- `~/Desktop/sklepik2/.githooks/…` and `"$CLAUDE_PROJECT_DIR/.githooks/…"` skip the protect rule (tag `security`).
- Fix: track `cd` across segments; treat paths containing `~` or `$` as unknown (deny for subagents, ask for the lead).

**BUG-011 | medium | bug.** `rules/downloads.mjs:25, 38-39`. Normal local API testing is blocked.
- `curl -XPOST http://localhost:8080/api/orders` is denied: the "O" in `-XPOST` matches the `-O` regex, which is read as "save to file".
- `curl -s localhost:8080/api/x | python3 -m json.tool` is denied as "piping into an interpreter".
- Because guard-blocked forbids retrying, these stop agents. Fix: parse `-X` together with its value, and allow `json.tool` / `jq` and localhost.

**BUG-012 | medium | bug.** `rules/dependencies.mjs:33-46`. The subcommand is assumed to be the second token.
- `npm --prefix frontend install pkg`, `npm -C frontend i x` and `pnpm -C frontend add x` are all allowed with no existence check, so install scripts run.
- Fix: skip global options before the subcommand.

**BUG-013 | medium | bug (Windows only; partly `security`).** `lib/dependencies.mjs:41-45` runs npm with `shell: true` and unquoted arguments.
- A version `>=1.2.0 <2.0.0` makes cmd redirect to a stray file `=1.2.0` and the check returns garbage.
- `^` is stripped, so a different version is checked.
- `1.x || 2.x` runs `2.x` as a command.
- Fix: call `npm.cmd` without a shell, or quote the arguments.

**BUG-014 | medium | bug.** `rules/destructive.mjs:55-64` and `lib/shell.mjs`. `<` input redirection is not parsed.
- `mariadb -uroot breakpoint < cleanup.sql` (or the same via `docker exec -i …`) where the file contains `DROP TABLE orders;` is allowed.
- Fix: parse `<`, read the input file (size-capped) and check it for DROP/TRUNCATE.

**BUG-015 | low | bug.** `rules/tests.mjs:9`. For Edit, only `new_string` is checked.
- Example: old `describe('Cart', () => {\n  it`, new `…\n  xit`. The `(` is outside `new_string`, so the edit is allowed. Pre-commit and CI catch it later.
- Fix: compare skip markers in `content` against `oldContent`.

**BUG-016 | low | bug.** `rules/git.mjs:42-45`. Read-only branch commands are denied as if they created a branch: `git branch --merged main`, `--contains <sha>`, `-u origin/…`.

**BUG-017 | low | bug.** `rules/destructive.mjs:11`. `rm -rf frontend/dist/*` and `rm -rf backend/target/*` are denied because of the `*`.

**BUG-018 | low | bug.** `lib/checks.mjs:117`. The version check is a substring match: an approved row for `^4.17.0` also approves `^4.1` or `4`. "(managed)" accepts any row for that name.

**BUG-019 | low | bug (unverified).** `guard.mjs:49-50, 171-172`. The deny is printed with `console.log` and then `process.exit()` runs. On pipes that write asynchronously, the output can be lost, and empty output means allow.
- Fix: set `process.exitCode`, or use `fs.writeSync`, or exit 2 with the reason on stderr.

**BUG-020 | low | bug.** `.githooks/pre-push:6`. check-all checks HEAD and the current branch, not the ref being pushed (e.g. `git push origin task/001-b` while on `task/002-a`).
- Fix: pass `--head <localSha> --branch <branch>` from the hook's stdin.

**BUG-021 | low | bug (unverified).** `lib/actions.mjs:50-55` and `lib/repo.mjs:18-19`. On win32 a `/c/...` file_path is converted for `toRepoPath` but not for `exists` / `oldContent`. Exists comes back false, so the tester's "create only" limit can be bypassed and the dependency diff treats everything as new.

**BUG-022 | low | bug.** `lib/patterns.mjs:48`. `\b(it|test)\s*\(` also matches `/re/.test(x)`. The next `{…}` is then taken as a test body, giving a false "tests without assertions" result in pre-commit and CI.
- Fix: use `(?<![.\w])`.

**BUG-023 | low | bug.** `rules/secrets.mjs:29-31` with the `hardcoded-secret` pattern in `lib/patterns.mjs:24`. The secret-value check applies to every file, including `reviews/*.md` and `docs/`. A reviewer quoting an invented example secret is blocked; this report was.
- Fix: exempt reviews/council markdown from the value check, or ask instead of deny for `.md` files.

## For other reviewers
- `security`: `guards.yml:25` puts `${{ github.head_ref }}` straight into the `run:` script (injection through the branch name). Pass it through `env:`.
- `security`: `git config core.hooksPath ""` is not denied (`protect.mjs:31-33`).
- `security`: `~` and `$VAR` paths skip protect and frozen-migration checks (BUG-010).
- `security`: cmd metacharacters in package.json versions are interpreted on Windows (BUG-013).
- `critic`: the CI scope question in BUG-001.

## Count
critical 0 · high 4 · medium 10 · low 9 · total 23

```
HANDOFF TASK-001 · bug-reviewer · stage 2
Done: Reviewed the guard engine, git hooks, CI workflow, settings and skill generator; 23 findings (4 high, 10 medium, 9 low).
Files changed: none. reviews/bugs-001.md was blocked by guard "secrets"; the full report is above.
Open questions: GUARD block on writing reviews/bugs-001.md (see the GUARD record at the top). BUG-001 scope question for critic/user. Security items forwarded above.
Next agent: Orchestrator (save or approve saving the report, forward the security/critic items, then Advisor at stage 3).
```
