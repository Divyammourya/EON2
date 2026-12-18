"""Timed reminders that survive a restart and reach the phone.

"Remind me in 10 minutes to stretch" is answered here, without the model.
Reminders are kept in a JSON file because two things deliver them: the
laptop speaks them, and the phone page asks for them. Each records which
of the two has had it.

Requires: Python 3.12+
"""

from __future__ import annotations

import json
import re
import threading
import uuid
from datetime import datetime, timedelta
from pathlib import Path

DEFAULT_PATH = Path("data") / "reminders.json"

#: Delivered to one side only, a reminder is dropped after this long.
_KEEP_FOR = timedelta(days=1)

_LOCK = threading.Lock()

_REMIND = re.compile(
    r"^\s*(?:(?:hey\s+)?eon[,\s]+)?(?:please\s+|(?:can|could|will) you\s+(?:please\s+)?)?"
    r"(?:remind me|set a reminder)\b(?P<rest>.*)$",
    re.IGNORECASE | re.DOTALL,
)
_SHOW = re.compile(
    r"^\s*(?:what(?:'s| is| are)|show|read|list)\b.{0,20}\breminders\b", re.IGNORECASE
)
_CANCEL = re.compile(
    r"^\s*(?:please\s+)?(?:cancel|clear|delete)\b.{0,20}\breminders?\b", re.IGNORECASE
)

_AMOUNT = r"(?P<amount>\d+(?:\.\d+)?|an?|half an)"
_IN = re.compile(
    rf"\b(?:in|after)\s+{_AMOUNT}\s*(?P<unit>seconds?|secs?|minutes?|mins?|hours?|hrs?)\b",
    re.IGNORECASE,
)
_AT = re.compile(
    r"\b(?:(?P<day>today|tomorrow)\s+)?at\s+(?P<hour>\d{1,2})(?:[:.](?P<minute>\d{2}))?"
    r"(?:\s*(?P<half>[ap])\.?m\b\.?)?(?:\s+(?P<after>today|tomorrow)\b)?",
    re.IGNORECASE,
)

_HELP = 'When should I remind you? Say, for example, "remind me in 10 minutes to stretch".'


def is_command(text: str) -> bool:
    """Whether ``text`` is about reminders and belongs to this module."""
    return any(pattern.match(text) for pattern in (_REMIND, _SHOW, _CANCEL))


def is_cancel(text: str) -> bool:
    return _CANCEL.match(text) is not None


def parse_due(text: str, now: datetime) -> tuple[datetime, str] | None:
    """Splits the part after "remind me" into a time and a message.

    Returns:
        ``(due, message)``, or ``None`` when no usable time was given.
    """
    match = _IN.search(text)

    if match:
        word = match.group("amount").lower()
        amount = {"a": 1.0, "an": 1.0, "half an": 0.5}.get(word) or float(word)
        unit = match.group("unit").lower()[0]
        seconds = amount * {"s": 1, "m": 60, "h": 3600}[unit]
        due = now + timedelta(seconds=seconds)
    else:
        match = _AT.search(text)

        if not match:
            return None

        hour = int(match.group("hour"))
        minute = int(match.group("minute") or 0)
        half = (match.group("half") or "").lower()
        day = (match.group("day") or match.group("after") or "").lower()

        if minute > 59 or hour > 23 or (half and not 1 <= hour <= 12):
            return None

        if half:
            hours = [hour % 12 + (12 if half == "p" else 0)]
        else:
            # "at 6" means whichever six o'clock comes first.
            hours = [hour, hour + 12] if 1 <= hour < 12 else [hour]

        base = now + timedelta(days=1) if day == "tomorrow" else now
        times = [base.replace(hour=h, minute=minute, second=0, microsecond=0) for h in hours]

        if day == "tomorrow":
            due = times[0]
        else:
            ahead = [t for t in times if t > now]
            due = ahead[0] if ahead else times[0] + timedelta(days=1)

    message = (text[: match.start()] + " " + text[match.end() :]).strip(" ,.?!")
    message = re.sub(r"^(?:to|that|about)\s+", "", message, flags=re.IGNORECASE)

    return due, re.sub(r"\s+", " ", message).strip(" ,.?!") or "your reminder"


class ReminderStore:
    """Reads and writes the reminders file. Safe to create more than once."""

    def __init__(self, path: Path | str | None = None) -> None:
        self._path = Path(path) if path is not None else DEFAULT_PATH

    def _read(self) -> list[dict]:
        try:
            data = json.loads(self._path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return []

        return data if isinstance(data, list) else []

    def _write(self, reminders: list[dict]) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        self._path.write_text(json.dumps(reminders, indent=2), encoding="utf-8")

    def add(self, message: str, due: datetime) -> str:
        """Saves a reminder and returns its id."""
        reminder_id = uuid.uuid4().hex

        with _LOCK:
            self._write(
                self._read()
                + [{"id": reminder_id, "message": message,
                    "due": due.isoformat(), "delivered": []}]
            )

        return reminder_id

    def remove(self, reminder_id: str | None) -> None:
        with _LOCK:
            self._write([r for r in self._read() if r.get("id") != reminder_id])

    def pending(self, now: datetime | None = None) -> list[tuple[datetime, str]]:
        """Reminders not yet due, soonest first."""
        now = now or datetime.now()

        with _LOCK:
            found = [(datetime.fromisoformat(r["due"]), r["message"]) for r in self._read()]

        return sorted(item for item in found if item[0] > now)

    def clear(self) -> None:
        with _LOCK:
            self._write([])

    def take_due(self, who: str, now: datetime | None = None) -> list[str]:
        """Messages now due that ``who`` ("laptop" or "phone") has not had."""
        now = now or datetime.now()

        with _LOCK:
            reminders = self._read()
            due, keep = [], []

            for reminder in reminders:
                when = datetime.fromisoformat(reminder["due"])

                if when <= now and who not in reminder["delivered"]:
                    reminder["delivered"].append(who)
                    due.append(reminder["message"])

                if len(reminder["delivered"]) < 2 and now - when < _KEEP_FOR:
                    keep.append(reminder)

            if due or len(keep) != len(reminders):
                self._write(keep)

        return due


def _clock(due: datetime, now: datetime) -> str:
    day = "" if due.date() == now.date() else f" on {due.strftime('%A')}"
    return due.strftime("%H:%M") + day


def handle(text: str, store: ReminderStore, now: datetime | None = None) -> str | None:
    """Runs a reminder command, or returns ``None`` if it is not one."""
    now = now or datetime.now()

    if _CANCEL.match(text):
        store.clear()
        return "All reminders cancelled."

    if _SHOW.match(text):
        items = store.pending(now)

        if not items:
            return "You have no reminders waiting."

        return " ".join(f"At {_clock(due, now)}: {message}." for due, message in items)

    match = _REMIND.match(text)

    if not match:
        return None

    parsed = parse_due(match.group("rest"), now)

    if parsed is None:
        return _HELP

    due, message = parsed
    store.add(message, due)

    return f"I will remind you at {_clock(due, now)}: {message}."
