# catalog   owner: A (built by L)   pattern: – (Composite, Builder, Chain with articles and discounts)   updated: TASK-013
Purpose: products and categories; the example every module copies.
Behaviour: list with search, filters, sorting and pages; add, edit, deactivate ("Cofnij" activates again). Products in pieces have a price; products in g or ml are ingredients without a price, their cost is per 100 g or 100 ml. Codes are unique without regard to case. Two people editing one product: the second gets 409 and can load the current version. Everything needs `CATALOG_MANAGE`.
Interfaces: `/api/v1/products`, `/api/v1/categories` ([api-v1](../api-v1.md)); implements the contract `ProductLookup`. Page `/produkty`.
Entry points: `backend/src/main/java/pl/breakpoint/catalog/`, `frontend/src/app/features/catalog/`, migration `V202612272100__catalog_products.sql`.
Depends on: foundation.   Used by: sales, through `ProductLookup`.
Key decisions: stock is a normal field of the form, protected by `version`. In dev an empty catalog is filled with the sample products, so sample articles and test sales fit.
Known limits: stock does not change after a sale yet (1.3). Whoever changes stock elsewhere goes through the entity or raises `version` too, else an open form overwrites it. Articles (1.6) must keep codes unique across products and articles.

## How to copy this for your module
Backend
1. Migration named by time, tables start with the module's name, `CHECK` and `UNIQUE` for what must always hold.
2. Entity on `BaseEntity`; its repository also extends `JpaSpecificationExecutor`.
3. A `ListDefinition` like `ProductList`: allowed sort fields and filters. The controller reads the parameters with it, the service answers `ListResponse`.
4. The transactional service returns DTOs; `@RequiresPermission` on every endpoint.
5. An error on a field: `InvalidFieldsException`. A unique value: check first, then `Duplicates.refuse` for two people at once (move it to foundation when a second module needs it).
6. An edit carries `version`: `StaleVersionException` when it is old.

Frontend
1. Page in `<module>.routes.ts` with its permission (`null` = every logged-in user) and `...FORM_PAGE`, which asks before unsaved changes are lost; entry in `<module>.menu.ts`.
2. API service like `product-api.ts`.
3. List like `product-list.ts`: a `ListConfig`, columns, filters and `<app-data-list>`.
4. Form like `product-form-model.ts` and `product-dialog.ts`: controls are named like the backend's fields, `applyServerErrors` puts its errors next to them. An edit form loads the record by id when it opens (never from the list row, its `version` may be old); `closed` says whether to reload the list.
5. `Messages.success(text, undo)` instead of a confirmation; `shared/money` and `shared/quantity` for amounts, never `parseFloat`. A waiting button gets `aria-disabled` and ignores a second press; `disabled` would lose the keyboard focus.
