# modules / tools / resource / resolver

Classifies a string as a file, folder or URL and returns a `Resource` carrying its type.

**Status:** Growing

**Where it fits:** Called by `ResourceLauncher` before anything is opened.

## Files

| File | What it is | Public names |
|---|---|---|
| `models.py` | Resource models | `ResourceType`, `Resource` |
| `resolver.py` | Resource Resolver | `ResourceResolver` |

## Extending

New resource types go in `models.py`; detection rules in `resolver.py`.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
