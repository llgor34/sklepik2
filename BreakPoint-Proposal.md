---
title: BreakPoint – Project Proposal
type: project-specification
version: 2026-12-27 (matches the code after TASK-013)
language_of_document: English
language_of_ui: Polish
team: 4 members (A, B, C, D) + Lead role (one of A–D)
stack: Java 25, Spring Boot 4, Maven, Spring Modulith, MariaDB 12.3, Angular 21, PrimeNG 21
---

# BreakPoint – Project Proposal

BreakPoint is a point-of-sale, pre-order and live order-tracking web system for school shops.

How to read this document (for AI agents):
- Sections are numbered `§01`–`§17`. Refer to them by number.
- Rules use **MUST**, **MUST NOT**, **MAY**. Anything else is description.
- Module letters: **L** = Lead / Foundation, **A** = Catalog & Stock, **B** = Sales & Customers, **C** = Analytics, **D** = Orders & Displays.
- This document describes the finished product. What exists today is listed in §05 "Built so far"; everything else is planned.
- Read only the sections your task needs. Agents start from `docs/MAP.md` in the repository; this file is the full specification behind it.

---

## §01 At a glance

| Item | Content |
|---|---|
| Name | BreakPoint (lesson *breaks* + debugging *breakpoint*) |
| Problem | Break rush, paper pre-orders, change counted by hand, students don't know when food is ready |
| Goal | Sales in seconds, pre-orders per break, live order status on every screen |
| Users | Cashiers, kitchen staff, managers, regular customers |

### Assignment requirements and where they are covered

| ID | Requirement | Covered in |
|---|---|---|
| R1 | Project name | §01 |
| R2 | Goal, users, problem | §01, §02 |
| R3 | Usage scenario | §04 |
| R4 | Each member implements own code with ≥ 1 design pattern | §05 |
| R5 | Unit tests for own code | §09 |
| R6 | UML diagram of own solution | §09 |
| R7 | Markdown documentation limiting AI context; spec updated after changes | §10 |
| R8 | Multi-agent AI workflow with rules for information exchange and conflict avoidance | §11–§15 |

---

## §02 Users and screens

### Users

| User | Device | Does |
|---|---|---|
| Cashier | PC | Scans products and cards, customises articles, takes payment, prints order numbers |
| Kitchen staff | Tablet, phone | Sees orders grouped by article, moves them to the next status with one tap |
| Manager | PC | Catalog, stock, services, discounts, staff; statistics and monthly reports |
| Customer | none (no login) | Optional regular with a barcode card and subscriptions; watches the TV board |

### Screens

| Screen | Device | Purpose |
|---|---|---|
| Sell | PC, mobile | Scan/type codes, customise articles, use subscriptions and discount codes, payment (cash/BLIK/card), amount received, change. The order number and the live order panel appear in the app frame around it |
| Orders board | Tablet, phone | Orders for the current break grouped by article; one-tap status change; live updates (≤ few seconds) |
| TV display | TV | Order numbers for the current break in three columns: New, In progress, Done |
| Management | PC, mobile | All entities with sorting, filtering, pagination; customer card printing |
| Stock | PC | Quantities of products and articles; orange below threshold, red at ≤ 0 |
| Statistics | PC | Dashboard (see §06) |
| Reports | PC | Entity reports and monthly tax report as PDF, versioned |

---

## §03 Domain model

| Entity | Definition |
|---|---|
| User | Staff account with a role (Admin, Manager, Cashier, Kitchen) and per-action permissions |
| Product | Item with category, unit, cost, tax rate, stock, optional low-stock threshold. Counted in pieces: scannable, sold directly, with a price. In g or ml: only an ingredient of articles, no price, cost per 100 g or 100 ml |
| Article | Composed item (e.g. hot dog) built from product **portions**. Own price; cost is **estimated** from portions; stock is **derived** from ingredient stock |
| Option group / option | Article customisation, e.g. "Sauce: min 0, max 2, repeats allowed". Each option has a price change and a product portion |
| Customer | Optional regular with a unique Code128 barcode and printable card (name, surname, logo, barcode) |
| Service | Subscription plan, e.g. "Coffee 20/month": covered items, quota per period, price, duration. Assigned automatically when sold |
| Sale | Lines (products, customised articles, services), optional customer, optional discount code, payment method, amount received, change. Each line stores a **snapshot** of name, category, price, tax rate, estimated cost and used portions. A manager may correct a sale; the earlier version is kept, at least one line stays, so a whole sale cannot be cancelled |
| Order | Created from article lines of a sale. Daily number (printable), optional break ("now" if none), status New → In progress → Done with a timestamp per change |
| Break | Configurable time slot, e.g. "3rd break 10:35–10:50" |
| Discount | Code; percentage or fixed; scope product/article/service; optionally time-limited |
| Report version | Generated PDF with author and timestamp; regeneration creates v2, v3… and keeps older versions |
| Permission | Per action, e.g. `ORDER_STATUS_CHANGE`, `REPORT_REGENERATE` |

### Business rules

- Stock MAY go below zero: item turns red and the cashier gets a warning; the sale is NOT blocked.
- Low-stock threshold: one global default, overridable per product/article.
- Article stock = minimum over its portions of (ingredient stock ÷ portion size). Selling deducts portions and chosen options.
- Order numbers restart at 1 every day.
- Subscription quotas reset on the 1st of each calendar month.
- An item covered by a subscription costs 0 zł and uses one from the quota.
- One discount code per sale; codes do not stack.
- Money is stored as integer grosze; portions as decimal quantities.
- Customisation is data-driven: new options, services or breaks need no code change.

---

## §04 Example usage scenario

Ola is a regular with a "Coffee 20/month" subscription. It is the 1st break.

| # | Module | Step |
|---|---|---|
| 1 | B | Cashier scans Ola's card; screen shows "Coffee: 7 / 20 left" |
| 2 | B | Coffee added; covered by subscription, 0 zł |
| 3 | A, B | Juice scanned, 5.00 zł |
| 4 | A, B, D | Hot dog with two sauces, ordered for the 3rd break |
| 5 | A, B | Discount code: −10% on articles |
| 6 | B | Cash payment: 20 zł received, change shown |
| 7 | A, D | Sale completed: stock deducted, sauce turns orange, order #27 created and printed |
| 8 | D | Kitchen tablet shows #27; staff move it to In progress, then Done |
| 9 | D | TV moves #27 to Done; Ola picks it up |
| 10 | B, C | Month end: tax report generated, a sale corrected, report regenerated as v2 (v1 kept) |

---

## §05 Modules and design patterns

### Built so far (TASK-013)

| Part | State |
|---|---|
| Project setup | Done: Spring Boot and Angular skeletons, Flyway (accounts, settings, stored events, products), formatters, linters, CI, MariaDB in Docker |
| API | Done: login, refresh, logout, me, products, categories, `GET /api/v1/hello`, `GET /actuator/health`, one list format, one error format |
| Shared backend code | Done: `Clock` bean, shop time zone, `BaseEntity`, global error handler, request size limit, permission marks on endpoints, module boundary test |
| Shared frontend code | Done: error interceptor with Polish messages, Warsaw date pipe, start page, "not found" page, PrimeNG theme and Polish texts |
| Login, roles, permissions | Done; staff management (create, edit, deactivate accounts) is C's first task (TASK-009) |
| Layout and navigation | Done: top bar, sidebar with groups, breadcrumbs, bottom menu on phones, dark navy theme with status colours |
| `Money`, contracts between modules with stand-ins, stored sale events, settings | Done |
| Shared list, form dialog, messages, products as the example feature | Done |
| Live updates | Not started (D) |
| Modules A, B, C, D | A: products; B, C, D: empty backend packages, routes and menu files |

### L – Foundation (used by every module)

The Lead built the start (login, layout) and builds the **foundation stage** before the modules start: shared values, contracts with stand-ins (§06), settings, shared list and form, and products as the example feature. The rest is built by the group that needs it first (`docs/TEAM-TASKS.md`).

Full contents:
- Project setup: Spring Boot packages per module, Angular workspace (`core/`, `shared/`, `features/<module>/`), Flyway, Docker Compose, formatters, linters, CI.
- Auth: Spring Security, JWT, roles, per-action permissions, Angular route guards, staff management (built by C).
- Shared core: `BaseEntity` with audit fields, `Money`, domain exception hierarchy + global error handler, settings store.
- Generic list framework: sort/filter/paginate (backend Specifications + one reusable table→mobile-card component).
- Contracts between modules, their stand-ins and stored events (§06).
- Real-time base: WebSocket/STOMP config, Angular notification service (built by D).
- UI shell: layout, navigation, theme, PWA, full screen, wake lock (PWA, full screen and wake lock built by D), loading/empty/error states.
- Shared configuration (see §08).
- Documentation and agent files, guards (§14), skills (§15).
- **Reusable base**: shared components and services (list page, form, dialogs, notifications, API and error handling) and a small **example feature built end to end** (entity, repository, service, controller, DTO, list screen, form, tests). The example is **products**; members copy its structure, and A owns it afterwards.

Patterns: Proxy, Specification, Template Method, Facade, Observer.

### Feature modules

| ID | Module | Owns | Patterns | How the pattern is used |
|---|---|---|---|---|
| A | Catalog & Stock | Products, articles and recipes, option groups, cost estimation, stock levels, thresholds and stock figures, discount codes | Composite, Builder, Chain of Responsibility | Article = tree of portions and options → recursive cost and portions used; Builder for a priced article; discount validity chain |
| B | Sales & Customers | Whole sell screen with article customisation, cart, payment methods, change, sale correction, customers, barcode cards, services, subscriptions and their figures | Strategy, Command, State | Payment methods and discount types as strategies; undoable cart commands; subscription Active / Exhausted / Expired |
| C | Analytics | Sales statistics, entity reports, monthly tax PDF, report versions, PDF builder; also staff accounts, deployment, backups | Template Method, Builder, Adapter, Strategy | One report skeleton; PDF builder; adapters over PDF/chart libraries; time grouping day/week/month/break |
| D | Orders & Displays | Orders from sales, daily numbering and printing, breaks, status lifecycle, orders board and its figures, TV display, live order panel; also live updates and the installable app | State, Mediator, Factory Method, Observer | Order states with allowed transitions; mediator for the live panel; order-number factory; event consumers |

### Unification (final stage, whole team, coordinated by the Lead)

After A–D are done, align naming, code structure, UI components, entities, DTOs and messages; move duplicates into shared code; finalise the documentation map. Goal: the system reads as one product.

---

## §06 Events, statistics and reports

### Module communication

Modules MUST NOT use each other's code, tables or screens. A feature module may use `foundation` only, enforced by a test. Contracts live in `foundation`, not in the module that implements them: catalog reacts to sales and sales needs catalog's prices, so direct access would make the two depend on each other.

| Contract | Implemented by | Used by |
|---|---|---|
| Product and article lookup: find an item, price it with its options | A | B |
| Discount lookup: is this code valid, what does it give | A | B |
| Break lookup | D | B |
| Report tables: a module's entities as a table | A, B, D, staff accounts | C |
| `SaleCompleted`, `SaleCorrected` (sale snapshots) | published by B | A, C, D |
| Live updates: send to a topic | D | any |

```
B (Sales) saves the sale, records subscription use, publishes SaleCompleted (snapshot)
  → A deducts stock (portions listed in the snapshot)
  → D creates orders, pushes them to screens, shows the number at the till
  → C keeps its own copy for statistics and reports
```

- **The sale is saved first.** Receivers react afterwards, each in its own transaction, so an error in one never blocks the till or the others. The order number therefore appears a moment after the payment.
- Events are stored and sent again until handled. They can arrive twice or out of order. A receiver that applies differences (stock) MUST count every revision exactly once and never skip an older one; a receiver that keeps the current state (orders, statistics) MUST apply only a higher revision than the stored one.
- Events contain ids, never names of customers or staff.
- Prices are always looked up in the backend, never taken from the browser.
- **Stand-ins:** until a module exists, its contract answers with sample data in dev and tests and with nothing in production. Dev can also send a test sale. The real module replaces the stand-in without changes elsewhere.
- Tables of different modules have no foreign keys between them, only ids and snapshots.

Frontend: each member owns `features/<module>/` with its own route and menu file. B owns the whole sell screen; D's order panel sits in the app frame, visible on every page.

### Statistics (ECharts)

C builds the sales dashboard. Figures about stock, orders and customers are on the pages of the module that owns the data.

Filters: date range, category, payment method. "Today" figures update live.

| Area | Owner | Statistics |
|---|---|---|
| Sales | C | Revenue vs previous period; transactions; average basket; revenue over time; revenue per break; busiest times heatmap (weekday × break); payment methods |
| Products | C | Top 10 and slowest sellers; revenue by category; estimated margin per article |
| Stock | A | Count of orange/red items; estimated days until out of stock |
| Orders | D | Orders per break; pre-orders vs "now"; average preparation time (New → Done); open orders (live) |
| Customers | B | Active subscriptions; quota usage; new customers |
| Services and discounts | C | Revenue from services; code uses; total discount given |

### Reports

- Entity reports: users, products, articles, services, customers, discounts. Each module offers its data as a table, C turns it into a PDF.
- Monthly sales report: totals grouped by tax rate + summary, PDF from HTML templates. Tax rates configured per product/article/service; exact tax rules to be confirmed with the shop's accountant.
- Regeneration creates a new version with author and time; older versions stay downloadable. Sale snapshots guarantee only corrected data changes.

---

## §07 Technology and UI/UX

### Stack (all free; all listed dependencies are approved)

Exact versions are in `backend/pom.xml` and `frontend/package.json`. Libraries marked * are not added yet; they come with the first task that needs them.

| Layer | Choice |
|---|---|
| Backend | Java 25 (LTS), Spring Boot 4, Maven, Spring Modulith with stored events, MapStruct* |
| Database | MariaDB 12.3 (LTS), Spring Data JPA (Hibernate), Flyway, daily backups (keep last 14)* |
| Security | Spring Security, JWT (access token in memory, refresh token in httpOnly cookie), roles, per-action permissions |
| Real-time* | WebSocket + STOMP, one topic per screen (`/topic/orders`, `/topic/stock`…), JWT checked on connect |
| API | REST; contract in `docs/api-v1.md`; OpenAPI (springdoc)* with an Angular client generated from it* |
| Documents* | Thymeleaf HTML templates → OpenHTMLtoPDF; Code128 barcodes with ZXing (backend) |
| Frontend | Angular 21, signals + services, PrimeNG 21 (MIT; 22 has a commercial licence, so MUST NOT upgrade either without the owner's decision, see `frontend/README.md`), ECharts (ngx-echarts)* |
| Code quality | Spotless with google-java-format + Checkstyle (Java), ESLint + Prettier (TypeScript) |
| Tests | JUnit 5, Mockito, AssertJ, Testcontainers (MariaDB); Vitest |
| Delivery | GitHub monorepo (`backend/`, `frontend/`, `docs/`), GitHub Actions; Docker Compose on a local school server*, nginx with HTTPS on the LAN* |

### UI/UX guidelines

Desktop:
- Clean layout, one main action per screen, fluid resizing, no horizontal scroll.
- Inline validation; error messages say what went wrong and how to fix it; no stack traces.
- Toasts for success; confirmation dialogs only for destructive actions.
- Loading, empty, error and success states for every view.
- Sell screen: scan field always focused, keyboard shortcuts, large totals and change.
- Status MUST be shown by colour + icon + label, never colour alone.

Mobile and tablet:
- App shell full width and full height (`100dvh`), no outer padding or margin; only `env(safe-area-inset-*)`.
- Installable PWA opening full screen.
- One tap = one action; undo snackbar instead of confirmation dialogs.
- Touch targets ≥ 48 px, bottom navigation, sticky action bar.
- Dialogs open full screen; tables become card lists; filters in a bottom sheet.
- Orders board requests a screen wake lock.

TV:
- Full-screen kiosk, read-only, no scrolling, very large numbers, high contrast, highlight on change, wake lock.

---

## §08 Configuration (set once in Foundation)

Items marked * are planned, not configured yet.

### Regional settings

| Setting | Value | Applied how |
|---|---|---|
| Time zone | Europe/Warsaw | Breaks, daily order numbers, quota resets, monthly reports. Timestamps stored in UTC, converted for display |
| Clock | Injectable `Clock` bean (UTC); zone from `ShopTime.ZONE` | All "now" values come from it; tests fix the time |
| Locale | pl-PL | Dates `13.12.2026 14:05`, decimal comma, Polish texts and sorting |
| Currency | PLN | Stored as integer grosze, shown as `12,50 zł` |
| Encoding | UTF-8 | MariaDB utf8mb4 with collation `utf8mb4_uca1400_polish_as_ci`: Ł ≠ L, upper and lower case equal |
| API format | JSON, ISO-8601 | Dates with offset, money as grosze, one error format for every endpoint (`docs/api-v1.md`) |

### Spring Boot

- YAML config: shared `application.yml` + `application-dev.yml`, `application-test.yml`, `application-prod.yml`.
- Database settings and secrets from environment variables (`backend/README.md`); `.env` MUST NOT be committed.
- Hibernate in UTC; schema only through Flyway (`ddl-auto: validate`).
- CORS for `http://localhost:4200` in dev only; access token 15 min, login 12 h; page size 20 (max 100).
- No profile is active by default; it is chosen per environment with `SPRING_PROFILES_ACTIVE`. WebSocket at `/ws`, topics under `/topic`*.
- Health endpoint for Docker, `{"status":"UP"}` without details; no other actuator endpoint is exposed.
- Logs MUST NOT contain personal data: exception and database messages are not logged, only their types and stack traces.

### Angular

- `LOCALE_ID` pl, Polish locale data, default currency PLN.
- Dates shown in Europe/Warsaw with the `appDateTime` pipe. Angular's `DatePipe` ignores zone names and is blocked by a lint rule.
- PrimeNG Polish translations, one shared theme: Aura in dark navy with PrimeNG's status colours (meanings: frontend/README.md), Open Sans; layout after the template Sakai, in own code. Forms open in dialogs, lists have thin lines and no pictures, buttons are outlined or plain text.
- One environment file per environment: `environment.dev.ts`, `environment.test.ts`, `environment.prod.ts`, selected by build configuration.
- Dev proxy to the backend.
- Interceptors: turn every failed request into one `AppError` with a Polish message; attach and refresh the JWT.
- Strict TypeScript; path aliases `@core`, `@shared`, `@features`.

### Docker

Today only the database runs in Docker (`db/`, `docs/areas/dev-environment.md`), with a health check and a persistent volume. Planned*: backend, frontend and nginx containers, daily backup job. Containers run with `TZ=Europe/Warsaw`; the database session itself is in UTC.

Changing any setting in §08 requires a change request (Foundation interface).

---

## §09 Testing and UML

### Testing (alongside the code)

- The Implementer writes tests together with the code, one behaviour at a time.
- Expected results come from the spec and the approved plan, never from what the code happens to do.
- A bug fix starts with a test that fails because of the bug.
- The Reviewer checks the tests: missing behaviours, weak checks, tests that only repeat the code.
- Merge gate: CI. All tests MUST pass. No coverage threshold.

### Test focus per module

| Module | Tests cover |
|---|---|
| L Foundation | Permissions per role, JWT expiry, list filters, module boundaries |
| A Catalog & Stock | Cost of nested recipes, option limits, stock deduction counted once, thresholds, discount validity |
| B Sales & Customers | Totals and change, payment methods, cart undo, discount amounts, quotas, corrections |
| C Analytics | Aggregations, tax grouping, regeneration keeps v1, snapshot prices |
| D Orders & Displays | Status transitions, daily numbering, two people changing one order |

Tools: JUnit 5 + Mockito + AssertJ + Testcontainers (backend), Vitest (frontend), manual checklist for mobile, full-screen and TV layouts.

### UML per member (PlantUML in `docs/uml/`, kept in sync by the main session)

No diagram exists yet; each is drawn with the first task that builds its subject.

| Owner | Structure | Behaviour |
|---|---|---|
| L | Component diagram of modules and Foundation | Sequence: login → JWT → WebSocket connection |
| A | Class: Composite, Builder, Chain | Activity: stock deduction |
| B | Class: Strategies, Commands | Sequence: checkout |
| C | Class: Template Method, Builder, Adapters | Activity: regenerating a report |
| D | Class: State + Mediator | State machine + live-update sequence |

---

## §10 Documentation system

Agents read a small map first and open deeper files only when needed, to keep the context window small.

```
docs/
  MAP.md              always read first · ≤ 60 lines
  areas/<area>.md     one doc per module: behaviour, interfaces, flow · ≤ 150 lines
  uml/                table diagram; diagrams per member (none yet)
  TEAM-TASKS.md       what is left: foundation, then one group per person
  api-v1.md           API contract backend ↔ frontend
  CHANGELOG.md        one entry per task, newest first
  tasks/TASK-NNN.md   one file per task: plan, status, backlog
AGENTS.md             agent roles and rules
BreakPoint-Proposal.md   product spec; code rules §16, UI rules §07
```

Example `MAP.md`:

```
# MAP   (updated: TASK-014)
core ─▶ sales ─▶ orders ─▶ displays
          └──▶ catalog (stock)
analytics ◀── sale snapshots

| Need…           | Read                 |
| Article recipes | areas/catalog.md     |
| Checkout flow   | areas/sales.md       |
| Order statuses  | areas/orders.md      |
| Permissions     | areas/security.md    |
```

Rules:
- The map starts almost empty and grows; the main session updates it at the end of every task.
- Every behaviour change updates the module's area doc and `CHANGELOG.md` in the same merge as the code.
- When a file exceeds its limit, shorten it: link to code instead of describing it.
- Each entry records the task that last updated it.
- Links, not copies: the map points to code and specs and never duplicates them.
- The main session includes relevant links in each task so most agents skip the map.

---

## §11 Multi-agent AI team

The main session and two agents. The Reviewer never changes code; the Implementer never reviews its own work.

| Agent | Responsibility | Writes to |
|---|---|---|
| Main session (rules in `CLAUDE.md`) | Plans tasks, starts agents, sorts findings, asks the user, updates docs, commits; does small tasks itself | `docs/`, small fixes |
| Implementer | Full-stack: migration, backend, frontend and tests for the whole task; accepted fixes | all application code the task needs, dependency files after approval |
| Reviewer | Bugs, security, spec, tests and quality in one full review; then re-checks the fixes | Nothing; findings are its report |

### Push and merge rule

- Task branches can be pushed at any time. Pushing to `main`, force pushes and deleting remote branches are blocked.
- A task is merged through a pull request, by the user, when its steps are done and CI is green.
- The main session keeps one file per task in `docs/tasks/`: plan, status and backlog.

---

## §12 Workflow

| Step | Who | What happens |
|---|---|---|
| 1 Plan | Main session → **user approves** | Short plan: behaviours to build and test (with edge cases), files, new dependencies, model per agent |
| 2 Build | Implementer | Code and tests together until everything passes |
| 3 Review | Reviewer, then Implementer | One full review → fixes → one re-check of the fixes |
| 4 Merge | Main session → **user merges** | Docs and changelog updated, pull request opened, CI green |

Small tasks (typo, config value, one-place fix, docs; no new behaviour) are done by the main session directly, without plan, agents or review. Login, payments, permissions, migrations and API contracts are never small.

Models: the person who orders the task chooses the model for each agent. If none is named, the main session suggests one in the plan.

### Review without endless rounds

1. **One full review per task.** It covers everything and reports everything at once. Login, payments and permissions also get a security-focused review at the same time, not later.
2. **Only serious findings block.** Critical and high MUST be fixed. Medium: the main session fixes it now if it is small, otherwise backlog. Low: backlog. Severity scale: `finding-report` skill.
3. **Fixes stay small.** Only the listed findings, no other refactoring.
4. **One re-check, only of the fixes.** It answers fixed / not fixed for each must-fix finding and reports a new problem only if a fix caused it.
5. **Then stop.** Anything still open, or an older serious problem seen by chance, goes to the user, who decides: fix, backlog or accept. No automatic second round.

Working together:
- Tasks for different modules run in parallel on separate branches (`task/NNN-short-name`), one branch per task; merge order Foundation → modules.
- A task is claimed by pushing its branch with the task file before work starts; the number is the next one not used by any branch or file.
- Agents communicate through files and handoff notes.
- Interfaces are frozen; changes only through a change request approved by the user.

---

## §13 Decisions and interruptions

### Who decides

| Decided by the main session | Escalated to the user |
|---|---|
| Local and reversible changes | Interface, specification or scope changes |
| Anything covered by a convention | Implementer and Reviewer disagree |
| Medium and low findings | Security trade-offs, new dependencies |
| Order of work inside a task | Anything unresolved after the re-check |

### When the user switches to something else

1. **Pause and checkpoint**: the main session records the current step and open findings.
2. **Look for a matching agent** for the new request (e.g. Reviewer for a suspected bug).
3. **Propose it**; use it only if the user accepts.
4. **Otherwise offer to handle it directly.**
5. **Keep the merge rule**: side-task code goes through the workflow before it is merged.
6. **Ask before resuming**: when resolved, remind the user where the paused task stopped and ask whether to continue.

The checkpoint lives in the task file, so a paused task survives a long detour or a new session.

---

## §14 Guards

Guards stop the few mistakes that are hard to undo. Everything else in this document is a convention, checked in review and by the build.

| Guard | Blocks | Enforced by |
|---|---|---|
| Secrets | Reading/writing `.env`, keys, credentials; committing secret values; access to a non-local database | Claude hook, pre-commit, CI |
| Destructive commands | `rm -r` outside `target/`, `dist/`, `node_modules/`; `docker compose down -v`, `docker volume rm/prune`; `DROP`/`TRUNCATE` from the shell; `flyway clean` | Claude hook |
| Git push | Pushing to `main`, force push, deleting remote branches | Claude hook, pre-push, GitHub ruleset |

Details: `docs/areas/guards.md`.

---

## §15 Skills

Agents define who does what; skills define how recurring jobs are done. A skill is a short procedure an agent loads only when needed.

- Skills live in `.claude/skills/<name>/SKILL.md` and are edited there directly.
- Loaded on demand: agents see only names until a skill is needed.
- Changed only with user approval.

| Skill | Used by | Purpose |
|---|---|---|
| `feature-scaffold` | Implementer | Feature from migration to screen, like the Foundation example (products) |
| `spec-tests` | Implementer | Tests written alongside the code, from the spec |
| `finding-report` | Reviewer | Finding format, severity scale, re-check format |
| `pipeline-control` | Main session | The four steps, sorting findings, task file |
| `docs-map-update` | Main session | Changelog, area docs and map within size limits |
| `ui-screen` | Implementer (frontend) | Screens per UI guidelines, every view state |
| `guard-blocked` | Every agent | What to do when a guard blocks or pauses an action |
| `guard-maintenance` | Lead, with user approval | Add, change and test guards safely |

---

## §16 Code rules and plan

### Code rules (all agents)

| Rule | Content |
|---|---|
| Size | Functions ≤ 40 lines, files ≤ 400 lines, ≤ 5 parameters, nesting ≤ 3 levels |
| Comments | Self-documenting names; comments only explain workarounds |
| Errors | Domain exceptions per module, fail fast, caught at system boundaries |
| Scope | A task may touch any module, but only what it needs; modules still talk to each other only through the contracts in `foundation` (§06) |
| Dependencies | Every new or upgraded dependency needs user approval in the task's plan |
| Git | One branch per task, e.g. `task/014-orders-status` |
| Consistency | Follow existing code conventions; new code looks like the code around it |
| Tests | Written alongside the code, expected results from the spec; never skipped or weakened to pass |

### Timeline

| Phase | Work |
|---|---|
| 1 Foundation (**done**) | Contracts with stand-ins, shared screens, products as the example |
| 2 MVP (**now**) | A–D build their modules in parallel, independent of each other |
| 3 Connect | Every stand-in switched off, the scenario in §04 played from start to end |
| 4 Stretch | Only when the connected MVP works |
| Final stage | Unification: code, UI/UX and entities aligned; then presentation |

Tasks and order per person: `docs/TEAM-TASKS.md`.

### MVP and stretch

| Member | MVP | Stretch |
|---|---|---|
| A | Articles, options, stock, stock colours | Days until out of stock, discount codes |
| B | Sell flow, payment, customers, subscriptions, sale correction | Discount codes in the cart, printed cards |
| C | Staff accounts, deployment, monthly tax PDF, core statistics | Report versions, entity reports, full dashboard |
| D | Orders, breaks, live orders board, order printing, installable app | TV display, live order panel |

---

## §17 Scope and risks

Requirements:
- Live updates within 2–3 seconds.
- A sale completed in a few seconds.
- Works on PC, phone, tablet and TV.
- Permissions on every action; HTTPS on the LAN.
- Daily database backups.

Out of scope:
- Payment terminal integration (payments are only recorded).
- Replacing a fiscal cash register.
- Customer self-service app (JWT design leaves room for it later).
- Multiple shops.

| Risk | Mitigation |
|---|---|
| Scope too large | MVP/stretch per member; the main session defers extras to the backlog |
| Agents editing the same files | One task per branch, tasks claimed by pushing the branch, plans list the files, module boundary tests |
| Modules do not fit together at the end | Contracts agreed before the modules start, tested stand-ins, a separate "Connect" phase |
| Two people changing one order | Optimistic locking + race-condition tests |
| Students' personal data (often minors) | Only name, surname, code stored; records deletable; GDPR details confirmed with the school |
| Report numbers changing silently | Price snapshots on every sale; versioned regeneration |

Definition of done (per task): tests pass · no must-fix finding open, the rest fixed or in the backlog · CI green · spec, map, changelog and UML updated · for UI work, desktop/mobile/TV checklist passed.
