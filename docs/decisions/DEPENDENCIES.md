# Approved dependencies   (Orchestrator records; user approves — spec §14, §16)

CI fails when `backend/pom.xml` or `frontend/package.json` adds or changes a dependency that is not in this table with Status `approved` and the same version.
The stack in spec §07 is pre-approved as a list of libraries; each concrete version still gets a row here when it is added.

| Dependency | Version | Purpose | Status | Approved by | Date |
|---|---|---|---|---|---|
| actions/checkout | v7 | CI: check out the repository (guards workflow) | approved | llgor34 (user) | 2026-12-21 |
| actions/setup-node | v7 | CI: Node 26 for the guard scripts | approved | llgor34 (user) | 2026-12-21 |
