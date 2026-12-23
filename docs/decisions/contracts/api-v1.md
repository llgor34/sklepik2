# API contract v1 — backend ↔ frontend   (kept by the Lead; Orchestrator-owned folder)

Version: **1.0** (2026-12-23). Changes: change request to the Lead → checked against the spec → new version here → the other side is told. On conflict the backend's shape wins (user decision 2026-12-23).

## Transport
- Backend `http://localhost:8080`, every endpoint under `/api`, JSON in UTF-8.
- Frontend dev server `http://localhost:4200` proxies `/api` → `http://localhost:8080` (no CORS needed through the proxy; backend allows `http://localhost:4200` in the `dev` profile only).
- Dates: ISO-8601 with offset (`2026-12-23T14:05:00+01:00`), zone Europe/Warsaw for display. Money: integer grosze (`1250` = 12,50 zł). Spec §08.
- Health: `GET /actuator/health` → `{"status":"UP"}` (Docker only, not used by the frontend).

## Endpoints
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
- Skeleton (v1) only guarantees the shape for 404 and 500; the full error handler comes with the Foundation core task.

## Change log
- 1.0 (2026-12-23): hello endpoint, error format, transport.
