# modules / memory

EON's long-term memory. SQLite storage, embeddings, vector similarity search, duplicate detection and the `MemoryService` that the rest of EON uses (`add`, `search`, `recent`).

**Status:** Stable

**Where it fits:** Read by Recall and Context, written by Store; also feeds the Sanctuary's memory nodes.

## Files

| File | What it is | Public names |
|---|---|---|
| `bootstrap.py` | Memory module bootstrap | `register` |
| `config.py` | Memory Configuration | `MemoryConfig` |
| `embedding.py` | Embedding Service | `EmbeddingService` |
| `events.py` | Memory Events | `MemoryEvent` |
| `exceptions.py` | Memory Exceptions | `MemoryError`, `MemoryStoreError`, `MemoryNotFoundError`, `MemoryValidationError` |
| `models.py` | Memory Models | `MemoryType`, `MemoryImportance`, `MemoryEntry`, `MemoryQuery` |
| `module.py` | Memory Module | `MemoryModule` |
| `service.py` | Memory Service | `MemoryService` |
| `store.py` | Memory Store Interface | `MemoryStore` |
| `stores/` | sub-package | — |
| `vector.py` | Vector utilities | `cosine_similarity` |

## Extending

New backends implement `MemoryStore` in `store.py` and live in `stores/`.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
