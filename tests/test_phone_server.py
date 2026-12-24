"""The phone server: passcode, lockout and the installable page."""

import json
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import pytest

from src.api import server as phone


@pytest.fixture()
def address(tmp_path, monkeypatch):
    # No certificate, so the tests speak plain HTTP on any machine.
    monkeypatch.setattr(phone, "DEFAULT_CERT_PATH", str(tmp_path / "none"))
    api = phone.EonApiServer(host="127.0.0.1", port=0, passcode="123456")
    api.set_ask_handler(lambda text: f"heard {text}")
    api.start()
    yield f"http://127.0.0.1:{api.port}"
    api.stop()


def ask(address, code):
    request = Request(
        f"{address}/ask",
        data=json.dumps({"text": "hello"}).encode(),
        headers={"X-EON-Passcode": code},
    )

    try:
        with urlopen(request) as response:
            return response.status, json.load(response)
    except HTTPError as error:
        return error.code, json.load(error)


def test_the_right_passcode_reaches_eon(address):
    status, body = ask(address, "123456")

    assert status == 200
    assert body["reply"] == "heard hello"


def test_a_reply_carries_how_the_face_should_react(address):
    _, body = ask(address, "123456")

    assert set(body["reaction"]) == {"expression", "gesture", "seconds", "outcome"}


def test_the_phone_gets_its_hologram_script(address):
    with urlopen(address + "/hologram.js") as response:
        assert response.status == 200
        assert "javascript" in response.headers["Content-Type"]
        assert b"EonHologram" in response.read()


def test_the_page_loads_the_hologram(address):
    with urlopen(address + "/") as response:
        assert b'src="/hologram.js"' in response.read()


def test_without_the_passcode_nothing_is_run(address):
    assert ask(address, "")[0] == 401
    assert ask(address, "000000")[0] == 401


def test_repeated_guesses_are_locked_out(address):
    for _ in range(phone.MAX_ATTEMPTS):
        ask(address, "000000")

    assert ask(address, "123456")[0] == 429


def test_page_manifest_and_icons_are_served(address):
    for path in ("/", "/manifest.webmanifest", "/icon-192.png"):
        with urlopen(address + path) as response:
            assert response.status == 200
            assert response.read()


def test_a_passcode_is_created_once_and_kept(tmp_path, monkeypatch):
    monkeypatch.delenv("EON_PHONE_PASSCODE", raising=False)
    path = tmp_path / "code.txt"
    first = phone.load_passcode(path)

    assert len(first) == 6 and phone.load_passcode(path) == first


def test_a_silent_client_cannot_block_other_https_requests(tmp_path):
    """Behind a proxy, a spare connection that never starts TLS must not freeze the server."""
    import shutil
    import socket
    import ssl
    import subprocess
    from urllib.request import urlopen

    if shutil.which("openssl") is None:
        pytest.skip("openssl is not installed")

    cert, key = tmp_path / "cert.pem", tmp_path / "key.pem"
    subprocess.run(
        ["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", str(key),
         "-out", str(cert), "-days", "1", "-subj", "/CN=localhost"],
        check=True, capture_output=True,
    )
    api = phone.EonApiServer(
        host="127.0.0.1", port=0, passcode="123456", certfile=cert, keyfile=key,
    )
    api.start()
    context = ssl.create_default_context()
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE

    try:
        silent = socket.create_connection(("127.0.0.1", api.port))

        with urlopen(f"https://127.0.0.1:{api.port}/sanctuary", context=context, timeout=5) as page:
            assert page.status == 200

        silent.close()
    finally:
        api.stop()
