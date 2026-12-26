# modules / tools

The things EON can do on the computer. `Tool` is the abstract base, `ToolRegistry` holds them, `ToolManager` is the entry point, and `exceptions.py` defines the errors. Sub-packages: `launcher` (applications), `resource` (files, folders, URLs), `system` (browser, terminal, VS Code), plus `knowledge`, `media` and `utility`.

**Status:** Growing

**Where it fits:** Last stage of the request pipeline, called by Execution/Actions.

## Files

| File | What it is | Public names |
|---|---|---|
| `base.py` | Base class for all EON tools | `Tool` |
| `exceptions.py` | Tool exceptions | `ToolError`, `ToolNotFoundError`, `ToolAlreadyRegisteredError`, `ToolExecutionError` |
| `knowledge/` | sub-package | — |
| `launcher/` | sub-package | — |
| `manager.py` | Tool Manager | `ToolManager` |
| `media/` | sub-package | — |
| `models.py` | Tool models | `ToolResult` |
| `registry.py` | Tool Registry | `ToolRegistry` |
| `resource/` | sub-package | — |
| `system/` | sub-package | — |
| `utility/` | sub-package | — |

## Extending

Subclass `Tool`, register it with `ToolRegistry.register`, and use `ToolRegistry.require` when a missing tool should be an error.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
