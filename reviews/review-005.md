# Review 005 | TASK-005 backend skeleton (full review)

Date: 2026-12-26. Reviewed: `git diff origin/main...HEAD` (HEAD dd6d053) plus the staged, uncommitted changes (`git diff --cached`: tests, health probes, docs).
Checked by running, on a copy outside the repository: `./mvnw verify` (30 tests, success), the packaged jar against MariaDB 12.3 with `curl`, and two small experiments (REV-001, REV-003).
Accepted and not repeated: the plan's Backlog, the dependency versions.

## Findings

ID: REV-001 | Severity: medium | Category: security
File/line: backend/src/main/resources/application.yml (no logging rule); backend/src/main/java/pl/breakpoint/foundation/web/SafeStackTrace.java:3
Problem: `SafeStackTrace` removes exception messages so that personal data stays out of the logs (spec §08), but Hibernate logs the database message itself before the error handler runs. A duplicate value in a unique column is logged in clear text.
Evidence: experiment with a unique `email` column, same invented address posted twice → expected no address in the log; actual `WARN org.hibernate.orm.jdbc.error : (conn=13) Duplicate entry '<the full address>' for key 'email'`, followed by the clean `GlobalErrorHandler` entry. Medium, not high: the skeleton has no entity yet, so it starts with the first table holding personal data.
Suggested fix: `logging.level.org.hibernate.orm.jdbc.error: off` in the shared `application.yml` (not run; the handler still logs unhandled errors with type and trace), and a test that provokes a duplicate key and checks the output.

ID: REV-002 | Severity: low | Category: spec
File/line: docs/tasks/TASK-005.md:17; backend/src/test/java/pl/breakpoint/StartupConfigurationTest.java:22; backend/README.md "Profiles"
Problem: the plan says "no start without a profile", but only missing variables stop the start. The test sets neither a profile nor variables, so it does not test the profile.
Evidence: jar started with all five `MARIADB_*` variables and no profile → expected a failed start; actual `No active profile set, falling back to 1 default profile: "default"`, then `Started BreakPointApplication`. Low: that state equals `prod` today (no CORS); it matters once profiles differ more.
Suggested fix: either fail fast when no profile is active and test it with the variables set, or correct the sentence in the plan and README.

ID: REV-003 | Severity: low | Category: tests
File/line: backend/src/test/java/pl/breakpoint/ModularityTest.java:13; backend/src/main/java/pl/breakpoint/{catalog,sales,analytics,orders}/package-info.java
Problem: the boundary check does not enforce "modules talk to each other only through events" (spec §16). It stops access to internals and cycles, but a direct call to a public class in another module's root package passes.
Evidence: experiment with a `sales` bean that injects and calls a public `catalog` bean → expected a violation; actual `ModularityTest` passes. Low: no module has code yet, and §06 only forbids calling internals.
Suggested fix: `@ApplicationModule(allowedDependencies = "foundation")` on the four feature modules; when events arrive, allow only a named interface such as `sales :: events`. Backlog is fine, but before modules A–D start.

ID: REV-004 | Severity: low | Category: quality
File/line: backend/src/main/java/pl/breakpoint/foundation/web/Problems.java:20
Problem: the contract calls `code` a stable identifier, but it is the name of a Spring enum constant, which Spring renames between versions.
Evidence: in the used spring-web 7.1.1, 413 has both `CONTENT_TOO_LARGE` and `PAYLOAD_TOO_LARGE`, and 422 both `UNPROCESSABLE_CONTENT` and `UNPROCESSABLE_ENTITY`; `resolve` returns the new names. A framework upgrade can therefore change an API value without a code change. 404 and 500, the only ones v1 guarantees, are covered by tests.
Suggested fix: own mapping for the codes in use, with a generic fallback. Can go to the error handler task (Foundation core).

ID: REV-005 | Severity: low | Category: tests
File/line: backend/src/test/java/pl/breakpoint/ApplicationStartTest.java:67
Problem: `shouldPinHibernateToUtc_whenEntityManagerIsBuilt` only reads back the property from `application.yml`; it repeats the configuration and does not show that timestamps are stored in UTC.
Evidence: the assertion is `containsEntry("hibernate.jdbc.time_zone", "UTC")`. The behaviour itself is right: in the experiment, with the JVM in Europe/Warsaw, `13:05Z` was stored as `13:05`.
Suggested fix: with the first entity, replace it with a round trip under a non-UTC JVM zone. Backlog.

ID: REV-006 | Severity: low | Category: quality
File/line: backend/src/test/java/pl/breakpoint/foundation/web/ProdCorsTest.java, TestProfileCorsTest.java
Problem: two 50-line files are identical except for the profile and the class name.
Evidence: `diff` shows only `@ActiveProfiles` and the class name.
Suggested fix: one abstract base class with the two tests and two small subclasses that set the profile.

ID: REV-007 | Severity: low | Category: security
File/line: backend/src/main/resources/application.yml (static resource handling left on)
Problem: the API serves no static files, but unmatched paths still reach Tomcat's file lookup, which logs the requested path when it has non-ASCII characters and the system locale is POSIX (usual in containers). A mistyped URL containing a Polish name would be logged.
Evidence: `GET /api/v1/%C5%81` → `WARN AbstractFileResourceSet : Resource for web application [] at path [/api/v1/Ł] was not loaded…`. Low: unmatched paths and that locale only.
Suggested fix: `spring.web.resources.add-mappings: false` (not run; check that 404 keeps the contract shape), or a UTF-8 locale in the later Docker image.

## Checked, no finding
- Bugs: hello in winter and summer time; 404, 405, 406, 500, 503 shapes, also with odd `Accept` headers and unusual paths; `Allow` is kept; health is exactly `{"status":"UP"}`.
- Security: only `health` is exposed; no secrets in the configuration; responses contain no exception text; CORS in `dev` only, one origin. No endpoint needs a permission yet (login is a later task).
- Spec: the planned behaviours exist except the sentence in REV-002; nothing extra. The HTML 400 page from Tomcat for malformed URLs is in the Backlog (errors outside Spring MVC).
- Quality: formatting and size limits pass.

## Count
critical 0, high 0, medium 1, low 6. Nothing must be fixed before the merge under the workflow rule; REV-001 is a one-line setting and is worth fixing now.
