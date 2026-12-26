"""
Workspace session store.

``Workspace.save_session`` and ``Workspace.restore_session`` describe *what*
is captured; this module decides *where* it lives. Each session is one small
JSON file named after its workspace, written atomically so a crash while
saving can never leave a half-written session behind.

The store knows nothing about what a session's ``data`` contains.
"""

from __future__ import annotations

import json
import os
import re
import tempfile
from datetime import datetime
from pathlib import Path

from .exceptions import WorkspaceSessionError
from .models import WorkspaceSession

_SAFE_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
_SUFFIX = ".session.json"


class WorkspaceSessionStore:
    """Persists ``WorkspaceSession`` objects as JSON files in one directory."""

    def __init__(self, directory: Path | str) -> None:
        """
        Args:
            directory: Where session files are kept. Created on first save.
        """
        self._directory = Path(directory)

    @property
    def directory(self) -> Path:
        """The folder holding the session files."""
        return self._directory

    def save(self, session: WorkspaceSession) -> Path:
        """
        Write a session to disk, replacing any earlier one for the workspace.

        Args:
            session: The session to store.

        Returns:
            The path of the file written.

        Raises:
            WorkspaceSessionError: If the workspace id is unsafe to use as a
                file name or the data cannot be written as JSON.
        """
        path = self._path_for(session.workspace_id)
        payload = {
            "workspace_id": session.workspace_id,
            "created_at": session.created_at.isoformat(),
            "updated_at": session.updated_at.isoformat(),
            "data": session.data,
        }
        try:
            text = json.dumps(payload, indent=2, sort_keys=True)
        except (TypeError, ValueError) as error:
            raise WorkspaceSessionError(
                f"Session data for {session.workspace_id!r} is not JSON-serialisable: {error}"
            ) from error

        self._directory.mkdir(parents=True, exist_ok=True)
        handle, temporary = tempfile.mkstemp(dir=self._directory, suffix=".tmp")
        try:
            with os.fdopen(handle, "w", encoding="utf-8") as file:
                file.write(text)
            os.replace(temporary, path)
        except OSError as error:
            Path(temporary).unlink(missing_ok=True)
            raise WorkspaceSessionError(f"Could not save session {path.name}: {error}") from error
        return path

    def load(self, workspace_id: str) -> WorkspaceSession | None:
        """
        Read a workspace's saved session.

        Args:
            workspace_id: The workspace whose session to load.

        Returns:
            The session, or ``None`` when none has been saved.

        Raises:
            WorkspaceSessionError: If the file exists but is unreadable or
                malformed.
        """
        path = self._path_for(workspace_id)
        if not path.exists():
            return None
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
            return WorkspaceSession(
                workspace_id=str(raw["workspace_id"]),
                created_at=datetime.fromisoformat(raw["created_at"]),
                updated_at=datetime.fromisoformat(raw["updated_at"]),
                data=dict(raw.get("data", {})),
            )
        except (OSError, ValueError, KeyError, TypeError) as error:
            raise WorkspaceSessionError(f"Session file {path.name} is unreadable: {error}") from error

    def delete(self, workspace_id: str) -> bool:
        """
        Remove a workspace's saved session.

        Returns:
            ``True`` if a session was deleted, ``False`` if there was none.
        """
        path = self._path_for(workspace_id)
        if not path.exists():
            return False
        path.unlink()
        return True

    def list_ids(self) -> list[str]:
        """The ids of every workspace that has a saved session, sorted."""
        if not self._directory.is_dir():
            return []
        return sorted(
            file.name[: -len(_SUFFIX)] for file in self._directory.glob(f"*{_SUFFIX}")
        )

    def _path_for(self, workspace_id: str) -> Path:
        if not _SAFE_ID.match(workspace_id or ""):
            raise WorkspaceSessionError(
                f"Workspace id {workspace_id!r} cannot be used as a session file name."
            )
        return self._directory / f"{workspace_id}{_SUFFIX}"
