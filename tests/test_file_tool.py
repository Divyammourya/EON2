"""FileTool and the way a spoken request reaches it."""

from __future__ import annotations

import pytest

from src.modules.actions.models import ActionType
from src.modules.actions.router import ActionRouter
from src.modules.intent.classifier import IntentClassifier
from src.modules.intent.models import IntentType
from src.modules.tools.system.file import MAX_READ_BYTES, FileTool


@pytest.fixture()
def home(tmp_path):
    (tmp_path / "Downloads").mkdir()
    (tmp_path / "Downloads" / "b.txt").write_text("hello there", encoding="utf-8")
    (tmp_path / "Downloads" / "a_folder").mkdir()
    (tmp_path / "notes.txt").write_text("line one\nline two", encoding="utf-8")
    return tmp_path


def test_read_list_and_info(home):
    tool = FileTool(home=home)

    assert tool.execute("read: notes.txt").message == "line one\nline two"
    listing = tool.execute("list: downloads")
    assert listing.success and listing.message.splitlines()[1:] == ["a_folder/", "b.txt"]
    assert "is a file, 11 B" in tool.execute("info: Downloads/b.txt").message


def test_paths_outside_the_roots_are_refused(home, tmp_path_factory):
    outside = tmp_path_factory.mktemp("elsewhere")
    (outside / "secret.txt").write_text("no", encoding="utf-8")
    tool = FileTool(home=home)

    assert not tool.execute(f"read: {outside / 'secret.txt'}").success
    assert not tool.execute("read: ../../etc/passwd").success


def test_symlink_escape_is_refused(home, tmp_path_factory):
    outside = tmp_path_factory.mktemp("elsewhere")
    (outside / "secret.txt").write_text("no", encoding="utf-8")
    link = home / "link"
    try:
        link.symlink_to(outside, target_is_directory=True)
    except OSError:
        pytest.skip("symlinks not available")

    assert not FileTool(home=home).execute("read: link/secret.txt").success


def test_binary_missing_and_oversized_files(home):
    (home / "blob.bin").write_bytes(b"\x00\x01\x02")
    (home / "big.txt").write_text("x" * (MAX_READ_BYTES + 10), encoding="utf-8")
    tool = FileTool(home=home)

    assert "binary" in tool.execute("read: blob.bin").message
    assert "nothing at" in tool.execute("read: nope.txt").message
    assert "first 64 KB" in tool.execute("read: big.txt").message
    assert not tool.execute("read").success


@pytest.mark.parametrize(
    "phrase, kind, target",
    [
        ("read notes.txt", IntentType.FILE_READ, "notes.txt"),
        ("read the file ~/Docs/Todo.md", IntentType.FILE_READ, "~/Docs/Todo.md"),
        ("show me the contents of C:\\Users\\me\\a.txt", IntentType.FILE_READ, "C:\\Users\\me\\a.txt"),
        ("list the files in downloads", IntentType.FOLDER_LIST, "downloads"),
        ("what's in my documents folder?", IntentType.FOLDER_LIST, "documents"),
    ],
)
def test_spoken_requests_reach_the_file_actions(phrase, kind, target):
    intent = IntentClassifier().classify(phrase)

    assert intent.type is kind and intent.target == target
    assert ActionRouter().route(intent).type in (ActionType.READ_FILE, ActionType.LIST_FOLDER)


@pytest.mark.parametrize("phrase", ["read a book to me", "show my shopping list", "what's in the news"])
def test_ordinary_phrases_are_not_taken_for_file_requests(phrase):
    assert IntentClassifier().classify(phrase).type not in (IntentType.FILE_READ, IntentType.FOLDER_LIST)
