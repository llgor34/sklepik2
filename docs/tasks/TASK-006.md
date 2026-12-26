# TASK-006 | foundation: frontend skeleton

Branch: task/006-frontend-skeleton (on top of TASK-005) | Owner: llgor34 | Module: L
Step: 4 merge (after TASK-005) | Reviewed: 5fad2af (reviews/review-006.md) | Re-check: not needed (no must-fix) | Paused: no
Must fix: none | Waiting for user: none

## Plan
As in TASK-005 the code comes first; tests, build and running come last.

Code:
- Angular app in `frontend/` with `core/`, `shared/`, `features/<module>/`, strict TypeScript, aliases `@core`, `@shared`, `@features`.
- Locale pl, currency PLN, dates shown in Europe/Warsaw; environment files dev, test, prod; dev proxy `/api` → `localhost:8080`.
- Start page calling `GET /api/v1/hello` with loading, error (with retry) and success states; unknown address → Polish "not found" page.
- Interceptor turning API errors into Polish messages.
- PrimeNG 21 with the Aura theme (light) and Polish texts; Angular 21 because of it ([ADR-004](../decisions/ADR-004-primeng-21.md)).
- Scripts `lint`, `test:ci`, `build` (used by CI).

Last part (done 2026-12-26, 64 tests): Vitest tests for the above, `npm ci`, lint, build, check in a browser on desktop, tablet and phone widths.
- Check: Warsaw time in winter, summer and at New Year (`TZ=UTC`); backend stopped; network off; HTML body with status 200; aliases in tests; `buildTarget` of the test builder.
- The code was written against Angular 22 files and moved to 21: check the config on first build. Use npm 12 for the lockfile (npm 10 crashes).
- CI fails until specs exist, so open no pull request before this part is done.

Models: implementer = Sonnet, reviewer = Opus.

## Backlog
- Later tasks: login and JWT refresh, layout and navigation, theme, PWA, OpenAPI client, ECharts.
- Hello request has no timeout.
- Guard bug (needs user approval, skill `guard-maintenance`): `scripts/guards/lib/glob.mjs:20` crashes on some bracketed text in commands ("Range out of order in character class") and so blocks harmless commands.
- REV-002 (medium): no message when a page file cannot be loaded (network off, new deployment); fix with the layout task.
- REV-005 (low): no PrimeNG component or theme colour used yet; fix with the login or layout task.
- REV-008 (low): advisories in build tools, none in the shipped app. The user approved updating `tar` and `glob`, but the fixed versions are majors that the Angular 21 tools do not accept (ADR-004).
