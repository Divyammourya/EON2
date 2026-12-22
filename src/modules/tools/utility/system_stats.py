"""CPU and memory load, read without any extra package.

``psutil`` would do this in two lines, but it is another wheel to install
and to get blocked by Application Control. Windows has a call for each
number and Linux has a file for each, so both are read directly. A reading
that cannot be taken is ``None`` rather than a guess.

Requires: Python 3.12+ (no extra packages)
"""

from __future__ import annotations

import ctypes
import sys
import threading
from pathlib import Path


class _MemoryStatus(ctypes.Structure):
    """The Win32 ``MEMORYSTATUSEX`` structure."""

    _fields_ = [
        ("dwLength", ctypes.c_ulong),
        ("dwMemoryLoad", ctypes.c_ulong),
        ("ullTotalPhys", ctypes.c_ulonglong),
        ("ullAvailPhys", ctypes.c_ulonglong),
        ("ullTotalPageFile", ctypes.c_ulonglong),
        ("ullAvailPageFile", ctypes.c_ulonglong),
        ("ullTotalVirtual", ctypes.c_ulonglong),
        ("ullAvailVirtual", ctypes.c_ulonglong),
        ("sullAvailExtendedVirtual", ctypes.c_ulonglong),
    ]


class _FileTime(ctypes.Structure):
    _fields_ = [("low", ctypes.c_ulong), ("high", ctypes.c_ulong)]

    def value(self) -> int:
        return (self.high << 32) | self.low


class SystemStats:
    """Reads how busy the machine is.

    CPU load is a difference between two readings, so the first call
    reports the load since the machine started and later calls report the
    load since the previous call.

    Args:
        platform: Overridable so tests can pick a reader.
        proc_root: Where Linux's ``/proc`` is.
    """

    def __init__(self, platform: str = sys.platform, proc_root: Path | str = "/proc") -> None:
        self._platform = platform
        self._proc = Path(proc_root)
        self._last: tuple[int, int] | None = None
        self._lock = threading.Lock()

    def read(self) -> dict[str, int | None]:
        """The current ``cpu`` and ``ram`` load as whole percentages."""
        return {"cpu": self._cpu(), "ram": self._ram()}

    # ---- memory ------------------------------------------------------

    def _ram(self) -> int | None:
        try:
            if self._platform == "win32":
                status = _MemoryStatus()
                status.dwLength = ctypes.sizeof(_MemoryStatus)
                if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status)):
                    return None
                return int(status.dwMemoryLoad)

            fields = {}
            for line in (self._proc / "meminfo").read_text().splitlines():
                name, _, rest = line.partition(":")
                fields[name] = int(rest.split()[0])

            total = fields["MemTotal"]
            return round(100 * (total - fields["MemAvailable"]) / total)
        except (OSError, ValueError, KeyError, ZeroDivisionError, AttributeError):
            return None

    # ---- processor ---------------------------------------------------

    def _ticks(self) -> tuple[int, int] | None:
        """``(busy, total)`` counters since boot."""
        if self._platform == "win32":
            idle, kernel, user = _FileTime(), _FileTime(), _FileTime()
            ok = ctypes.windll.kernel32.GetSystemTimes(
                ctypes.byref(idle), ctypes.byref(kernel), ctypes.byref(user)
            )
            if not ok:
                return None
            # Kernel time already includes the idle time.
            total = kernel.value() + user.value()
            return total - idle.value(), total

        first = (self._proc / "stat").read_text().splitlines()[0].split()
        numbers = [int(part) for part in first[1:]]
        total = sum(numbers)
        idle = numbers[3] + (numbers[4] if len(numbers) > 4 else 0)
        return total - idle, total

    def _cpu(self) -> int | None:
        try:
            now = self._ticks()
        except (OSError, ValueError, IndexError, AttributeError):
            return None

        if now is None:
            return None

        with self._lock:
            before, self._last = self._last, now

        busy, total = now
        if before is None:
            return round(100 * busy / total) if total else None

        span = total - before[1]
        if span <= 0:
            return None

        return max(0, min(100, round(100 * (busy - before[0]) / span)))
