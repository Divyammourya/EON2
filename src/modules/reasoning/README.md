# modules / reasoning

Checks a plan before anything runs and approves or rejects it, returning a `ReasoningResult`.

**Status:** Basic

**Where it fits:** After Planner, before Execution.

## Files

| File | What it is | Public names |
|---|---|---|
| `manager.py` | Reasoning Manager | `ReasoningManager` |
| `models.py` | Reasoning models | `ReasoningResult` |
| `reasoner.py` | Reasoner | `Reasoner` |

## Extending

Add validation rules to `reasoner.py`.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
