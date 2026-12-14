"""Asking for the time and keeping it on the hologram."""

from datetime import datetime

import pytest

from src.modules.tools.utility import clock
from src.modules.tools.utility.clock import ClockDisplay

NOW = datetime(2026, 12, 14, 14, 54)


@pytest.mark.parametrize(
    "text",
    ["time", "show time", "Tell me what time is it.", "EON, what's the time?",
     "can you show me the time please", "abhi kitne baje hai"],
)
def test_a_question_shows_the_time_for_a_while(text):
    seconds = [0.0]
    display = ClockDisplay(monotonic=lambda: seconds[0])

    assert clock.handle(text, display, NOW) == "It is 2:54 PM, sir."
    assert display.text(NOW) == "2:54 PM"
    seconds[0] = clock.SHOW_SECONDS
    assert display.text(NOW) == ""


@pytest.mark.parametrize("stop", ["stop showing time", "don't show the time", "hide the clock"])
def test_keep_showing_lasts_until_told_to_stop(stop):
    seconds = [0.0]
    display = ClockDisplay(monotonic=lambda: seconds[0])
    clock.handle("keep showing time", display, NOW)
    seconds[0] = 10_000.0

    assert display.text(NOW) == "2:54 PM"
    assert clock.handle(stop, display, NOW)
    assert display.text(NOW) == ""


@pytest.mark.parametrize(
    "text",
    ["what time is the meeting", "I had a great time", "remind me at time of lunch"],
)
def test_other_uses_of_time_are_left_alone(text):
    assert clock.handle(text, ClockDisplay(), NOW) is None
