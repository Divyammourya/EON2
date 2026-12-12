"""Creates a self-signed certificate so the phone can use its microphone.

Browsers only grant microphone access on secure origins, and
``http://192.168.x.x`` is not one. A self-signed certificate makes the
page an ``https://`` origin, which is enough — you accept a warning once
on the phone and the microphone starts working.

The certificate covers this machine's LAN address and ``localhost``, so
it is only useful on your own network. That is the point: nothing here
is meant to be trusted by anyone else, and the key never leaves the
machine.

Usage:

    python -m src.api.make_cert

    # or name the address explicitly
    python -m src.api.make_cert --host 192.168.31.173

Writes ``data/api_cert.pem`` and ``data/api_key.pem``. The API server
picks them up on its next start and switches to HTTPS by itself, so no
code changes when you decide to use it.
"""

from __future__ import annotations

import argparse
import socket
from datetime import datetime, timedelta, timezone
from ipaddress import ip_address
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

#: Where the API server looks for the pair. Keep these in step with
#: ``DEFAULT_CERT_PATH``/``DEFAULT_KEY_PATH`` in ``server.py``.
CERT_PATH = Path("data/api_cert.pem")
KEY_PATH = Path("data/api_key.pem")


def local_address() -> str:
    """This machine's LAN address, without sending any traffic.

    Opening a UDP socket and connecting it to a public address makes the
    OS pick the interface it *would* use, which reveals the local
    address. No packet is sent — UDP connect is a local bookkeeping
    operation.
    """
    probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)

    try:
        probe.connect(("8.8.8.8", 80))
        return probe.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        probe.close()


def _san_entries(host: str) -> list[x509.GeneralName]:
    """The names this certificate is valid for.

    The IP addresses matter more than the DNS name here: the phone
    connects to ``https://192.168.x.x:8000``, and a certificate that
    only names a hostname would be rejected for the wrong reason.
    """
    entries: list[x509.GeneralName] = []

    for name in {host, local_address(), "127.0.0.1"}:
        try:
            entries.append(x509.IPAddress(ip_address(name)))
        except ValueError:
            entries.append(x509.DNSName(name))

    entries.append(x509.DNSName("localhost"))

    return entries


def make_certificate(host: str) -> tuple[Path, Path]:
    """Writes a self-signed certificate and key, and returns their paths."""
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)

    subject = x509.Name(
        [
            x509.NameAttribute(NameOID.COMMON_NAME, host),
            x509.NameAttribute(NameOID.ORGANIZATION_NAME, "EON local"),
        ]
    )

    now = datetime.now(timezone.utc)

    certificate = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(subject)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - timedelta(minutes=5))
        .not_valid_after(now + timedelta(days=825))
        .add_extension(
            x509.SubjectAlternativeName(_san_entries(host)),
            critical=False,
        )
        .add_extension(
            x509.BasicConstraints(ca=False, path_length=None),
            critical=True,
        )
        .sign(key, hashes.SHA256())
    )

    CERT_PATH.parent.mkdir(parents=True, exist_ok=True)

    CERT_PATH.write_bytes(certificate.public_bytes(serialization.Encoding.PEM))
    KEY_PATH.write_bytes(
        key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.TraditionalOpenSSL,
            encryption_algorithm=serialization.NoEncryption(),
        )
    )

    return CERT_PATH, KEY_PATH


def main() -> None:
    """Creates the certificate from the command line."""
    parser = argparse.ArgumentParser(
        description="Create a self-signed certificate for the EON phone API."
    )
    parser.add_argument(
        "--host",
        default=None,
        help="Address to put in the certificate. Defaults to this machine's LAN address.",
    )
    args = parser.parse_args()

    host = args.host or local_address()

    cert, key = make_certificate(host)

    print(f"Certificate written for {host}")
    print(f"  {cert}")
    print(f"  {key}")
    print()
    print("Restart EON — the API switches to https:// on its own.")
    print(f"On the phone, open https://{host}:8000 and accept the warning once.")


if __name__ == "__main__":
    main()
