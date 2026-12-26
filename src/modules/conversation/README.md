# modules / conversation

Owns the dialogue: messages, history, and compaction. `ConversationHistory` keeps the turns; `compaction.py` folds older turns into a summary so long sessions stay inside the model's context window.

**Status:** Stable

**Where it fits:** First stage of every request, and the last (the reply is stored back).

## Files

| File | What it is | Public names |
|---|---|---|
| `compaction.py` | Conversation compaction: keeping long sessions inside the context window | `needs_compaction`, `split_for_compaction`, `build_compaction_messages` |
| `history.py` | Conversation history | `ConversationHistory` |
| `manager.py` | Conversation Manager | `ConversationManager` |
| `message.py` | Conversation message model | `Message` |

## Extending

Change the compaction thresholds through the functions in `compaction.py`, not in the manager.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
