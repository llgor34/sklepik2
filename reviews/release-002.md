Decision: go

# Release review — TASK-002 (plan approval, less restrictive guard) · stage 6 · Deploy Gate

Branch `task/002-plan-approval` at `a7b648f` (diff `git diff main...HEAD`, 21 files). This change touches only guards (`scripts/guards/**`), docs and `.claude/agents/orchestrator.md`. There is no backend or frontend yet, so `./mvnw verify`, `npm ci/test/build` and `npm audit` do not apply. The guard code imports only Node built-ins (`node:crypto`, `node:fs`, `node:path`, `node:readline/promises`), so this task adds no dependency. Security was not audited again: the user chose to release without a round-3 re-review, and the accepted limits are listed in `docs/areas/guards.md` "Known limits" and `reviews/security-002.md`. Nothing blocks the release. The three findings below are all low.

## Checks run

| Check | Result |
|---|---|
| `node --test scripts/guards/tests/` | pass: 255 tests, 0 fail, 0 cancelled, 0 skipped, 0 todo (TASK-001 release had 187, so none were lost). `assert` occurrences in `guards.test.mjs`: 49 on main, 61 on the branch |
| `bash -n scripts/guards/guard.sh` | pass |
| New dependencies | none (`pom.xml` and `package.json` do not exist; only Node built-ins are imported) |
| Leftover debug code in the changed files | none. No `console.log`, `debugger`, TODO or FIXME was added. The only match was `mktemp ... tmp.XXXXXX` in `guard.sh`, which is a template, not a marker |
| Files ≤ 400 lines | pass. `lib/plan.mjs` 189, `lib/approvals-cli.mjs` 101, `lib/engine.mjs` 52, `guard.mjs` 234, `guard.sh` 56. The largest guard file is still `lib/shell.mjs` at 302 (unchanged) |
| Functions ≤ 40 lines | pass. The longest new or changed functions are `approve()` (about 25 lines), `verifyPlan()` (about 17), `evaluate()` (about 20) and `main()` in `guard.mjs` (about 18) |
| Parameters ≤ 5 | pass. `verifyPlan` takes one object; no other function takes more than 3 |
| Nesting ≤ 3 | pass. The deepest code is `plainParts` (for → for → if) and `commandInScope` (for → if → if), both at 3 |
| Unused functions | none. Every exported function is used by the guard runtime or by the tests. Four exported constants or helpers are used only inside `plan.mjs` (REL-002) |
| Comments | most new comments explain a workaround or the reason for a check (SEC/BUG ids), which spec §16 allows. One usage line is stale (REL-001), and the file headers describe what the code does (REL-003) |
| Config | `ownership.yml` and `docs/decisions/plans/TEMPLATE.yml` parse (the plan fixtures in the test suite load through the same parser). `guard.sh` now fails closed (exit 2) when a main ref exists but has no usable guard copy |

## Findings

ID: REL-001 | Severity: low | Category: quality
File/line: scripts/guards/guard.mjs:5
Problem: The usage header lists `approve NNN [--yes]`, but `approve()` in `lib/approvals-cli.mjs` has no `--yes` option. It reads only `args[0]` and always asks the user to type "yes" interactively. A user who reads the header may think `--yes` skips the confirmation.
Evidence: `grep -- '--yes' scripts/guards` finds only this header line and the test fixture `plan.json:28`, which uses `--yes` to show that agents are denied. `approvals-cli.mjs` does not mention it.
Suggested fix: Change the header to `approve NNN | revoke NNN | approvals`.

ID: REL-002 | Severity: low | Category: quality
File/line: scripts/guards/lib/plan.mjs:13-14, :24, :52
Problem: `PLAN_DIR`, `APPROVALS_FILE`, `SHORT_NAME` and `approvalsPath` are exported, but only `plan.mjs` itself uses them. Their exports are dead API surface.
Evidence: A grep across `scripts/guards/**/*.mjs` finds them only in `lib/plan.mjs`.
Suggested fix: Remove the `export` keyword from these four names, or use them from the CLI and tests if that is the intent.

ID: REL-003 | Severity: low | Category: quality
File/line: scripts/guards/lib/plan.mjs:1-4; scripts/guards/lib/approvals-cli.mjs:1-6
Problem: This is the same pattern as REL-003 in release-001. The file headers describe what the module does, and spec §16 says comments should only explain workarounds. The approvals-cli header also works as user documentation for the three commands, which makes it borderline. It does no harm.
Evidence: For example, "the Orchestrator writes docs/decisions/plans/TASK-NNN.yml with the task's scope; the user approves its exact text…".
Suggested fix: Leave it as is, or move the usage text to `docs/areas/guards.md` and keep only the "why" (approvals live in the git common dir so that agents cannot write them).

Counts: critical 0 · high 0 · medium 0 · low 3. None of them blocks the release.

Note (not a finding): when this run started, the working tree had an uncommitted change to `docs/TASKS.md`. That file belongs to the Orchestrator. Commit it before the push gate.

```
HANDOFF TASK-002 · deploy-gate · stage 6
Done: Ran the guard test suite (255 pass, 0 fail or skipped) and bash -n on guard.sh (pass). Checked for debug code, unused exports, comments and the spec §16 size rules on the changed guard files. Checked that no dependencies were added. Decision: go. 3 low findings, none blocking.
Files changed: reviews/release-002.md
Open questions: The REL-001/002/003 cleanups are optional (low) and the Orchestrator may defer them. The uncommitted docs/TASKS.md change must be committed. GUARD: one compound shell loop ($( ) and for) was blocked as unverifiable. I did not retry it in another form; I did the same checks with plain grep.
Next agent: documentation-keeper (stage 7)
```
