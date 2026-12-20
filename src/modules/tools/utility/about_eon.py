"""Answers questions about EON itself that have exact answers.

"How old are you" has one true answer, and it is written down in
``data/birth.json``. Left to the model it is guessed, and left to the web
it is answered about someone else.

Requires: Python 3.12+
"""

from __future__ import annotations

import re

from src.modules.identity.age import EonAge

# Whole-message matches only, so "how old is the moon" is not ours.
_ASKS = re.compile(
    r"^\W*(?:(?:and|also|so|then|well)\W+)?(?:(?:hey|ok|okay)\s+)?(?:eon\b\W*)?"
    r"(?:(?:can|could) you (?:please )?(?:tell me )?)?(?:please\s+)?(?:tell me )?"
    r"(?:"
    r"how old (?:are|r) (?:you|u)(?: (?:now|exactly))?"
    r"|what(?: i|')?s your age"
    r"|what is your age"
    r"|when (?:were|was|did) (?:you|eon) (?:made|created|built|born|born in|first (?:come|came) online|start(?:ed)?)"
    r"|when is your (?:birthday|birth ?date)"
    r"|what(?: i|')?s your (?:birthday|birth ?date)"
    r"|how long (?:have you|has eon) (?:been (?:alive|around|running|online)|existed)"
    r"|(?:teri|aapki|aapka|tumhari) (?:umar|age) (?:kya|kitni) (?:hai|hain)"
    r"|(?:tum|aap) kitne (?:saal|din) ke ho"
    r")"
    r"(?:\s+(?:please|sir|eon))*\W*$",
    re.IGNORECASE,
)


def is_command(text: str) -> bool:
    """Whether ``text`` asks about EON's own age or birth."""
    return _ASKS.match(text) is not None


def handle(text: str, age: EonAge | None) -> str | None:
    """Answers an age question from the stored birth date, or ``None``."""
    if age is None or not is_command(text):
        return None

    return age.describe()
