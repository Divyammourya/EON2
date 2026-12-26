# modules / ai

Talks to the language model. `AIManager` is the single entry point; `OllamaProvider` is the local provider; `prompts.py` holds the system prompts.

**Status:** Stable

**Where it fits:** Used by Brain, verification, compaction and the tool router whenever a model call is needed.

## Files

| File | What it is | Public names |
|---|---|---|
| `manager.py` | AI Manager | `AIManager` |
| `prompts.py` | System prompts used by EON | — |
| `provider.py` | Ollama Provider for EON | `OllamaProvider`, `get_default_provider` |

## Extending

Add another provider next to `provider.py` and select it in `AIManager`; callers never talk to a provider directly.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
