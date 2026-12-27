---
name: feature-scaffold
description: "Feature from migration to screen, like the Foundation example. Use when: starting a feature. Used by: Implementer."
---

# feature-scaffold

- Used by: Implementer. When: starting a feature.
- Steps:
  1. Read `docs/MAP.md`, then only your module's doc in `docs/areas/`.
  2. Check the task is claimed, you are on `task/NNN-…`, and the plan is approved.
  3. Backend: Flyway migration → entity on `BaseEntity` → repository with shared filters → service with the module pattern, domain exceptions and `Clock` → DTOs → controller with a permission on every endpoint.
  4. Data from or for another module goes only through the contracts in `foundation` (spec §06). An event can arrive twice or out of order: count each sale revision once, and test it.
  5. Frontend: API service like the existing ones, build screens with `ui-screen`, state in signals and a module service.
  6. Write the handoff note: done, files changed, open questions, next agent.
- Rules:
  - Copy the Foundation example's structure (products, from TASK-013; until then the login's code); follow existing conventions.
  - Money as grosze, quantities as decimals, times in UTC.
  - Tests alongside the code (`spec-tests`).
  - Migrations are named as in `backend/src/main/resources/db/migration/README.md`; MUST NOT edit applied ones. Tables start with the module's name; no foreign keys to another module's tables.
  - MapStruct and the generated OpenAPI client are planned (spec §07); do not add them on your own.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
