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

- `src/app/core/` (`@core/*`): application-wide services, API errors, login (`auth/`), the frame
  around the pages (`layout/`) and the theme (`theme/`).
- `src/app/shared/` (`@shared/*`): reusable pipes and components.
- `src/app/features/<module>/` (`@features/*`): screens.
- `src/environments/`: one file per environment, chosen by the build configuration.

## Login, pages and design

- The access token is kept in memory only; after a reload the session comes back through the refresh
  cookie. Tabs share refreshes (Web Locks, BroadcastChannel) and log out together.
- A logout the server has not confirmed is marked in `localStorage` and sent again before anything else.
- A new page goes into `PAGES` in `app.routes.ts` and then needs a login. Its route data (`PageData`)
  gives the breadcrumb and, optionally, the permission. A menu entry goes into `core/layout/menu.ts`.
- Give the root element of a page the class `page` (text inset on phones).
- Dark theme only. Colours are written in `src/styles.css`; `core/theme/breakpoint-preset.ts` maps
  PrimeNG to them. Do not write colours in components.
- Sidebar from 1024 px wide, bottom menu below.

Show dates with `appDateTime` (Europe/Warsaw), not Angular's `DatePipe`.

**Do not upgrade PrimeNG or Angular past 21.x without asking the owner.** PrimeNG 22 has a commercial
licence (free tier: licence key, yearly renewal, at most 4 developers) and `-lts` versions have their own;
21.x is MIT and works only with Angular 21. The same applies to `@primeuix/themes` 2.x and `primeicons` 7.x.
Advisories in the Angular 21 build tools are fixed only in 22; they do not reach the shipped app.
