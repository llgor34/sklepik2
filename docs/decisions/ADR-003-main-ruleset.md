# ADR-003 · Ruleset on main: PR + "pipeline complete", owner may bypass   (TASK-001, 2026-12-21)

Status: accepted (user decision)

## Context
Spec §11/§14: push only after the pipeline passes, enforced by GitHub branch protection requiring the "pipeline complete" check, **no bypass for admins**; CODEOWNERS review on sensitive paths. The project currently has one member (the Lead), who cannot approve their own pull request.

## Decision
GitHub ruleset "main protection" on the default branch:
- require a pull request, **0 approvals** (no teammate needed; the author merges their own PR);
- require status check **pipeline complete** (GitHub Actions);
- block force pushes and branch deletion;
- **bypass: repository owner (admin role) only** — deviation from §11 "no bypass for admins".
CODEOWNERS review is not required yet.

## Consequences
- Agents and teammates cannot merge to main without a green pipeline; the owner can in an emergency.
- Since TASK-004 **pipeline complete** runs only the guard tests and a secret scan; stage status is a convention.
- Revisit when teammates join: require 1 approval + CODEOWNERS review, consider removing the bypass.
- GitHub Actions minutes are free for public repositories (standard runners).
