# TASK-013 | foundation: products and shared screens

Branch: claude/practical-cray-tigl7x (after TASK-012) | Owner: llgor34 | Module: L, then A
Step: 4 merge | Reviewed: be60e4e | Re-check: not needed (no must-fix) | Paused: no
Must fix: none | Waiting for user: none (plan approved 2026-12-27)

## Plan
Goal: one feature from database to screen that everybody copies, made of parts everybody uses.

### Behaviours to build and test
1. **Products, backend:** categories and products (`catalog_category`, `catalog_product`): name, unique code, category, unit, price, cost, tax rate, stock, optional low-stock limit, active or not. Only products in pieces have a price; the cost of g and ml products is per 100 g or 100 ml, and the form shows and asks for exactly that. List, add, edit, deactivate with `CATALOG_MANAGE`. Two people editing one product: the second gets 409 with a clear message. A repeated code is a named error on that field.
2. **`ProductLookup`** gets its real implementation. By code and name only active products are found, by id all. In dev an empty catalog is filled with the sample products (same codes as the stand-in), so sample articles and test sales fit real products.
3. **Shared list, backend:** pages of 20 (at most 100), sorting and filters only by fields the module allows; an unknown field is a 400.
4. **Shared list, frontend:** table with sorting, filters and pages, cards on phones; loading, empty, error and success states. The address keeps page, sorting and filters.
5. **Shared form dialog:** one field per row, errors of the backend next to their field, full screen on phones, warning before losing changes.
6. **Shared messages:** success messages and "Cofnij" instead of a confirmation.
7. **Money and quantities on screen:** `12,50 zł`; input with a comma, no rounding errors.
8. **One route file and one menu file per module**, so that four people do not edit the same files; a place in the app frame for group 4's order panel; "Więcej" in the phone menu from the fifth entry on.
9. **Product page** built from these parts, in Polish, checked in a browser on desktop, tablet and phone against the real backend.

### Files
`backend/…/foundation/web/` (lists), `backend/…/catalog/`, one migration, `frontend/src/app/shared/`, `core/layout/`, `app.routes.ts`, `features/{catalog,sales,analytics,orders}/`, tests, `docs/api-v1.md`, `docs/areas/catalog.md`, skill `feature-scaffold` (its steps name the example).

### New dependencies
None. DTOs and API services are written by hand like the login's; MapStruct and the generated OpenAPI client stay planned (spec §07).

### API contract
1.3: products, categories, list parameters, 409 `CONFLICT`.

### Models
implementer = Sonnet, reviewer = Opus.

### Not in this task
Stock changes after a sale, stock colours, articles (group 1).

## Review findings (one Opus review of be60e4e)
No critical or high finding. REV-201 to REV-215 (eight medium, seven low) all fixed, because four people copy these parts; also fixed: a filter on an empty association dropped the row.

## Backlog
- Requests have no time limit: while a form is saving it cannot be left, so a server that never answers holds it until the browser gives up. Solve it for all requests at once (also in the TASK-006 backlog).
- On phones a message can cover the pager until it disappears; the browser's own "x" in the search field is small.
- The first bundle is 664 kB, 14 kB over the warning limit (hard limit 1 MB; 151 kB transferred). Look at it before ECharts comes in (3.5).
- `Duplicates` is private to catalog; move it to foundation when a second module needs it.
