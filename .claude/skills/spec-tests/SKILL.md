---
name: spec-tests
description: "Tests written alongside the code, from the spec. Use when: writing code or fixing a bug. Used by: Implementer."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# spec-tests

- Used by: Implementer. When: writing code or fixing a bug.
- Steps:
  1. Take one behaviour from the approved plan; read its expected result in the spec.
  2. Write the test and the code together; run them.
  3. Cover each named domain exception and the boundaries: zero, negative, maximum, empty, duplicate; race conditions where two people can change the same data.
  4. For a bug: first a test that fails because of it, then the fix.
- Rules:
  - Expected values come from the spec, never copied from the code's output. Spec unclear → ask, do not guess.
  - Name tests `should<Result>_when<Condition>`; one behaviour per test.
  - Fixed `Clock` for time rules; money compared in grosze.
  - Testcontainers with MariaDB for repository tests; Vitest on the frontend.
  - Never skip, focus or weaken a test to make it pass.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
