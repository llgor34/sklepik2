---
name: feature-scaffold
description: "Feature from migration to screen, like the Foundation example. Use when: starting a feature in its own module. Used by: Implementer."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# feature-scaffold

- Used by: Implementer. When: starting a feature in its own module.
- Steps:
  1. Read `docs/MAP.md`, then only your area file and module spec.
  2. Check the task is claimed, you are on `task/NNN-…`, and the plan is approved.
  3. Backend: Flyway migration → entity on `BaseEntity` → repository with shared filters → service with the module pattern, domain exceptions and `Clock` → DTOs with MapStruct → controller with a permission on every endpoint.
  4. Publish a domain event when other modules need to react.
  5. Frontend: regenerate the OpenAPI client, build screens with `ui-screen`, state in signals and a module service.
  6. Write the handoff note: done, files changed, open questions, next agent.
- Rules:
  - Copy the Foundation example's structure; follow existing conventions.
  - Money as grosze, quantities as decimals, times in UTC.
  - Tests alongside the code (`spec-tests`).
  - MUST NOT edit applied migrations or another module's internals.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
