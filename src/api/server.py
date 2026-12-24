"""HTTP surface so a phone can talk to EON, and hear it answer.

Stage 2 of the thin-client plan: text, and now voice.

Why the standard library
------------------------
EON's machine already has one native library blocked by Windows
Application Control, so this deliberately adds no dependencies: no
FastAPI, no uvicorn. ``http.server`` on a background thread is enough,
and it cannot fail to install.

Endpoints
---------
``GET  /``        The page the phone opens (``phone.html``), with its
                  manifest and icons.
``GET  /sanctuary`` The interactive Three.js 3D room; its scripts and the
                    vendored Three.js are served from ``/sanctuary/<file>``.
``POST /login``   Checks the passcode, nothing else.
``POST /reminders``  Reminders now due that the phone has not shown.
``POST /ask``     ``{"text": "..."}`` -> ``{"reply": "..."}``
``POST /listen``  Raw audio (WAV, or headerless 16-bit mono PCM at
                  16 kHz) -> ``{"transcript": "...", "reply": "..."}``
``POST /speak``   ``{"text": "..."}`` -> ``audio/wav``

``/listen`` accepts headerless PCM because that is what a browser can
produce cheaply; the WAV header is added here rather than in
JavaScript.

Security
--------
Binding to ``0.0.0.0`` exposes the endpoint to everything on the local
network, and whatever handlers the caller wires in may reach EON's
tools. So every POST must carry the passcode in ``X-EON-Passcode``. It
is read from ``EON_PHONE_PASSCODE``, or else from
``data/phone_passcode.txt``, which is created with a random code on
first run. Repeated wrong guesses lock that address out for a while.

Running it
----------
With stand-in handlers, to prove the round trip before wiring EON:

    python -m src.api.server --demo

Then open ``http://<laptop-ip>:8000`` on the phone.
"""

from __future__ import annotations

import argparse
import hmac
import io
import json
import os
import secrets
import socket
import struct
import ssl
import sys
import threading
import time
import wave
import zlib
from collections.abc import Callable
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from src.modules.identity.mood import reaction_payload
from src.modules.tools.utility.reminders import ReminderStore

#: What the phone records at. Must match the Voice module's
#: ``sample_rate_hz``, or Whisper is fed audio at the wrong speed.
SAMPLE_RATE_HZ = 16_000

#: Where a self-signed certificate is looked for. Created by
#: ``python -m src.api.make_cert``; when both files are present the
#: server switches to HTTPS on its own, with no change at the call site.
DEFAULT_CERT_PATH = "data/api_cert.pem"
DEFAULT_KEY_PATH = "data/api_key.pem"

#: The page the phone opens. One file, no build step, no framework.
PAGE_PATH = Path(__file__).with_name("phone.html")

#: The phone's copy of EON's face, drawn on a canvas.
HOLOGRAM_PATH = Path(__file__).with_name("hologram.js")

#: EON's room: a 2D scene around the face, filled with live data.
ROOM_PATH = Path(__file__).with_name("room.html")
#: The interactive Three.js Sanctuary, kept separate from the live-data room.
SANCTUARY_DIR = Path(__file__).with_name("sanctuary")
SANCTUARY_PATH = SANCTUARY_DIR / "index.html"
_SANCTUARY_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
}
ROOM_SCRIPT_PATH = Path(__file__).with_name("room.js")

#: Where a generated passcode is kept. ``data/`` is ignored by git.
DEFAULT_PASSCODE_PATH = "data/phone_passcode.txt"

#: Wrong guesses allowed from one address before it has to wait.
MAX_ATTEMPTS = 5
LOCKOUT_SECONDS = 60.0

_ICON_SIZES = {
    "/apple-touch-icon.png": 180,
    "/icon-192.png": 192,
    "/icon-512.png": 512,
}

_MANIFEST = {
    "name": "EON",
    "short_name": "EON",
    "start_url": "/",
    "display": "standalone",
    "background_color": "#0b1220",
    "theme_color": "#0b1220",
    "icons": [
        {"src": "/icon-192.png", "sizes": "192x192", "type": "image/png"},
        {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png"},
    ],
}


def load_passcode(path: str | Path = DEFAULT_PASSCODE_PATH) -> str:
    """Returns the phone passcode, creating one on first use."""
    configured = os.environ.get("EON_PHONE_PASSCODE", "").strip()

    if configured:
        return configured

    path = Path(path)

    if path.exists():
        saved = path.read_text(encoding="utf-8").strip()

        if saved:
            return saved

    code = f"{secrets.randbelow(1_000_000):06d}"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(code, encoding="utf-8")

    return code


def _icon(size: int) -> bytes:
    """Draws EON's ring as a PNG, so no image file has to be shipped."""
    centre = (size - 1) / 2
    rows = bytearray()

    for y in range(size):
        rows.append(0)  # PNG filter type for this row

        for x in range(size):
            radius = ((x - centre) ** 2 + (y - centre) ** 2) ** 0.5 / size
            ring = 0.24 <= radius <= 0.32 or radius <= 0.08
            rows += b"\x4d\xd0\xe1" if ring else b"\x0b\x12\x20"

    def chunk(kind: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(kind + data)
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", crc)

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(bytes(rows)))
        + chunk(b"IEND", b"")
    )


def _looks_like_wav(data: bytes) -> bool:
    """Whether ``data`` already carries a RIFF/WAVE header."""
    return len(data) > 12 and data[:4] == b"RIFF" and data[8:12] == b"WAVE"


def _wrap_pcm_as_wav(pcm: bytes) -> bytes:
    """Wraps headerless 16-bit mono PCM in a WAV container."""
    buffer = io.BytesIO()

    with wave.open(buffer, "wb") as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(SAMPLE_RATE_HZ)
        wav_file.writeframes(pcm)

    return buffer.getvalue()


class _Handler(BaseHTTPRequestHandler):
    """Serves the page and the JSON endpoints."""

    server_version = "EONApi/0.3"

    def log_message(self, format: str, *args) -> None:
        """Silences the per-request line; the console stays readable."""
        return

    #: Seconds a client may stay silent. Without a limit, one connection
    #: that never speaks (a proxy's spare connection, a browser's early
    #: connect) would hold a thread for ever.
    timeout = 30

    def setup(self) -> None:
        """Finishes the TLS handshake here, on this request's own thread.

        Doing it on the listening socket instead makes ``accept()`` wait
        for each client to finish its handshake, so one silent client
        freezes every other request — which is what happens behind a
        proxy such as Tailscale Serve.
        """
        if isinstance(self.request, ssl.SSLSocket):
            self.request.settimeout(self.timeout)
            self.request.do_handshake()

        super().setup()

    def _send(
        self,
        status: int,
        body: bytes,
        content_type: str,
        cache: str = "no-store",
    ) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(body)

    def _json(self, status: int, payload: dict) -> None:
        self._send(
            status,
            json.dumps(payload).encode("utf-8"),
            "application/json; charset=utf-8",
        )

    def _body(self) -> bytes:
        length = int(self.headers.get("Content-Length") or 0)
        return self.rfile.read(length) if length else b""

    def _authorised(self) -> bool:
        """Checks the passcode, answering the request itself if it fails."""
        expected = self.server.passcode

        if not expected:
            return True

        address = self.client_address[0]
        given = self.headers.get("X-EON-Passcode", "")

        with self.server.auth_lock:
            count, since = self.server.failures.get(address, (0, 0.0))

            if count >= MAX_ATTEMPTS and time.monotonic() - since < LOCKOUT_SECONDS:
                status, message = 429, "Too many wrong passcodes. Wait a minute."
            elif hmac.compare_digest(given.encode(), expected.encode()):
                self.server.failures.pop(address, None)
                return True
            else:
                # A page with no code yet is not a guess.
                if given:
                    count = count + 1 if count < MAX_ATTEMPTS else 1
                    self.server.failures[address] = (count, time.monotonic())

                status, message = 401, "Wrong passcode."

        self._json(status, {"error": message})
        return False

    def _send_sanctuary_file(self, name: str) -> None:
        """Serves one file of the 3D Sanctuary, and nothing outside its folder.

        Args:
            name: Path below the Sanctuary folder, such as ``main.js``.
        """
        target = (SANCTUARY_DIR / name).resolve()
        kind = _SANCTUARY_TYPES.get(target.suffix)
        inside = SANCTUARY_DIR.resolve() in target.parents
        if not (kind and inside and target.is_file()):
            self._json(404, {"error": "No such file."})
            return
        cache = "public, max-age=86400" if name.startswith("vendor/") else "no-store"
        self._send(200, target.read_bytes(), kind, cache)

    def _json_body(self) -> dict | None:
        try:
            return json.loads(self._raw or b"{}")
        except json.JSONDecodeError:
            return None

    def do_GET(self) -> None:  # noqa: N802 - name fixed by BaseHTTPRequestHandler
        if self.path in ("/", "/index.html"):
            self._send(200, PAGE_PATH.read_bytes(), "text/html; charset=utf-8")
            return

        if self.path == "/hologram.js":
            self._send(200, HOLOGRAM_PATH.read_bytes(), "text/javascript; charset=utf-8")
            return

        if self.path == "/room":
            self._send(200, ROOM_PATH.read_bytes(), "text/html; charset=utf-8")
            return

        if self.path == "/sanctuary":
            self._send(200, SANCTUARY_PATH.read_bytes(), "text/html; charset=utf-8")
            return

        if self.path.startswith("/sanctuary/"):
            self._send_sanctuary_file(self.path.partition("?")[0][len("/sanctuary/"):])
            return

        if self.path == "/room.js":
            self._send(200, ROOM_SCRIPT_PATH.read_bytes(), "text/javascript; charset=utf-8")
            return

        if self.path == "/state":
            self._send_state()
            return

        if self.path == "/manifest.webmanifest":
            body = json.dumps(_MANIFEST).encode("utf-8")
            self._send(200, body, "application/manifest+json")
            return

        if self.path in _ICON_SIZES:
            self._send(200, _icon(_ICON_SIZES[self.path]), "image/png")
            return

        self._send(404, b"not found", "text/plain; charset=utf-8")

    def _send_state(self) -> None:
        """Answers the room's poll with everything on its walls."""
        if not self._authorised():
            return

        provider = getattr(self.server, "state_provider", None)

        if provider is None:
            self._json(503, {"error": "The room has nothing to show yet."})
            return

        try:
            self._json(200, provider())
        except Exception as error:  # noqa: BLE001 - report rather than drop the connection
            self._json(500, {"error": f"Could not read the room: {error}"})

    def do_POST(self) -> None:  # noqa: N802 - name fixed by BaseHTTPRequestHandler
        # Read before answering: closing with an unread body can reset
        # the connection before the phone sees the reply.
        self._raw = self._body()

        if not self._authorised():
            return

        if self.path == "/login":
            self._json(200, {"ok": True})
        elif self.path == "/reminders":
            self._json(200, {"due": ReminderStore().take_due("phone")})
        elif self.path == "/ask":
            self._handle_ask()
        elif self.path == "/listen":
            self._handle_listen()
        elif self.path == "/speak":
            self._handle_speak()
        else:
            self._json(404, {"error": "not found"})

    def _handle_ask(self) -> None:
        payload = self._json_body()

        if payload is None:
            self._json(400, {"error": "invalid JSON"})
            return

        text = str(payload.get("text", "")).strip()

        if not text:
            self._json(400, {"error": "empty text"})
            return

        handler = getattr(self.server, "ask_handler", None)

        if handler is None:
            self._json(503, {"error": "no ask handler wired"})
            return

        try:
            reply = handler(text)
            self._json(200, {"reply": reply, "reaction": reaction_payload(text, reply)})
        except Exception as exc:
            self._json(500, {"error": f"{type(exc).__name__}: {exc}"})

    def _handle_listen(self) -> None:
        handler = getattr(self.server, "listen_handler", None)

        if handler is None:
            self._json(503, {"error": "no listen handler wired"})
            return

        audio = self._raw

        if len(audio) < 3200:  # under ~0.1s of 16-bit audio
            self._json(400, {"error": "audio too short"})
            return

        if not _looks_like_wav(audio):
            audio = _wrap_pcm_as_wav(audio)

        try:
            result = handler(audio)
        except Exception as exc:
            self._json(500, {"error": f"{type(exc).__name__}: {exc}"})
            return

        if result.get("reply"):
            result["reaction"] = reaction_payload(
                str(result.get("transcript", "")),
                str(result["reply"]),
            )

        self._json(200, result)

    def _handle_speak(self) -> None:
        handler = getattr(self.server, "speak_handler", None)

        if handler is None:
            self._json(503, {"error": "no speak handler wired"})
            return

        payload = self._json_body()

        if payload is None:
            self._json(400, {"error": "invalid JSON"})
            return

        text = str(payload.get("text", "")).strip()

        if not text:
            self._json(400, {"error": "empty text"})
            return

        try:
            audio = handler(text)
        except Exception as exc:
            self._json(500, {"error": f"{type(exc).__name__}: {exc}"})
            return

        if not audio:
            self._json(503, {"error": "speech is unavailable"})
            return

        self._send(200, audio, "audio/wav")


class _Server(ThreadingHTTPServer):
    """The HTTP server, carrying the handlers the app wires in."""

    daemon_threads = True

    #: Set when serving HTTPS. Each accepted connection is wrapped with it
    #: but not handshaken; the handler thread does that (see ``setup``).
    ssl_context: ssl.SSLContext | None = None

    def get_request(self) -> tuple[socket.socket, tuple]:
        """Accepts a connection, wrapping it for TLS without waiting on it."""
        connection, address = super().get_request()

        if self.ssl_context is not None:
            connection = self.ssl_context.wrap_socket(
                connection,
                server_side=True,
                do_handshake_on_connect=False,
            )

        return connection, address

    def handle_error(self, request, client_address) -> None:
        """Ignores clients that vanish or fail TLS; reports anything else."""
        error = sys.exc_info()[1]

        if isinstance(error, (ssl.SSLError, ConnectionError, TimeoutError)):
            return

        super().handle_error(request, client_address)

    ask_handler: Callable[[str], str] | None = None
    listen_handler: Callable[[bytes], dict] | None = None
    speak_handler: Callable[[str], bytes] | None = None
    state_provider: Callable[[], dict] | None = None
    passcode: str = ""


class EonApiServer:
    """Runs the phone-facing HTTP surface on a background thread.

    Args:
        host: Interface to bind. ``0.0.0.0`` means "everything on the
            local network", which is what a phone on the same Wi-Fi
            needs.
        port: TCP port. ``0`` picks a free one, which is what the tests
            use.
        passcode: What the phone must send. ``None`` loads or creates
            one; an empty string turns the check off, for tests.
    """

    def __init__(
        self,
        host: str = "0.0.0.0",
        port: int = 8000,
        certfile: str | Path | None = None,
        keyfile: str | Path | None = None,
        passcode: str | None = None,
    ) -> None:
        self._server = _Server((host, port), _Handler)
        self._server.passcode = load_passcode() if passcode is None else passcode
        self._server.failures = {}
        self._server.auth_lock = threading.Lock()
        self._thread: threading.Thread | None = None

        # A self-signed pair in data/ switches this to HTTPS without any
        # change at the call site. That matters because browsers only
        # grant microphone access on secure origins — so the phone's mic
        # needs https://, and a certificate you generate yourself is
        # enough once its warning has been accepted.
        if certfile is None and keyfile is None:
            default_cert = Path(DEFAULT_CERT_PATH)
            default_key = Path(DEFAULT_KEY_PATH)

            if default_cert.exists() and default_key.exists():
                certfile, keyfile = default_cert, default_key

        self.secure = bool(certfile and keyfile)

        if self.secure:
            context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            context.load_cert_chain(str(certfile), str(keyfile))
            self._server.ssl_context = context

    @property
    def scheme(self) -> str:
        """``https`` when a certificate is in use, ``http`` otherwise."""
        return "https" if self.secure else "http"

    @property
    def port(self) -> int:
        """The port actually bound, which matters when ``port=0``."""
        return int(self._server.server_address[1])

    def set_ask_handler(self, handler: Callable[[str], str]) -> None:
        """Sets what turns a typed message into a reply.

        The intended argument is EON's conversation path, so a phone
        message is handled exactly as a typed one. Deliberately *not*
        the action executor — see the module docstring.
        """
        self._server.ask_handler = handler

    def set_listen_handler(self, handler: Callable[[bytes], dict]) -> None:
        """Sets what turns recorded audio into ``{"transcript", "reply"}``.

        The audio is always a WAV container by the time it arrives
        here — headerless PCM is wrapped by the server first.
        """
        self._server.listen_handler = handler

    def set_state_provider(self, provider: Callable[[], dict]) -> None:
        """Sets what the room page reads: a snapshot of live facts."""
        self._server.state_provider = provider

    def set_speak_handler(self, handler: Callable[[str], bytes]) -> None:
        """Sets what turns text into WAV bytes for the phone to play."""
        self._server.speak_handler = handler

    def start(self) -> None:
        """Serves in the background; returns immediately."""
        if self._server.passcode:
            print(f"Phone passcode: {self._server.passcode}")

        self._thread = threading.Thread(
            target=self._server.serve_forever,
            name="eon-api",
            daemon=True,
        )
        self._thread.start()

    def stop(self) -> None:
        """Stops serving and releases the port."""
        self._server.shutdown()
        self._server.server_close()

        if self._thread is not None:
            self._thread.join(timeout=2.0)
            self._thread = None

    def serve_forever(self) -> None:
        """Serves on the calling thread, blocking until stopped."""
        self._server.serve_forever()


def demo_ask(text: str) -> str:
    """A stand-in that proves the text round trip without EON."""
    stamp = datetime.now().strftime("%H:%M:%S")
    return f"Demo handler at {stamp}. You said: {text}"


def demo_listen(wav_bytes: bytes) -> dict:
    """A stand-in for voice input, reporting only what arrived."""
    seconds = max(0.0, (len(wav_bytes) - 44) / (SAMPLE_RATE_HZ * 2))
    return {
        "transcript": f"(demo) received {seconds:.1f}s of audio",
        "reply": "Demo handler: audio arrived intact.",
    }


def demo_speak(text: str) -> bytes:
    """A stand-in for voice output: a short 440 Hz beep, not speech."""
    import math
    import struct

    frames = bytearray()
    for i in range(int(SAMPLE_RATE_HZ * 0.4)):
        value = int(8000 * math.sin(2 * math.pi * 440 * i / SAMPLE_RATE_HZ))
        frames += struct.pack("<h", value)

    return _wrap_pcm_as_wav(bytes(frames))


def main() -> None:
    """Runs the server from the command line."""
    parser = argparse.ArgumentParser(description="EON's phone-facing API.")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument(
        "--demo",
        action="store_true",
        help="Answer with stand-in handlers instead of wiring EON.",
    )
    args = parser.parse_args()

    server = EonApiServer(host=args.host, port=args.port)

    if args.demo:
        server.set_ask_handler(demo_ask)
        server.set_listen_handler(demo_listen)
        server.set_speak_handler(demo_speak)
        print("Demo handlers wired (EON is not involved).")
        print("  /ask     echoes your text")
        print("  /listen  reports how much audio arrived")
        print("  /speak   returns a 440 Hz beep")
    else:
        print(
            "No handlers wired. Start EON and use the set_*_handler methods,\n"
            "or pass --demo to test the network path on its own."
        )

    print(
        f"Serving on {server.scheme}://{args.host}:{server.port}  "
        "(Ctrl+C to stop)"
    )

    if server.secure:
        print(
            "Self-signed certificate in use — accept the warning once on "
            "the phone, then the microphone will work."
        )

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
