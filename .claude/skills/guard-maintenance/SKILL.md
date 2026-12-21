---
name: guard-maintenance
description: "Add, change and test guards safely. Use when: adding or changing a guard. Used by: Lead, with user approval."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# guard-maintenance

- Used by: Lead only, with user approval. When: adding or changing a guard.
- Structure:
  ```
  scripts/guards/guard.sh       entry point, normalises each tool's hook input
  scripts/guards/rules/         one file per guard category
  scripts/guards/scan.sh        script and content scanner
  scripts/guards/ownership.yml  which role may write which paths
  scripts/guards/tests/         allowed and blocked fixtures per rule
  .githooks/pre-commit, .githooks/pre-push
  .github/workflows/guards.yml  CI checks
  tool configs (.claude/, .codex/, .gemini/, .github/hooks/, .cursor/) → thin wrappers calling guard.sh
  ```
- Steps:
  1. Write allowed and blocked test fixtures for the rule first.
  2. Change the rule in the shared guard script; keep it fast and deterministic.
  3. Run the guard tests and check once in each AI tool the team uses.
  4. Mirror repository-protecting rules in CI.
  5. Record the change in the changelog and the Guards documentation.
- Rules:
  - Fail closed: any guard error blocks the action.
  - No bypass flags, overrides or trusted-agent exceptions.
  - Guards never send repository content anywhere except the scanner's isolated review.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
