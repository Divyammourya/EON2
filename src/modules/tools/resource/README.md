# modules / tools / resource

Opens files, folders and URLs. `ResourceResolver` decides which kind of resource a string is and `ResourceLauncher` hands it to the right launcher.

**Status:** Growing

**Where it fits:** Used by tools that need to open something rather than start an application.

## Files

| File | What it is | Public names |
|---|---|---|
| `file_launcher.py` | File Launcher | `FileLauncher` |
| `folder_launcher.py` | Folder Launcher | `FolderLauncher` |
| `launcher.py` | Unified Resource Launcher | `ResourceLauncher` |
| `resolver/` | sub-package | — |
| `service.py` | Resource Service | `ResourceService` |
| `url_launcher.py` | URL Launcher | `UrlLauncher` |

## Extending

Add a new resource kind to `resolver/models.py` and a launcher beside `url_launcher.py`.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
