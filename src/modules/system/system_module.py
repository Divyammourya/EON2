"""
System Module

Knows about the machine EON is running on. Besides the module lifecycle it
offers a `snapshot()` of the host (operating system, Python, CPU count and
free disk space) and a `health_check()` that fails when the disk is nearly
full, which would stop EON writing its memory and logs.
"""

from __future__ import annotations

import os
import platform
import shutil
import sys
from pathlib import Path

from src.core.logger import get_logger
from src.interfaces.module import Module

logger = get_logger("System")

MIN_FREE_BYTES = 100 * 1024 * 1024


class SystemModule(Module):

    def __init__(self, data_path: Path | str | None = None) -> None:
        """
        Args:
            data_path: A path on the disk EON writes to; the working
                directory by default.
        """
        self._data_path = Path(data_path) if data_path else Path.cwd()

    @property
    def name(self) -> str:
        return "System"

    def snapshot(self) -> dict:
        """
        Describe the host.

        Returns:
            ``os``, ``release``, ``python``, ``cpu_count``, and the disk's
            ``disk_free_bytes`` and ``disk_total_bytes`` (``None`` if the
            disk cannot be read).
        """
        free = total = None
        try:
            usage = shutil.disk_usage(self._data_path)
            free, total = usage.free, usage.total
        except OSError as error:
            logger.warning("Could not read disk usage for %s: %s", self._data_path, error)
        return {
            "os": platform.system(),
            "release": platform.release(),
            "python": sys.version.split()[0],
            "cpu_count": os.cpu_count(),
            "disk_free_bytes": free,
            "disk_total_bytes": total,
        }

    def initialize(self) -> None:
        logger.info("System initialized.")

    def start(self) -> None:
        info = self.snapshot()
        logger.info("System started on %s %s, Python %s.", info["os"], info["release"], info["python"])

    def stop(self) -> None:
        logger.info("System stopped.")

    def shutdown(self) -> None:
        logger.info("System shutdown.")

    def health_check(self) -> bool:
        """Healthy while the disk can be read and has room to write."""
        free = self.snapshot()["disk_free_bytes"]
        return free is not None and free >= MIN_FREE_BYTES
