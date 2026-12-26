# TASK-008 | foundation: login with roles

Branch: task/008-login | Owner: llgor34 | Module: L
Step: 1 plan | Reviewed: – | Re-check: no | Paused: no
Must fix: none | Waiting for user: approve this plan (design chosen: Bento; building not approved yet)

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
9. Permissions per action: enum in code, each role has a fixed set. Endpoints check permissions, not roles. A test fails if an endpoint has neither a permission nor an explicit "public" or "any logged-in user" mark.
10. 401 `UNAUTHENTICATED` and 403 `FORBIDDEN` in the contract's error shape, with Polish messages.
11. JWT signed with HS256; the key comes from `BREAKPOINT_JWT_KEY` (at least 32 bytes, else the start fails). All times from `Clock`.

### Behaviours, frontend
1. Login page (PrimeNG): username, password with a show button, inline messages, button blocked while waiting, focus on the first field; phone, tablet and desktop.
2. Access token kept in memory only. After a page reload the session is restored through refresh, without flashing the login page.
3. Interceptor adds the token to `/api` requests only. On 401 it refreshes once and repeats the request; parallel requests and tabs share one refresh. If that fails → login page with "Sesja wygasła", then back to the page the user wanted (internal addresses only).
4. Route guard: every page except login and "not found" needs a login; a page may ask for a permission.
5. App frame around every page except login:
   - computer: sidebar with icons and names that collapses to icons only, user's name, role and "Wyloguj" at its bottom, breadcrumbs above the content;
   - phone: page title on top, menu at the bottom, no outer margin or padding.
   The menu shows only pages that exist and that the user may open.
6. Logging out in one tab logs out the others.

### Design: Bento (chosen by the user, for the whole app)
Dark only. Layers differ by shade, not by borders or shadows. PrimeNG's Aura theme gets these values, so no colour is written in a component.

| Use | Value |
|---|---|
| Background, panel, tile, raised | `#15171c`, `#1e2129`, `#282c36`, `#363b48` |
| Text, secondary text | `#f2f4f8`, `#b0b7c5` |
| Main button and focus, text on it | `#a8d46f`, `#1a2a06` |
| Selected item, text on it | `#2f3d1d`, `#cdeba2` |
| Warning, error (always with icon and label) | `#ffd36e`, `#ffb0a6` |
| Behind product pictures: hot food, drinks, snacks | `#4a3820`, `#234055`, `#43334f` |

- **Font:** Open Sans, served by the app itself; weights 400, 600, 700; digits of equal width for prices.
- **Text size / line height:** 14/20 secondary, 16/24 body, 20/28 section title, 24/32 large value, 32/40 page title and total. Only the menu's number badges use 12.
- **Spacing:** only 4, 8, 12, 16, 24, 32, 48. Text inset 16 on phones, 24 on larger screens.
- **Corners:** 16 for tiles, panels, buttons and inputs, 12 for pictures, menu items fully round; none on full-width phone elements.
- **Touch:** at least 48 high, main actions 56.
- **Contrast:** at least 4.5:1 for text (WCAG AA).
- **Sell screen (module B, a later task):** code input on top, always focused, for scanning or typing a code or name; below it the products of the sale one by one, newest first, each with picture, price, quantity and line total; payment on the right, on phones in the bar at the bottom.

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

## Backlog
None yet.
