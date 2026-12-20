"""Emotions, gestures, sleep and alert effects on the hologram."""

import random
from datetime import datetime
from unittest.mock import MagicMock

import pytest
from PySide6.QtGui import QGuiApplication


@pytest.fixture(scope="module", autouse=True)
def _gui():
    """Text metrics need a Qt application, even for an offscreen image."""
    yield QGuiApplication.instance() or QGuiApplication([])

from src.modules.identity import mood
from src.modules.tools.utility.timers import TimerDisplay

NOON = lambda: datetime(2026, 12, 18, 12, 0)  # noqa: E731
NIGHT = lambda: datetime(2026, 12, 18, 23, 30)  # noqa: E731


@pytest.mark.parametrize(
    "text, expression, gesture",
    [("thanks a lot", "happy", "nod"), ("you're the best", "love", ""),
     ("haha that's funny", "", "wink"), ("wow", "surprised", ""),
     ("shut up", "sad", ""), ("good night", "sleepy", "")],
)
def test_what_is_said_changes_the_face(text, expression, gesture):
    reaction = mood.reaction_to_user(text)

    assert (reaction.expression, reaction.gesture) == (expression, gesture)


@pytest.mark.parametrize("text", ["what time is it", "thanksgiving menu ideas", "set a timer"])
def test_ordinary_requests_do_not_react(text):
    assert mood.reaction_to_user(text) is None


@pytest.mark.parametrize(
    "reply, outcome",
    [("Timer set for 5 minutes, sir.", "success"), ('Added "milk" to your list.', "success"),
     ("I couldn't find it on your list.", "failure"), ("I can't read a battery here, sir.", "failure"),
     ("It is 6:46 PM, sir.", ""), ("There is a 10 percent chance of rain.", "")],
)
def test_replies_are_judged_by_what_they_report(reply, outcome):
    assert mood.outcome_of_reply(reply) == outcome


def test_gestures_start_and_end_at_rest():
    from src.ui.hologram.motion import HeadMotion

    motion = HeadMotion(random.Random(1))

    for gesture in ("nod", "shake", "hop", "stretch", "wink"):
        motion.trigger(gesture)

    assert (motion.dy, motion.dx) == (0.0, 0.0) or motion.active

    for _ in range(40):
        motion.advance(0.05)

    assert not motion.active
    assert (motion.dx, motion.dy, motion.stretch, motion.wink) == (0.0, 0.0, 1.0, 0.0)


def test_a_hop_goes_up_and_a_nod_goes_down():
    from src.ui.hologram.motion import HeadMotion

    hop, nod = HeadMotion(), HeadMotion()
    hop.trigger("hop")
    nod.trigger("nod")
    hop.advance(0.27)
    nod.advance(0.18)

    assert hop.dy < 0.0 < nod.dy


def test_an_unknown_gesture_is_ignored():
    from src.ui.hologram.motion import HeadMotion

    motion = HeadMotion()
    motion.trigger("backflip")

    assert not motion.active


def _face(now=NOON):
    pytest.importorskip("PySide6")
    from src.ui.hologram.face import HologramFace

    return HologramFace(seed=1, now=now)


def _run(face, seconds, step=0.05):
    for _ in range(int(seconds / step)):
        face.advance(step, False, 0.0)


def test_a_feeling_beats_speech_and_then_expires():
    from src.ui.hologram.face import FaceExpression

    face = _face()
    face.feel("love", 1.0)
    face.advance(0.05, True, 1.0)
    assert face._shape is not None and face._feeling_left > 0.0

    _run(face, 1.2)
    assert face._feeling_left <= 0.0
    assert face._shape.eye_style.value == "round"
    assert face.expression is FaceExpression.IDLE


def test_success_sparkles_and_nods_and_failure_shakes():
    face = _face()
    face.set_outcome("success")
    assert face._effects.sparkling and face._motion.active

    other = _face()
    other.set_outcome("failure")
    other.advance(0.2, False, 0.0)
    assert other._motion.dx != 0.0


def test_an_alert_pulses_and_hops():
    face = _face()
    face.alert("timer")
    face.advance(0.2, False, 0.0)

    assert face._effects.pulsing and face._motion.dy < 0.0


def test_the_robot_dozes_sooner_at_night_and_stretches_on_waking():
    day, night = _face(NOON), _face(NIGHT)

    assert night._drowsy_after() < day._drowsy_after()

    _run(night, night._drowsy_after() + 10)
    _run(night, 4)
    assert night._effects.sleep_visible

    night.react("tap")
    _run(night, 6)
    assert night._motion.stretch >= 1.0 and not night._was_drowsy


def test_weather_decides_the_backdrop_and_a_moon_replaces_the_sun_at_night():
    rain, sunny = _face(NOON), _face(NIGHT)
    rain.body.set_weather("14\u00b0", "moderate rain", alert=True, seconds=30)
    rain.advance(0.05, False, 0.0)
    sunny.body.set_weather("14\u00b0", "clear sky", seconds=30)
    sunny.advance(0.05, False, 0.0)

    assert rain._effects.weather == "rain"
    assert sunny._effects.weather == "moon"


def test_a_low_battery_pulses_until_plugged_in():
    face = _face()
    face.body.set_battery(9)
    face.advance(0.05, False, 0.0)
    assert face._effects.pulsing

    face.body.clear_battery()
    face.advance(0.05, False, 0.0)
    assert not face._effects.pulsing


def test_every_effect_paints_without_error():
    pytest.importorskip("PySide6")
    from PySide6.QtCore import QPointF
    from PySide6.QtGui import QImage, QPainter

    from src.ui.hologram.config import HologramConfig
    from src.ui.hologram.theme import get_palette

    face = _face(NIGHT)
    face.body.set_weather("14\u00b0", "moderate rain", alert=True, seconds=30)
    face.set_outcome("success")
    face.alert("timer")
    face.gesture("wink")
    face.gesture("stretch")
    face.feel("love", 2)
    _run(face, 0.3)

    image = QImage(300, 300, QImage.Format_ARGB32)
    painter = QPainter(image)
    face.paint(painter, QPointF(150, 150), 110, get_palette(HologramConfig().theme))
    painter.end()


def test_the_timer_remembers_whether_it_was_cancelled():
    timer = TimerDisplay()
    timer.start(60)
    assert not timer.cancelled

    timer.cancel()
    assert timer.cancelled

    timer.start(60)
    assert not timer.cancelled


def test_a_reminder_alerts_the_hologram_before_it_is_spoken():
    from src.modules.proactive.config import ProactiveServiceConfig
    from src.modules.proactive.service import ProactiveService

    service = ProactiveService(voice=MagicMock(), config=ProactiveServiceConfig())
    seen = []
    service.set_alert_listener(seen.append)
    service.remind_in("stretch", 0)
    service._speak_due_reminders(MagicMock())

    assert seen == ["reminder"]


def test_the_executor_reports_when_a_tool_is_working():
    from src.modules.actions.executor import ActionExecutor
    from src.modules.actions.models import Action, ActionType

    executor = ActionExecutor(resources=MagicMock(), automation_enabled=False)
    seen = []
    executor.set_activity_listener(seen.append)
    executor.execute(Action(type=ActionType.CHAT, target=""))

    assert seen == [True, False]


def test_phone_reaction_combines_what_was_said_and_how_it_went():
    from src.modules.identity.mood import reaction_payload

    payload = reaction_payload("thanks", "Timer set for 10 seconds.")

    assert payload["expression"] == "happy"
    assert payload["gesture"] == "nod"
    assert payload["outcome"] == "success"


def test_phone_reaction_is_empty_when_nothing_calls_for_one():
    from src.modules.identity.mood import reaction_payload

    payload = reaction_payload("what is the capital of France", "Paris.")

    assert payload["expression"] == ""
    assert payload["gesture"] == ""
    assert payload["outcome"] == ""
