"""Tests for the hand-written dry remarks."""

import pytest

from src.modules.identity.quips import Quips


@pytest.mark.parametrize(
    "message, expected",
    [
        ("Should I deploy to production on a Friday evening?", "Friday"),
        ("I forgot to save my work again", "sir"),
    ],
)
def test_a_fitting_remark_is_chosen(message, expected):
    assert expected in Quips().line_for(message)


@pytest.mark.parametrize(
    "message",
    ["The app crashed, fix it", "What time is it in London?"],
)
def test_serious_and_ordinary_messages_get_none(message):
    assert Quips().line_for(message) == ""


def test_the_same_remark_is_not_used_twice_running():
    quips = Quips()
    lines = [quips.line_for("I forgot my keys") for _ in range(20)]

    assert all(first != second for first, second in zip(lines, lines[1:]))
