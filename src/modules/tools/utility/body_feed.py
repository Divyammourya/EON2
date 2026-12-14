"""Carries updates for the hologram's body panel between threads.

The weather tool and the battery skill run on EON's own threads; the panel
belongs to Qt's. Producers ``put`` a change here and the overlay applies it
on its next frame. No Qt, so producers and tests do not need it.

Requires: Python 3.12+
"""

from __future__ import annotations

import queue
from collections.abc import Callable
from typing import Any

#: A change to apply to the body panel.
Update = Callable[[Any], None]


class BodyFeed:
    """A thread-safe queue of body panel updates."""

    def __init__(self) -> None:
        self._updates: queue.SimpleQueue[Update] = queue.SimpleQueue()

    def put(self, update: Update) -> None:
        self._updates.put(update)

    def apply_to(self, body: Any) -> None:
        """Applies everything waiting. Call from the thread owning ``body``."""
        while not self._updates.empty():
            self._updates.get()(body)
