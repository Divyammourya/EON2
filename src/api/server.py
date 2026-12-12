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
``GET  /``        The page the phone opens.
``POST /ask``     ``{"text": "..."}`` -> ``{"reply": "..."}``
``POST /listen``  Raw audio (WAV, or headerless 16-bit mono PCM at
                  16 kHz) -> ``{"transcript": "...", "reply": "..."}``
``POST /speak``   ``{"text": "..."}`` -> ``audio/wav``

``/listen`` accepts headerless PCM because that is what a browser can
produce cheaply; the WAV header is added here rather than in
JavaScript.

What it does not do
-------------------
It is **chat only**. The handlers are whatever the caller supplies, and
the intended wiring is the conversation path, not the action executor.
Actions need a permission prompt answered, and over HTTP there is no
console to answer it — so wiring them in is a separate design question,
not an oversight here.

Security
--------
Binding to ``0.0.0.0`` exposes the endpoint to everything on the local
network. That is the point — the phone needs it — but it also means
anything else on the same Wi-Fi can reach it. Keep it to chat, and stop
the server when you are not using it.

Running it
----------
With stand-in handlers, to prove the round trip before wiring EON:

    python -m src.api.server --demo

Then open ``http://<laptop-ip>:8000`` on the phone.
"""

from __future__ import annotations

import argparse
import io
import json
import ssl
import threading
import wave
from collections.abc import Callable
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

#: What the phone records at. Must match the Voice module's
#: ``sample_rate_hz``, or Whisper is fed audio at the wrong speed.
SAMPLE_RATE_HZ = 16_000

#: Where a self-signed certificate is looked for. Created by
#: ``python -m src.api.make_cert``; when both files are present the
#: server switches to HTTPS on its own, with no change at the call site.
DEFAULT_CERT_PATH = "data/api_cert.pem"
DEFAULT_KEY_PATH = "data/api_key.pem"

#: The page the phone opens. Deliberately one file, no build step, no
#: framework — it can be "Added to Home Screen" from Chrome as-is.
_PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0b1220">
<title>EON</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; padding: 1rem; font: 16px/1.5 system-ui, sans-serif;
         background: #0b1220; color: #e6edf7; }
  h1 { font-size: 1.1rem; letter-spacing: .12em; text-transform: uppercase;
       color: #4dd0e1; margin: 0 0 1rem; }
  #log { display: flex; flex-direction: column; gap: .6rem;
         padding-bottom: 7rem; }
  #log p { margin: 0; padding: .6rem .8rem; border-radius: .7rem;
           max-width: 85%; white-space: pre-wrap; word-wrap: break-word; }
  #log .me { align-self: flex-end; background: #1f6feb; }
  #log .eon { align-self: flex-start; background: #16233a; }
  #log .wait { align-self: flex-start; color: #7d8ba3; font-style: italic; }
  form { position: fixed; inset: auto 0 0 0; display: flex; gap: .5rem;
         padding: .75rem; background: #0b1220;
         border-top: 1px solid #1c2942; }
  input { flex: 1; padding: .8rem; border-radius: .6rem;
          border: 1px solid #26364f; background: #111c2e;
          color: inherit; font: inherit; min-width: 0; }
  button { padding: .8rem 1rem; border-radius: .6rem; border: 0;
           background: #4dd0e1; color: #06202a; font: inherit;
           font-weight: 600; }
  #mic { background: #26364f; color: #e6edf7; }
  #mic.on { background: #e5533d; color: #fff; }
</style>
</head>
<body>
<h1>EON</h1>
<div id="log"></div>
<form id="f">
  <input id="t" autocomplete="off" autocapitalize="sentences"
         placeholder="Ask EON...">
  <button id="mic" type="button" title="Hold to talk">Mic</button>
  <button type="submit">Send</button>
</form>
<script>
const log = document.getElementById("log");
const form = document.getElementById("f");
const input = document.getElementById("t");
const mic = document.getElementById("mic");

function add(kind, text) {
  const p = document.createElement("p");
  p.className = kind;
  p.textContent = text;
  log.appendChild(p);
  window.scrollTo(0, document.body.scrollHeight);
  return p;
}

function postJSON(url, body) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then((r) => r.json());
}

async function speak(text) {
  if (!text) return;
  try {
    const response = await fetch("/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) return;
    const url = URL.createObjectURL(await response.blob());
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    await audio.play();
  } catch (error) {
    // Silence is acceptable here: the text is already on screen.
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  add("me", text);
  const pending = add("wait", "EON is thinking...");
  try {
    const data = await postJSON("/ask", { text });
    pending.remove();
    add("eon", data.reply ?? data.error ?? "(no reply)");
    speak(data.reply);
  } catch (error) {
    pending.remove();
    add("eon", "Could not reach EON: " + error);
  }
});

// --- microphone -------------------------------------------------------
// Records 16-bit mono PCM at 16 kHz and posts it to /listen, which
// adds the WAV header server-side. Hold the button to talk; release to
// send.

let recorder = null;

async function startRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  const context = new AudioContext({ sampleRate: 16000 });
  const source = context.createMediaStreamSource(stream);
  const processor = context.createScriptProcessor(4096, 1, 1);
  const chunks = [];

  processor.onaudioprocess = (event) => {
    const samples = event.inputBuffer.getChannelData(0);
    const pcm = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    chunks.push(new Uint8Array(pcm.buffer));
  };

  source.connect(processor);
  processor.connect(context.destination);

  return {
    stop: async () => {
      processor.disconnect();
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      await context.close();
      return new Blob(chunks, { type: "application/octet-stream" });
    },
  };
}

async function beginTalk() {
  if (recorder) return;
  try {
    recorder = await startRecording();
    mic.classList.add("on");
    mic.textContent = "Listening";
  } catch (error) {
    recorder = null;
    add("eon", "Microphone unavailable: " + error);
  }
}

async function endTalk() {
  if (!recorder) return;
  const current = recorder;
  recorder = null;
  mic.classList.remove("on");
  mic.textContent = "Mic";

  const blob = await current.stop();
  if (blob.size < 3200) {
    add("eon", "That was too short — hold the button while you speak.");
    return;
  }

  const pending = add("wait", "EON is listening...");
  try {
    const response = await fetch("/listen", {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: blob,
    });
    const data = await response.json();
    pending.remove();
    if (!data.transcript) {
      add("eon", data.error ?? "I didn't catch that.");
      return;
    }
    add("me", data.transcript);
    add("eon", data.reply ?? "(no reply)");
    speak(data.reply);
  } catch (error) {
    pending.remove();
    add("eon", "Could not reach EON: " + error);
  }
}

mic.addEventListener("mousedown", beginTalk);
mic.addEventListener("touchstart", (e) => { e.preventDefault(); beginTalk(); });
mic.addEventListener("mouseup", endTalk);
mic.addEventListener("mouseleave", endTalk);
mic.addEventListener("touchend", (e) => { e.preventDefault(); endTalk(); });
</script>
</body>
</html>
"""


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

    def _send(self, status: int, body: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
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

    def _json_body(self) -> dict | None:
        raw = self._body()

        try:
            return json.loads(raw or b"{}")
        except json.JSONDecodeError:
            return None

    def do_GET(self) -> None:  # noqa: N802 - name fixed by BaseHTTPRequestHandler
        if self.path in ("/", "/index.html"):
            self._send(200, _PAGE.encode("utf-8"), "text/html; charset=utf-8")
            return

        self._send(404, b"not found", "text/plain; charset=utf-8")

    def do_POST(self) -> None:  # noqa: N802 - name fixed by BaseHTTPRequestHandler
        if self.path == "/ask":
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
            self._json(200, {"reply": handler(text)})
        except Exception as exc:
            self._json(500, {"error": f"{type(exc).__name__}: {exc}"})

    def _handle_listen(self) -> None:
        handler = getattr(self.server, "listen_handler", None)

        if handler is None:
            self._json(503, {"error": "no listen handler wired"})
            return

        audio = self._body()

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

    ask_handler: Callable[[str], str] | None = None
    listen_handler: Callable[[bytes], dict] | None = None
    speak_handler: Callable[[str], bytes] | None = None


class EonApiServer:
    """Runs the phone-facing HTTP surface on a background thread.

    Args:
        host: Interface to bind. ``0.0.0.0`` means "everything on the
            local network", which is what a phone on the same Wi-Fi
            needs.
        port: TCP port. ``0`` picks a free one, which is what the tests
            use.
    """

    def __init__(
        self,
        host: str = "0.0.0.0",
        port: int = 8000,
        certfile: str | Path | None = None,
        keyfile: str | Path | None = None,
    ) -> None:
        self._server = _Server((host, port), _Handler)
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
            self._server.socket = context.wrap_socket(
                self._server.socket,
                server_side=True,
            )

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

    def set_speak_handler(self, handler: Callable[[str], bytes]) -> None:
        """Sets what turns text into WAV bytes for the phone to play."""
        self._server.speak_handler = handler

    def start(self) -> None:
        """Serves in the background; returns immediately."""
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
