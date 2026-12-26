# TASK-005 | foundation: backend skeleton

Branch: task/005-backend-skeleton | Owner: llgor34 | Module: L
Step: 2 build (code written; not compiled, no tests yet) | Reviewed: – | Re-check: no | Paused: no
Must fix: none | Waiting for user: dependency versions (DEPENDENCIES.md), start of the test part

## Plan
On 2026-12-26 the user asked for code only, with testing and the database left as the last thing. No written plan was approved before the code.

Code (written):
- Spring Boot app `pl.breakpoint`, one Spring Modulith package per module: `foundation`, `catalog`, `sales`, `analytics`, `orders`.
- `GET /api/v1/hello` as in [api-v1](../decisions/contracts/api-v1.md), time from the `Clock` bean; `GET /actuator/health`.
- Errors as Problem Details; framework errors such as 405 keep their status.
- Profiles dev, test, prod; no secrets in config; Flyway and Hibernate in UTC; CORS in dev only.

Last part (not started), before the review:
- Tests: hello with a fixed `Clock` in winter and summer time; 404, 405 and 500 shapes; health; CORS in dev only; module boundaries; start with Flyway against MariaDB.
- `./mvnw verify` on Java 25. CI runs it on any pull request, so open none before this passes.
- Check: Flyway accepts MariaDB 12.3; `code` is a top-level JSON field.

Models: implementer = Sonnet, reviewer = Opus.

## Backlog
Later tasks: login, `Money`, WebSocket, list framework, example feature, MapStruct, springdoc.
Mixed nesting deeper than 3 levels is not caught by Checkstyle; errors raised outside Spring MVC do not use the contract shape yet.
