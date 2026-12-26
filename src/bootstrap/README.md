# bootstrap

Wires EON together at start-up: registers every module and service, builds the workspace manager and returns the running `Application`.

**Status:** Foundation

**Where it fits:** Start-up only; nothing here runs per request.

## Files

| File | What it is | Public names |
|---|---|---|
| `application.py` | EON Application | `Application` |
| `builder.py` | Application Builder | `ApplicationBuilder` |
| `modules.py` | Module registration for EON | `register_modules` |
| `services.py` | Service registration for EON | `register_services` |
| `workspaces.py` | Workspace bootstrap | `create_workspace_manager`, `create_workspace_router`, `create_workspace_service` |

## Extending

Add a new module by registering it in `modules.py` and its services in `services.py`; keep construction here and behaviour in the module.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
