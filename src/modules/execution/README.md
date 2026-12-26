# modules / execution

Runs an approved plan step by step and reports an `ExecutionResult`.

**Status:** Basic

**Where it fits:** After Reasoning has approved a plan, before Tools.

## Files

| File | What it is | Public names |
|---|---|---|
| `executor.py` | Execution Executor | `ExecutionExecutor` |
| `manager.py` | Execution Manager | `ExecutionManager` |
| `models.py` | Execution models | `ExecutionResult` |

## Extending

Teach `ExecutionExecutor` new step kinds, keeping tool details inside the tools module.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
