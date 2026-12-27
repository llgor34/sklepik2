# API contract v1 — backend ↔ frontend   (kept by the Lead)

Version: **1.2** (2026-12-27). Changes: change request to the Lead → checked against the spec → new version here → the other side is told. On conflict the backend's shape wins (user decision 2026-12-23).

## Transport
- Backend `http://localhost:8080`, every endpoint under `/api`, JSON in UTF-8.
- Frontend dev server `http://localhost:4200` proxies `/api` → `http://localhost:8080` (no CORS needed through the proxy; backend allows `http://localhost:4200` in the `dev` profile only).
- Dates: ISO-8601 with offset (`2026-12-23T14:05:00+01:00`), zone Europe/Warsaw for display. Money: integer grosze (`1250` = 12,50 zł). Spec §08.
- Health: `GET /actuator/health` → `{"status":"UP"}` (Docker only, not used by the frontend).

## Login
- Every endpoint needs `Authorization: Bearer <accessToken>`, except `login`, `refresh`, `logout` and the health check.
- The access token is a JWT valid 15 min; the frontend keeps it in memory only and does not read its content.
- The refresh token is valid 12 h from login (a refresh does not extend it) and lives only in the cookie `breakpoint_refresh`: `HttpOnly`, `SameSite=Strict`, `Secure` (not in `dev`), `Path=/api/v1/auth`. It never appears in a body.

## Endpoints
### `POST /api/v1/auth/login`
Request: `{ "username": "anna.nowak", "password": "…" }`. Both required; username at most 50 characters and compared without case, password at most 72 bytes.
Response `200`, sets the cookie:
```json
{
  "accessToken": "eyJ…",
  "expiresIn": 900,
  "user": { "username": "anna.nowak", "firstName": "Anna", "lastName": "Nowak", "role": "CASHIER", "permissions": ["SALE_CREATE", "ORDER_VIEW"] }
}
```
- `expiresIn`: seconds. `role`: `ADMIN`, `MANAGER`, `CASHIER`, `KITCHEN`. `permissions`: names as in the backend enum.
- After a correct password, the login belonging to a `breakpoint_refresh` cookie sent with the request is ended, also when that token was already used. A refused login ends nothing; an unknown or expired cookie is ignored.
- Errors: 400 `BAD_REQUEST` with `errors`, 401 `INVALID_CREDENTIALS`, 429 `TOO_MANY_ATTEMPTS` with a `Retry-After` header in seconds.

### `POST /api/v1/auth/refresh`
No body, uses the cookie. Response `200` like login, sets a new cookie; the old token stops working.
Errors: 401 `SESSION_EXPIRED` for a missing, unknown, used, ended or expired token. The cookie is deleted, except when a token is shown again within 10 s of its use (another tab already has the new one).

### `POST /api/v1/auth/logout`
No body, uses the cookie. Always `204`; ends this login and deletes the cookie.

### `GET /api/v1/auth/me`
Response `200`: the `user` object from login.

### `GET /api/v1/hello`
Response `200 application/json`:
```json
{ "message": "Witaj w BreakPoint", "serverTime": "2026-12-23T14:05:00+01:00" }
```
- `message`: string, always this text in v1.
- `serverTime`: now from the backend `Clock`, Europe/Warsaw, ISO-8601 with offset.

## Errors (every endpoint)
RFC 9457 Problem Details, `Content-Type: application/problem+json`:
```json
{
  "type": "about:blank",
  "title": "Not Found",
  "status": 404,
  "detail": "Nie znaleziono zasobu.",
  "instance": "/api/v1/missing",
  "code": "NOT_FOUND",
  "errors": [ { "field": "name", "message": "Pole jest wymagane." } ]
}
```
- `title`, `status`, `instance` always present; `detail` is a Polish message safe to show (no stack traces, no personal data).
- `code`: stable UPPER_SNAKE identifier the frontend may switch on; `errors`: only for validation failures (400), else omitted.
- Every endpoint may return 401 `UNAUTHENTICATED` (no, wrong or expired access token, or inactive account) and 403 `FORBIDDEN` (permission missing).
- A request body may be at most 64 KB (65 536 bytes); a larger one gets 413 `PAYLOAD_TOO_LARGE`.

## Change log
- 1.2 (2026-12-27): permission names `SALE_CORRECT`, `SERVICE_MANAGE`, `DISCOUNT_MANAGE`, `BREAK_MANAGE`, `SETTINGS_MANAGE`.
- 1.1 (2026-12-26): login, refresh, logout, me, error codes 401, 403, 413 and 429; `hello` needs a login.
- 1.0 (2026-12-23): hello endpoint, error format, transport.
