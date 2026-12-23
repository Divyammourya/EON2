"""Connects EON's room page to EON. Run once from the EON2 folder, then delete."""
from pathlib import Path

S, M = "src/api/server.py", "src/modules/tools/media/music.py"
EDITS = [
    ("main.py", "api.set_speak_handler(speak_for_phone)\n", "after",
     "        api.set_coding_check(lambda: app.coding.active)\n"),
    (S, "from src.modules.identity.mood import reaction_payload\n", "before",
     "from src.api.room import room_state\n"),
    (S, '        if self.path == "/hologram.js":\n', "before",
     '        if self.path == "/room":\n'
     '            page = PAGE_PATH.with_name("room.html")\n'
     '            self._send(200, page.read_bytes(), "text/html; charset=utf-8")\n'
     '            return\n\n'),
    (S, '        if self.path == "/login":\n', "replace",
     '        # The room polls from anywhere; only other devices count as a phone.\n'
     '        if self.client_address[0] not in ("127.0.0.1", "::1"):\n'
     '            self.server.phone_seen = time.monotonic()\n\n'
     '        if self.path == "/room":\n'
     '            state = room_state()\n'
     '            state["coding"] = bool(self.server.coding_check and self.server.coding_check())\n'
     '            seen = self.server.phone_seen\n'
     '            state["phone"] = seen is not None and time.monotonic() - seen < 60\n'
     '            self._json(200, state)\n'
     '        elif self.path == "/login":\n'),
    (S, '    passcode: str = ""\n', "after",
     '    phone_seen: float | None = None\n'
     '    coding_check: Callable[[], bool] | None = None\n'),
    (S, '    def start(self) -> None:\n', "before",
     '    def set_coding_check(self, check: Callable[[], bool]) -> None:\n'
     '        """Tells the room whether coding mode is on."""\n'
     '        self._server.coding_check = check\n\n'),
    ("src/api/phone.html", '<h1>EON</h1>', "after",
     '<a href="/room" style="color:#4dd0e1">Room</a>'),
    (M, "import os\n", "before", "import json\n"),
    (M, "        self._last_played = path\n", "after",
     '        try:  # for the room\'s music player\n'
     '            Path("data").mkdir(exist_ok=True)\n'
     '            Path("data/last_played.json").write_text(\n'
     '                json.dumps({"name": path.stem}), encoding="utf-8")\n'
     '        except OSError:\n'
     '            pass\n'),
]

files, endings = {}, {}
for name, anchor, how, text in EDITS:
    if name not in files:
        raw = Path(name).read_bytes().decode("utf-8")
        if "set_coding_check" in raw or "room_state" in raw or "last_played.json" in raw:
            raise SystemExit(f"{name} already has the room. Nothing changed.")
        endings[name] = "\r\n" if "\r\n" in raw else "\n"
        files[name] = raw.replace("\r\n", "\n")
    if files[name].count(anchor) != 1:
        raise SystemExit(f"{name} has changed since this was written. Nothing changed.")
    new = {"before": text + anchor, "after": anchor + text, "replace": text}[how]
    files[name] = files[name].replace(anchor, new)

for name, content in files.items():
    Path(name).write_bytes(content.replace("\n", endings[name]).encode("utf-8"))
print("Room connected. Start EON and open /room.")
