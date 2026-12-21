---
name: ui-screen
description: "Screens per UI guidelines, every view state. Use when: any screen or component. Used by: Implementer (frontend)."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# ui-screen

- Used by: Implementer (frontend). When: any screen or component.
- Steps:
  1. Read the guideline sections for the target device.
  2. Use shared Foundation components and PrimeNG before building anything new.
  3. Design loading, empty, error and success states.
  4. Check desktop, tablet and phone widths; add Vitest tests for component logic.
- Rules:
  - Polish texts, Europe/Warsaw times, money as `12,50 zł`.
  - Errors inline, explaining the fix; status by colour + icon + label.
  - Mobile: full width and height, one tap per action with undo, 48 px targets.
  - TV: full-screen kiosk, large numbers, no scrolling, screen kept awake.
  - Hide actions the user has no permission for; match existing screens.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
