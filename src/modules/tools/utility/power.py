"""Answers "how much battery" and shows the level on the hologram.

Requires: Python 3.12+
"""

from __future__ import annotations

import re
from collections.abc import Callable

from src.modules.tools.utility.body_feed import BodyFeed

#: Returns ``(percent, charging)``, or ``None`` without a battery.
BatteryReader = Callable[[], "tuple[int, bool] | None"]

#: How long an asked-for level stays on the panel.
SHOW_SECONDS = 15.0

# Whole-message matches only: "why does my battery drain" is for the model.
_MINE = r"(?:(?:the|my|this|current|power|laptop(?:'?s)?|system(?:'?s)?|pc) )*"
_WHERE = r"(?:my|the|this) (?:laptop|pc|system)"
_ASKS = re.compile(
    r"^\W*(?:eon\b\W*)?(?:(?:can|could) you\s+)?(?:please\s+)?"
    r"(?:(?:show|check|tell)(?: me)? )?"
    r"(?:what(?: i|')?s |how much (?:is )?|how many percent(?: of)? )?"
    r"(?:" + _MINE + r"battery(?: (?:level|status|percentage|percent|power|backup|charge))?"
    r"|(?<=how much )charge)"
    r"(?: (?:is|left|remaining|there|kitni|hai|bachi|do i have"
    r"|does " + _WHERE + r" have|(?:in|on) " + _WHERE + r"))*"
    r"(?:\s+(?:please|now|sir|eon))*\W*$",
    re.IGNORECASE,
)


def is_command(text: str) -> bool:
    return _ASKS.match(text) is not None


def handle(text: str, reader: BatteryReader | None, feed: BodyFeed | None) -> str | None:
    """Answers a battery question, or returns ``None`` if it is not one."""
    if not is_command(text):
        return None

    reading = reader() if reader else None

    if reading is None:
        return "I can't read a battery on this machine, sir."

    percent, charging = reading

    if feed is not None:
        feed.put(
            lambda body: body.set_battery(percent, charging=charging, seconds=SHOW_SECONDS)
        )

    state = " and plugged in" if charging else ""
    return f"The laptop battery is at {percent} percent{state}, sir."
