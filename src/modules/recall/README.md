# modules / recall

Finds relevant long-term memories for a message by semantic search and returns a `RecallResult` of `MemoryMatch`es.

**Status:** Stable

**Where it fits:** Before Context, so retrieved memories can be injected into the prompt.

## Files

| File | What it is | Public names |
|---|---|---|
| `manager.py` | Recall Manager | `RecallManager` |
| `models.py` | Recall models | `MemoryMatch`, `RecallResult` |
| `recall.py` | Recall Engine | `RecallEngine` |

## Extending

Change ranking in `recall.py`; the search itself lives in the memory module.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
