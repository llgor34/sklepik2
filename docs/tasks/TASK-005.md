# TASK-005 | foundation: backend skeleton

Branch: task/005-backend-skeleton | Owner: llgor34 | Module: L
Step: 4 merge | Reviewed: 83444c5 (reviews/review-005.md) | Re-check: not needed (no must-fix) | Paused: no
Must fix: none | Waiting for user: none

## Plan
On 2026-12-26 the user asked for code only, with testing and the database left as the last thing. No written plan was approved before the code.

Code (written):
- Spring Boot app `pl.breakpoint`, one Spring Modulith package per module: `foundation`, `catalog`, `sales`, `analytics`, `orders`.
- `GET /api/v1/hello` as in [api-v1](../decisions/contracts/api-v1.md), time from the `Clock` bean; `GET /actuator/health`.
- Errors as Problem Details; framework errors such as 405 keep their status.
- Profiles dev, test, prod; no secrets in config; Flyway and Hibernate in UTC; CORS in dev only.

Last part (done 2026-12-26, 41 tests):
- Hello with a fixed `Clock` in winter and summer time; 404, 405, 500 and 503 shapes without leaks; health; CORS in dev only; module boundaries; start with Flyway against MariaDB 12.3; no database values in the log; no start without the database variables or password.
- `./mvnw verify` passes on Java 25.
- Health returns exactly `{"status":"UP"}`, so the liveness and readiness probes are off.

Models: implementer = Sonnet, reviewer = Opus.

## Backlog
Later tasks: login, `Money`, WebSocket, list framework, example feature, MapStruct, springdoc.
Mixed nesting deeper than 3 levels is not caught by Checkstyle; errors raised outside Spring MVC do not use the contract shape yet.
- A missing `MARIADB_PASSWORD` stops the start with "Access denied" instead of naming the variable.
- REV-005 (low): the Hibernate UTC test only reads the setting; replace it with a stored timestamp once the first entity exists.
- REV-007 (low): Tomcat logs unmatched paths with Polish letters under a POSIX locale; solve with the Docker image (UTF-8) or by switching off static resources.
