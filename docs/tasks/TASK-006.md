# TASK-006 | foundation: frontend skeleton

Branch: task/006-frontend-skeleton (on top of TASK-005) | Owner: llgor34 | Module: L
Step: 2 build (code written; not built, no tests yet) | Reviewed: – | Re-check: no | Paused: no
Must fix: none | Waiting for user: PrimeNG licence decision, dependency versions

## Plan
As in TASK-005 the code comes first; tests, build and running come last.

Code:
- Angular app in `frontend/` with `core/`, `shared/`, `features/<module>/`, strict TypeScript, aliases `@core`, `@shared`, `@features`.
- Locale pl, currency PLN, dates shown in Europe/Warsaw; environment files dev, test, prod; dev proxy `/api` → `localhost:8080`.
- Start page calling `GET /api/v1/hello` with loading, error (with retry) and success states; unknown address → Polish "not found" page.
- Interceptor turning API errors into Polish messages.
- Scripts `lint`, `test:ci`, `build` (used by CI).

Last part (not started): Vitest tests for the above, `npm ci`, lint, build, check in a browser on desktop, tablet and phone widths.
- Check: Warsaw time in winter, summer and at New Year (`TZ=UTC`); backend stopped; network off; HTML body with status 200; aliases in tests; `buildTarget` of the test builder.
- CI fails until specs exist, so open no pull request before this part is done.

Models: implementer = Sonnet, reviewer = Opus.

## Backlog
- PrimeNG left out: its licence is commercial with a free Community tier (at most 4 developers, licence key, yearly renewal; students qualify). The spec (§07) says "all free". The user decides.
- Later tasks: login and JWT refresh, layout and navigation, theme, PWA, OpenAPI client, ECharts.
- Hello request has no timeout; keyboard focus is lost after "Spróbuj ponownie".
- Guard bug (needs user approval, skill `guard-maintenance`): `scripts/guards/lib/glob.mjs:20` crashes on some bracketed text in commands ("Range out of order in character class") and so blocks harmless commands.
