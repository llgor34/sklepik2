# Bug review — TASK-002 (approved plans) · stage 2

Scope: commit 7112db7 on task/002-plan-approval — `scripts/guards/lib/plan.mjs`, `lib/approvals-cli.mjs`, `lib/engine.mjs`, `lib/actions.mjs`, `rules/dependencies.mjs`, `rules/protect.mjs`, `guard.mjs`, fixtures, tests, docs "Approved plans", plan TEMPLATE.
Method: I read the code and traced the inputs below by hand. I could not run `node --test scripts/guards/tests/` because this session had no shell tool. Every input below should become a fixture before stage 5.

Why the severities are what they are: before this change, an "allow" from the guard still went to Claude Code's own permission prompt. Now an in-scope action gets an explicit `permissionDecision: "allow"` and that prompt is skipped. So any gap in `inScope` that lets a write or a command through is now a silent allow, not a prompt.

---

ID: BUG-001 | Severity: high | Category: bug (also security)
File/line: scripts/guards/lib/plan.mjs:118-122; scripts/guards/rules/protect.mjs:61; scripts/guards/lib/approvals-cli.mjs:46,69
Problem: An agent can approve its own plan. `changesApprovals` only looks for `guard.sh`/`guard.mjs` among `positional(segment.args)`, which drops `args[0]`. So running the script directly as the command is not detected. The CLI's only other defence is `if (process.env.CLAUDECODE)`. An empty assignment gets past it, and the protect rule's env regex does not cover `CLAUDECODE`.
Evidence: Input (Bash, lead or subagent): `CLAUDECODE= ./scripts/guards/guard.sh approve 003 --yes`. The segment name is `guard.sh` and `positional(args)` is `['approve','003']`, so no file matches and `changesApprovals` returns false. `env` holds `CLAUDECODE=`, which does not match the regex at protect.mjs:61. `rules/scripts.mjs:19` skips scanning protected scripts. No other rule fires, so the result is allow. In the CLI, `process.env.CLAUDECODE === ''` is falsy, and `--yes` skips the TTY check, so the approval is written. `env -u CLAUDECODE ./scripts/guards/guard.sh approve 003 --yes` gets through the same way, because `-u` is not an env assignment. The fixtures at plan.json:28-30 only test the `bash …`/`node …` forms.
Suggested fix: Check every arg including `args[0]` (`segment.args.some(...)` or `segment.name === 'guard.sh'|'guard.mjs'`). Deny any `CLAUDECODE=` assignment and `env -u CLAUDECODE`. In the CLI, refuse when `'CLAUDECODE' in process.env`, not only when it is truthy. Add fixtures for the direct-exec form and the env form.

ID: BUG-002 | Severity: high | Category: bug
File/line: scripts/guards/lib/plan.mjs:96; scripts/guards/lib/actions.mjs:123
Problem: The test for whether `sed` edits in place is `/^-[a-z]*i/`, which only allows lowercase letters before `i`. So combined flags with an uppercase letter, such as `-Ei` or `-nEi`, are treated as read-only, and no write target is reported.
Evidence: Input: `sed -Ei 's/claude-pre/true/' .claude/settings.json`. `readOnly` returns true, `bashWriteTargets` returns `[]`, protect sees no protected path, and `inScope` returns true. The result is an explicit allow that edits the hook config without any prompt. Expected: ask, because the path is protected.
Suggested fix: Use `/^-[a-zA-Z]*i/` (or parse short-flag clusters) in both places, and add `sed -Ei` fixtures.

ID: BUG-003 | Severity: high | Category: bug (also security)
File/line: scripts/guards/lib/plan.mjs:17-19, 92-98
Problem: Several commands on the "always allowed" read-only list can write files or run commands, and `bashWriteTargets` does not know about those forms. Under an approved plan, all of them are silently allowed:
- `sort -o FILE`
- `uniq IN OUT` (the second positional is the output file)
- `tree -o FILE`
- `find … -fprint0 FILE` (FIND_ACTIONS lists `fprint`, not `fprint0`)
- `sed -n 'w FILE'` / `sed 's/a/b/e'` (sed's own write and execute commands)
- `git diff|log|show --output=FILE`
- `git fetch --upload-pack=CMD` (runs CMD)
- `git grep -O CMD` / `--open-files-in-pager=CMD`
- `rg --pre CMD`
Evidence: Input: `sort -o .claude/settings.json /dev/null`. `readOnly` is true (`sort` is in READ_ONLY), there are no write targets, and nothing else fires, so the result is an explicit allow. This empties the hook config and turns the guards off. Another input: `git fetch --upload-pack='rm -rf docs' .`. `words(args)[0]` is `fetch`, which is in READ_ONLY_GIT, so the command runs without a prompt.
Suggested fix: Make read-only an allowlist of argument forms, not of program names. For each program, reject output/exec options (`-o`, `--output`, `--pre`, `-O`, `--open-files-in-pager`, `--upload-pack`, `-fprint0`). Treat sed scripts that use `w`/`W`/`e` and `-f` as not read-only. Treat `uniq` with 2 positionals as not read-only. Remove `fetch` (it writes `.git` and the network side is not read-only). Add these forms to `bashWriteTargets` so protect sees them too.

ID: BUG-004 | Severity: high (Windows) | Category: bug
File/line: scripts/guards/lib/shell.mjs:112 (used by plan.mjs:109 and protect.mjs:50)
Problem: Inside double quotes, the lexer drops every backslash and keeps the next character. Bash keeps a backslash before anything other than `$ \` " \ newline`. On Windows, Git Bash/MSYS treats `\` as a path separator. So the guard checks a different path from the one the shell writes.
Evidence: Plan `write: [backend/**]`. Input: `echo x > "backend/..\.claude\settings.json"`. The guard's target is `backend/...claudesettings.json`: it matches `backend/**`, it is not protected, so the result is an explicit allow. Git Bash actually writes `backend/../.claude/settings.json`, which is `.claude/settings.json`. Expected: protect asks (lead) or denies (subagent). The same quoted form also gets past protect without a plan, but it then still ends at the normal prompt.
Suggested fix: In double quotes, only remove a backslash before `$`, `` ` ``, `"`, `\` and newline (bash rules), so `toRepoPath` sees and normalises the real `\` separators. Add a fixture.

ID: BUG-005 | Severity: medium | Category: bug
File/line: scripts/guards/lib/shell.mjs:208-226; scripts/guards/lib/actions.mjs:62-66; scripts/guards/lib/plan.mjs:107
Problem: The PowerShell tool is parsed as a bash command. PowerShell runs `( … )` in argument position as an expression, but only a leading `(` is marked opaque. So `echo (Remove-Item …)` counts as a read-only `echo`.
Evidence: Input (tool `PowerShell`): `echo (Remove-Item -Recurse -Force docs)`. Segment name `echo` is read-only, `opaque` is empty, and there are no targets, so the result is an explicit allow that deletes `docs/`. Expected: opaque, so ask or deny.
Suggested fix: For `tool === 'PowerShell'`, mark any token that contains `(` (and `@(`, `$(`, `&`, `.`-invoke) as opaque. Or never auto-allow PowerShell commands that are not plain read-only commands with literal args.

ID: BUG-006 | Severity: medium | Category: bug
File/line: scripts/guards/rules/dependencies.mjs:96-97; scripts/guards/lib/plan.mjs:100,109
Problem: The dependency pause and the lockfile deny only run for Write/Edit. A shell write to `frontend/package.json` or a lockfile is only checked against the plan's `write` globs, so it gets an explicit allow with no dependency check.
Evidence: Plan `write: [frontend/**]`. Input: `cat > frontend/package.json <<'EOF'` followed by a heredoc that adds `"left-pad": "1.3.0"`. `cat` is read-only, the target `frontend/package.json` is writable and not protected, and dependencies returns `[]` for bash writes, so the result is an explicit allow. Through the Write tool the same change is an ask (not in `dependencies`). `echo x > frontend/package-lock.json` is likewise allowed, where a Write would be denied (dependencies.mjs:81). CI catches it later, but the agent goes on with an unapproved dependency installed.
Suggested fix: In `inScope` (or a dependencies check on bash targets), refuse targets that match `groups.dependencies` or `LOCKFILES`, so they fall back to the normal prompt.

ID: BUG-007 | Severity: medium | Category: bug
File/line: scripts/guards/rules/dependencies.mjs:90; scripts/guards/lib/dependencies.mjs:27,30,39-41; docs/decisions/plans/TEMPLATE.yml:18
Problem: The package strings attached to a pom/package.json ask do not match the format the template tells the Orchestrator to write, so plan coverage cannot work for the next real task (backend/frontend setup):
- Spring Boot starters have no `<version>` (they come from the BOM), so the change is `org.springframework.boot:spring-boot-starter-web@(managed)`.
- Version properties are reported as `property:java.version@25`.
- Plugins without a groupId get `org.apache.maven.plugins:`.
- A pom.xml or package.json created from scratch reports every entry.
- An npm edit gives `primeng@^21.1.10`, while the template example is the exact `primeng@21.1.10`.
Evidence: A Write of a new `backend/pom.xml` with parent `spring-boot-starter-parent 4.2.x`, starter-web (no version) and `<java.version>25</java.version>`. The `packages` include `…:spring-boot-starter-web@(managed)` and `property:java.version@25`. A plan written as the template says (`groupId:artifactId@version`) never lists these, so `asksCovered` is false and the user gets a prompt anyway. This is safe, but the feature does nothing for Maven.
Suggested fix: Document the exact strings (`@(managed)`, `property:`), or ignore managed and unchanged-property entries when the BOM/parent itself is listed. Show the string to list in the ask reason.

ID: BUG-008 | Severity: medium | Category: bug (also security)
File/line: scripts/guards/lib/plan.mjs:124; scripts/guards/rules/protect.mjs:46,51
Problem: The approvals file is protected by an exact, case-sensitive match on the basename of the raw target token. A directory target, a shell glob or a different case gets past it. In the main worktree the `.git/**` protected rule still catches these. In a linked worktree, though, the git common dir is outside ROOT, so `toRepoPath` returns null and nothing catches the write. Linked worktrees are the setup for two orchestrators running in parallel.
Evidence: From a linked worktree (lead session): `cp /tmp/x/breakpoint-approvals.json /c/Users/Igor/Desktop/sklepik2/.git/`. The target basename is `.git`, so `isApprovalsFile` is false. `target.path` is null (outside this worktree), so no protected decision is made, and the result is allow. The copied JSON can hold a `sha256` the agent computed from the plan text, which approves the plan. Variants: `cp -t <common-dir> f`, `tee <common-dir>/breakpoint-approval?.json` (glob), `…/Breakpoint-Approvals.json` on Windows.
Suggested fix: Resolve each write target to an absolute path and compare it with `approvalsPath()` (case-insensitive on win32). Treat any write into the git common dir as protected, including directory targets. Also check the basename of `cp`/`mv` sources when the target is a directory.

ID: BUG-009 | Severity: medium | Category: bug
File/line: scripts/guards/lib/plan.mjs:20,75-90
Problem: `words()` treats `-f`, `-w`, `-C` and `--file` as taking a value for every program. For programs where they are boolean flags, the real subcommand gets eaten, and a different command looks like a listed one.
Evidence: Plan `commands: [npm ci]`. Input: `npm -f exec ci` (`-f` is npm's `--force`, a boolean). `words` skips `exec` as the value of `-f`, so `used` is `['npm','ci']`, which counts as listed. npm actually runs `npm exec ci`, which downloads and runs the package `ci`. dependencies.mjs:54 only checks `npx`/`pnpm dlx`/`yarn dlx`, not `npm exec`, so no ask is raised and the result is an explicit allow.
Suggested fix: Make value options per program (npm: `--prefix`, `-w`, `--workspace`; mvn: `-f`, `-pl`, …). Or require the listed subcommand to be the first non-option token and never skip an unknown option's value. Separately, add `npm exec` and `npm x` to the DLX check (dependencies rule).

ID: BUG-010 | Severity: low | Category: bug
File/line: scripts/guards/lib/plan.mjs:85
Problem: A listed program is matched on its basename only, so any executable with that name anywhere counts as the listed program.
Evidence: Plan `commands: [npm ci]`. Input: `/tmp/x/npm ci`, or `./backend/npm ci` after writing `backend/npm` (inside `backend/**`). This counts as listed and is explicitly allowed. scripts.mjs:41 only scans files with a script extension, so an extensionless `npm` is never scanned.
Suggested fix: Accept only bare names (resolved from PATH) or the repo's own wrappers (`./mvnw`, `backend/mvnw`) for listed commands. Also check that a wrapper path was not written in this task, or scan it.

ID: BUG-011 | Severity: low | Category: bug
File/line: scripts/guards/lib/plan.mjs:84-89
Problem: A plan entry that contains an option can never match, because `used` has its options removed but `wanted` keeps them.
Evidence: Plan `commands: ["node --test scripts/guards/tests/"]` and input `node --test scripts/guards/tests/`. `used` is `['node','scripts/guards/tests/']` and `wanted` is `['node','--test','scripts/guards/tests/']`, so no match. This fails safe, but nothing tells the Orchestrator why.
Suggested fix: Remove options from `wanted` too, or reject entries that contain options when the user runs `approve` (show the reason).

ID: BUG-012 | Severity: low | Category: bug
File/line: scripts/guards/lib/plan.mjs:49-57,72; scripts/guards/lib/approvals-cli.mjs:63
Problem: The approvals file is read without checking its shape. JSON that parses to `null`, for example a file containing `null`, makes `readApprovals()[number]` throw. Every PreToolUse call then fails closed (exit 2), including Read. `claude-session` crashes too, and agents cannot repair the file because writing it is denied. An unparseable file is silently treated as `{}`, so the next `approve` overwrites every other approval without a warning.
Evidence: Write `null` to `.git/breakpoint-approvals.json`. `planStatus` hits a TypeError ("Cannot read properties of null"), so every tool call is blocked. Write `{` instead: `approve 003` writes `{ "003": … }` and drops all other entries.
Suggested fix: Return `{}` unless the parsed value is a plain object. In `approve`/`revoke`, refuse to write when the existing file is corrupt, and tell the user.

ID: BUG-013 | Severity: low | Category: bug
File/line: scripts/guards/lib/approvals-cli.mjs:51-59
Problem: `approve` checks the plan against its own `branch` field, so the branch check always passes. A plan with no `branch`, an invalid branch name, or a branch from another task number gets approved but can never apply.
Evidence: TASK-003.yml with `task: "003"` and no `branch:` line. `raw.branch` is undefined on both sides of the comparison, which is a match, so `✓ TASK-003 approved` is printed and stored as "on undefined". `planStatus('task/003-x')` then reports "plan names branch undefined". The same happens with `branch: task/004-x` in TASK-003.yml: the plan is approved but never looked up.
Suggested fix: In `approve`, require `TASK_BRANCH.test(branch) && taskNumber(branch) === number` before asking.

ID: BUG-014 | Severity: medium (Windows) | Category: bug
File/line: scripts/guards/lib/approvals-cli.mjs:38
Problem: The interactive confirmation needs `process.stdin.isTTY`. In Git Bash's default mintty terminal, which the docs recommend for Windows, node's stdin is a pipe (no winpty/ConPTY), so `isTTY` is undefined. The documented flow always ends with "not approved", and the only workaround is `--yes`, which skips the confirmation entirely.
Evidence: On Windows in Git Bash/mintty, `bash scripts/guards/guard.sh approve 003` prints the scope and then `✗ not approved (… add --yes …)` without asking. (Not run here; this is standard mintty behaviour and should be checked on the user's machine.)
Suggested fix: When stdin is not a TTY, read the answer from `/dev/tty` (Git Bash provides it) or from `CONIN$` on win32. Document the fallback.

ID: BUG-015 | Severity: low | Category: bug
File/line: scripts/guards/lib/approvals-cli.mjs:80-88; scripts/guards/lib/plan.mjs:63-66
Problem: Approvals are shared by all worktrees, but plan files are read from the current worktree's ROOT. So `approvals` reports valid approvals of other worktrees as broken, and `approve NNN` only works from the worktree that holds the plan file.
Evidence: TASK-003 is approved in worktree A, and `guard.sh approvals` is run in the main worktree. The output is `TASK-003 … : no plan file docs/decisions/plans/TASK-003.yml`, even though the approval is valid where it applies.
Suggested fix: In `approvals`, read the plan from the record's branch (`git show <branch>:<plan>`), or label a missing file "not in this worktree". Document that `approve` must be run in the task's worktree.

---

Code rules (spec §16): no violations found in scope. plan.mjs is 125 lines, approvals-cli.mjs 91, guard.mjs 230, engine.mjs 51, guards.test.mjs 185, and every function is 40 lines or less.

Counts: critical 0 · high 4 · medium 6 · low 5 (15 findings).

Untested risky paths (for `testing`): BUG-001, BUG-002, BUG-003, BUG-004, BUG-006 and BUG-008 have no fixture. Each input above should become a `plan.json` case.

```
HANDOFF TASK-002 · bug-reviewer · stage 2
Done: Reviewed plan.mjs, approvals-cli.mjs, engine.mjs, actions.mjs, dependencies/protect rules, guard.mjs, fixtures, docs; 15 findings (4 high, 6 medium, 5 low).
Files changed: reviews/bugs-002.md
Open questions: Test suite not run (no shell tool in this session) — please run node --test scripts/guards/tests/. BUG-001/003/004/008 also concern security (forward to security-auditor). BUG-014 needs confirmation on the user's Windows Git Bash.
Next agent: Orchestrator (collect stage-2 reviews → advisor stage 3).
```
