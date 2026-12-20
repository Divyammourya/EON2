"""The clock EON shows on its body when asked the time.

``ClockDisplay`` holds only whether the time should be on show. The skill
that answers "what time is it" sets it, and the hologram reads it on every
frame, so the minutes stay current. No Qt here: the skill and the tests
must work on a machine without it.

Requires: Python 3.12+
"""

from __future__ import annotations

import re
import time
from collections.abc import Callable
from datetime import datetime

from src.modules.tools.utility.body_feed import BodyFeed

#: How long the time stays up after a single question.
SHOW_SECONDS = 10.0

#: How long an asked-for date stays on the panel.
DATE_SECONDS = 15.0

_LEAD = r"^\W*(?:(?:and|also|so|then|well)\W+)?(?:(?:hey|ok|okay)\s+)?(?:eon\b\W*)?(?:(?:can|could|will|would) you\s+)?(?:please\s+)?"
_TAIL = r"(?:\s+(?:please|now|right now|eon|sir))*\W*$"


def _pattern(body: str) -> re.Pattern[str]:
    return re.compile(_LEAD + "(?:" + body + ")" + _TAIL, re.IGNORECASE)


# Whole-message matches only: "what time is the meeting" is not for us.
_STOP = _pattern(
    r"(?:stop|quit) (?:showing|displaying) (?:me )?(?:the )?(?:time|clock)"
    r"|(?:hide|remove|close|turn off) (?:the )?(?:time|clock)"
    r"|(?:do not|don'?t) (?:show|display) (?:me )?(?:the )?(?:time|clock)(?: anymore| any more)?"
    r"|(?:time|clock) (?:hata do|band karo|mat dikhao)"
)
_KEEP = _pattern(
    r"(?:keep|always|continue) (?:on )?(?:showing|displaying|show|display) (?:me )?(?:the )?(?:time|clock)"
    r"|keep (?:the )?(?:time|clock) (?:on|visible|there|showing)"
    r"|time dikhate (?:raho|rehna)"
)
_SHOW = _pattern(
    r"(?:the )?(?:current )?time"
    r"|(?:show|display) (?:me )?(?:the )?(?:current )?(?:time|clock)"
    r"|(?:tell me |do you know )?what(?: i|')?s the (?:current )?time"
    r"|(?:tell me |do you know )?what time (?:is it|it is)"
    r"|tell me (?:the )?(?:current )?time"
    r"|(?:abhi )?(?:time kya (?:hua )?hai|kitne baje hai[n]?|kya time (?:hua )?hai)"
    r"|time (?:batao|dikhao)"
)


_DATE = _pattern(
    r"(?:(?:show|tell)(?: me)? )?(?:what(?: i|')?s )?(?:the |today'?s )?date(?: today| is it)?"
    r"|what date is it(?: today)?"
    r"|(?:tell me )?what day is it(?: today)?"
    r"|(?:aaj )?(?:kya )?(?:tareekh|date) (?:kya )?hai"
)


def is_command(text: str) -> bool:
    """Whether ``text`` asks for the time or changes the clock."""
    return any(p.match(text) for p in (_STOP, _KEEP, _SHOW, _DATE))


class ClockDisplay:
    """Whether the time is on show, and what it reads."""

    def __init__(self, monotonic: Callable[[], float] = time.monotonic) -> None:
        self._monotonic = monotonic
        self._until = 0.0
        self._kept = False
        #: Goes up each time the time is asked for.
        self.revision = 0

    def show(self, seconds: float = SHOW_SECONDS) -> None:
        self._until = self._monotonic() + seconds
        self.revision += 1

    def keep(self) -> None:
        self._kept = True
        # Keeping it starts as a request for it, too.
        self.show()

    def hide(self) -> None:
        self._kept = False
        self._until = 0.0

    @property
    def asked(self) -> bool:
        """Whether it was asked for just now, rather than left up."""
        return self._monotonic() < self._until

    def text(self, now: datetime | None = None) -> str:
        """The time to draw, or an empty string when the clock is off."""
        if not self._kept and self._monotonic() >= self._until:
            return ""

        return format_time(now or datetime.now())


def format_time(now: datetime) -> str:
    return now.strftime("%I:%M %p").lstrip("0")


def handle(
    text: str,
    display: ClockDisplay,
    now: datetime | None = None,
    feed: BodyFeed | None = None,
) -> str | None:
    """Runs a clock command, or returns ``None`` if it is not one."""
    if _STOP.match(text):
        display.hide()
        return "Very well, sir. The time is put away."

    if _KEEP.match(text):
        display.keep()
        return f"Keeping the time on show, sir. It is {format_time(now or datetime.now())}."

    if _SHOW.match(text):
        display.show()
        return f"It is {format_time(now or datetime.now())}, sir."

    if _DATE.match(text):
        today = now or datetime.now()

        if feed is not None:
            short = f"{today:%a} {today.day} {today:%b}"
            feed.put(lambda body: body.set_date(short, seconds=DATE_SECONDS))

        return f"Today is {today:%A}, {today.day} {today:%B %Y}, sir."

    return None
