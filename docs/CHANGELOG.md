# Changelog

## TASK-013 · products and shared screens
- Behaviour: products and categories from database to screen: list with search, filters, sorting and pages, form in a dialog, deactivating with "Cofnij", a clear message when two people edit one product. Products in g or ml are ingredients without a price. In dev an empty catalog gets the sample products. "Więcej" in the phone menu from the fifth entry on.
- Interfaces: api-v1 1.3 (products, categories, lists, 409 `CONFLICT`); `foundation.lists`; frontend `shared/{list,form,messages,money,quantity}`; one routes and one menu file per module.
- Docs: areas/catalog.md (with "how to copy this"), areas/foundation.md, api-v1.md, spec §05, TEAM-TASKS.md, MAP.md, both READMEs, skill `feature-scaffold`.

## TASK-012 · independent modules: contracts, stored events, settings
- Behaviour: modules can be built against `foundation` alone. Until a module exists, sample data answers in dev and test, nothing in production. Sale events are stored and sent again until every receiver has handled them. Dev has a "send a test sale" endpoint. Default low-stock limit (10) as the first setting. Five new permissions for Admin and Manager.
- Interfaces: packages `foundation.values` and `foundation.contracts`; `spring-modulith-starter-jpa`; Flyway accepts migrations out of order; api-v1 1.2 (permission names).
- Plan: a foundation stage comes first (TASK-012 contracts, TASK-013 products and shared screens), then four groups that do not wait for each other, then a "Connect" phase. Moved: article customisation to B, discount codes to A, order printing and order panel to D, statistics to the module that owns the data. New: correcting a sale (B).
- Interfaces: contracts between modules live in `foundation`; the sale is saved first and the other modules react afterwards through stored events.
- Conventions: migrations are named by time instead of a number; skill `feature-scaffold` follows the contracts and no longer asks for MapStruct and the OpenAPI client.
- Docs: uml/tables.puml, api-v1.md, spec §02–§10, §15–§17, AGENTS.md, migration README, backlogs of TASK-005 and TASK-006, TEAM-TASKS.md, tasks/TASK-012.md, tasks/TASK-013.md, areas/foundation.md, MAP.md.

## TASK-011 · remaining work in four groups
- Plan: `docs/TEAM-TASKS.md` splits everything left into one group per person, with the order and what blocks what. The remaining Foundation work is divided among the groups.
- Docs: spec §05, §10 and §16, MAP.md; finished points removed from the backlogs of TASK-005 and TASK-006.

## TASK-010 · secrets guard no longer crashes on brackets
- Behaviour: a command containing a reversed range in brackets, such as a list with `'tablet-login'`, crashed the secrets guard and was blocked. It is now checked normally; a file pattern with such a range still counts as a possible secret file.

## TASK-008 · login with roles
- Behaviour: staff log in and stay logged in for up to 12 h; everything except login and the health check needs a login; four roles with fixed permissions; 5 wrong passwords block that username on that device for 5 min; the first Admin comes from environment variables. App frame after the PrimeNG template Sakai (own code): top bar with name and logout, sidebar with groups and breadcrumbs, on phones a bottom menu; navy theme with PrimeNG's status colours, Open Sans.
- Interfaces: `/api/v1/auth/{login,refresh,logout,me}`, error codes 401, 403, 413 and 429 (api-v1 1.1); `hello` needs a login; endpoint marks `@RequiresPermission`, `@AnyLoggedInUser`, `@PublicEndpoint`; `BaseEntity`; first migration.
- Setup: the backend needs `BREAKPOINT_JWT_KEY`, and on the first start `BREAKPOINT_ADMIN_USERNAME` and `BREAKPOINT_ADMIN_PASSWORD` (backend/README.md).
- Docs: areas/foundation.md, backend/README.md, frontend/README.md, spec §05, §07, §08.

## TASK-007 · fewer documents
- Behaviour: `docs/decisions/` and `reviews/` removed. Dependency versions live only in `pom.xml` and `package.json`; the user approves new ones in the task's plan. The reviewer returns its findings instead of writing a file; what is not fixed goes to the task's backlog.
- Interfaces: the API contract moved to `docs/api-v1.md`.
- Spec: BreakPoint-Proposal.md matches the code: "Built so far" (§05), real versions and settings (§07, §08), planned items marked. No planned feature was removed.
- Docs: the rules on `main` are in areas/guards.md, why PrimeNG stays on 21 in frontend/README.md, collation in areas/dev-environment.md.

## TASK-006 · frontend skeleton
- Behaviour: Angular 21 app with PrimeNG 21; start page calling the hello endpoint (loading, error with retry, success); Polish "not found" page; every failed request becomes one `AppError` with a Polish message; dates always in Europe/Warsaw.
- Interfaces: `errorInterceptor` and `AppError` in `@core/errors`, `appDateTime` pipe in `@shared/date-time`; scripts `lint`, `test:ci`, `build`; dev proxy to the backend.
- Docs: areas/foundation.md, frontend/README.md, ADR-004, DEPENDENCIES.md, MAP.md.

## TASK-005 · backend skeleton
- Behaviour: Spring Boot app with one package per module; hello endpoint, health, errors in the contract shape; dev, test and prod profiles; database settings from environment variables only; no exception messages in the log.
- Interfaces: `GET /api/v1/hello` and `GET /actuator/health` as in api-v1; `Clock` bean and `ShopTime.ZONE` for time; feature modules may depend on `foundation` only.
- Docs: areas/foundation.md, backend/README.md, DEPENDENCIES.md, MAP.md.

## TASK-004 · three guards, two agents
- Behaviour: three guards remain. Removed: ownership, unverifiable commands, dependencies, downloads, script scanner, test integrity, frozen migrations, guard self-protection, pipeline gate, plan approvals, `Role:` trailers, trusted copy from main, guard log. Task branches can be pushed any time; `git reset --hard`, `git clean -f`, commits on local `main` and `--no-verify` are no longer blocked.
- Workflow: 11 agents and stages 0–8 replaced by the main session (`CLAUDE.md`) with 2 agents (full-stack implementer, reviewer) and 4 steps (plan, build, review, merge). Tests are written alongside the code. One full review per task, then one re-check of the fixes only; only critical and high findings block. Small tasks are done by the main session; whoever orders a task chooses the models.
- Plan: 4–5 people; phase 1 is one path end to end (login → product → sale → kitchen board), the Foundation starts small (spec §05, §16).
- Docs cleanup: old `reviews/`, the skill generator and spec Appendix A removed (skills are edited in `.claude/skills/`); one doc per module in `docs/areas/`; `docs/TASKS.md` replaced by one file per task in `docs/tasks/` (plan, status, backlog), so people working in parallel do not edit the same file.
- Interfaces: `guard.sh` modes claude-pre, pre-commit, pre-push, ci; required check **pipeline complete** = guard tests + secret scan; skill `script-review` removed. Backend is now TASK-005, frontend TASK-006.
- Docs: spec §05, §09–§17, AGENTS.md, areas/guards.md, MAP.md, ADR-003, DEPENDENCIES.md.

## TASK-003 · foundation prep: root configs, Maven wrapper, CI build
- Behaviour: module L (Lead's Foundation) may write the root files of `backend/` and `frontend/` plus `backend/config/**` and `frontend/public/**` (pom.xml, package.json, lockfile and protected files unchanged); Maven wrapper (script-only, Maven 3.9.16) in `backend/`; CI `build.yml` builds and tests backend and frontend once they exist.
- Interfaces: API contract v1 in `docs/decisions/contracts/api-v1.md`; frontend scripts `lint`, `test:ci`, `build`; backend `./mvnw verify`.
- Docs: TASKS.md, decisions/contracts/api-v1.md.

## TASK-002 · guards: auto-allow inside an approved plan
- Behaviour: while the task's plan (`docs/decisions/plans/TASK-NNN.yml`) is approved by the user and unchanged, Claude file writes inside its scope, listed agents and exactly-listed plain commands run without permission prompts; shell writes and everything else still prompt; denies unchanged; agents cannot approve, revoke or touch approvals. Review fixes: no own read-only list, interactive-only approval, `sed -Ei` and glob write targets detected, `fetch`/`update-ref`/`tag` onto main or origin/main denied and `guard.sh` trusts full ref names, auto-allow off after flagged content.
- Interfaces: `guard.sh approve NNN` (interactive "yes"), `revoke NNN`, `approvals`; plan file format (TEMPLATE.yml); approvals in `<git common dir>/breakpoint-approvals.json`; session start line shows plan status.
- Docs: areas/guards.md, MAP.md, decisions/plans/TEMPLATE.yml, orchestrator agent (stage 0 writes the plan).

## TASK-001 · foundation: agents, skills, guards
- Behaviour: 11 Claude agents (`.claude/agents/`), 9 skills generated from spec Appendix A, guards on three layers (Claude hooks, git hooks, CI) for the sprint-0 list in §14; Node guard engine with 187 tests. Review fixes: hooks and CI run the guard code from main's trusted copy, never the branch's; rule `opaque` — commands the guard cannot verify are denied for subagents and ask the Lead.
- Interfaces: `Role: <role>` commit trailer; `Module: X` in task records; branch names `task/NNN-…`; CI `guards.yml` (`pull_request_target`) job **pipeline complete** — checks pipeline stages and their evidence files, required on `main` by the ADR-003 ruleset; `guards-branch.yml` runs the branch's own guard code (informational); all CI checks locally: `bash scripts/guards/guard.sh check-all` (pre-push runs it too).
- Docs: AGENTS.md, CLAUDE.md, MAP.md, TASKS.md, areas/guards.md, decisions/DEPENDENCIES.md, ADR-003.

## TASK-000b · DB collation, UTC, credentials sync
- Behaviour: collation `utf8mb4_uca1400_polish_as_ci` for server, database and connections; `.env` changes re-applied on every start by `db/sync-credentials.sh`.
- Interfaces: none.
- Docs: areas/dev-environment.md, ADR-002, db/README.md.

## TASK-000 · local MariaDB in Docker
- Behaviour: `db/` with MariaDB 12.3 (utf8mb4, Polish collation, UTC), named volume, Windows start/stop scripts.
- Interfaces: DB connection `localhost:3306/breakpoint`, values in `db/.env`.
- Docs: MAP.md, areas/dev-environment.md, ADR-001.
