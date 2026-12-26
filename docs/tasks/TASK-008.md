# TASK-008 | foundation: login with roles

Branch: task/008-login | Owner: llgor34 | Module: L
Step: 3 review | Reviewed: cc356b0 | Re-check: open | Paused: no
Must fix: SEC-001, SEC-002, REV-001 | Waiting for user: none (plan, design, libraries and models approved 2026-12-26)

## Plan
Goal: staff log in; everything except login itself and the health check needs a logged-in user (spec §05 L, §07 Security).

### Behaviours, backend
1. Accounts: username (unique, case-insensitive), first name, last name, password hash (BCrypt), one role (`ADMIN`, `MANAGER`, `CASHIER`, `KITCHEN`), active or not. First Flyway migration, `BaseEntity` with id, created and updated time, version.
2. First Admin: created at start from `BREAKPOINT_ADMIN_USERNAME` and `BREAKPOINT_ADMIN_PASSWORD`, only if there is no account at all. Without accounts and without these variables the start fails with a clear message. The password is never logged.
3. `POST /api/v1/auth/login`: right data → access token (JWT, 15 min) in the body and refresh token (12 h) in an `HttpOnly`, `SameSite=Strict`, `Secure` cookie limited to `/api/v1/auth` (`Secure` off in dev only).
   Wrong password, unknown user and inactive user give the same 401 `INVALID_CREDENTIALS` and take similar time.
4. After 5 wrong attempts for the same username and address within 5 min: 429 `TOO_MANY_ATTEMPTS` for 5 min. Per address, so a student cannot lock a cashier out from another device.
5. `POST /api/v1/auth/refresh`: new access token and a new refresh token; the old one stops working. A used token shown again after more than 10 s ends that whole login (theft); within 10 s it is only refused (two tabs). Only a hash of the token is stored.
6. `POST /api/v1/auth/logout`: ends this login and deletes the cookie; works also when already logged out.
7. `GET /api/v1/auth/me`: username, name, role, permissions.
8. Every request checks that the account is still active and uses its current role, so deactivating somebody works at once.
9. Permissions per action: enum in code, each role has a fixed set (table below). Endpoints check permissions, not roles. A test fails if an endpoint has neither a permission nor an explicit "public" or "any logged-in user" mark.
10. 401 `UNAUTHENTICATED` and 403 `FORBIDDEN` in the contract's error shape, with Polish messages.
11. JWT signed with HS256; the key comes from `BREAKPOINT_JWT_KEY` (at least 32 bytes, else the start fails). All times from `Clock`.

| Permission | Admin | Manager | Cashier | Kitchen |
|---|---|---|---|---|
| `STAFF_MANAGE`, `CATALOG_MANAGE`, `STOCK_MANAGE`, `STATISTICS_VIEW`, `REPORT_VIEW`, `REPORT_REGENERATE` | yes | yes | – | – |
| `SALE_CREATE`, `CUSTOMER_MANAGE` | yes | yes | yes | – |
| `ORDER_VIEW`, `ORDER_STATUS_CHANGE` | yes | yes | yes | yes |

### Behaviours, frontend
1. Login page (PrimeNG): username, password with a show button, inline messages, button blocked while waiting, focus on the first field; phone, tablet and desktop.
2. Access token kept in memory only. After a page reload the session is restored through refresh, without flashing the login page.
3. Interceptor adds the token to `/api` requests only. On 401 it refreshes once and repeats the request; parallel requests and tabs share one refresh. If that fails → login page with "Sesja wygasła", then back to the page the user wanted (internal addresses only).
4. Route guard: every page except login and "not found" needs a login; a page may ask for a permission.
5. App frame around every page except login:
   - computer: sidebar with names that collapses to icons only, user's name, role and "Wyloguj" at its bottom, breadcrumbs above the content;
   - phone: page title on top, menu at the bottom, no outer margin or padding.
   The menu shows only pages that exist and that the user may open.
6. Logging out in one tab logs out the others.

### Design: soft navy (chosen by the user, for the whole app)
Dark only, simple lists and forms, low contrast, nothing decorative. PrimeNG's Aura theme gets these values, so no colour is written in a component.

| Use | Value |
|---|---|
| Background, sidebar and fields, dialog | `#111c30`, `#18263f`, `#1c2c49` |
| Lines, field border, dialog border | `#2e4060`, `#3d5174`, `#33476b` |
| Text, secondary text and labels | `#c9d3e3`, `#93a3be` |
| Accent text, main button outline, focused field | `#8fb0e6`, `#4f6fa5`, `#7f9fd4` |
| Selected menu item | `#22365a` |
| Low stock, error and delete (status always with icon and label) | `#d6b970`, `#d39a9f` |

- **Buttons:** main action = thin outline without fill; secondary and row actions ("Anuluj", "Edytuj", "Usuń") = plain text.
- **Lists:** no pictures, no boxes, rows separated by a thin line.
- **Forms:** one field per row, small label above; adding and editing open in a dialog over the list, full screen on phones. Login is a normal page.
- **Font:** Open Sans, served by the app itself; weights 400, 600, 700; digits of equal width.
- **Text size / line height:** 14/20 labels and secondary, 16/24 body, 20/28 product name in the sidebar, 24/32 page title, 32/40 total.
- **Spacing:** only 4, 8, 12, 16, 24, 32, 48. Text inset 16 on phones, 32 on computers.
- **Corners:** 6, dialogs 8; none on full-width phone elements.
- **Touch:** at least 48 high. **Contrast:** at least 4.5:1 for text; field borders are softer than 3:1 by the user's choice, a keyboard focus must be clearly visible.
- **Sell screen (module B, later):** code input on top and always focused, below it the products of the sale one by one with quantity and line total, then the total and "Zapłać", which opens the payment dialog.

### Tests
Each behaviour above, with a fixed `Clock` for expiry, plus: two refreshes at the same moment, changed or wrongly signed JWT, `alg: none`, expired token, each role against each permission, no password, token or username in the log. Timestamps stored in UTC (TASK-005 REV-005). Browser check with the real backend and MariaDB.

### Contract
`docs/api-v1.md` 1.1: the four auth endpoints and the new error codes. `GET /api/v1/hello` now needs a login.

### Files
`backend/src/main/java/pl/breakpoint/foundation/` (`auth/`, `data/`, error handler), `backend/src/main/resources/` (migration `V1`, settings), `frontend/src/app/` (`core/auth/`, `features/login/`, header, routes, app config), tests, `backend/README.md`, `docs/`.

### New dependencies (all in spec §07, versions set by Spring Boot 4.2.1)
`spring-boot-starter-security`, `spring-boot-starter-security-oauth2-resource-server` (JWT), `spring-boot-starter-validation`, and their test starters.
Frontend: `@fontsource-variable/open-sans` 6.0.0 (OFL-1.1, free).

### Models
implementer = Sonnet, reviewer = Opus, security review = Opus (in parallel, required for login).

### Not in this task
- Staff management (create, edit and deactivate accounts, change password): TASK-009, right after this one. Until then only the first Admin exists.
- Permissions changed per person, WebSocket login, the sell screen shown in the design pictures.

## Review findings (two Opus reviews of cc356b0)
Must fix: SEC-001 login body without size limit, SEC-002 `@Value` interprets and logs secrets, REV-001 frontend tests did not compile.
Fixed as well: SEC-003/REV-004 failed logout, SEC-004 marks on private or final methods, SEC-008/REV-005 database error in the filter, REV-002 reload during refresh, REV-003 login page not loadable, REV-006 missing tests, REV-007, REV-008, REV-009.

## Backlog
- **nginx/Docker task, blocking** (SEC-005, REV-010): the attempt limit sees the proxy's address for everybody, so anyone could block a cashier on every till. Accept forwarded headers only from the proxy's exact address; the proxy overwrites them.
- **TASK-009, at the latest** (SEC-006, SEC-010): add a second, higher limit per address, against one password tried on many usernames.
- SEC-007: another website can log a user out, because the answer deletes the cookie even when none was sent. No access is gained; needs a small contract change.
- `MARIADB_PASSWORD` is read through a placeholder like the secrets in SEC-002; check values with `${`.
- REV-002, rest: if the answer to a refresh is really lost on the network, the user must log in again. Changing the 10 s rule is a security trade-off.
