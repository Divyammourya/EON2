"""Timers, rain questions, and staying off the web for personal questions."""

from datetime import datetime, timedelta

import pytest

from src.modules.automation.weather import WeatherReadings, WeatherTool
from src.modules.intent.classifier import IntentClassifier
from src.modules.intent.models import IntentType
from src.modules.tools.knowledge.web_search import _about_own_state
from src.modules.tools.utility import timers
from src.modules.tools.utility.body_feed import BodyFeed
from src.modules.tools.utility.reminders import ReminderStore
from src.modules.tools.utility.skills import LocalSkills

NOW = datetime(2026, 12, 14, 19, 0)


@pytest.mark.parametrize(
    "text, seconds",
    [("set a timer for 5 minutes", 300), ("timer 10 min", 600),
     ("start a 30 second timer", 30), ("set a timer for one hour and 5 minutes", 3900),
     ("set a timer for .15 minute", 9), ("timer for 0.5 minutes", 30)],
)
def test_a_timer_counts_down_and_is_announced(tmp_path, text, seconds):
    store, display = ReminderStore(tmp_path / "r.json"), timers.TimerDisplay(lambda: 100.0)

    assert timers.handle(text, display, store, NOW).startswith("Timer set for")
    assert display.remaining() == seconds
    assert store.take_due("laptop", NOW + timedelta(seconds=seconds))[0].endswith("timer is up")


def test_cancelling_the_timer_stops_the_announcement(tmp_path):
    store, display = ReminderStore(tmp_path / "r.json"), timers.TimerDisplay()
    timers.handle("set a timer for 5 minutes", display, store, NOW)

    assert timers.handle("cancel the timer", display, store) == "Timer cancelled, sir."
    assert not display.remaining()
    assert store.take_due("laptop", NOW + timedelta(hours=1)) == []


def test_a_timer_shows_but_a_question_covers_it_for_a_while():
    pytest.importorskip("PySide6")
    from src.ui.hologram.body import BodyDisplay, HologramBody

    body = HologramBody()
    body.set_clock("7:00 PM", kept=True)
    body.set_timer(100, 300)
    assert body.current is BodyDisplay.TIMER

    body.set_weather("14\u00b0", seconds=30)
    body.set_timer(99, 300)
    assert body.current is BodyDisplay.WEATHER


def test_results_and_counts_reach_the_panel(tmp_path):
    pytest.importorskip("PySide6")
    from src.modules.tools.utility.lists import ListStore
    from src.ui.hologram.body import BodyDisplay, HologramBody

    feed, body = BodyFeed(), HologramBody()
    skills = LocalSkills(store=ListStore(tmp_path / "l.json"), body_feed=feed)

    skills.answer("18% of 4500")
    feed.apply_to(body)
    assert body.current is BodyDisplay.RESULT

    skills.answer("add milk to my shopping list")
    feed.apply_to(body)
    assert body.current is BodyDisplay.COUNT


@pytest.mark.parametrize(
    "text", ["will it rain today?", "is it raining outside", "do i need an umbrella",
             "kya barish hogi"],
)
def test_rain_questions_go_to_the_weather_tool(text):
    assert IntentClassifier().classify(text).type is IntentType.WEATHER


def test_train_is_not_rain():
    assert IntentClassifier().classify("is it a training day").type is not IntentType.WEATHER


@pytest.mark.parametrize("tomorrow", [False, True])
def test_the_chance_of_rain_is_answered(tomorrow):
    tool = WeatherTool(default_location_name="Moradabad")
    tool.current_readings = lambda text="": WeatherReadings("Moradabad", 20, 20, 50, 3, 0)
    tool._resolve_location = lambda text: (28.8, 78.8, "Moradabad")
    tool._fetch_rain_chance = lambda *_: [10, 80]

    reply = tool.execute("will it rain tomorrow" if tomorrow else "is it raining today").message

    assert reply.startswith(f"There is a {80 if tomorrow else 10} percent chance of rain")


@pytest.mark.parametrize(
    "text, skip",
    [("how much the power battery is left", True), ("what is in my downloads", True),
     ("how do i fix my wifi", False), ("who is the president of france", False),
     ("what is my favourite anime", True), ("what is my fav color?", True),
     ("do you remember my birthday", True), ("how old are you?", True),
     ("who made you", True), ("is that the battery of the laptop or of the phone?", True),
     ("who is the best anime character", False), ("what is the capital of india", False),
     ("how old is the moon", False)],
)
def test_personal_questions_stay_off_the_web(text, skip):
    assert _about_own_state(text) is skip


def test_a_timer_without_a_length_asks_how_long(tmp_path):
    reply = timers.handle("set a timer", timers.TimerDisplay(), ReminderStore(tmp_path / "r.json"))

    assert reply.startswith("For how long")
