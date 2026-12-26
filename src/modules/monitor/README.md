# modules / monitor

Ambient awareness. Sources watch for finished downloads, upcoming calendar events and hung windows and produce `AmbientSignal`s that the proactive layer can speak.

**Status:** Growing

**Where it fits:** Runs in the background, outside the request pipeline.

## Files

| File | What it is | Public names |
|---|---|---|
| `ambient.py` | Ambient awareness monitoring | `AmbientSource`, `AmbientMonitor`, `DownloadAmbientSource`, `CalendarAmbientSource` |
| `config.py` | Ambient monitor configuration | `AmbientMonitorConfig` |
| `manager.py` | Monitor Manager | `MonitorManager` |
| `models.py` | Monitor models | `MonitorResult`, `AmbientSignal` |
| `monitor.py` | Execution Monitor | `Monitor` |

## Extending

Add an `AmbientSource` subclass in `ambient.py` and enable it in `config.py`.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
