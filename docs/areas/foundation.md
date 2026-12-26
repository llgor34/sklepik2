# foundation   owner: L   pattern: –   updated: TASK-006
Purpose: shared setup every module uses.
Behaviour: hello endpoint and health; every error from a controller or unknown path answers in the contract's Problem Details with a Polish message; exception messages reach neither the client nor the log.
Interfaces: `GET /api/v1/hello`, `GET /actuator/health` ([api-v1](../decisions/contracts/api-v1.md)); `Clock` bean and `ShopTime.ZONE` (never call `now()` without the clock).
Entry points (`backend/src/main/java/pl/breakpoint/foundation/`): `web/GlobalErrorHandler`, `web/Problems` (status → code and text), `web/DevCorsConfig`, `ClockConfig`.
Frontend (`frontend/src/app/`): `core/errors` (`errorInterceptor` → `AppError`), `shared/date-time` (`appDateTime`; never Angular's `DatePipe`), `features/home`, `app.config.ts` (locale, PLN, PrimeNG theme and Polish texts). PrimeNG and Angular stay on 21 ([ADR-004](../decisions/ADR-004-primeng-21.md)).
Configuration: `backend/src/main/resources/application*.yml`; variables and profiles in [backend/README.md](../../backend/README.md); database settings in [dev-environment](dev-environment.md).
Depends on: MariaDB.   Used by: all modules. `catalog`, `sales`, `analytics` and `orders` may use `foundation` only, never each other (`ModularityTest`); when events arrive, allow only the named events package of the publishing module. A new HTTP status needs its `code` in `web/Problems`.
Known limits: errors raised outside Spring MVC do not use the contract shape yet; no login yet.
