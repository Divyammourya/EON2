"""The live facts EON's room shows.

The room page is a picture of what EON knows right now: the weather
outside the window, the timer on the wall, the reminders on the board.
This module gathers those facts into one JSON-ready snapshot.

Each fact comes from a *source*, a plain callable handed in from
outside, so this module knows nothing about how weather is fetched or
where reminders are stored, and a test can supply any source it likes.
A source that fails is left out of the snapshot instead of failing the
whole room, because a wall screen going blank is better than the room
going dark.

Requires: Python 3.12+
"""

from __future__ import annotations

import logging
import threading
import time
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Any

logger = logging.getLogger("EON.Room")

#: How many entries each wall screen is given. The page decides how many
#: to show at a glance; the rest appear when a screen is opened.
REMINDER_LIMIT = 8
MEMORY_LIMIT = 8
MEMORY_NODE_LIMIT = 30
MEMORY_NODE_TEXT = 140
ACTIVITY_LIMIT = 10
LIST_ITEM_LIMIT = 12


class CachedWeather:
    """Keeps the latest weather and refreshes it without making anyone wait.

    The room asks every few seconds, but the weather changes every few
    minutes and each fetch is a network call. This hands back whatever it
    last knew and, once that is old, refreshes it on a background thread.

    Args:
        fetch: Returns the current readings, or ``None``.
        max_age_seconds: How old the readings may get before a refresh.
        clock: Injectable for tests.
    """

    def __init__(
        self,
        fetch: Callable[[], Any],
        max_age_seconds: float = 600.0,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._fetch = fetch
        self._max_age = max_age_seconds
        self._clock = clock
        self._readings: Any = None
        self._taken_at: float | None = None
        self._refreshing = False
        self._lock = threading.Lock()

    def update(self, readings: Any) -> None:
        """Records readings someone else already fetched."""
        with self._lock:
            self._readings = readings
            self._taken_at = self._clock()

    def get(self) -> Any:
        """The latest readings, starting a refresh when they are stale."""
        with self._lock:
            stale = self._taken_at is None or self._clock() - self._taken_at > self._max_age
            start = stale and not self._refreshing

            if start:
                self._refreshing = True

            readings = self._readings

        if start:
            threading.Thread(target=self._refresh, name="room-weather", daemon=True).start()

        return readings

    def _refresh(self) -> None:
        try:
            readings = self._fetch()
        except Exception as error:  # noqa: BLE001 - any failure leaves the old readings
            logger.debug("Weather refresh failed: %s", error)
            readings = None
        finally:
            with self._lock:
                self._refreshing = False
                # A failed try is not retried for a minute, so an offline
                # laptop does not hammer the network every three seconds.
                if readings is None:
                    self._taken_at = self._clock() - self._max_age + 60.0

        if readings is not None:
            self.update(readings)


@dataclass
class RoomSources:
    """Where each fact on the walls comes from. Any may be left ``None``.

    Attributes:
        weather: The latest weather readings, or ``None``.
        timer: ``(remaining_seconds, total_seconds, cancelled)``.
        reminders: Called with a limit; returns ``(due, message)`` pairs.
        lists: All named lists, ``{name: [items]}``.
        battery: ``(percent, charging)``, or ``None`` without a battery.
        system: ``{"cpu": percent, "ram": percent}``.
        memories: Called with a limit; the newest things EON remembers.
        memory_nodes: Called with a limit; the newest memories with their
            kind, importance and time, for the Sanctuary's floating nodes.
        activity: Called with a limit; the latest actions, oldest first.
        music: The last song started, as ``(title, started_at)``.
        coding: Whether coding mode is on.
    """

    weather: Callable[[], Any] | None = None
    timer: Callable[[], tuple[float, float, bool]] | None = None
    reminders: Callable[[int], list[tuple[datetime, str]]] | None = None
    lists: Callable[[], dict[str, list[str]]] | None = None
    battery: Callable[[], tuple[int, bool] | None] | None = None
    system: Callable[[], dict[str, int | None]] | None = None
    memories: Callable[[int], list[str]] | None = None
    memory_nodes: Callable[[int], list[Any]] | None = None
    activity: Callable[[int], list[Any]] | None = None
    music: Callable[[], tuple[str, datetime] | None] | None = None
    coding: Callable[[], bool] | None = None


def _weather(readings: Any) -> dict | None:
    if readings is None:
        return None

    return {
        "place": readings.location_name,
        "temperature": round(readings.temperature_c),
        "feels_like": round(readings.feels_like_c),
        "humidity": readings.humidity_percent,
        "wind": readings.wind_kph,
        "code": readings.weather_code,
        "description": readings.description,
        "wet": bool(readings.is_wet),
        "air_quality": readings.air_quality_index,
        "air_quality_text": readings.air_quality_description,
    }


class RoomState:
    """Builds the snapshot the room page polls.

    Args:
        sources: Where each fact comes from.
        now: Injectable clock, for tests.
    """

    def __init__(
        self,
        sources: RoomSources,
        now: Callable[[], datetime] = datetime.now,
    ) -> None:
        self._sources = sources
        self._now = now

    @property
    def sources(self) -> RoomSources:
        """The sources, so a late-built one (coding mode) can be added."""
        return self._sources

    def snapshot(self) -> dict:
        """Everything the room shows, as plain JSON-ready data."""
        moment = self._now()
        sources = self._sources

        return {
            "now": moment.isoformat(timespec="seconds"),
            "weather": self._safe(lambda: _weather(sources.weather()) if sources.weather else None),
            "timer": self._safe(self._timer),
            "reminders": self._safe(lambda: self._reminders(moment), []),
            "lists": self._safe(self._lists, {}),
            "battery": self._safe(self._battery),
            "system": self._safe(lambda: sources.system() if sources.system else None),
            "memories": self._safe(lambda: self._memories(), []),
            "memory_nodes": self._safe(self._memory_nodes, []),
            "activity": self._safe(self._activity, []),
            "music": self._safe(self._music),
            "coding": bool(self._safe(lambda: sources.coding() if sources.coding else False, False)),
        }

    # ---- one fact at a time ------------------------------------------

    @staticmethod
    def _safe(read: Callable[[], Any], default: Any = None) -> Any:
        try:
            return read()
        except Exception as error:  # noqa: BLE001 - one broken screen must not darken the room
            logger.debug("Room source failed: %s", error)
            return default

    def _timer(self) -> dict | None:
        if self._sources.timer is None:
            return None

        remaining, total, cancelled = self._sources.timer()

        if total <= 0:
            return None

        return {
            "remaining": round(remaining, 1),
            "total": round(total, 1),
            "cancelled": bool(cancelled),
        }

    def _reminders(self, moment: datetime) -> list[dict]:
        if self._sources.reminders is None:
            return []

        return [
            {
                "due": due.isoformat(timespec="seconds"),
                "message": message,
                "minutes": max(0, int((due - moment).total_seconds() // 60)),
            }
            for due, message in self._sources.reminders(REMINDER_LIMIT)
        ]

    def _lists(self) -> dict[str, list[str]]:
        if self._sources.lists is None:
            return {}

        return {
            name: items[:LIST_ITEM_LIMIT]
            for name, items in self._sources.lists().items()
            if items
        }

    def _battery(self) -> dict | None:
        if self._sources.battery is None:
            return None

        reading = self._sources.battery()

        if reading is None:
            return None

        percent, charging = reading
        return {"percent": int(percent), "charging": bool(charging)}

    def _memories(self) -> list[str]:
        if self._sources.memories is None:
            return []

        return [str(text) for text in self._sources.memories(MEMORY_LIMIT)]

    def _memory_nodes(self) -> list[dict]:
        if self._sources.memory_nodes is None:
            return []

        return [
            {
                "id": str(entry.id),
                "text": " ".join(str(entry.content).split())[:MEMORY_NODE_TEXT],
                "kind": entry.memory_type.value,
                "importance": entry.importance.value,
                "when": entry.created_at.isoformat(timespec="seconds"),
            }
            for entry in self._sources.memory_nodes(MEMORY_NODE_LIMIT)
        ]

    def _activity(self) -> list[dict]:
        if self._sources.activity is None:
            return []

        entries = self._sources.activity(ACTIVITY_LIMIT)

        return [
            {
                "when": entry.when,
                "kind": entry.kind,
                "summary": entry.summary,
                "success": entry.success,
            }
            for entry in reversed(entries)
        ]

    def _music(self) -> dict | None:
        if self._sources.music is None:
            return None

        played = self._sources.music()

        if played is None:
            return None

        title, started = played
        return {"title": title, "started": started.isoformat(timespec="seconds")}
