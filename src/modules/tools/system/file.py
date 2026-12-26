"""
File and Folder Tool.

Reads text files, lists folders and describes paths. Read-only on purpose:
nothing here can change or delete anything, so it needs no confirmation.

Everything is confined to a set of allowed roots (the user's home folder by
default). A path that resolves outside them, for example through ``..`` or a
symlink, is refused.

Commands use the ``verb: argument`` convention of the other tools::

    read: ~/Documents/notes.txt
    list: downloads
    info: C:/Users/me/Desktop/report.pdf

``downloads``, ``desktop``, ``documents``, ``pictures``, ``music`` and
``videos`` stand for those folders in the home directory.
"""

from __future__ import annotations

import datetime
from pathlib import Path

from src.modules.tools.base import Tool
from src.modules.tools.exceptions import ToolPermissionError
from src.modules.tools.models import ToolResult

MAX_READ_BYTES = 64 * 1024
MAX_LIST_ENTRIES = 40

_KNOWN_FOLDERS = {
    "downloads": "Downloads",
    "desktop": "Desktop",
    "documents": "Documents",
    "pictures": "Pictures",
    "music": "Music",
    "videos": "Videos",
}


def _human_size(size: int) -> str:
    value = float(size)
    for unit in ("B", "KB", "MB", "GB"):
        if value < 1024 or unit == "GB":
            return f"{value:.0f} {unit}" if unit == "B" else f"{value:.1f} {unit}"
        value /= 1024
    return f"{size} B"


class FileTool(Tool):
    """Read-only access to files and folders inside the allowed roots."""

    def __init__(self, roots: list[Path | str] | None = None, home: Path | str | None = None) -> None:
        """
        Args:
            roots: Folders EON may look inside. Defaults to ``home``.
            home: The user's home folder; ``Path.home()`` by default.
        """
        self._home = Path(home).expanduser().resolve() if home else Path.home().resolve()
        self._roots = [Path(r).expanduser().resolve() for r in (roots or [self._home])]

    @property
    def name(self) -> str:
        return "file"

    def resolve(self, text: str) -> Path:
        """
        Turn what the user said into a real path inside the allowed roots.

        Raises:
            ToolPermissionError: If the path lies outside every allowed root.
        """
        cleaned = text.strip().strip("\"'")
        folder = _KNOWN_FOLDERS.get(cleaned.lower().removeprefix("my ").removesuffix(" folder").strip())
        path = self._home / folder if folder else Path(cleaned).expanduser()
        if not path.is_absolute():
            path = self._home / path
        resolved = path.resolve()
        if not any(resolved == root or root in resolved.parents for root in self._roots):
            raise ToolPermissionError(self.name, f"{resolved} is outside the folders EON may read")
        return resolved

    def execute(self, command: str) -> ToolResult:
        verb, _, argument = command.partition(":")
        verb = verb.strip().lower()
        if verb not in {"read", "list", "info"} or not argument.strip():
            return ToolResult(False, "Say what to do and with what, for example 'read: notes.txt' or 'list: downloads'.")
        try:
            path = self.resolve(argument)
        except ToolPermissionError as error:
            return ToolResult(False, str(error))
        if not path.exists():
            return ToolResult(False, f"There is nothing at {path}.")
        try:
            return {"read": self._read, "list": self._list, "info": self._info}[verb](path)
        except OSError as error:
            return ToolResult(False, f"Could not use {path}: {error}")

    def _read(self, path: Path) -> ToolResult:
        if not path.is_file():
            return ToolResult(False, f"{path} is a folder, not a file.")
        with path.open("rb") as handle:
            raw = handle.read(MAX_READ_BYTES + 1)
        if b"\x00" in raw[:4096]:
            return ToolResult(False, f"{path.name} looks like a binary file, so I will not read it aloud.")
        text = raw[:MAX_READ_BYTES].decode("utf-8", errors="replace")
        note = f"\n[Showing the first {MAX_READ_BYTES // 1024} KB.]" if len(raw) > MAX_READ_BYTES else ""
        return ToolResult(True, (text.strip() or "(the file is empty)") + note)

    def _list(self, path: Path) -> ToolResult:
        if not path.is_dir():
            return ToolResult(False, f"{path} is a file, not a folder.")
        entries = sorted(path.iterdir(), key=lambda p: (not p.is_dir(), p.name.lower()))
        if not entries:
            return ToolResult(True, f"{path.name or path} is empty.")
        lines = [f"{p.name}/" if p.is_dir() else p.name for p in entries[:MAX_LIST_ENTRIES]]
        more = len(entries) - MAX_LIST_ENTRIES
        if more > 0:
            lines.append(f"... and {more} more")
        return ToolResult(True, f"{len(entries)} item(s) in {path.name or path}:\n" + "\n".join(lines))

    def _info(self, path: Path) -> ToolResult:
        stat = path.stat()
        kind = "folder" if path.is_dir() else "file"
        when = datetime.datetime.fromtimestamp(stat.st_mtime).strftime("%d %b %Y, %H:%M")
        size = "" if path.is_dir() else f", {_human_size(stat.st_size)}"
        return ToolResult(True, f"{path.name or path} is a {kind}{size}, last changed {when}.")
