# ADR-004 · PrimeNG 21 with Angular 21   (TASK-006, 2026-12-26)

Status: accepted (PrimeNG 21 chosen by the user)

Context: spec §07 asks for PrimeNG and for free libraries only. PrimeNG 22 has a commercial licence: its free tier needs a licence key, yearly renewal and at most 4 developers. PrimeNG 21 is MIT, except versions ending in `-lts`.

Decision: PrimeNG 21.x (not `-lts`). It requires Angular 21.x, which requires TypeScript 5.9 and Vitest 4. Companion packages stay on their MIT versions: `@primeuix/themes` 2.x, `primeicons` 7.x.

Consequences: MUST NOT upgrade PrimeNG, `@primeuix/themes`, `primeicons` or Angular to the next major version without a new decision. Angular 21 stops getting security fixes earlier than Angular 22, so revisit if the app stays in use for long. `npm audit` reports known advisories in the Angular 21 build tools whose fix is only in Angular 22; they do not reach the shipped app (`npm audit --omit=dev`: 0 on 2026-12-26).
