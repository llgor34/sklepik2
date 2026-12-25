---
name: finding-report
description: "Finding format, severity scale, re-check format. Use when: writing a review or a re-check. Used by: Reviewer."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# finding-report

- Used by: Reviewer. When: writing a review or a re-check.
- Format (one block per finding, most severe first):
  ```
  ID: REV-003 | Severity: high | Category: bug / security / spec / tests / quality
  File/line: backend/.../orders/OrderService.java:42
  Problem: …
  Evidence: input or case → expected vs actual
  Suggested fix: …
  ```
- Severity: critical = data loss, breach, wrong money or tax; high = wrong behaviour users hit, or a planned behaviour missing; medium = edge case or real maintenance cost; low = minor style.
- Re-check format, added to the same file: `REV-003: fixed / not fixed (evidence)`, then new problems caused by the fixes, then "For the user".
- Rules:
  - No evidence → no finding. Unsure about the severity → choose the lower one and say why.
  - MUST NOT edit code or tests.
  - End with a count per severity, or "no findings".

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
