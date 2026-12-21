Decision: go

# Release review — TASK-001 (agents, skills, guards) · stage 6 · Deploy Gate · run 2

Branch `task/001-agents-skills-guards` at `023d5b8`. Run 1 said no-go because of REL-001. The Lead fixed it in commit `7de433c` ("split tokenize and parseYaml to spec §16 sizes (REL-001)", `Role: lead`), which changes only `scripts/guards/lib/shell.mjs` and `scripts/guards/lib/yaml.mjs`. During this run the Lead also committed `023d5b8` ("ignore all env-file variants except templates (REL-002)", `Role: lead`), which changes only `.gitignore`. The fixes close REL-001 and REL-002. No new blocking problems were found, so the decision is **go**.

## Checks run (run 2)

| Check | Result |
|---|---|
| `node --test scripts/guards/tests/` | pass: 187 tests, 0 fail, 0 cancelled, 0 skipped, 0 todo. That is the same count as run 1, so no test was lost |
| `node scripts/skills/generate.mjs --check` | pass: "Skills up to date." |
| Function size ≤ 40 lines, all of `scripts/guards/**/*.mjs` and `scripts/skills/generate.mjs` | pass. The longest functions are `normalise()` in `lib/actions.mjs` (35 lines), `contentChecks()` in `lib/checks.mjs` (33) and `ci()` in `guard.mjs` (31). Every `Lexer` method in `shell.mjs` is 25 lines or shorter, and `parseYaml`, `parseBlock` and `parseEntry` in `yaml.mjs` are 15 lines or shorter |
| Nesting ≤ 3 levels, same files | pass. No line in scope is indented 10 or more spaces, so no top-level function goes deeper than 3 levels and no class method goes deeper than 2 |
| Files ≤ 400 lines | pass. `lib/shell.mjs` is now 302 lines (271 in run 1) and is still the largest code file. `lib/yaml.mjs` is 65 |
| Refactor keeps behaviour | I compared the old and new `tokenize` side by side (`git diff 7de433c~1 7de433c`). The branches move into `quoted`, `redirect`/`outputRedirect`/`heredocStart`, `separator` and `step`, and every branch still handles the same characters and moves the index the same way. `redirect` now runs before `separator`, but the two match different characters, so the order does not matter. All 187 guard fixtures still pass |
| Leftover debug code in the changed files | none (`console.log`, `debugger`, TODO and FIXME do not appear) |
| Other run-1 checks (dependencies, workflow config, unused code, check-all.sh) | not repeated: the fix commit does not touch them |

## Result per finding

- **REL-001 (medium): fixed.** `tokenize()` is now a 3-line wrapper around a `Lexer` class. All its methods are 40 lines or shorter and none is nested deeper than 3 levels. `parseYaml` was split the same way (`parseBlock`, `parseEntry`).
- **REL-002 (low): fixed** in `023d5b8`. `.gitignore` now has `.env` and `.env.*`, followed by the exceptions `!.env.example`, `!.env.sample` and `!.env.template`. The commit changes only `.gitignore`, so the test and size results above still hold.
- **REL-003 (low): still open, non-blocking.** The file header in `shell.mjs` (lines 1-6) still describes what the file does. The fix added one more comment of this kind (`shell.mjs:34`, "one method per concern (spec §16 sizes)"). The new comments at `shell.mjs:76`, `:101`, `:143` and `:163` say what each method returns. They are borderline under the spec §16 comment rule but harmless.

## Findings

ID: REL-003 | Severity: low | Category: quality
File/line: scripts/guards/lib/shell.mjs:1-6, :34; .github/workflows/guards.yml:1-7; .githooks/pre-push:2-4
Problem: Unchanged from run 1, with one new example. Spec §16 says "comments only explain workarounds", but several file and class headers describe what the code does instead.
Evidence: The header comment of `shell.mjs` lists every field of a parsed segment. The new `Lexer` class comment describes its structure.
Suggested fix: Keep the security comments that explain why. Move the descriptions of what files do into `docs/areas/guards.md`. Not blocking.

## Count per severity

critical: 0 · high: 0 · medium: 0 (REL-001 fixed) · low: 1 (REL-003, non-blocking; REL-002 fixed)

```
HANDOFF TASK-001 · deploy-gate · stage 6 (run 2)
Done: Checked the REL-001 fix (7de433c). All functions in scripts/guards/**/*.mjs and scripts/skills/generate.mjs are ≤ 40 lines with nesting ≤ 3, and the refactor keeps the parser's behaviour. Guard tests pass (187/187, count unchanged) and the skills check passes (up to date). REL-002 is fixed in 023d5b8 (.gitignore only). Decision: go.
Files changed: reviews/release-001.md
Open questions: REL-003 (low) is still open and does not block; the orchestrator or user may defer it to sprint 1. GUARD: opaque (guard:unverifiable) | Decision: block | Action: one compound command that ran the guard tests and the skills check together inside a ( ) subshell | Why I needed it: to run both checks in one step | Proposed safe alternative: I followed the guard's instruction and ran each as one simple command (node --test scripts/guards/tests/ and node scripts/skills/generate.mjs --check). Nothing else is needed.
Next agent: orchestrator (mark stage 6 ✓ and commit this file with Role: deploy-gate, then go to stage 7 documentation-keeper)
```
