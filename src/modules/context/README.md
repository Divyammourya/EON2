# modules / context

Gathers what the model should know for this turn: conversation, identity and injected memories, packaged as a `Context`.

**Status:** Stable

**Where it fits:** Runs after Recall and before Brain.

## Files

| File | What it is | Public names |
|---|---|---|
| `context.py` | Context Engine | `ContextEngine` |
| `manager.py` | Context Manager | `ContextManager` |
| `models.py` | Context models | `Context` |

## Extending

Add a new source of context in `context.py` and expose it on the `Context` model.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
