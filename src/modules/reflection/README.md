# modules / reflection

Reflects on completed executions. It also learns from corrections: when a request fails and the very next one succeeds, the failed phrase is remembered (in the memory module's learned-phrases table) as meaning what the successful request did. This is a best-effort heuristic, so two unrelated requests back to back can be mistaken for a correction.

**Status:** Foundation

**Where it fits:** After execution, off the critical path.

## Files

| File | What it is | Public names |
|---|---|---|
| `manager.py` | Reflection Manager | `ReflectionManager` |
| `models.py` | Reflection models | `ReflectionResult` |
| `reflector.py` | Reflection Reflector | `Reflector` |

## Extending

Broaden what `Reflector` learns from; today it handles the correction heuristic only.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
