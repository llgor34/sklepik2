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
- A module adds a page in `features/<module>/<module>.routes.ts` and its menu entry in
  `<module>.menu.ts`; `app.routes.ts` and `core/layout/menu.ts` already collect them. The route data
  gives the breadcrumb and says who may open the page (`permission`, or `null` for every logged-in
  user). A menu entry names its group, `Sklep` or `Zarządzanie`; a group without entries for the
  user is not shown. From the fifth visible entry on, the phone menu has them under "Więcej".
- A page is `<div class="page">`, its `h1`, then the content in `<div class="panel">`.
- The top bar has the user's name and logout on every size. From 1024 px wide there is a sidebar,
  which the menu button hides, and breadcrumbs; below that, a menu at the bottom.
- Dark theme only. Colours are written in `src/styles.css`; `core/theme/breakpoint-preset.ts` maps
  PrimeNG to them. Do not write colours in components.
- Colours have a meaning, the same everywhere, and always come with an icon and a text:

  | Severity                         | Status                                     | Buttons                       |
  | -------------------------------- | ------------------------------------------ | ----------------------------- |
  | `primary` (blue)                 | current page, active field                 | edit, log in, hand over       |
  | `success` (green)                | in stock, ready for pickup                 | add, save, pay, mark as ready |
  | `warn` (orange)                  | low stock, being prepared, session expired | –                             |
  | `danger`, messages `error` (red) | sold out, late, error                      | delete                        |
  | `info` (light blue)              | new order                                  | start preparing               |
  | `secondary` (grey)               | handed over                                | cancel                        |

  Buttons are outlined or text ones.

## Shared parts (the product page is the example)

- `shared/list/`: `injectList` (page, sorting and filters, kept in the address) and `app-data-list`
  (filters, table or cards, pages, loading, empty and error states).
- `shared/form/`: `app-form-dialog`, `app-field`, validators and `applyServerErrors`. Every route
  with a form dialog takes `...FORM_PAGE`: it asks before changes are lost, and "back" closes the
  form without changing the page under it.
- A form that changes something stored fetches it when it opens (`loading`, `loadError` and `retry`
  of `app-form-dialog`), so that it has the current version; a list row may be old.
- A button that waits for an answer gets `aria-disabled`, not `disabled`, which drops the focus; its
  click handler ignores a second press.
- `shared/messages/`: `Messages.success(text, undo?)` and `.error(text)`.
- `shared/money/` and `shared/quantity/`: show and read amounts; money stays whole grosze. Spaces
  only separate thousands, and `1.000` is refused as a quantity (write `1,000`).

Show dates with `appDateTime` (Europe/Warsaw), not Angular's `DatePipe`.

**Do not upgrade PrimeNG or Angular past 21.x without asking the owner.** PrimeNG 22 has a commercial
licence (free tier: licence key, yearly renewal, at most 4 developers) and `-lts` versions have their own;
21.x is MIT and works only with Angular 21. The same applies to `@primeuix/themes` 2.x and `primeicons` 7.x.
Advisories in the Angular 21 build tools are fixed only in 22; they do not reach the shipped app.
