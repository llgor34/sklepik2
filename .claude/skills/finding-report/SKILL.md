---
name: finding-report
description: "One finding format and severity scale. Use when: writing any finding. Used by: All reviewers."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# finding-report

- Used by: Bug Reviewer, Quality Reviewer, Security Auditor, Critic, Deploy Gate. When: writing any finding.
- Format (one block per finding):
  ```
  ID: BUG-003 | Severity: high | Category: bug
  File/line: backend/.../orders/OrderService.java:42
  Problem: …
  Evidence: …
  Suggested fix: …
  ```
- ID prefixes: `BUG`, `QUAL`, `SEC`, `CRIT`, `REL`.
- Severity: critical = data loss, breach, wrong money or tax; high = wrong behaviour users hit; medium = edge case or real maintenance cost; low = minor style.
- Rules:
  - Write only to your own findings file; MUST NOT edit code or tests.
  - Stay in your category; tag anything else with its owner's category.
  - Untested risky path: category `testing`.
  - End with a count per severity, or state "no findings".

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
