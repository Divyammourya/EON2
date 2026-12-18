"""Countdown timers, shown on the hologram and announced when done.

A timer is saved as a reminder, so the laptop speaks it and the phone gets
it without a second delivery path. ``TimerDisplay`` holds what the hologram
needs for the countdown.

Requires: Python 3.12+
"""

from __future__ import annotations

import re
import time
from collections.abc import Callable
from datetime import datetime, timedelta

from src.modules.tools.utility.reminders import ReminderStore

_WORDS = {
    "a": 1, "an": 1, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10, "fifteen": 15,
    "twenty": 20, "thirty": 30, "half an": 0.5,
}
_AMOUNT = r"(?:\d*\.\d+|\d+|half an|" + "|".join(w for w in _WORDS if w != "half an") + r")"
_UNIT = r"(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)"
_SPAN = _AMOUNT + r"[\s-]*" + _UNIT
_SPANS = _SPAN + r"(?:\s*(?:and\s+)?" + _SPAN + r")*"
_PART = re.compile(r"(?<![\w.])(" + _AMOUNT + r")[\s-]*(" + _UNIT + r")\b", re.IGNORECASE)

_LEAD = r"^\W*(?:eon\b\W*)?(?:(?:can|could|will) you\s+)?(?:please\s+)?"
_TAIL = r"(?:\s+(?:please|now|sir|eon))*\W*$"


def _pattern(body: str) -> re.Pattern[str]:
    return re.compile(_LEAD + "(?:" + body + ")" + _TAIL, re.IGNORECASE)


_START = _pattern(
    r"(?:(?:set|start|put)(?: me)? )?(?:(?:a|an|the) )?"
    r"(?:timer (?:for |of )?" + _SPANS + r"|" + _SPANS + r" timer)"
)
_STOP = _pattern(r"(?:cancel|stop|clear|delete|remove) (?:the |my )?timer")
_NO_LENGTH = _pattern(r"(?:set|start|put)(?: me)?(?: (?:a|an|the))? timer")
_LEFT = _pattern(
    r"how (?:much time|long)(?: is)? (?:left|remaining)(?: on (?:the |my )?timer)?"
)


class TimerDisplay:
    """The one running timer, as the hologram sees it."""

    def __init__(self, monotonic: Callable[[], float] = time.monotonic) -> None:
        self._monotonic = monotonic
        self._ends = 0.0
        self.total = 0.0
        #: The saved reminder that will announce it.
        self.reminder_id: str | None = None
        #: True when it was cancelled, so running out is not mistaken for ringing.
        self.cancelled = False

    def start(self, seconds: float, reminder_id: str | None = None) -> None:
        self.total = seconds
        self._ends = self._monotonic() + seconds
        self.reminder_id = reminder_id
        self.cancelled = False

    def cancel(self) -> None:
        self._ends = 0.0
        self.reminder_id = None
        self.cancelled = True

    def remaining(self) -> float:
        """Seconds left, or zero when nothing is running."""
        return max(0.0, self._ends - self._monotonic())


def is_command(text: str) -> bool:
    return any(p.match(text) for p in (_START, _STOP, _LEFT, _NO_LENGTH))


def _seconds(text: str) -> float:
    total = 0.0

    for amount, unit in _PART.findall(text):
        value = _WORDS.get(amount.lower()) or float(amount)
        total += value * {"s": 1, "m": 60, "h": 3600}[unit[0].lower()]

    return total


def describe(seconds: float) -> str:
    whole = int(round(seconds))
    hours, rest = divmod(whole, 3600)
    minutes, secs = divmod(rest, 60)
    parts = [
        f"{n} {name}{'' if n == 1 else 's'}"
        for n, name in ((hours, "hour"), (minutes, "minute"), (secs, "second"))
        if n
    ]
    return " ".join(parts) or "0 seconds"


def handle(
    text: str,
    display: TimerDisplay,
    store: ReminderStore,
    now: datetime | None = None,
) -> str | None:
    """Runs a timer command, or returns ``None`` if it is not one."""
    if _STOP.match(text):
        if not display.remaining():
            return "No timer is running, sir."

        store.remove(display.reminder_id)
        display.cancel()
        return "Timer cancelled, sir."

    if _LEFT.match(text):
        left = display.remaining()
        return f"{describe(left)} left, sir." if left else "No timer is running, sir."

    if _NO_LENGTH.match(text):
        return "For how long, sir? Say, for example, set a timer for 5 minutes."

    if not _START.match(text):
        return None

    seconds = _seconds(text)

    if seconds <= 0:
        return "A timer needs some time on it, sir."

    # One timer at a time: a new one replaces the old.
    if display.remaining():
        store.remove(display.reminder_id)

    due = (now or datetime.now()) + timedelta(seconds=seconds)
    reminder_id = store.add(f"your {describe(seconds)} timer is up", due)
    display.start(seconds, reminder_id)

    return f"Timer set for {describe(seconds)}, sir."
