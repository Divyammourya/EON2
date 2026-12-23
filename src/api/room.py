"""What EON's room shows. Standard library only; a missing source shows as empty."""
from __future__ import annotations

import ctypes, json, shutil, socket, sqlite3, sys, threading, time
from datetime import datetime
from pathlib import Path

DATA = Path("data")
_cache: dict = {"weather": None, "online": None, "at": 0.0}
_cpu_last = None


def _json(name, default):
    try:
        value = json.loads((DATA / name).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default
    return value if isinstance(value, type(default)) else default


def _refresh():
    """Network lookups, run off the request thread."""
    try:
        socket.create_connection(("1.1.1.1", 53), timeout=3).close()
        _cache["online"] = True
    except OSError:
        _cache["online"] = False
    try:
        from src.modules.automation.weather import WeatherTool
        r = WeatherTool().current_readings()
        _cache["weather"] = {"place": r.location_name, "temp": round(r.temperature_c),
                             "text": r.description, "wet": r.is_wet, "code": r.weather_code}
    except Exception:
        pass  # keep the last reading


def _system():
    global _cpu_last
    out = {"disk": None, "ram": None, "cpu": None, "battery": None}
    total, used, _ = shutil.disk_usage(".")
    out["disk"] = round(used * 100 / total)
    if sys.platform != "win32":
        return out
    k = ctypes.windll.kernel32

    class Memory(ctypes.Structure):
        _fields_ = [("length", ctypes.c_ulong), ("load", ctypes.c_ulong),
                    ("rest", ctypes.c_ulonglong * 7)]

    class Power(ctypes.Structure):
        _fields_ = [("ac", ctypes.c_byte), ("flag", ctypes.c_byte), ("percent", ctypes.c_ubyte),
                    ("saver", ctypes.c_byte), ("life", ctypes.c_ulong), ("full", ctypes.c_ulong)]

    memory = Memory(length=ctypes.sizeof(Memory))
    if k.GlobalMemoryStatusEx(ctypes.byref(memory)):
        out["ram"] = memory.load
    power = Power()
    if k.GetSystemPowerStatus(ctypes.byref(power)) and power.percent <= 100:
        out["battery"] = power.percent
    idle, kern, user = (ctypes.c_ulonglong() for _ in range(3))
    if k.GetSystemTimes(ctypes.byref(idle), ctypes.byref(kern), ctypes.byref(user)):
        now = (idle.value, kern.value + user.value)
        if _cpu_last and now[1] > _cpu_last[1]:
            out["cpu"] = round(100 * (1 - (now[0] - _cpu_last[0]) / (now[1] - _cpu_last[1])))
        _cpu_last = now
    return out


def _memories():
    path = DATA / "memory.db"
    if not path.exists():
        return []
    try:
        db = sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro", uri=True, timeout=1)
        try:
            rows = db.execute("SELECT content FROM memories ORDER BY importance DESC, "
                              "created_at DESC LIMIT 12").fetchall()
        finally:
            db.close()
    except sqlite3.Error:
        return []
    return [row[0][:160] for row in rows]


def _activity():
    """Today's entries from the activity log, newest first."""
    today, found = datetime.now().date().isoformat(), []
    try:
        lines = (DATA / "activity.jsonl").read_text(encoding="utf-8").splitlines()
    except (OSError, ValueError):
        return []
    for line in reversed(lines):
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        if str(entry.get("when", "")).startswith(today):
            found.append(entry)
        if len(found) == 15:
            break
    return found


def room_state() -> dict:
    if time.monotonic() - _cache["at"] > 600 or not _cache["at"]:
        _cache["at"] = time.monotonic()
        threading.Thread(target=_refresh, daemon=True).start()
    now = datetime.now().isoformat()
    reminders = sorted((r for r in _json("reminders.json", []) if r.get("due", "") > now),
                       key=lambda r: r["due"])
    return {
        "weather": _cache["weather"],
        "online": _cache["online"],
        "system": _system(),
        "reminders": [{"due": r["due"], "text": r.get("message", "")} for r in reminders],
        "lists": _json("lists.json", {}),
        "memories": _memories(),
        "activity": _activity(),
        "music": _json("last_played.json", {}).get("name"),
    }
