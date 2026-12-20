"""What the hologram's body shows, and who wins."""

from datetime import datetime
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from src.modules.actions.models import ActionType
from src.modules.conversation.manager import ConversationManager
from src.modules.tools.utility import clock, power
from src.modules.tools.utility.body_feed import BodyFeed

pytest.importorskip("PySide6")

from src.ui.hologram.body import Activity, BodyDisplay, HologramBody  # noqa: E402


def run(body, seconds):
    for _ in range(int(seconds * 10) + 1):
        body.advance(0.1)


def test_listening_covers_an_answer_but_speaking_does_not():
    body = HologramBody()
    body.set_weather("24\u00b0", "clear", seconds=30)

    body.set_activity(Activity.LISTENING)
    assert body.current is BodyDisplay.ACTIVITY
    body.set_activity(Activity.SPEAKING)
    assert body.current is BodyDisplay.WEATHER


def test_the_newest_answer_wins_and_expires():
    body = HologramBody()
    body.set_clock("2:54 PM")
    body.set_weather("24\u00b0", seconds=1)
    body.set_clock("2:54 PM")  # redrawn each frame: not a new request

    assert body.current is BodyDisplay.WEATHER
    run(body, 1)
    assert body.current is BodyDisplay.CLOCK
    body.set_clock("")
    assert body.current is BodyDisplay.EMPTY


def test_low_battery_warning_gives_way_to_answers():
    body = HologramBody()
    body.set_battery(10)
    assert body.current is BodyDisplay.BATTERY

    body.set_weather("24\u00b0")
    assert body.current is BodyDisplay.WEATHER


def test_asking_for_the_battery_answers_and_shows_it():
    feed, body = BodyFeed(), HologramBody()

    reply = power.handle("how much battery do i have?", lambda: (64, True), feed)
    feed.apply_to(body)

    assert reply == "The laptop battery is at 64 percent and plugged in, sir."
    assert body.current is BodyDisplay.BATTERY
    assert power.handle("why does my battery drain", lambda: (64, True), feed) is None


@pytest.mark.parametrize(
    "text",
    ["battery", "how much the power battery is left", "how much battery is left",
     "what's my laptop battery percentage?", "tell me how much charge is left",
     "battery kitni hai"],
)
def test_ways_of_asking_for_the_battery(text):
    assert power.is_command(text)


@pytest.mark.parametrize(
    "text",
    ["why does my battery drain", "how much is a new battery", "how to save battery",
     "how much does a car battery cost"],
)
def test_other_battery_questions_are_left_alone(text):
    assert not power.is_command(text)


def test_the_date_is_said_and_shown_beside_the_clock():
    feed, body = BodyFeed(), HologramBody()

    reply = clock.handle("date", clock.ClockDisplay(), datetime(2026, 12, 14, 18, 0), feed)
    feed.apply_to(body)
    body.set_clock("")  # every frame with the clock off must not remove the date

    assert reply == "Today is Monday, 14 December 2026, sir."
    assert body.current is BodyDisplay.DATE


def test_a_learned_phrase_does_not_shadow_the_date():
    memory = MagicMock()
    memory.get_learned_phrase.return_value = ("weather", "what is the date today?")
    manager = SimpleNamespace(memory=memory)

    action = ConversationManager._detect_action(manager, "date")

    assert action.type is ActionType.CHAT
