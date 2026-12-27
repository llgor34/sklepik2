# TASK-012 | foundation: independent modules and their contracts

Branch: claude/practical-cray-tigl7x (plans merged in PR #11, build on the same branch) | Owner: llgor34 | Module: L
Step: 4 merge | Reviewed: 624db62 | Re-check: done (81ed30b) | Paused: no
Must fix: none | Waiting for user: none (plan approved 2026-12-27)

## Plan
Goal: after this task every module can be built against `foundation` alone (spec §06). Backend only, no screens.

### Behaviours to build and test
1. **Values:** `Money` (whole grosze, never a fraction; adding, multiplying, overflow is an error; halves round up), `Quantity` (decimal, 3 places), `Unit` (pcs, g, ml), `TaxRate` (23, 8, 5, 0, exempt), `PaymentMethod` (cash, BLIK, card). In JSON money is a whole number.
2. **Lookups** (read-only interfaces):
   - `ProductLookup`, `ArticleLookup`: find by code or name; price a chosen item (id, options, quantity) → name, category, price, tax rate, estimated cost, stock left and the product portions it uses. Wrong or too many options → named error.
   - `BreakLookup`: today's breaks; the break at a given time.
   - `DiscountLookup`: code and time → percentage or fixed amount and scope, or the reason it is not valid.
   - `ReportTables`: a module offers its entities as a table for a report.
   - `LiveUpdates`: send to a topic; does nothing until 4.1.
3. **Stand-ins:** samples in dev and test (two articles with options, three breaks, one valid and one expired code); in production empty results. A real implementation replaces the stand-in without other changes; tested for both cases.
4. **Events:** `SaleCompleted` with one sale snapshot; `SaleCorrected` with the snapshot before and after. Snapshot: sale id, revision, time, seller id, customer id (**no names**, the event is stored), payment method, total, discount code and amount, break of the sale and of the pickup, lines (kind, item id, name, category, quantity, options, list price, amount paid, tax rate, estimated cost, portions used).
   - Each module reacts after the sale is saved, in its own transaction. One failing module blocks neither the sale nor the others.
   - Events are stored; an unfinished one is sent again after a restart and every minute. So it can arrive twice or out of order: receivers follow the rule in spec §06. Tested with a failing receiver, a restart and a repeated event.
5. **Test sale:** `POST /api/v1/dev/test-sales` publishes a sample sale or correction. Exists in dev only; tested as 404 in test and prod.
6. **Settings:** typed values in the database; first one: default low-stock limit.
7. **Permissions:** new `SALE_CORRECT`, `SERVICE_MANAGE`, `DISCOUNT_MANAGE`, `BREAK_MANAGE`, `SETTINGS_MANAGE`, all for Admin and Manager only.
8. **Migrations:** the new names (`db/migration/README.md`) and Flyway `out-of-order`, so four people never take the same number and may merge in any order. No foreign keys between modules.
9. **Table diagram** of the whole system with the owner of each table: `docs/uml/tables.puml` (main session).

### Files
`backend/src/main/java/pl/breakpoint/foundation/` (`Permission`, `auth/Role`, new `values/`, `contracts/`, `settings/`), `package-info.java` of every module (allow the two shared packages), migration for `setting` and the event table, `application*.yml`, `pom.xml`, `frontend/src/app/core/auth/auth-models.ts` (permission names), tests, `docs/`.

### New dependency
`spring-modulith-starter-jpa` 2.2.0 (event storage, same version as the Modulith already used, free) in place of `spring-modulith-starter-core`, which it includes.

### API contract
1.2: permission names. The test sale is dev only and stays out of the contract.

### Models
implementer = Sonnet, reviewer = Opus, security review = Opus (permissions change, dev-only endpoint).

### Not in this task
Any table of a module, screens, products (TASK-013), WebSocket (4.1).

## Review findings (two Opus reviews of 624db62)
Must fix: SEC-101 one unreadable event stopped the start, REV-101 two different rules for repeated events.
Fixed as well: SEC-102, SEC-104, SEC-105, REV-102, REV-103, REV-105 to REV-111, and REV-120 (found by the re-check: looking for lost events could lock a sale being saved).
REV-104, decided by the user on 2026-12-27: products in g or ml are ingredients only, cost per 100 g or 100 ml. Also decided: no cancelling of a whole sale.

## Backlog
- SEC-103 (low): an event that always fails is tried and logged every minute without end. Proposal: longer and longer pauses, never dropped.
- A receiver that never returns keeps one thread per sale; about 8 block all receivers until a restart.
- Rows in `event_publication_unreadable` are only logged, not shown anywhere in the app.
