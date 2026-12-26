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

**Do not upgrade PrimeNG or Angular past 21.x without asking the owner.** PrimeNG 22 has a commercial
licence (free tier: licence key, yearly renewal, at most 4 developers) and `-lts` versions have their own;
21.x is MIT and works only with Angular 21. The same applies to `@primeuix/themes` 2.x and `primeicons` 7.x.
Advisories in the Angular 21 build tools are fixed only in 22; they do not reach the shipped app.
