"""A record of what EON actually did, so it can be asked later.

Why this exists
---------------
Everything else EON does is visible while it happens — a reply on
screen, a hologram change, a spoken sentence. Actions are the exception:
a click, a file moved, a volume changed, a reminder fired. If you were
looking elsewhere when it happened, there is no way to find out
afterwards, and no way to tell a successful action from a silent
failure.

So every action is written down as it completes, with whether it worked
and what it touched.

Format
------
JSON Lines — one JSON object per line, appended. Chosen over a database
because it is append-only (a crash mid-write loses at most the last
line), readable with ``tail``, and needs no migration when a field is
added. At a few hundred actions a day it stays under a megabyte for
years.

What is *not* recorded
----------------------
Passphrases, message bodies, clipboard contents and anything typed into
a field. The log answers "what did it do", not "what did it see" — the
two are different, and only the first is safe to keep.

Threading: ``record`` takes a lock, so the executor, the proactive loop
and the voice thread can all write to it.

Requires: Python 3.12+ (no extra packages)
"""

from __future__ import annotations

import json
import threading
from dataclasses import asdict, dataclass, field
from datetime import datetime, timedelta
from pathlib import Path

#: Where the log lives. Ignored by git along with the rest of ``data/``.
DEFAULT_LOG_PATH = Path("data/activity.jsonl")

#: How long entries are kept. Long enough to answer "last week", short
#: enough that the file never becomes something to manage.
RETENTION_DAYS = 90


@dataclass
class Activity:
    """One thing EON did.

    Attributes:
        when: When it finished, ISO 8601 local time.
        kind: The action type — ``click``, ``weather``, ``reminder``,
            ``file``, ``voice``, ``chat``. Kept short and lowercase so
            the log can be counted by it.
        summary: One line a person can read, e.g. ``Clicked Save``.
        success: Whether it worked. A failure is the interesting case.
        detail: Why it failed, or what it touched. Never anything
            private — see the module docstring.
    """

    when: str
    kind: str
    summary: str
    success: bool = True
    detail: str = ""


@dataclass
class ActivityLog:
    """Appends actions to a file and answers questions about them.

    Args:
        path: Where to write. Created, with its parent, on first use.
        retention_days: Entries older than this are dropped on the first
            write of each run — a cheap prune rather than a scheduler.
    """

    path: Path = field(default=DEFAULT_LOG_PATH)
    retention_days: int = RETENTION_DAYS

    def __post_init__(self) -> None:
        self._lock = threading.Lock()
        self._pruned = False

    # ---- writing -----------------------------------------------------

    def record(
        self,
        kind: str,
        summary: str,
        *,
        success: bool = True,
        detail: str = "",
    ) -> None:
        """Appends one action.

        Never raises: a log that can break the thing it is logging is
        worse than no log. A failed write is swallowed deliberately.
        """
        entry = Activity(
            when=datetime.now().isoformat(timespec="seconds"),
            kind=kind.strip().lower()[:24] or "other",
            summary=summary.strip()[:200],
            success=bool(success),
            detail=detail.strip()[:300],
        )

        try:
            with self._lock:
                self.path.parent.mkdir(parents=True, exist_ok=True)

                if not self._pruned:
                    self._pruned = True
                    self._prune()

                with self.path.open("a", encoding="utf-8") as handle:
                    handle.write(json.dumps(asdict(entry)) + "\n")
        except OSError:
            return

    def _prune(self) -> None:
        """Rewrites the file without entries older than the retention.

        Called once per process, on the first write. Reading the whole
        file is fine at this size; if it ever stops being fine, the fix
        is to rotate rather than to parse more cleverly.
        """
        if not self.path.exists():
            return

        cutoff = datetime.now() - timedelta(days=self.retention_days)
        kept = []

        try:
            for line in self.path.read_text(encoding="utf-8").splitlines():
                if not line.strip():
                    continue

                try:
                    entry = json.loads(line)
                    when = datetime.fromisoformat(entry.get("when", ""))
                except (ValueError, TypeError):
                    continue

                if when >= cutoff:
                    kept.append(line)
        except OSError:
            return

        try:
            self.path.write_text("\n".join(kept) + ("\n" if kept else ""), encoding="utf-8")
        except OSError:
            return

    # ---- reading -----------------------------------------------------

    def entries(self, since: datetime | None = None) -> list[Activity]:
        """Returns recorded actions, oldest first.

        Args:
            since: Ignore anything before this moment. ``None`` reads
                the whole file.
        """
        if not self.path.exists():
            return []

        found = []

        try:
            text = self.path.read_text(encoding="utf-8")
        except OSError:
            return []

        for line in text.splitlines():
            if not line.strip():
                continue

            try:
                raw = json.loads(line)
                when = datetime.fromisoformat(raw.get("when", ""))
            except (ValueError, TypeError):
                continue

            if since is not None and when < since:
                continue

            found.append(
                Activity(
                    when=raw.get("when", ""),
                    kind=raw.get("kind", "other"),
                    summary=raw.get("summary", ""),
                    success=bool(raw.get("success", True)),
                    detail=raw.get("detail", ""),
                )
            )

        return found

    def today(self) -> list[Activity]:
        """Everything done since midnight."""
        midnight = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        return self.entries(since=midnight)

    def recent(self, count: int = 10) -> list[Activity]:
        """The last ``count`` actions, oldest first."""
        return self.entries()[-max(1, count):]

    # ---- answering ---------------------------------------------------

    def describe_today(self) -> str:
        """A spoken-length answer to "what have you done today".

        Written to be read aloud: short sentences, failures first,
        because those are the ones worth hearing.
        """
        actions = self.today()

        if not actions:
            return "Nothing yet today. I have been waiting."

        failures = [a for a in actions if not a.success]
        lines = [f"I have done {len(actions)} things today."]

        if failures:
            lines.append(f"{len(failures)} of them failed.")

            for action in failures[-3:]:
                reason = f" — {action.detail}" if action.detail else ""
                lines.append(f"{action.summary} did not work{reason}.")

        counts: dict[str, int] = {}

        for action in actions:
            counts[action.kind] = counts.get(action.kind, 0) + 1

        summary = ", ".join(
            f"{count} {kind}" for kind, count in sorted(counts.items(), key=lambda kv: -kv[1])
        )
        lines.append(f"That is {summary}.")

        if not failures:
            latest = actions[-1]
            lines.append(f"The last thing was: {latest.summary}.")

        return " ".join(lines)

    def describe_recent(self, count: int = 5) -> str:
        """A spoken-length answer to "what did you just do"."""
        actions = self.recent(count)

        if not actions:
            return "I have not done anything yet."

        parts = []

        for action in actions:
            verdict = "" if action.success else " (failed)"

            try:
                moment = datetime.fromisoformat(action.when).strftime("%H:%M")
            except ValueError:
                moment = "earlier"

            parts.append(f"{moment} {action.summary}{verdict}.")

        return " ".join(parts)
