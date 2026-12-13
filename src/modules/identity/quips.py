"""Hand-written dry remarks, added in front of the model's answer.

qwen2.5:3b gives sound advice but does not manage the butler's wit: asked
about a Friday deployment it simply advised against it. So the remark is
written here and chosen in code, and the model supplies only the answer.

Every line must hold for any message in its group. None may claim that
EON did something or knows something.
"""

from __future__ import annotations

import random
import re

from src.modules.identity.persona import permits_wit

#: (pattern, lines), checked in order. The last group matches anything, so
#: a message that permits wit always finds a line.
_GROUPS: tuple[tuple[re.Pattern[str], tuple[str, ...]], ...] = tuple(
    (re.compile(pattern, re.IGNORECASE), lines)
    for pattern, lines in (
        (
            r"\bfriday\b",
            (
                "Friday, sir. One does admire a person with no plans for the weekend.",
                "A Friday, sir. The weekend had been looking far too restful.",
            ),
        ),
        (
            r"\bwithout\b|\bskip(ping)?\b",
            (
                "Dispensing with precautions, sir. It does save time, at first.",
                "A streamlined approach, sir. The consequences will be equally prompt.",
            ),
        ),
        (
            r"\brewrite\b|\bfrom scratch\b",
            (
                "Starting afresh, sir. The old mistakes will be missed; the new ones are keen to meet you.",
                "An admirable ambition, sir. It has a way of growing on closer inspection.",
            ),
        ),
        (
            r"\ball[- ]nighter\b|\bin (one|a single|a) (night|day|weekend|hour)\b",
            (
                "A generous schedule, sir, provided nothing whatsoever goes wrong.",
                "That is certainly a timetable, sir.",
            ),
        ),
        (
            r"\boops\b|\bi (accidentally |just )?(deleted|forgot|overwrote|formatted)\b|\bwrong\b|\bgalti se\b",
            (
                "That appears to have gone slightly awry, sir.",
                "A minor inconvenience, sir, of the memorable kind.",
                "Unfortunate, sir, though not without precedent.",
            ),
        ),
        (
            r"\bdoomed\b|\bend of the world\b|\bmeaning of life\b|\bwhy me\b",
            (
                "I suspect civilisation will survive the afternoon, sir.",
                "A weighty question, sir. I had rather hoped to be asked about the weather.",
            ),
        ),
        (
            r"\b(joke|roast|bored|useless|boring|slow|miss me|lol|haha)\b",
            (
                "I shall endeavour to contain my excitement, sir.",
                "Your high opinion is noted, sir.",
            ),
        ),
        (
            r"",
            (
                "A question seldom asked when the answer is comfortable, sir.",
                "One senses you already have a view, sir.",
            ),
        ),
    )
)


class Quips:
    """Chooses a dry remark for a message, avoiding immediate repeats."""

    def __init__(self) -> None:
        self._last = ""

    def line_for(self, message: str) -> str:
        """Returns a remark for ``message``.

        Args:
            message: The user's latest message.

        Returns:
            One line, or an empty string when the message does not call
            for wit.
        """
        if not permits_wit(message):
            return ""

        lines = next(
            lines for pattern, lines in _GROUPS if pattern.search(message)
        )
        self._last = random.choice(
            [line for line in lines if line != self._last]
        )
        return self._last
