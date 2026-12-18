"""When EON came into being, and how old it is.

Why it is persisted rather than computed
----------------------------------------
The honest source of a birth date is the creation time of the oldest
file in the source tree — but that answer moves. A reinstall, a fresh
clone, a copy to another drive, and every file gets a new creation
time, so EON's age would silently reset to zero. That is worse than not
knowing.

So the date is worked out once, written to ``data/birth.json``, and
read from there forever after. The file is small and worth keeping: it
is the one piece of state that cannot be regenerated.

Which timestamp is used
-----------------------
On Windows ``st_ctime`` is the file's *creation* time, which is exactly
what "when was this written" means. On Linux the same field is metadata
change time and is useless for this, so ``st_birthtime`` is preferred
where the platform offers it and modification time is the fallback.
Taking the minimum across the source tree gives the earliest moment any
part of EON existed.

Requires: Python 3.12+ (no extra packages)
"""

from __future__ import annotations

import json
import sys
from datetime import date, datetime
from pathlib import Path

#: Where the birth date is remembered.
DEFAULT_BIRTH_PATH = Path("data/birth.json")

#: Folders searched for the oldest source file, in the order they are
#: tried. ``src`` first because it holds the code; the others catch a
#: project whose entry point predates its package.
_SOURCE_DIRS = ("src", "tests", ".")

#: File types considered. Excludes data, caches and generated files,
#: whose timestamps say nothing about when EON was written.
_SOURCE_SUFFIXES = (".py", ".md", ".json", ".txt")


def _creation_time(path: Path) -> float | None:
    """The moment a file was created, as a Unix timestamp.

    Returns ``None`` when the platform will not say, so the caller can
    skip it rather than guess.
    """
    try:
        stat = path.stat()
    except OSError:
        return None

    birth = getattr(stat, "st_birthtime", None)

    if birth:
        return float(birth)

    # On Windows st_ctime is creation; elsewhere it is inode change and
    # would report the last chmod rather than the file's beginning.
    if sys.platform == "win32":
        return float(stat.st_ctime)

    return float(stat.st_mtime)


def find_earliest_source_time(root: Path | None = None) -> datetime | None:
    """The creation time of the oldest source file in the project.

    Args:
        root: Project root. Defaults to the current working directory,
            which is where EON is launched from.

    Returns:
        The earliest timestamp found, or ``None`` if nothing could be
        read.
    """
    base = Path(root) if root is not None else Path.cwd()
    earliest: float | None = None

    for folder in _SOURCE_DIRS:
        directory = base / folder

        if not directory.is_dir():
            continue

        try:
            candidates = directory.rglob("*")
        except OSError:
            continue

        for path in candidates:
            if not path.is_file() or path.suffix not in _SOURCE_SUFFIXES:
                continue

            # Skip the virtualenv and caches: a wheel's own files are
            # not part of EON's history.
            if any(part in {".venv", ".venv_new", "venv", "__pycache__", ".git"}
                   for part in path.parts):
                continue

            moment = _creation_time(path)

            if moment is None:
                continue

            if earliest is None or moment < earliest:
                earliest = moment

        # The first folder that yielded anything is authoritative; the
        # others are only there for projects laid out differently.
        if earliest is not None:
            break

    if earliest is None:
        return None

    return datetime.fromtimestamp(earliest)


class EonAge:
    """Remembers when EON first came into being, and says how old it is.

    Args:
        path: Where the birth date is stored.
        root: Project root to search on first run. Defaults to the
            working directory.
    """

    def __init__(
        self,
        path: Path | str = DEFAULT_BIRTH_PATH,
        root: Path | str | None = None,
    ) -> None:
        self._path = Path(path)
        self._root = Path(root) if root is not None else None
        self._born: datetime | None = None
        self._load_or_create()

    # ---- storage -----------------------------------------------------

    def _load_or_create(self) -> None:
        """Reads the stored date, or works it out and stores it."""
        stored = self._read()

        if stored is not None:
            self._born = stored
            return

        discovered = find_earliest_source_time(self._root) or datetime.now()

        # Truncate to the second before storing, so the value in memory
        # is byte-identical to the one on disk and a reload compares
        # equal rather than differing by microseconds.
        self._born = discovered.replace(microsecond=0)
        self._write(self._born)

    def _read(self) -> datetime | None:
        try:
            raw = json.loads(self._path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None

        value = raw.get("born")

        if not isinstance(value, str):
            return None

        try:
            return datetime.fromisoformat(value)
        except ValueError:
            return None

    def _write(self, moment: datetime) -> None:
        """Stores the date. A failure here is not fatal — the age is
        still known for this run, it just will not survive a restart."""
        try:
            self._path.parent.mkdir(parents=True, exist_ok=True)
            self._path.write_text(
                json.dumps(
                    {
                        "born": moment.isoformat(timespec="seconds"),
                        "note": (
                            "EON's first recorded moment. Delete this file "
                            "to recalculate from the oldest source file."
                        ),
                    },
                    indent=2,
                )
                + "\n",
                encoding="utf-8",
            )
        except OSError:
            return

    # ---- reading -----------------------------------------------------

    @property
    def born(self) -> datetime:
        """The moment EON first came into being."""
        return self._born or datetime.now()

    def age_days(self) -> int:
        """Whole days since then, counting partial days as zero."""
        return max(0, (datetime.now() - self.born).days)

    def describe(self) -> str:
        """A spoken-length sentence about age.

        Deliberately exact on the first day — "I am zero days old" is a
        strange thing to hear on the day something is made.
        """
        born = self.born
        delta = datetime.now() - born
        days = max(0, delta.days)
        date_text = f"{born.day} {born.strftime('%B %Y')}"

        if days == 0:
            hours = int(delta.total_seconds() // 3600)

            if hours == 0:
                return f"I first came online today, on {date_text}."

            unit = "hour" if hours == 1 else "hours"
            return f"I first came online today, {hours} {unit} ago, on {date_text}."

        if days == 1:
            return f"I first came online on {date_text}, so I am one day old."

        years, remainder = divmod(days, 365)
        parts = [f"I first came online on {date_text}"]

        if years:
            year_text = "one year" if years == 1 else f"{years} years"
            parts.append(f"so I am {year_text} and {remainder} days old")

            if remainder == 0:
                parts[-1] = f"so I am {year_text} old"
        else:
            parts.append(f"so I am {days} days old")

        return ", ".join(parts) + "."

    def context_note(self) -> str:
        """A system-prompt section stating the birth date.

        A model with no clock will invent an age. One line in the prompt
        is cheaper than a tool call, and it is the kind of fact that
        should never be guessed.
        """
        born = self.born

        return (
            "\n\nYour own history\n"
            "----------------\n"
            f"You first came online on {born.day} {born.strftime('%B %Y')} "
            f"at {born.strftime('%H:%M')}.\n"
            f"That makes you {self.age_days()} days old today.\n"
            "If asked when you were made or how old you are, answer from "
            "these lines. Never guess an age.\n"
        )

    def as_dict(self) -> dict:
        """The age as data, for the activity log or an API response."""
        born = self.born

        return {
            "born": born.isoformat(timespec="seconds"),
            "age_days": self.age_days(),
            "born_date": date(born.year, born.month, born.day).isoformat(),
        }
