"""FileWriteTool: creates and copies without overwriting or deleting, and asks first."""

from __future__ import annotations

import pytest

from src.modules.actions.models import Action, ActionType
from src.modules.actions.router import ActionRouter
from src.modules.intent.classifier import IntentClassifier
from src.modules.intent.models import IntentType
from src.modules.permissions.config import DEFAULT_AUTO_ACTION_TYPES
from src.modules.tools.system.file import FileTool
from src.modules.tools.system.file_write import FileWriteTool


@pytest.fixture()
def tool(tmp_path):
    return FileWriteTool(FileTool(home=tmp_path))


def test_write_creates_but_never_overwrites(tool, tmp_path):
    assert tool.execute("write: notes/todo.txt | buy milk").success
    assert (tmp_path / "notes" / "todo.txt").read_text(encoding="utf-8") == "buy milk"

    again = tool.execute("write: notes/todo.txt | replaced")
    assert not again.success and "did not overwrite" in again.message
    assert (tmp_path / "notes" / "todo.txt").read_text(encoding="utf-8") == "buy milk"


def test_append_and_mkdir(tool, tmp_path):
    tool.execute("write: a.txt | one")
    assert tool.execute("append: a.txt |  two").success
    assert (tmp_path / "a.txt").read_text(encoding="utf-8") == "one two"
    assert not tool.execute("append: missing.txt | x").success
    assert tool.execute("mkdir: projects/new").success and (tmp_path / "projects" / "new").is_dir()


def test_copy_and_move_keep_the_data_and_refuse_clashes(tool, tmp_path):
    (tmp_path / "a.txt").write_text("data", encoding="utf-8")
    (tmp_path / "dest").mkdir()

    assert tool.execute("copy: a.txt | dest").success
    assert (tmp_path / "dest" / "a.txt").read_text(encoding="utf-8") == "data"
    assert (tmp_path / "a.txt").exists()

    clash = tool.execute("copy: a.txt | dest")
    assert not clash.success and "already exists" in clash.message

    assert tool.execute("move: a.txt | moved.txt").success
    assert not (tmp_path / "a.txt").exists() and (tmp_path / "moved.txt").exists()


def test_it_cannot_leave_the_allowed_folders_or_nest_a_folder_in_itself(tool, tmp_path):
    (tmp_path / "f").mkdir()
    assert not tool.execute("write: ../outside.txt | x").success
    assert not tool.execute("copy: f | f/inner").success
    assert not tool.execute("move: f | f/inner").success
    assert not tool.execute("copy: f").success


@pytest.mark.parametrize(
    "phrase, kind, target",
    [
        ("create a file called todo.txt with buy milk", IntentType.FILE_WRITE, "todo.txt | buy milk"),
        ("write hello world to notes.txt", IntentType.FILE_WRITE, "notes.txt | hello world"),
        ("copy report.pdf to backup", IntentType.FILE_COPY, "report.pdf | backup"),
        ("move ~/a.txt to downloads folder", IntentType.FILE_MOVE, "~/a.txt | downloads"),
    ],
)
def test_phrases_reach_the_write_actions_and_need_confirmation(phrase, kind, target):
    intent = IntentClassifier().classify(phrase)
    action = ActionRouter().route(intent)

    assert intent.type is kind and intent.target == target
    assert action.type not in DEFAULT_AUTO_ACTION_TYPES


@pytest.mark.parametrize("phrase", ["copy that to the clipboard", "copy report.pdf to clipboard", "write me a poem"])
def test_other_copy_and_write_phrases_are_untouched(phrase):
    assert IntentClassifier().classify(phrase).type not in (
        IntentType.FILE_WRITE, IntentType.FILE_COPY, IntentType.FILE_MOVE)
