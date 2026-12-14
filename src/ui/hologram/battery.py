"""Reads the laptop's battery level, and polls it in the background.

Why ctypes rather than a package
--------------------------------
``psutil`` would do this, but it is not installed, and one number does
not justify a dependency — especially on a machine where a native
library is already blocked by Application Control. ``GetSystemPowerStatus``
is a two-struct call into kernel32 that has existed since Windows NT.

What it does when there is no battery
-------------------------------------
Desktops report "no battery" rather than zero. That distinction matters:
zero means "about to die" and should light up the body panel, while "no
battery" should leave it blank. ``read_battery`` returns ``None`` for the
latter, and the poller simply clears the readout.

Requires: Python 3.12+ (no extra packages)
"""

from __future__ import annotations

import ctypes
import sys
import threading
from collections.abc import Callable


class _PowerStatus(ctypes.Structure):
    """The Win32 ``SYSTEM_POWER_STATUS`` structure.

    Field order and types must match the C definition exactly; the
    underscores are only there because ``type`` is a builtin name.
    """

    _fields_ = [
        ("ACLineStatus", ctypes.c_ubyte),
        ("BatteryFlag", ctypes.c_ubyte),
        ("BatteryLifePercent", ctypes.c_ubyte),
        ("SystemStatusFlag", ctypes.c_ubyte),
        ("BatteryLifeTime", ctypes.c_ulong),
        ("BatteryFullLifeTime", ctypes.c_ulong),
    ]


#: ``BatteryLifePercent`` when Windows cannot report a level.
_UNKNOWN_PERCENT = 255

#: ``BatteryFlag`` bit meaning "no system battery".
_NO_BATTERY = 128

#: ``ACLineStatus`` when plugged in.
_ON_MAINS = 1


def read_battery() -> tuple[int, bool] | None:
    """Reads the battery, or ``None`` on a machine without one.

    Returns:
        ``(percent, charging)``, or ``None`` if there is no battery, the
        level is unreadable, or this is not Windows.
    """
    if sys.platform != "win32":
        return None

    status = _PowerStatus()

    try:
        if not ctypes.windll.kernel32.GetSystemPowerStatus(ctypes.byref(status)):
            return None
    except (AttributeError, OSError):
        return None

    if status.BatteryFlag & _NO_BATTERY:
        return None

    if status.BatteryLifePercent == _UNKNOWN_PERCENT:
        return None

    return int(status.BatteryLifePercent), status.ACLineStatus == _ON_MAINS


class BatteryWatcher:
    """Polls the battery and reports changes on a background thread.

    Args:
        on_change: Called with ``(percent, charging)`` when the level
            moves by at least ``step`` percent, or with ``None`` when the
            battery disappears (a desktop, or a docked laptop reporting
            no cell). Never called for an unchanged reading.
        interval_seconds: How often to poll. Battery moves slowly; ten
            seconds is generous and costs nothing.
        step: The smallest change worth reporting.
    """

    def __init__(
        self,
        on_change: Callable[[tuple[int, bool] | None], None],
        interval_seconds: float = 10.0,
        step: int = 1,
    ) -> None:
        self._on_change = on_change
        self._interval = max(1.0, interval_seconds)
        self._step = max(1, step)

        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._last: tuple[int, bool] | None = None
        self._reported = False

    def start(self) -> None:
        """Starts polling in the background; returns immediately."""
        if self._thread is not None:
            return

        self._stop.clear()
        self._thread = threading.Thread(
            target=self._run,
            name="eon-battery",
            daemon=True,
        )
        self._thread.start()

    def stop(self) -> None:
        """Stops polling and waits briefly for the thread to finish."""
        self._stop.set()

        if self._thread is not None:
            self._thread.join(timeout=2.0)
            self._thread = None

    def _run(self) -> None:
        while not self._stop.wait(self._interval):
            reading = read_battery()

            if not self._worth_reporting(reading):
                continue

            self._last = reading
            self._reported = True

            try:
                self._on_change(reading)
            except Exception:
                # A display update must never take the poller down with
                # it; the next tick will try again.
                pass

    def _worth_reporting(self, reading: tuple[int, bool] | None) -> bool:
        """Whether this reading differs enough to be worth drawing.

        The first reading is always reported, so the panel is right
        from the moment EON starts rather than after the first percent
        of drift.
        """
        if not self._reported:
            return True

        if reading is None or self._last is None:
            return reading != self._last

        percent, charging = reading
        last_percent, last_charging = self._last

        return charging != last_charging or abs(percent - last_percent) >= self._step
