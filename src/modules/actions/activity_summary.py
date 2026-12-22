"""Turns one exchange into the short line the activity log keeps.

The log answers "what did EON do", never "what did it see", so the line
names the kind of thing that happened ("Checked the weather") and never
repeats what was said.

Requires: Python 3.12+
"""

from __future__ import annotations

import re

from src.modules.identity.mood import outcome_of_reply

# Checked in order; the first match names the exchange.
_KINDS: tuple[tuple[str, str, re.Pattern[str]], ...] = (
    ("timer", "Handled a timer", re.compile(r"\btimer\b", re.I)),
    ("reminder", "Handled a reminder", re.compile(r"\bremind", re.I)),
    ("weather", "Checked the weather", re.compile(r"\b(?:weather|rain|temperature|forecast|umbrella)\b", re.I)),
    ("list", "Worked with a list", re.compile(r"\b(?:list|shopping|to-?do)\b", re.I)),
    ("music", "Played music", re.compile(r"\b(?:play|song|music)\b", re.I)),
    ("battery", "Checked the battery", re.compile(r"\bbattery\b", re.I)),
    ("clock", "Told the time", re.compile(r"\b(?:time|date|day is it)\b", re.I)),
    ("calendar", "Looked at the calendar", re.compile(r"\b(?:calendar|schedule|meeting|event)\b", re.I)),
    ("email", "Handled email", re.compile(r"\b(?:email|mail|inbox)\b", re.I)),
    ("file", "Worked with files", re.compile(r"\b(?:file|folder|download|document)s?\b", re.I)),
    ("app", "Opened an app", re.compile(r"^\W*(?:open|launch|start|close)\b", re.I)),
)


def summarise(user_text: str, reply: str) -> tuple[str, str, bool]:
    """Names an exchange.

    Args:
        user_text: What the user asked.
        reply: What EON answered.

    Returns:
        ``(kind, summary, success)``. A reply that reads as a failure is
        recorded as one, which is the case worth finding later.
    """
    success = outcome_of_reply(reply) != "failure"

    for kind, summary, pattern in _KINDS:
        if pattern.search(user_text):
            return kind, summary, success

    return "chat", "Answered a question", success
