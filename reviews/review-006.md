# Review 006 · TASK-006 frontend skeleton (full review, 2026-12-26)

Scope: `git diff 7c9e24d...HEAD -- frontend docs`, commit 5fad2af. Lockfile checked for sources, licences and advisories only.
Run by the reviewer on a scratch copy: build and 58 tests pass; the experiments are described in the findings.
No critical or high finding. Every planned behaviour is built.

```
ID: REV-001 | Severity: medium | Category: tests
File/line: frontend/src/app/app.config.spec.ts:7 (code: frontend/src/app/app.config.ts)
Problem: No test covers that the app really uses the error interceptor and the Aura theme. The interceptor
  spec registers the interceptor itself, so it does not check appConfig. Both are planned behaviours.
Evidence: removed withInterceptors([errorInterceptor]) and the theme option from app.config.ts
  -> expected failing tests, actual 58 of 58 pass. The home page hides the loss too, because home.ts
  calls toAppError again; a later screen would get a raw HttpErrorResponse with an English message.
Suggested fix: in app.config.spec.ts add provideHttpClientTesting() to appConfig's providers, fail a request
  and expect an AppError; also expect the configured PrimeNG theme preset to be Aura.
```

```
ID: REV-002 | Severity: medium | Category: bug
File/line: frontend/src/app/app.routes.ts (both loadComponent) and app.config.ts (provideRouter)
Problem: When a lazy screen file cannot be loaded (network off, or old file names after a new deployment),
  navigation fails with no message.
Evidence: production build in Chromium, opened /nie-ma, blocked *.js, clicked "Wróć na stronę główną"
  -> expected a Polish error saying what to do; actual: page and address unchanged, only a console error
  "Failed to fetch dynamically imported module".
  Medium, not high: it needs a lost connection or a deployment while the page is open.
Suggested fix: handle it in one place with withNavigationErrorHandler (Polish message with reload).
  Can go to the backlog with the UI shell task.
```

```
ID: REV-003 | Severity: low | Category: bug
File/line: frontend/src/app/features/home/hello-api.ts (isHelloResponse)
Problem: serverTime is accepted if Date.parse accepts it, so a value without an offset passes, although the
  contract requires one. It is then read in the browser's zone.
Evidence: "2026-12-23T14:05:00" parses to 14:05Z with TZ=UTC and 19:05Z with TZ=America/New_York, so
  the shown Warsaw time depends on the device instead of giving the invalid-response error. "1" passes too.
  Low: the backend would have to break the contract first.
Suggested fix: also require a trailing Z or +hh:mm/-hh:mm, and add both values to the it.each in hello-api.spec.ts.
```

```
ID: REV-004 | Severity: low | Category: bug
File/line: frontend/src/app/features/home/home.html (role="alert" block)
Problem: The heading "Błąd połączenia" is shown for every error, also when the connection worked.
Evidence: 500 with problem details (screenshot error-390x844.png) -> "Błąd połączenia / Wystąpił błąd
  serwera."; the same heading appears for an invalid response. Spec §07: messages say what went wrong.
Suggested fix: a neutral heading such as "Nie udało się pobrać danych".
```

```
ID: REV-005 | Severity: low | Category: quality
File/line: frontend/src/styles.css (:root, .action); home.html (button); app.css (header border)
Problem: No PrimeNG component or theme token is used. The button is hand-made and the colours are a second,
  separate palette (accent #0b57d0), while spec §08 asks for one shared theme and skill ui-screen says to use
  PrimeNG first. app.css also has the literal border colour #d5d9e0.
Evidence: the only primeng import in the app is primeng/config, so no screen or screenshot shows the Aura
  theme working. Low: nothing is wrong on the present screens.
Suggested fix: use PrimeNG's button for retry (this also proves the theme works) and take the colours from
  Aura tokens; or put it in the backlog for the layout and theme task.
```

```
ID: REV-006 | Severity: low | Category: quality
File/line: frontend/eslint.config.js (no-restricted-imports)
Problem: The rule that blocks DatePipe does not block formatDate from @angular/common, which has the same
  time zone fallback.
Evidence: formatDate('2026-12-23T13:05:00Z', 'HH:mm', 'en-US', 'Europe/Warsaw') passes ESLint and with TZ=UTC
  returns 13:05; expected 14:05.
Suggested fix: add 'formatDate' to importNames.
```

```
ID: REV-007 | Severity: low | Category: quality
File/line: frontend/src/app/core/errors/problem-details.ts (isProblemDetails)
Problem: The type guard promises more than it checks: instance is typed as a required string, and detail,
  code and errors as their contract types, but only title and status are checked.
Evidence: for {title: 'x', status: 404} the guard returns true, and instance is undefined at run time although
  its type is string. to-app-error.ts needs a comment to explain this.
Suggested fix: narrow to a type whose unchecked members are `unknown`; the compiler then forces the checks.
```

```
ID: REV-008 | Severity: low | Category: security
File/line: frontend/package-lock.json (tar 7.5.24, glob 13.0.7, and packages below the Angular build tools)
Problem: Known advisories in build tools.
Evidence: npm audit: 21 (5 high, 16 moderate); npm audit --omit=dev: 0, so nothing reaches users, hence low.
  npm offers a non-major fix for tar and glob; for the others only the Angular 22 tools, which ADR-004
  rules out.
Suggested fix: refresh tar and glob in the lockfile (user approval, it changes versions); note the rest in
  ADR-004 as a known cost of staying on Angular 21.
```

## Checked, no finding
- Security: no secrets, no logging of personal data, no innerHTML; server text is shown through interpolation. No login or permissions in this task.
- Lockfile: 667 packages, all from registry.npmjs.org with integrity hashes. PrimeNG 21.1.10 is the MIT community version. Direct versions match DEPENDENCIES.md.
- Contract: path, response shape, error format, proxy. Config: locale, PLN, strict TypeScript, aliases, environment files, scripts used by CI.
- Tests: expected values come from the contract and spec; winter, summer and New Year covered; none skipped.
- Screenshots viewed: error (phone), retry focus (desktop), success (tablet), backend stopped (desktop). Not viewed: the others. The browser script `check.js` was read, not rerun.

Count: critical 0 · high 0 · medium 2 · low 6
