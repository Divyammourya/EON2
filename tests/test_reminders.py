"""Reminders and list phrases asked for from the phone or console."""

from datetime import datetime, timedelta

import pytest

from src.modules.tools.utility import lists, reminders
from src.modules.tools.utility.reminders import ReminderStore

NOW = datetime(2026, 12, 14, 13, 0)


@pytest.mark.parametrize(
    "text, due, message",
    [
        ("in 10 minutes to stretch", NOW + timedelta(minutes=10), "stretch"),
        ("to stretch in an hour", NOW + timedelta(hours=1), "stretch"),
        ("at 6pm to call mom", NOW.replace(hour=18), "call mom"),
        ("to call mom at 6", NOW.replace(hour=18), "call mom"),
        ("tomorrow at 9am to submit", NOW.replace(day=15, hour=9), "submit"),
        ("at 09:30 to eat", NOW.replace(hour=21, minute=30), "eat"),
    ],
)
def test_times_are_understood(text, due, message):
    assert reminders.parse_due(text, NOW) == (due, message)


def test_a_reminder_without_a_time_asks_for_one(tmp_path):
    store = ReminderStore(tmp_path / "r.json")

    assert "When should I" in reminders.handle("remind me to call mom", store, NOW)
    assert store.pending(NOW) == []


def test_both_the_laptop_and_the_phone_get_it_once(tmp_path):
    store = ReminderStore(tmp_path / "r.json")
    reminders.handle("remind me in 5 minutes to stretch", store, NOW)
    later = NOW + timedelta(minutes=6)

    assert store.take_due("phone", NOW) == []
    assert store.take_due("laptop", later) == ["stretch"]
    assert store.take_due("phone", later) == ["stretch"]
    assert store.take_due("phone", later) == []


@pytest.mark.parametrize(
    "text",
    ["add milk to my list", "Can you add milk to my list?", "what's on my list"],
)
def test_my_list_is_the_to_do_list(text):
    assert lists.parse_command(text).list_name == lists.DEFAULT_TODO
