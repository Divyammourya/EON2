"""What the hologram's body shows, and who wins."""

import pytest

from src.modules.tools.utility import power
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
    assert body.current is BodyDisplay.DATE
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

    assert reply == "The battery is at 64 percent and charging, sir."
    assert body.current is BodyDisplay.BATTERY
    assert power.handle("why does my battery drain", lambda: (64, True), feed) is None
