# TASK-008 | foundation: login with roles

Branch: task/008-login | Owner: llgor34 | Module: L
Step: 1 plan | Reviewed: – | Re-check: no | Paused: no
Must fix: none | Waiting for user: approve this plan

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
5. Header with the user's name, role and "Wyloguj"; logging out in one tab logs out the others.

### Tests
Each behaviour above, with a fixed `Clock` for expiry, plus: two refreshes at the same moment, changed or wrongly signed JWT, `alg: none`, expired token, each role against each permission, no password, token or username in the log. Timestamps stored in UTC (TASK-005 REV-005). Browser check with the real backend and MariaDB.

### Contract
`docs/api-v1.md` 1.1: the four auth endpoints and the new error codes. `GET /api/v1/hello` now needs a login.

### Files
`backend/src/main/java/pl/breakpoint/foundation/` (`auth/`, `data/`, error handler), `backend/src/main/resources/` (migration `V1`, settings), `frontend/src/app/` (`core/auth/`, `features/login/`, header, routes, app config), tests, `backend/README.md`, `docs/`.

### New dependencies (all in spec §07, versions set by Spring Boot 4.2.1)
`spring-boot-starter-security`, `spring-boot-starter-security-oauth2-resource-server` (JWT), `spring-boot-starter-validation`, and their test starters. Frontend: none.

### Models
implementer = Sonnet, reviewer = Opus, security review = Opus (in parallel, required for login).

### Not in this task
- Staff management (create, edit and deactivate accounts, change password): TASK-009, right after this one. Until then only the first Admin exists.
- Permissions changed per person, WebSocket login, navigation menu.

## Backlog
None yet.
