# modules / actions

Turns a decision into something EON does and keeps a record of it. Holds the action models, the router that picks a handler, the executor that runs tools, and the activity log that lets EON answer "what did you do?".

**Status:** Growing

**Where it fits:** Sits between Execution and Tools, and feeds the Sanctuary's activity list.

## Files

| File | What it is | Public names |
|---|---|---|
| `activity_log.py` | A record of what EON actually did, so it can be asked later | `Activity`, `ActivityLog` |
| `activity_summary.py` | Turns one exchange into the short line the activity log keeps | `summarise` |
| `executor.py` | Action Executor | `ActionExecutor` |
| `models.py` | Action models | `ActionType`, `Action`, `ActionResult` |
| `router.py` | Action Router | `ActionRouter` |

## Extending

Add an `ActionType` in `models.py`, route it in `router.py`, and give the executor a handler.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
