# modules / tools / launcher

Finds and launches installed desktop applications: scanning Start-menu shortcuts, caching the application list, resolving a spoken name to an application and starting it.

**Status:** Growing

**Where it fits:** Used by `ToolManager` and `LauncherTool`.

## Files

| File | What it is | Public names |
|---|---|---|
| `bootstrap.py` | Application Bootstrap | `build_registry` |
| `builder.py` | Application Builder | `ApplicationBuilder` |
| `cache.py` | Application Registry Cache | `ApplicationCache` |
| `dynamic_launcher.py` | Dynamic Application Launcher | `DynamicLauncher` |
| `models.py` | Domain models for the EON Application Launcher | `LauncherError`, `ApplicationAlreadyExistsError`, `ApplicationNotFoundError`, `Application` |
| `registry.py` | Application Registry | `ApplicationRegistry` |
| `repository.py` | Persistent repository for registered desktop applications | `ApplicationRepository` |
| `resolver.py` | Windows shortcut resolver | `ShortcutResolver` |
| `resolver_engine.py` | Application Resolver | `ApplicationResolver` |
| `scanner.py` | Application scanner | `ApplicationScanner` |
| `service.py` | Launcher Service | `LauncherService` |
| `session.py` | Application Session | `ApplicationSession` |
| `shortcuts.py` | Windows shortcut utilities | `ShortcutScanner` |
| `tool.py` | Launcher Tool | `LauncherTool` |

## Extending

Improve name matching in `resolver_engine.py`; platform scanning lives in `scanner.py` and `shortcuts.py`.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
