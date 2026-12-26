"""EON's room: the live facts on its walls and the server that serves them."""

from __future__ import annotations

import json
import threading
import time
from datetime import datetime, timedelta
from types import SimpleNamespace
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import pytest

from src.api import server as phone
from src.api.room_state import CachedWeather, RoomSources, RoomState
from src.modules.actions.activity_summary import summarise
from src.modules.memory.config import MemoryConfig
from src.modules.memory.models import MemoryEntry, MemoryImportance, MemoryType
from src.modules.memory.stores.sqlite import SQLiteMemoryStore
from src.modules.tools.media.music import MusicTool
from src.modules.tools.utility.lists import ListStore
from src.modules.tools.utility.reminders import ReminderStore
from src.modules.tools.utility.skills import LocalSkills
from src.modules.tools.utility.system_stats import SystemStats

NOW = datetime(2026, 12, 22, 14, 0, 0)


def _readings(**changes):
    values = dict(
        location_name="Jhunaiya", temperature_c=18.6, feels_like_c=16.4, humidity_percent=60.0,
        wind_kph=8.0, weather_code=61, description="light rain", is_wet=True,
        air_quality_index=120.0, air_quality_description="unhealthy for sensitive groups",
    )
    values.update(changes)
    return SimpleNamespace(**values)


def _state(**sources) -> dict:
    return RoomState(RoomSources(**sources), now=lambda: NOW).snapshot()


# ---- the snapshot ----------------------------------------------------------

def test_weather_is_reported_in_plain_numbers():
    weather = _state(weather=lambda: _readings())["weather"]

    assert weather["place"] == "Jhunaiya"
    assert weather["temperature"] == 19
    assert weather["feels_like"] == 16
    assert weather["wet"] is True
    assert weather["description"] == "light rain"


def test_a_room_with_no_sources_is_simply_empty():
    snapshot = _state()

    assert snapshot["weather"] is None
    assert snapshot["timer"] is None
    assert snapshot["reminders"] == []
    assert snapshot["lists"] == {}
    assert snapshot["coding"] is False


def test_a_timer_that_was_never_set_is_not_shown():
    assert _state(timer=lambda: (0.0, 0.0, False))["timer"] is None


def test_a_running_timer_reports_what_is_left():
    timer = _state(timer=lambda: (125.5, 300.0, False))["timer"]

    assert timer == {"remaining": 125.5, "total": 300.0, "cancelled": False}


def test_reminders_say_how_many_minutes_away_they_are():
    due = NOW + timedelta(minutes=8, seconds=30)

    reminders = _state(reminders=lambda limit: [(due, "Stretch")])["reminders"]

    assert reminders[0]["message"] == "Stretch"
    assert reminders[0]["minutes"] == 8


def test_empty_lists_are_left_off_the_wall():
    lists = _state(lists=lambda: {"todo": ["a", "b"], "shopping": []})["lists"]

    assert lists == {"todo": ["a", "b"]}


def test_activity_shows_newest_first():
    entries = [
        SimpleNamespace(when="2026-12-22T13:00:00", kind="chat", summary="old", success=True),
        SimpleNamespace(when="2026-12-22T13:50:00", kind="timer", summary="new", success=False),
    ]

    activity = _state(activity=lambda limit: entries)["activity"]

    assert [a["summary"] for a in activity] == ["new", "old"]
    assert activity[0]["success"] is False


def test_battery_none_means_no_battery():
    assert _state(battery=lambda: None)["battery"] is None
    assert _state(battery=lambda: (64, True))["battery"] == {"percent": 64, "charging": True}


def test_one_broken_source_does_not_darken_the_room():
    def broken():
        raise RuntimeError("no network")

    snapshot = _state(weather=broken, system=lambda: {"cpu": 10, "ram": 20}, coding=lambda: True)

    assert snapshot["weather"] is None
    assert snapshot["system"] == {"cpu": 10, "ram": 20}
    assert snapshot["coding"] is True


def test_music_reports_title_and_start_time():
    music = _state(music=lambda: ("Kesariya", NOW))["music"]

    assert music == {"title": "Kesariya", "started": "2026-12-22T14:00:00"}


# ---- cached weather --------------------------------------------------------

def _wait(condition, seconds=2.0):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        if condition():
            return True
        time.sleep(0.01)
    return False


def test_weather_is_fetched_in_the_background_and_then_kept():
    calls = []
    cache = CachedWeather(lambda: calls.append(1) or "sunny", max_age_seconds=600)

    assert cache.get() is None  # the first look never waits for the network
    assert _wait(lambda: cache.get() == "sunny")

    cache.get()
    cache.get()
    assert len(calls) == 1


def test_readings_someone_else_fetched_are_used_as_they_are():
    cache = CachedWeather(lambda: pytest.fail("should not fetch"), max_age_seconds=600)
    cache.update("cloudy")

    assert cache.get() == "cloudy"


def test_stale_weather_is_refreshed_but_still_returned():
    now = [0.0]
    cache = CachedWeather(lambda: "new", max_age_seconds=10, clock=lambda: now[0])
    cache.update("old")
    now[0] = 30.0

    assert cache.get() == "old"
    assert _wait(lambda: cache.get() == "new")


def test_a_failed_fetch_keeps_the_old_weather_and_waits_before_retrying():
    now = [0.0]
    calls = []

    def fetch():
        calls.append(1)
        raise OSError("offline")

    cache = CachedWeather(fetch, max_age_seconds=600, clock=lambda: now[0])
    cache.update("old")
    now[0] = 601.0
    cache.get()
    assert _wait(lambda: len(calls) == 1)
    time.sleep(0.05)

    assert cache.get() == "old"
    time.sleep(0.05)
    assert len(calls) == 1


# ---- system load -----------------------------------------------------------

def _proc(tmp_path, busy, idle, total_kb=1000, free_kb=250):
    (tmp_path / "stat").write_text(f"cpu  {busy} 0 0 {idle} 0 0 0 0 0 0\n")
    (tmp_path / "meminfo").write_text(f"MemTotal: {total_kb} kB\nMemAvailable: {free_kb} kB\n")


def test_memory_load_is_the_share_in_use(tmp_path):
    _proc(tmp_path, 10, 90)

    assert SystemStats("linux", tmp_path).read()["ram"] == 75


def test_cpu_load_is_measured_between_two_readings(tmp_path):
    stats = SystemStats("linux", tmp_path)
    _proc(tmp_path, 100, 900)
    stats.read()
    _proc(tmp_path, 160, 940)  # 60 busy ticks and 40 idle ticks since the last look

    assert stats.read()["cpu"] == 60


def test_unreadable_load_is_none_rather_than_a_guess(tmp_path):
    assert SystemStats("linux", tmp_path / "missing").read() == {"cpu": None, "ram": None}


# ---- activity lines --------------------------------------------------------

@pytest.mark.parametrize(
    "said, kind",
    [("set a timer for 5 minutes", "timer"), ("will it rain tomorrow", "weather"),
     ("add milk to my shopping list", "list"), ("play some music", "music"),
     ("what time is it", "clock"), ("open notepad", "app"), ("tell me a joke", "chat")],
)
def test_an_exchange_is_filed_by_kind(said, kind):
    assert summarise(said, "Done, sir.")[0] == kind


def test_a_summary_never_repeats_what_was_said():
    kind, summary, success = summarise("remind me to call Rahul about the loan", "I will remind you, sir.")

    assert "Rahul" not in summary and "loan" not in summary
    assert success is True


def test_a_reply_that_reads_as_failure_is_logged_as_one():
    assert summarise("open the thing", "I couldn't find that, sir.")[2] is False


# ---- the readers on existing classes ---------------------------------------

def test_every_list_can_be_read_without_touching_the_store(tmp_path):
    store = ListStore(tmp_path / "lists.json")
    store.add("todo", "call the bank")

    copy = store.all()
    copy["todo"].append("not saved")

    assert store.items("todo") == ["call the bank"]


def test_skills_expose_reminders_lists_and_the_timer(tmp_path):
    reminders = ReminderStore(tmp_path / "reminders.json")
    reminders.add("stretch", datetime.now() + timedelta(minutes=5))
    lists = ListStore(tmp_path / "lists.json")
    lists.add("todo", "revise")
    skills = LocalSkills(store=lists, reminder_store=reminders)

    assert skills.upcoming_reminders()[0][1] == "stretch"
    assert skills.all_lists() == {"todo": ["revise"]}
    assert skills.timer_status() == (0.0, 0.0, False)


def test_music_remembers_the_last_song_started(tmp_path):
    song = tmp_path / "Kesariya.mp3"
    song.write_bytes(b"")
    played = []
    tool = MusicTool(folders=[str(tmp_path)], player=played.append)

    assert tool.last_played is None
    tool.execute("play music")

    title, when = tool.last_played
    assert title == "Kesariya"
    assert (datetime.now() - when).total_seconds() < 5


def test_memory_shelf_lists_what_was_learned_newest_first(tmp_path):
    store = SQLiteMemoryStore(MemoryConfig(database_path=tmp_path / "memory.db"))
    store.initialize()
    base = datetime.now()
    for age, kind, text in [(3, MemoryType.LONG_TERM, "oldest fact"), (2, MemoryType.CONVERSATION, "just chat"),
                            (1, MemoryType.KNOWLEDGE, "newest fact")]:
        store.save(MemoryEntry(content=text, memory_type=kind, embedding=[1.0, 0.0],
                               created_at=base - timedelta(days=age)))

    assert [m.content for m in store.recent(5)] == ["newest fact", "oldest fact"]
    assert len(store.recent(1)) == 1


def test_memory_nodes_carry_kind_importance_and_a_short_snippet():
    entry = MemoryEntry(content="Divya   likes\n tea " + "x" * 300, memory_type=MemoryType.KNOWLEDGE,
                        importance=MemoryImportance.HIGH)

    nodes = _state(memory_nodes=lambda limit: [entry])["memory_nodes"]

    assert len(nodes) == 1
    assert nodes[0]["id"] == str(entry.id)
    assert nodes[0]["kind"] == MemoryType.KNOWLEDGE.value
    assert nodes[0]["importance"] == 3
    assert nodes[0]["text"].startswith("Divya likes tea") and len(nodes[0]["text"]) <= 140


def test_no_memory_source_means_no_nodes():
    assert _state()["memory_nodes"] == []


# ---- the server ------------------------------------------------------------

@pytest.fixture()
def address(tmp_path, monkeypatch):
    monkeypatch.setattr(phone, "DEFAULT_CERT_PATH", str(tmp_path / "none"))
    api = phone.EonApiServer(host="127.0.0.1", port=0, passcode="123456")
    api.set_ask_handler(lambda text: "ok")
    api.set_state_provider(lambda: {"now": "x", "coding": False})
    api.start()
    yield f"http://127.0.0.1:{api.port}"
    api.stop()


def get(url, code=None):
    request = Request(url, headers={"X-EON-Passcode": code} if code else {})
    try:
        with urlopen(request) as response:
            return response.status, response.read()
    except HTTPError as error:
        return error.code, error.read()


def test_the_room_page_and_script_need_no_passcode(address):
    status, page = get(address + "/room")
    assert status == 200 and b"EON Room" in page

    status, script = get(address + "/room.js")
    assert status == 200 and b"/state" in script


def test_the_3d_sanctuary_is_served_without_a_passcode(address):
    status, page = get(address + "/sanctuary")
    assert status == 200
    assert b"EON's Sanctuary" in page
    assert b"/sanctuary/main.js" in page


def test_the_sanctuary_serves_its_scripts_and_vendored_three(address):
    for name in ("main.js", "walker.js", "vendor/three.module.min.js", "vendor/RoundedBoxGeometry.js"):
        status, body = get(address + "/sanctuary/" + name)
        assert status == 200 and body, name


def test_the_sanctuary_serves_nothing_outside_its_folder(address):
    for path in ("/sanctuary/../room.js", "/sanctuary/../server.py", "/sanctuary/missing.js", "/sanctuary/vendor"):
        assert get(address + path)[0] == 404, path


def test_the_live_state_needs_the_passcode(address):
    assert get(address + "/state")[0] == 401
    assert get(address + "/state", "wrong")[0] == 401


def test_the_right_passcode_reads_the_room(address):
    status, body = get(address + "/state", "123456")

    assert status == 200
    assert json.loads(body)["coding"] is False


def test_a_failing_provider_is_an_error_not_a_dropped_connection(tmp_path, monkeypatch):
    monkeypatch.setattr(phone, "DEFAULT_CERT_PATH", str(tmp_path / "none"))
    api = phone.EonApiServer(host="127.0.0.1", port=0, passcode="")
    api.set_state_provider(lambda: 1 / 0)
    api.start()

    try:
        status, body = get(f"http://127.0.0.1:{api.port}/state")
    finally:
        api.stop()

    assert status == 500
    assert "error" in json.loads(body)


def test_without_a_provider_the_room_is_unavailable(tmp_path, monkeypatch):
    monkeypatch.setattr(phone, "DEFAULT_CERT_PATH", str(tmp_path / "none"))
    api = phone.EonApiServer(host="127.0.0.1", port=0, passcode="")
    api.start()

    try:
        assert get(f"http://127.0.0.1:{api.port}/state")[0] == 503
    finally:
        api.stop()


def test_the_phone_page_links_to_the_room(address):
    assert b'href="/room"' in get(address + "/")[1]
    assert b'href="/sanctuary"' in get(address + "/")[1]
