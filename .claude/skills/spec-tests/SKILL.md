---
name: spec-tests
description: "Spec tests first, then edge-case and race tests. Use when: pass 1 before code, pass 2 after. Used by: Tester."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# spec-tests

- Used by: Tester. When: pass 1 before code, pass 2 after.
- Steps:
  1. Pass 1: read only the module spec and its interfaces, never the module's code.
  2. Write interface stubs so tests compile.
  3. For every behaviour: expected result, each named domain exception, boundaries (zero, negative, maximum, empty, duplicate).
  4. Pass 2: read the code and add unexpected inputs, branch edge cases, race conditions and findings tagged `testing`.
- Rules:
  - Name tests `should<Result>_when<Condition>`; one behaviour per test.
  - Fixed `Clock` for time rules; money compared in grosze.
  - Testcontainers with MariaDB for repository tests; Vitest on the frontend.
  - You own `tests/`; fix a test only when a dispute is accepted.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
