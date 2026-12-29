# TASK-009 | foundation: staff accounts (3.1)

Branch: task/009-konta-pracownikow | Owner: Kamil (jaboskikamil) | Module: C
Step: 1 plan | Reviewed: agent B, 2026-12-29 | Re-check: no | Paused: no
Must fix: none | Waiting for user: none

## Plan
- Behaviours to build and test (with edge cases):
  - Staff list, add, edit, role, deactivate, set and change passwords behind `STAFF_MANAGE`; roles without it get 403, signed-out 401.
  - A MANAGER cannot grant the ADMIN role, edit an administrator account or reset its password.
  - Deactivating, changing the password or lowering the role ends the account's existing sessions.
  - The last active ADMIN cannot be deactivated or demoted.
  - Username unique after normalisation; a duplicate answers 409.
  - Limit on trying many usernames from one address, on top of the existing username+address limit; block semantics: five wrong passwords, the sixth attempt is blocked for five minutes.
  - Password rules enforced; API answers never contain the password hash.
  - Typical test: add an account and sign in. Boundary tests: deactivated account cannot sign in, old password stops working, sixth attempt blocked, duplicate username 409.
- Files: backend `foundation/auth` (account service and controller, limiter), frontend staff screen (shared list and form, module routes and menu), `docs/areas/foundation.md`, changelog.
- New dependencies: none
- Models: implementer = Sprytek (agent A), reviewer = subagent B (separate context); owner decides and verifies with tests.

## Backlog
Not fixed in this task: reactivation and username change, security audit log, concurrent edit version check, design pattern choice for group 3.
