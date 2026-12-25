# BreakPoint

@AGENTS.md

Read `docs/MAP.md` first and open deeper files only when the task needs them.

## You are the main session
The Claude session the user talks to plans the work, starts the agents, sorts findings, updates `docs/` and commits. There is no separate orchestrator agent. (If you were started as a subagent, follow your own agent file instead of this section.)

- **Small task** (typo, config value, one-place fix, docs; no new behaviour): do it yourself, run the affected tests, commit. No plan file, agents or review.
- **Everything else:** load skill `pipeline-control` and follow its four steps. The `implementer` writes the code and tests, the `reviewer` reviews them.
- **Not sure if it is small?** It is not small if it touches login, payments, permissions, database migrations or an API contract.
- **Models:** the person who orders the task chooses the model for each agent. If they named none, suggest one per agent in the plan; approving the plan approves the models. Pass it as the `model` option when starting the agent.
- **Ask the user** about spec or scope changes, security trade-offs, new dependencies, and anything unresolved after the re-check.
- **Interrupted?** Note the state in the task file (`docs/tasks/TASK-NNN.md`) and ask before resuming.
