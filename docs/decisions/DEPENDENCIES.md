# Approved dependencies   (main session records; user approves — spec §14, §16)

A record of approved dependencies, checked in review (not by CI since TASK-004).
The stack in spec §07 is pre-approved as a list of libraries; each concrete version still gets a row here when it is added.

| Dependency | Version | Purpose | Status | Approved by | Date |
|---|---|---|---|---|---|
| actions/checkout | v7 | CI: check out the repository (guards workflow) | approved | llgor34 (user) | 2026-12-21 |
| actions/setup-node | v7 | CI: Node 26 for the guard scripts | approved | llgor34 (user) | 2026-12-21 |
| actions/setup-java | v6.3.0 | CI: Java 25 for the backend build (build workflow) | approved | llgor34 (user) | 2026-12-23 |
| Maven wrapper (maven-wrapper-plugin) | 3.3.4, script-only | backend build: `./mvnw` | approved | llgor34 (user) | 2026-12-23 |
| Apache Maven (via wrapper) | 3.9.16 | backend build tool | approved | llgor34 (user) | 2026-12-23 |
| Spring Boot (parent; manages Flyway, Hibernate, MariaDB driver, test libraries) | 4.2.1 | backend framework (§07) | approved, not built yet | llgor34 (user) | 2026-12-26 |
| Spring Modulith | 2.2.0 | module boundaries, events (§07) | approved, not built yet | llgor34 (user) | 2026-12-26 |
| spotless-maven-plugin / google-java-format | 3.12.0 / 1.37.0 | Java formatting (§07) | approved, not built yet | llgor34 (user) | 2026-12-26 |
| maven-checkstyle-plugin / checkstyle | 3.6.0 / 14.5.0 | size limits (§07, §16) | approved, not built yet | llgor34 (user) | 2026-12-26 |
| PrimeNG | 21.1.10 | UI components (§07); stay on 21.x, see ADR-004 | approved, not built yet | llgor34 (user) | 2026-12-26 |
| @primeuix/themes / primeicons / primelocale | 2.0.3 / 7.0.0 / 2.9.2 | PrimeNG theme, icons, Polish texts (all MIT) | approved, not built yet | llgor34 (user) | 2026-12-26 |
| Angular (`@angular/*`; cli and build 21.2.34, cdk 21.2.14) | 21.2.28 | frontend framework (§07); PrimeNG 21 needs 21.x | approved, not built yet | llgor34 (user) | 2026-12-26 |
| rxjs / tslib / typescript | 7.8.2 / ^2.3.0 / 5.9.3 | required by Angular | approved, not built yet | llgor34 (user) | 2026-12-26 |
| eslint / angular-eslint / typescript-eslint / prettier | 10.17.0 / 21.4.0 / 8.77.0 / 3.10.3 | code quality (§07) | approved, not built yet | llgor34 (user) | 2026-12-26 |
| vitest / jsdom | 4.1.12 / 31.3.0 | frontend tests (§07) | approved, not built yet | llgor34 (user) | 2026-12-26 |
