"""Workspace session store, tool exceptions/registry and brain exceptions."""

from __future__ import annotations

from datetime import datetime, timezone

import pytest

from src.modules.brain.exceptions import BrainError, CompactionError, DecisionError
from src.modules.tools.base import Tool
from src.modules.tools.exceptions import (
    ToolAlreadyRegisteredError,
    ToolError,
    ToolNotFoundError,
)
from src.modules.tools.registry import ToolRegistry
from src.modules.workspace.exceptions import WorkspaceSessionError
from src.modules.workspace.models import WorkspaceSession
from src.modules.workspace.session import WorkspaceSessionStore


def _session(workspace_id="coding", **data):
    now = datetime(2026, 12, 26, 10, 0, tzinfo=timezone.utc)
    return WorkspaceSession(workspace_id=workspace_id, created_at=now, updated_at=now, data=data)


def test_session_round_trips_through_disk(tmp_path):
    store = WorkspaceSessionStore(tmp_path / "sessions")
    saved = _session(files=["a.py"], cursor={"line": 3})

    store.save(saved)

    assert store.load("coding") == saved
    assert store.list_ids() == ["coding"]


def test_loading_a_missing_session_gives_none_and_delete_reports_it(tmp_path):
    store = WorkspaceSessionStore(tmp_path)

    assert store.load("research") is None
    assert store.delete("research") is False
    store.save(_session("research"))
    assert store.delete("research") is True
    assert store.list_ids() == []


def test_saving_replaces_the_previous_session_and_leaves_no_temp_files(tmp_path):
    store = WorkspaceSessionStore(tmp_path)
    store.save(_session(step=1))
    store.save(_session(step=2))

    assert store.load("coding").data == {"step": 2}
    assert [p.name for p in tmp_path.iterdir()] == ["coding.session.json"]


@pytest.mark.parametrize("bad", ["../escape", "a/b", "", ".hidden", "c:\\x"])
def test_unsafe_workspace_ids_are_refused(tmp_path, bad):
    with pytest.raises(WorkspaceSessionError):
        WorkspaceSessionStore(tmp_path).save(_session(bad))


def test_unserialisable_data_and_corrupt_files_raise_a_session_error(tmp_path):
    store = WorkspaceSessionStore(tmp_path)
    with pytest.raises(WorkspaceSessionError):
        store.save(_session(handle=object()))
    (tmp_path / "coding.session.json").write_text("{not json", encoding="utf-8")
    with pytest.raises(WorkspaceSessionError):
        store.load("coding")


class _Echo(Tool):
    name = "echo"

    def execute(self, *args, **kwargs):
        return args


def test_registry_require_and_strict_register():
    registry = ToolRegistry()
    registry.register(_Echo())

    assert registry.require("echo").name == "echo"
    with pytest.raises(ToolNotFoundError) as missing:
        registry.require("nope")
    assert "echo" in str(missing.value)
    with pytest.raises(ToolAlreadyRegisteredError):
        registry.register(_Echo(), replace=False)
    registry.register(_Echo())  # the original behaviour: replacing is still allowed


def test_exception_hierarchies_share_a_base():
    assert issubclass(ToolNotFoundError, ToolError)
    assert issubclass(DecisionError, BrainError) and issubclass(CompactionError, BrainError)


def test_system_module_snapshot_and_health(tmp_path, monkeypatch):
    import shutil
    from collections import namedtuple

    from src.modules.system.system_module import SystemModule

    module = SystemModule(tmp_path)
    info = module.snapshot()
    assert info["python"] and info["cpu_count"]
    assert info["disk_free_bytes"] > 0

    usage = namedtuple("usage", "total used free")
    monkeypatch.setattr(shutil, "disk_usage", lambda path: usage(10**9, 10**9 - 1000, 1000))
    assert module.health_check() is False
    monkeypatch.setattr(shutil, "disk_usage", lambda path: usage(10**12, 10**9, 10**11))
    assert module.health_check() is True
