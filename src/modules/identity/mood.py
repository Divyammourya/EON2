"""How EON's face reacts to what was said and to how things went.

Pure text rules, no Qt: the hologram is told *what* to feel and *which
gesture* to make, and decides how to draw it. Keeping the rules here means
they can be tested without a window and reused by the phone page later.

Only whole, unambiguous phrases are matched. A face that smiles at the
wrong moment is worse than one that does not react at all.

Requires: Python 3.12+
"""

from __future__ import annotations

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class Reaction:
    """What the face does in response to something said.

    Attributes:
        expression: A ``FaceExpression`` value held for ``seconds``, or
            empty for none.
        gesture: ``nod``, ``shake``, ``hop``, ``wink`` or empty.
        seconds: How long the expression is held.
    """

    expression: str = ""
    gesture: str = ""
    seconds: float = 2.5


_RULES: tuple[tuple[re.Pattern[str], Reaction], ...] = tuple(
    (re.compile(pattern, re.IGNORECASE), reaction)
    for pattern, reaction in (
        (
            r"\b(?:shut up|i hate you|you(?:'re| are) (?:stupid|useless|dumb|an idiot|terrible|the worst))\b",
            Reaction("sad", seconds=3.0),
        ),
        (
            r"\b(?:i love you|love you|good job|great job|well done|nice work"
            r"|you(?:'re| are) (?:the best|amazing|awesome|brilliant|wonderful|great|incredible))\b",
            Reaction("love", seconds=3.0),
        ),
        (
            r"\b(?:thanks|thank you|thankyou|thx|shukriya|dhanyavaad|dhanyavad)\b",
            Reaction("happy", "nod"),
        ),
        (r"\b(?:haha+|hehe+|lol|funny|joke)\b", Reaction(gesture="wink")),
        (r"\b(?:wow|no way|omg|oh my god)\b", Reaction("surprised", seconds=2.0)),
        (r"\bgood morning\b", Reaction("happy")),
        (r"\bgood night\b", Reaction("sleepy", seconds=4.0)),
    )
)

_SUCCESS = re.compile(
    r"^\W*(?:timer set|timer cancelled|added\b|removed\b|cleared\b|all reminders cancelled"
    r"|i will remind you|very well|keeping the time|done\b)",
    re.IGNORECASE,
)
_FAILURE = re.compile(
    r"^\W*(?:i couldn'?t|i can'?t|i could not|i cannot|i'?m (?:unable|sorry)|i was unable"
    r"|sorry\b|no timer is running|a timer needs|i did not|i don'?t know how)",
    re.IGNORECASE,
)


def reaction_to_user(text: str) -> Reaction | None:
    """The reaction to something the user said, or ``None``."""
    for pattern, reaction in _RULES:
        if pattern.search(text):
            return reaction

    return None


def outcome_of_reply(reply: str) -> str:
    """``"success"``, ``"failure"`` or ``""`` for how a reply reads.

    Only replies that report doing (or failing to do) something count.
    An answer such as the time or the weather is neither.
    """
    if _FAILURE.match(reply):
        return "failure"

    if _SUCCESS.match(reply):
        return "success"

    return ""


def reaction_payload(user_text: str, reply: str) -> dict[str, str | float]:
    """Everything the phone's face needs to react to one exchange.

    Args:
        user_text: What the user said or typed.
        reply: What EON answered.

    Returns:
        ``expression``, ``gesture`` and ``seconds`` from what was said,
        and ``outcome`` from how the reply reads, each empty when the
        face should not react.
    """
    reaction = reaction_to_user(user_text) or Reaction()

    return {
        "expression": reaction.expression,
        "gesture": reaction.gesture,
        "seconds": reaction.seconds,
        "outcome": outcome_of_reply(reply),
    }
