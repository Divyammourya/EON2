"""Local skills: the things EON answers itself, without the model.

Some questions have exactly one right answer — arithmetic, unit
conversions, "what's on my shopping list". A 3B model asked any of those
will produce something confident and wrong, and there is no reason to
involve it at all.

``LocalSkills.answer`` gives those a chance to answer first. Anything it
doesn't recognise returns ``None`` and the turn carries on to the model
exactly as before, so this can only ever add correct answers — it can't
take away the model's ability to answer everything else.

Requires: Python 3.12+
"""

from __future__ import annotations

from datetime import datetime

from src.modules.identity.age import EonAge
from src.modules.tools.utility import (
    about_eon,
    calculator,
    clock,
    lists,
    power,
    reminders,
    timers,
    units,
)
from src.modules.tools.utility.body_feed import BodyFeed
from src.modules.tools.utility.clock import ClockDisplay
from src.modules.tools.utility.lists import ListStore
from src.modules.tools.utility.reminders import ReminderStore
from src.modules.tools.utility.timers import TimerDisplay

#: How long a result or a count stays on the panel.
_SHOW_SECONDS = 15.0


class LocalSkills:
    """Deterministic answers for the questions a model gets wrong."""

    def __init__(
        self,
        store: ListStore | None = None,
        enabled: bool = True,
        reminder_store: ReminderStore | None = None,
        clock_display: ClockDisplay | None = None,
        battery_reader: power.BatteryReader | None = None,
        body_feed: BodyFeed | None = None,
        timer_display: TimerDisplay | None = None,
        eon_age: EonAge | None = None,
    ) -> None:
        self._store = store if store is not None else ListStore()
        self._enabled = enabled
        self._reminders = reminder_store or ReminderStore()
        self._clock = clock_display or ClockDisplay()
        self._battery_reader = battery_reader
        self._body_feed = body_feed
        self._timer = timer_display or TimerDisplay()
        self._age = eon_age

    @property
    def enabled(self) -> bool:
        """Whether local skills are switched on."""
        return self._enabled

    # ---- read-only views, for the room's wall screens ------------------

    def upcoming_reminders(self, limit: int = 8) -> list[tuple[datetime, str]]:
        """The next reminders, soonest first."""
        return self._reminders.pending()[:limit]

    def all_lists(self) -> dict[str, list[str]]:
        """Every list and what is on it."""
        return self._store.all()

    def timer_status(self) -> tuple[float, float, bool]:
        """``(seconds left, seconds in total, cancelled)`` for the timer."""
        return self._timer.remaining(), self._timer.total, self._timer.cancelled

    def answer(self, text: str) -> str | None:
        """Returns a direct answer for ``text``, or None.

        Order matters: list commands run first because they can contain
        arithmetic-looking text — "add 2 kg of rice to my shopping list"
        is a list command, not a calculation.
        """
        if not self._enabled or not text.strip():
            return None

        reply = clock.handle(text, self._clock, feed=self._body_feed)

        if reply is not None:
            return reply

        reply = power.handle(text, self._battery_reader, self._body_feed)

        if reply is not None:
            return reply

        reply = about_eon.handle(text, self._age)

        if reply is not None:
            return reply

        reply = timers.handle(text, self._timer, self._reminders)

        if reply is not None:
            return reply

        # Before lists: "remind me to add milk to my list" is a reminder.
        reply = reminders.handle(text, self._reminders)

        if reply is not None:
            # "Cancel all reminders" takes the timer with it.
            if reminders.is_cancel(text):
                self._timer.cancel()

            return reply

        reply = lists.handle(text, self._store)

        if reply is not None:
            self._show_count(lists.parse_command(text).list_name)
            return reply

        for skill in (calculator.answer, units.answer):
            reply = skill(text)

            if reply is not None:
                self._show_result(reply)
                return reply

        return None

    def _show_count(self, list_name: str) -> None:
        if self._body_feed is None:
            return

        count = len(self._store.items(list_name))
        noun = "task" if list_name.replace("-", "").startswith("todo") else "item"
        label = noun if count == 1 else noun + "s"
        self._body_feed.put(
            lambda body: body.set_count(str(count), label, seconds=_SHOW_SECONDS)
        )

    def _show_result(self, reply: str) -> None:
        """Puts just the answer on the panel: "= 450", "3.1 miles"."""
        if self._body_feed is None:
            return

        if " = " in reply:
            short = "= " + reply.rsplit(" = ", 1)[1]
        else:
            short = reply.rstrip(".").rsplit(" is ", 1)[-1]

        if len(short) <= 16:
            self._body_feed.put(
                lambda body: body.set_result(short, seconds=_SHOW_SECONDS)
            )
