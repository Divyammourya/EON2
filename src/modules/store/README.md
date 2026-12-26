# modules / store

Decides what is worth remembering from a conversation and writes it to memory. `MemoryExtractor` finds candidate facts, `StoreEngine` applies the decision.

**Status:** Stable

**Where it fits:** After a response, writing into the memory module.

## Files

| File | What it is | Public names |
|---|---|---|
| `extractor.py` | Memory Extractor | `MemoryExtractor` |
| `manager.py` | Store Manager | `StoreManager` |
| `models.py` | Store models | `StoreDecision` |
| `store.py` | Store Engine | `StoreEngine` |

## Extending

Tune what gets stored in `extractor.py`; storage itself is the memory module's job.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
