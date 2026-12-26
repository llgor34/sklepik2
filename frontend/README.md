# Frontend

Angular application. Needs Node 26 or newer. Run the commands in `frontend/`.

## Install

```bash
npm ci
```

## Run

```bash
npm start
```

Opens on `http://localhost:4200`. Requests to `/api` are proxied to the backend on
`http://localhost:8080` (`proxy.conf.json`).

## Build and check

```bash
npm run build    # production build in dist/
npm run lint     # ESLint and Prettier check
npm run format   # apply Prettier
npm run test:ci  # one test run
```

## Layout

- `src/app/core/` (`@core/*`): application-wide services, API errors.
- `src/app/shared/` (`@shared/*`): reusable pipes and components.
- `src/app/features/<module>/` (`@features/*`): screens.
- `src/environments/`: one file per environment, chosen by the build configuration.

Show dates with `appDateTime` (Europe/Warsaw), not Angular's `DatePipe`.

PrimeNG stays on 21.x (MIT) and Angular on 21.x with it: PrimeNG 22 and `-lts` versions need a paid or
registered licence ([ADR-004](../docs/decisions/ADR-004-primeng-21.md)).
