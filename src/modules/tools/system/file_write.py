"""
File Write Tool.

Creates files and folders and copies or moves them, always inside the
folders ``FileTool`` is allowed to see. It never deletes anything and never
overwrites: ``write``, ``copy`` and ``move`` refuse to touch a file that is
already there, so the worst a mistaken request can do is create something
new. (Changing existing files is left to the coding workspace's patch
engine, which keeps a rollback.)

Because these change the disk, the action types that reach this tool are
*not* on the automatic list: EON asks for confirmation first.

Commands use ``verb: argument`` with `` | `` between two parts::

    write: notes/todo.txt | buy milk
    append: notes/todo.txt | and eggs
    mkdir: projects/new
    copy: report.pdf | backup/report.pdf
    move: a.txt | archive/a.txt
"""

from __future__ import annotations

import shutil
from pathlib import Path

from src.modules.tools.base import Tool
from src.modules.tools.exceptions import ToolPermissionError
from src.modules.tools.models import ToolResult
from src.modules.tools.system.file import FileTool

MAX_WRITE_CHARS = 256 * 1024
_SEPARATOR = " | "
_VERBS = {"write", "append", "mkdir", "copy", "move"}


class FileWriteTool(Tool):
    """Create, append, copy and move files without ever overwriting or deleting."""

    def __init__(self, files: FileTool | None = None) -> None:
        """
        Args:
            files: The read tool whose allowed roots and path rules to share.
        """
        self._files = files or FileTool()

    @property
    def name(self) -> str:
        return "file_write"

    def execute(self, command: str) -> ToolResult:
        verb, _, rest = command.partition(":")
        verb = verb.strip().lower()
        if verb not in _VERBS or not rest.strip():
            return ToolResult(False, "Say what to do, for example 'write: notes.txt | hello' or 'copy: a.txt | b.txt'.")
        first, separator, second = rest.partition(_SEPARATOR)
        if verb != "mkdir" and not separator and verb != "write":
            return ToolResult(False, f"'{verb}' needs two parts separated by ' | '.")
        try:
            return getattr(self, f"_{verb}")(first.strip(), second if separator else "")
        except ToolPermissionError as error:
            return ToolResult(False, str(error))
        except OSError as error:
            return ToolResult(False, f"That did not work: {error}")

    def _write(self, target: str, content: str) -> ToolResult:
        path = self._files.resolve(target)
        if len(content) > MAX_WRITE_CHARS:
            return ToolResult(False, "That is too much text to write in one go.")
        if path.exists():
            return ToolResult(False, f"{path.name} already exists, so I did not overwrite it.")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        return ToolResult(True, f"Created {path.name} in {path.parent.name or path.parent}.")

    def _append(self, target: str, content: str) -> ToolResult:
        path = self._files.resolve(target)
        if not path.is_file():
            return ToolResult(False, f"There is no file called {path.name} to add to.")
        if len(content) > MAX_WRITE_CHARS:
            return ToolResult(False, "That is too much text to add in one go.")
        with path.open("a", encoding="utf-8") as handle:
            handle.write(content)
        return ToolResult(True, f"Added to {path.name}.")

    def _mkdir(self, target: str, _unused: str) -> ToolResult:
        path = self._files.resolve(target)
        if path.exists():
            return ToolResult(False, f"{path.name} already exists.")
        path.mkdir(parents=True)
        return ToolResult(True, f"Created the folder {path.name}.")

    def _copy(self, source: str, destination: str) -> ToolResult:
        src, dst = self._pair(source, destination)
        if isinstance(src, ToolResult):
            return src
        if src.is_dir():
            shutil.copytree(src, dst)
        else:
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
        return ToolResult(True, f"Copied {src.name} to {dst}.")

    def _move(self, source: str, destination: str) -> ToolResult:
        src, dst = self._pair(source, destination)
        if isinstance(src, ToolResult):
            return src
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(src), str(dst))
        return ToolResult(True, f"Moved {src.name} to {dst}.")

    def _pair(self, source: str, destination: str) -> tuple[Path, Path] | tuple[ToolResult, None]:
        src = self._files.resolve(source)
        dst = self._files.resolve(destination.strip())
        if not src.exists():
            return ToolResult(False, f"There is nothing at {src}."), None
        if dst.is_dir():
            dst = dst / src.name
        if dst.exists():
            return ToolResult(False, f"{dst.name} already exists there, so I left everything as it was."), None
        if src == dst or src in dst.parents:
            return ToolResult(False, "A folder cannot be copied or moved into itself."), None
        return src, dst
