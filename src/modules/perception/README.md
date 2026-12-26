# modules / perception

Builds a `PerceptionResult` of `PerceptionItem`s through `PerceptionEngine.perceive`. It is a small foundation, so later stages still do most of their own text handling.

**Status:** Foundation

**Where it fits:** Second stage of the request pipeline, after Conversation.

## Files

| File | What it is | Public names |
|---|---|---|
| `manager.py` | Perception Manager | `PerceptionManager` |
| `models.py` | Perception models | `PerceptionItem`, `PerceptionResult` |
| `perception.py` | Perception Engine | `PerceptionEngine` |

## Extending

Extend `PerceptionEngine` in `perception.py` with new kinds of item.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
