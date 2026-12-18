"""The head's small physical movements: nod, shake, hop, stretch, wink.

Pure arithmetic, no Qt, so the curves can be tested without a window. The
face reads ``dx``, ``dy``, ``stretch`` and ``wink`` each frame and applies
them as a transform on the head only, never the body.

Offsets are fractions of the head's size, so the same gesture looks the
same at every window size.

Requires: Python 3.12+
"""

from __future__ import annotations

import math
import random

#: Seconds each gesture lasts.
_DURATIONS = {"nod": 0.7, "shake": 0.7, "hop": 0.55, "stretch": 0.9, "wink": 0.5}


class HeadMotion:
    """Plays short gestures and reports the current head offset."""

    def __init__(self, rng: random.Random | None = None) -> None:
        self._random = rng or random.Random()
        self._left: dict[str, float] = {}
        self.wink_side = 1.0

    def trigger(self, gesture: str) -> None:
        """Starts a gesture; one already playing restarts. Unknown is ignored."""
        if gesture not in _DURATIONS:
            return

        self._left[gesture] = _DURATIONS[gesture]

        if gesture == "wink":
            self.wink_side = self._random.choice((-1.0, 1.0))

    def advance(self, dt: float) -> None:
        for gesture in list(self._left):
            self._left[gesture] -= dt

            if self._left[gesture] <= 0.0:
                del self._left[gesture]

    def _progress(self, gesture: str) -> float | None:
        left = self._left.get(gesture)

        if left is None:
            return None

        return 1.0 - left / _DURATIONS[gesture]

    @property
    def active(self) -> bool:
        return bool(self._left)

    @property
    def dx(self) -> float:
        """Sideways offset: a shake is a few quick swings that die away."""
        p = self._progress("shake")
        return 0.0 if p is None else 0.045 * math.sin(p * 6.0 * math.pi) * (1.0 - p)

    @property
    def dy(self) -> float:
        """Vertical offset: a nod dips twice, a hop rises and lands."""
        offset = 0.0
        nod = self._progress("nod")
        hop = self._progress("hop")

        if nod is not None:
            offset += 0.05 * (1.0 - math.cos(nod * 4.0 * math.pi)) / 2.0

        if hop is not None:
            offset -= 0.13 * 4.0 * hop * (1.0 - hop)

        return offset

    @property
    def stretch(self) -> float:
        """Vertical scale: 1.0 at rest, a little taller mid-stretch."""
        p = self._progress("stretch")
        return 1.0 if p is None else 1.0 + 0.07 * math.sin(p * math.pi)

    @property
    def wink(self) -> float:
        """0.0 eyes open, 1.0 one eye fully winked."""
        p = self._progress("wink")
        return 0.0 if p is None else math.sin(p * math.pi)
