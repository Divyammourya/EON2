"""Admitting a mistake must not be mistaken for asking for an action."""

import pytest

from src.modules.intent.tool_router import ToolRouter


@pytest.mark.parametrize(
    "message",
    [
        "I deleted the wrong folder",
        "I forgot to save my work again, how careless of me",
        "Oops, I just overwrote the report",
    ],
)
def test_a_bare_confession_never_reaches_the_model(message):
    assert not ToolRouter._worth_asking(message)


@pytest.mark.parametrize(
    "message",
    [
        "I deleted the wrong folder, can you help",
        "I forgot the meeting, add it to my calendar",
        "start notepad",
    ],
)
def test_a_request_is_still_considered(message):
    assert ToolRouter._worth_asking(message)
