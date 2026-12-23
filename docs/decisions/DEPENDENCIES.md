# Approved dependencies   (Orchestrator records; user approves — spec §14, §16)

CI fails when `backend/pom.xml` or `frontend/package.json` adds or changes a dependency that is not in this table with Status `approved` and the same version.
The stack in spec §07 is pre-approved as a list of libraries; each concrete version still gets a row here when it is added.

| Dependency | Version | Purpose | Status | Approved by | Date |
|---|---|---|---|---|---|
| actions/checkout | v7 | CI: check out the repository (guards workflow) | approved | llgor34 (user) | 2026-12-21 |
| actions/setup-node | v7 | CI: Node 26 for the guard scripts | approved | llgor34 (user) | 2026-12-21 |
| actions/setup-java | v6.3.0 | CI: Java 25 for the backend build (build workflow) | approved | llgor34 (user) | 2026-12-23 |
| Maven wrapper (maven-wrapper-plugin) | 3.3.4, script-only | backend build: `./mvnw` | approved | llgor34 (user) | 2026-12-23 |
| Apache Maven (via wrapper) | 3.9.16 | backend build tool | approved | llgor34 (user) | 2026-12-23 |
