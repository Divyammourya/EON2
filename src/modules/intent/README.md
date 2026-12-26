# modules / intent

Works out what the user wants: a keyword classifier first, then a `ToolRouter` that lets the model choose a tool when the rules find nothing.

**Status:** Basic

**Where it fits:** Runs after Brain decides an action is needed, before Planner.

## Files

| File | What it is | Public names |
|---|---|---|
| `classifier.py` | — | `IntentClassifier`, `asks_about_rain` |
| `manager.py` | — | `IntentManager` |
| `models.py` | — | `IntentType`, `Intent` |
| `tool_router.py` | Letting the model choose a tool when the keyword rules find nothing | `ToolRouter` |

## Extending

Add rules to `classifier.py` and `IntentType` values in `models.py`; leave open-ended cases to the tool router.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
