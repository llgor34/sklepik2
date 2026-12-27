# API contract v1 — backend ↔ frontend   (kept by the Lead)

Version: **1.3** (2026-12-27). Changes: change request to the Lead → checked against the spec → new version here → the other side is told. On conflict the backend's shape wins (user decision 2026-12-23).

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

### Products (`CATALOG_MANAGE`)
```json
{ "id": 1, "version": 0, "name": "Bułka", "code": "5900000000101", "category": { "id": 1, "name": "Pieczywo" },
  "unit": "PCS", "price": 150, "cost": 60, "taxRate": "VAT_23", "stock": 40.000, "lowStockLimit": null, "active": true }
```
- `unit`: `PCS`, `G`, `ML`. `price` is `null` exactly for `G` and `ML`; `cost` is per piece, or per 100 g or 100 ml. `taxRate`: `VAT_23`, `VAT_8`, `VAT_5`, `VAT_0`, `EXEMPT`. Quantities have at most 3 decimals.

| Endpoint | Request | Response |
|---|---|---|
| `GET /api/v1/products` | list parameters | `200` list of products |
| `GET /api/v1/products/{id}` | – | `200` product, also inactive; 404 `ITEM_NOT_FOUND` |
| `POST /api/v1/products` | `name`, `code`, `categoryId`, `unit`, `price`, `cost`, `taxRate`, `stock`, `lowStockLimit` | `201` product, active |
| `PUT /api/v1/products/{id}` | the same and `version` as read | `200` product; 404; 409 `CONFLICT` |
| `PUT /api/v1/products/{id}/active` | `{ "active": false }` | `200` product; may be repeated; 404; 409 |
| `GET /api/v1/categories` | – | `200` `[ { "id": 1, "name": "Napoje" } ]`, by name |
| `POST /api/v1/categories` | `{ "name": "Napoje" }` | `201` category |

- `name` at most 100 characters, `code` at most 64. `price` and `cost` 0 to 999999999. `stock` may be negative, at most 999999999.999 either way. `lowStockLimit` not negative.
- 400 with `errors` for these rules, a `code` or category `name` already taken and an unknown `categoryId`; without `errors` for values that cannot be read (price 1.5, unknown unit).

## Lists
Answer: `{ "items": [ … ], "page": 0, "size": 20, "total": 57 }`. Parameters, all optional:
- `page` from 0, `size` 1 to 100 (default 20), `sort=field,asc` or `field,desc`, and the list's filters. An empty value is ignored. An unknown parameter, a repeated one or a wrong value is 400 with the parameter's name in `errors`.
- Products: `sort` by `name` (default), `code`, `category`, `price`, `stock`; filters `search` (part of name or code, at most 100 characters), `categoryId`, `unit`, `active`.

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
- 409 `CONFLICT`: somebody else changed the data in the meantime; read it again.
- A request body may be at most 64 KB (65 536 bytes); a larger one gets 413 `PAYLOAD_TOO_LARGE`.

## Change log
- 1.3 (2026-12-27): products, categories, list format and parameters, 409 `CONFLICT`.
- 1.2 (2026-12-27): permission names `SALE_CORRECT`, `SERVICE_MANAGE`, `DISCOUNT_MANAGE`, `BREAK_MANAGE`, `SETTINGS_MANAGE`.
- 1.1 (2026-12-26): login, refresh, logout, me, error codes 401, 403, 413 and 429; `hello` needs a login.
- 1.0 (2026-12-23): hello endpoint, error format, transport.
