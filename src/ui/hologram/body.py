"""What the robot's body shows.

The head is the personality; the body is the readout. A small panel on
the torso shows one thing at a time — the weather, a countdown, the
battery, a result — and clears itself when it goes stale, so the robot
never becomes a dashboard.

Why one panel and a priority order
----------------------------------
Six independent setters that each try to draw would fight over a
rectangle about 90 by 60 pixels. So there is a single panel, a single
current status, and an explicit priority when more than one is live:

    listening/thinking > what was just asked for > timer >
    kept clock and low-battery warning > speaking

Listening and thinking are brief and tell you EON heard you, so they win.
Among answers (weather, result, count, date, battery) the newest wins.
Speaking ranks last so an answer stays up while EON reads it out.

Why things expire
-----------------
A weather reading from twenty minutes ago is worse than no reading. So
each kind carries a lifetime and clears itself, which is what stops the
panel filling with yesterday's answers.

Original artwork — shapes and gradients built from scratch, colours
from the active hologram palette.

Threading: like the face, everything here runs on the Qt thread that
owns the widget. ``advance`` from the overlay's timer, ``paint`` from
its paint event.

Requires: Python 3.12+, PySide6
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from enum import Enum

from PySide6.QtCore import QPointF, QRectF, Qt
from PySide6.QtGui import QColor, QPainter, QPainterPath, QPen

from src.ui.hologram.theme import HologramPalette


class BodyDisplay(str, Enum):
    """What the body panel is currently showing."""

    EMPTY = "empty"
    WEATHER = "weather"
    TIMER = "timer"
    BATTERY = "battery"
    COUNT = "count"
    RESULT = "result"
    DATE = "date"
    CLOCK = "clock"
    ACTIVITY = "activity"


class Activity(str, Enum):
    """The three "busy" states, drawn as movement rather than text."""

    NONE = "none"
    LISTENING = "listening"
    THINKING = "thinking"
    SPEAKING = "speaking"


@dataclass
class _Entry:
    """One live status: what to draw, and when it goes stale."""

    kind: BodyDisplay
    headline: str = ""
    detail: str = ""
    #: 0.0 .. 1.0, only meaningful for TIMER and BATTERY.
    fraction: float = 0.0
    #: Seconds until it clears; ``None`` means it stays.
    expires_in: float | None = None
    #: Extra state the drawing needs (charging, alert, activity kind).
    flag: str = ""
    #: When it was set, relative to the others; newer is larger.
    stamp: int = 0


def _rank(entry: _Entry) -> tuple[int, int]:
    """Sort key for what to draw: the smallest wins."""
    if entry.kind is BodyDisplay.ACTIVITY:
        level = 4 if entry.headline == Activity.SPEAKING.value else 0
    elif entry.kind is BodyDisplay.TIMER:
        level = 2
    elif (entry.kind is BodyDisplay.BATTERY and entry.expires_in is None) or (
        entry.flag == "kept"
    ):
        level = 3  # left up in the background
    else:
        level = 1

    return level, -entry.stamp


@dataclass
class HologramBody:
    """Holds the live statuses and draws whichever one wins.

    Attributes:
        _entries: One entry per kind, replaced rather than appended, so
            setting the weather twice never stacks two readings.
        _clock: Seconds since construction, for the animated kinds.
    """

    _entries: dict[BodyDisplay, _Entry] = field(default_factory=dict)
    _clock: float = 0.0
    _fade: float = 0.0
    _stamp: int = 0

    def _store(self, entry: _Entry) -> None:
        self._stamp += 1
        entry.stamp = self._stamp
        self._entries[entry.kind] = entry

    # ---- setting -----------------------------------------------------

    def set_weather(
        self,
        headline: str,
        detail: str = "",
        *,
        alert: bool = False,
        seconds: float | None = 600.0,
    ) -> None:
        """Shows a temperature and condition, e.g. ``("16°", "light rain")``.

        Args:
            headline: The big text — a temperature, usually.
            detail: The small text — a condition.
            alert: Draw it in the warning colour (rain, a storm).
            seconds: How long it stays. A reading goes stale.
        """
        self._store(_Entry(
            BodyDisplay.WEATHER, headline, detail, 0.0, seconds, "alert" if alert else ""
        ))

    def set_timer(self, seconds_left: float, total_seconds: float) -> None:
        """Shows a countdown with a bar that shrinks as it runs down.

        Args:
            seconds_left: Remaining seconds.
            total_seconds: What it started at, for the bar's fraction.
                Zero or less is treated as "unknown", drawing a full bar.
        """
        fraction = 1.0 if total_seconds <= 0 else max(0.0, min(1.0, seconds_left / total_seconds))
        self._store(_Entry(
            BodyDisplay.TIMER, _clock_text(seconds_left), "", fraction, None
        ))

    def clear_timer(self) -> None:
        """Removes the countdown, e.g. when it fires."""
        self._entries.pop(BodyDisplay.TIMER, None)

    def set_battery(
        self,
        percent: int,
        *,
        charging: bool = False,
        seconds: float | None = None,
    ) -> None:
        """Shows the battery level, in the warning colour when low.

        Low is under 20 percent, which is the threshold people actually
        notice — anything higher is a number nobody needs to see.
        """
        level = max(0, min(100, int(percent)))
        self._store(_Entry(
            BodyDisplay.BATTERY,
            f"{level}%",
            "",
            level / 100.0,
            seconds,
            "charging" if charging else ("low" if level < 20 else ""),
        ))

    def clear_battery(self) -> None:
        """Removes the battery readout, e.g. on a desktop with no battery."""
        self._entries.pop(BodyDisplay.BATTERY, None)

    def set_count(self, value: str, label: str = "", *, seconds: float = 300.0) -> None:
        """Shows a small count, e.g. ``("3", "tasks")``."""
        self._store(_Entry(
            BodyDisplay.COUNT, value, label, 0.0, seconds
        ))

    def set_result(self, text: str, *, seconds: float = 300.0) -> None:
        """Shows a short answer, e.g. ``("= 450")``."""
        self._store(_Entry(
            BodyDisplay.RESULT, text, "", 0.0, seconds
        ))

    def set_date(self, text: str, *, seconds: float = 300.0) -> None:
        """Shows a date or time string, e.g. ``("Mon 14 Dec")``."""
        self._store(_Entry(
            BodyDisplay.DATE, text, "", 0.0, seconds
        ))

    def set_clock(self, text: str, *, fresh: bool = False, kept: bool = False) -> None:
        """Shows the time while ``text`` is non-empty.

        Args:
            text: The time, or empty to take it off the panel.
            fresh: The time was just asked for, so it outranks older answers.
            kept: It is only being left up, so it gives way to a timer.
        """
        entry = self._entries.get(BodyDisplay.CLOCK)

        if not text:
            self._entries.pop(BodyDisplay.CLOCK, None)
        elif entry is None or fresh:
            self._store(_Entry(BodyDisplay.CLOCK, text))
        else:
            entry.headline = text

        if text:
            self._entries[BodyDisplay.CLOCK].flag = "kept" if kept else ""

    def set_activity(self, activity: Activity | str) -> None:
        """Sets the ambient movement shown when nothing more specific is.

        ``listening`` draws sound bars, ``thinking`` three moving dots,
        ``speaking`` a waveform. ``none`` clears it.
        """
        try:
            resolved = Activity(activity)
        except ValueError:
            resolved = Activity.NONE

        if resolved is Activity.NONE:
            self._entries.pop(BodyDisplay.ACTIVITY, None)
            return

        entry = self._entries.get(BodyDisplay.ACTIVITY)

        if entry is None or entry.headline != resolved.value:
            self._store(_Entry(BodyDisplay.ACTIVITY, resolved.value))

    def clear(self) -> None:
        """Removes everything."""
        self._entries.clear()

    # ---- current -----------------------------------------------------

    @property
    def weather_kind(self) -> str:
        """The weather backdrop to draw, only while the reading is on show."""
        entry = self._entries.get(BodyDisplay.WEATHER)

        if entry is None or self.current is not BodyDisplay.WEATHER:
            return ""

        return weather_kind(entry.detail)

    @property
    def low_battery(self) -> bool:
        """Whether a standing low-battery warning is set."""
        entry = self._entries.get(BodyDisplay.BATTERY)
        return entry is not None and entry.flag == "low"

    @property
    def current(self) -> BodyDisplay:
        """Which kind is on screen right now."""
        if not self._entries:
            return BodyDisplay.EMPTY

        return min(self._entries.values(), key=_rank).kind

    def advance(self, dt: float) -> None:
        """Steps timers and expiry forward by ``dt`` seconds."""
        dt = max(0.0, min(dt, 0.25))
        self._clock += dt

        expired = []

        for kind, entry in self._entries.items():
            if entry.expires_in is None:
                continue

            entry.expires_in -= dt

            if entry.expires_in <= 0.0:
                expired.append(kind)

        for kind in expired:
            self._entries.pop(kind, None)

        # Fade in whichever is showing, so a new reading does not snap on.
        self._fade = min(1.0, self._fade + dt * 6.0) if self._entries else 0.0

    # ---- painting ----------------------------------------------------

    def paint(
        self,
        painter: QPainter,
        body: QRectF,
        palette: HologramPalette,
        brightness: float = 1.0,
    ) -> None:
        """Draws the winning status on the torso panel.

        Args:
            painter: The overlay's painter, already antialiased.
            body: The torso rectangle the panel sits inside.
            palette: The active palette.
            brightness: 1.0 normally, higher while hovered.
        """
        kind = self.current

        if kind is BodyDisplay.EMPTY:
            return

        entry = self._entries[kind]

        inset = body.height() * 0.10
        panel = body.adjusted(inset, inset, -inset, -inset)

        glass = QColor(palette.glow).darker(320)
        glass.setAlphaF(min(1.0, 0.85 * brightness * self._fade))
        painter.setPen(Qt.NoPen)
        painter.setBrush(glass)
        painter.drawRoundedRect(panel, inset * 1.5, inset * 1.5)

        if kind is BodyDisplay.TIMER:
            self._paint_timer(painter, panel, palette, entry, brightness)
        elif kind is BodyDisplay.BATTERY:
            self._paint_battery(painter, panel, palette, entry, brightness)
        elif kind is BodyDisplay.WEATHER:
            self._paint_weather(painter, panel, palette, entry, brightness)
        elif kind is BodyDisplay.ACTIVITY:
            self._paint_activity(painter, panel, palette, entry, brightness)
        else:
            self._paint_text(painter, panel, palette, entry, brightness)

    # ---- shared bits -------------------------------------------------

    def _ink(self, palette: HologramPalette, brightness: float, alert: bool = False) -> QColor:
        colour = QColor(palette.accent if alert else palette.particle)
        colour.setAlphaF(min(1.0, (0.95 if alert else 0.90) * brightness * self._fade))
        return colour

    def _fit_font(self, painter: QPainter, panel: QRectF, text: str, factor: float) -> None:
        """Sets a bold font sized to ``factor`` of the panel, shrunk to fit."""
        font = painter.font()
        font.setBold(True)
        font.setPixelSize(max(8, int(panel.height() * factor)))
        painter.setFont(font)

        width = painter.fontMetrics().horizontalAdvance(text)

        if width > panel.width() * 0.90 and width > 0:
            font.setPixelSize(
                max(8, int(font.pixelSize() * panel.width() * 0.90 / width))
            )
            painter.setFont(font)

    # ---- the kinds ---------------------------------------------------

    def _paint_text(
        self,
        painter: QPainter,
        panel: QRectF,
        palette: HologramPalette,
        entry: _Entry,
        brightness: float,
    ) -> None:
        """Plain text: results, dates and counts."""
        self._fit_font(painter, panel, entry.headline, 0.50)
        painter.setPen(QPen(self._ink(palette, brightness)))

        if entry.detail:
            painter.drawText(
                QRectF(panel.left(), panel.top(), panel.width(), panel.height() * 0.68),
                Qt.AlignCenter,
                entry.headline,
            )

            small = painter.font()
            small.setBold(False)
            small.setPixelSize(max(7, int(panel.height() * 0.22)))
            painter.setFont(small)
            painter.setPen(QPen(self._ink(palette, brightness * 0.75)))
            painter.drawText(
                QRectF(panel.left(), panel.top() + panel.height() * 0.62,
                       panel.width(), panel.height() * 0.34),
                Qt.AlignCenter,
                entry.detail,
            )
            return

        painter.drawText(panel, Qt.AlignCenter, entry.headline)

    def _paint_timer(
        self,
        painter: QPainter,
        panel: QRectF,
        palette: HologramPalette,
        entry: _Entry,
        brightness: float,
    ) -> None:
        """The countdown, with a bar that shrinks as it runs down.

        The bar is the point: a number tells you how long is left, a bar
        tells you that at a glance from across a room.
        """
        text_rect = QRectF(
            panel.left(), panel.top(), panel.width(), panel.height() * 0.66
        )
        self._fit_font(painter, text_rect, entry.headline, 0.78)
        painter.setPen(QPen(self._ink(palette, brightness)))
        painter.drawText(text_rect, Qt.AlignCenter, entry.headline)

        track_h = max(2.0, panel.height() * 0.10)
        track = QRectF(
            panel.left() + panel.width() * 0.10,
            panel.bottom() - track_h - panel.height() * 0.10,
            panel.width() * 0.80,
            track_h,
        )

        painter.setPen(Qt.NoPen)
        trough = QColor(palette.ring)
        trough.setAlphaF(0.35)
        painter.setBrush(trough)
        painter.drawRoundedRect(track, track_h / 2.0, track_h / 2.0)

        filled = QRectF(track.left(), track.top(), track.width() * entry.fraction, track.height())
        painter.setBrush(self._ink(palette, brightness))
        painter.drawRoundedRect(filled, track_h / 2.0, track_h / 2.0)

    def _paint_battery(
        self,
        painter: QPainter,
        panel: QRectF,
        palette: HologramPalette,
        entry: _Entry,
        brightness: float,
    ) -> None:
        """A battery outline, filled to the level, with the percentage."""
        low = entry.flag == "low"
        charging = entry.flag == "charging"

        body_w = panel.width() * 0.42
        body_h = panel.height() * 0.34
        battery = QRectF(
            panel.center().x() - body_w * 0.62,
            panel.center().y() - body_h * 0.55,
            body_w,
            body_h,
        )

        colour = self._ink(palette, brightness, alert=low or charging)

        painter.setBrush(Qt.NoBrush)
        painter.setPen(QPen(colour, max(1.0, body_h * 0.10)))
        painter.drawRoundedRect(battery, body_h * 0.22, body_h * 0.22)

        # The little terminal nub on the right, so it reads as a battery
        # rather than a rectangle.
        painter.setPen(Qt.NoPen)
        painter.setBrush(colour)
        nub_w = battery.height() * 0.16
        painter.drawRoundedRect(
            QRectF(battery.right(), battery.center().y() - battery.height() * 0.18,
                   nub_w, battery.height() * 0.36),
            nub_w * 0.5, nub_w * 0.5,
        )

        if entry.fraction > 0.0:
            pad = battery.width() * 0.10
            inner = battery.adjusted(pad, pad, -pad, -pad)
            painter.drawRoundedRect(
                QRectF(inner.left(), inner.top(),
                       max(1.0, inner.width() * entry.fraction), inner.height()),
                inner.height() * 0.2, inner.height() * 0.2,
            )

        text_rect = QRectF(
            panel.left(), battery.bottom() + panel.height() * 0.04,
            panel.width(), panel.height() * 0.26,
        )
        self._fit_font(painter, text_rect, entry.headline, 0.24)
        painter.setPen(QPen(colour))
        painter.drawText(text_rect, Qt.AlignCenter, entry.headline)

    def _paint_weather(
        self,
        painter: QPainter,
        panel: QRectF,
        palette: HologramPalette,
        entry: _Entry,
        brightness: float,
    ) -> None:
        """A glyph and the temperature.

        The glyph is deliberately crude — a disc for clear, an arc for
        rain — because at this size detail is noise. ``alert`` marks the
        conditions worth noticing without reading the number.
        """
        alert = entry.flag == "alert"
        colour = self._ink(palette, brightness, alert=alert)

        glyph_size = panel.height() * 0.34
        glyph_centre = QPointF(
            panel.left() + panel.width() * 0.28,
            panel.top() + panel.height() * 0.38,
        )

        painter.setPen(Qt.NoPen)
        painter.setBrush(colour)

        if alert:
            # Three falling strokes: rain, the one condition a person
            # actually wants to see from the corner of their eye.
            for offset in (-1.0, 0.0, 1.0):
                painter.drawRoundedRect(
                    QRectF(
                        glyph_centre.x() + offset * glyph_size * 0.42 - glyph_size * 0.07,
                        glyph_centre.y() - glyph_size * 0.10,
                        glyph_size * 0.14,
                        glyph_size * 0.72,
                    ),
                    glyph_size * 0.07,
                    glyph_size * 0.07,
                )
        else:
            painter.drawEllipse(glyph_centre, glyph_size * 0.42, glyph_size * 0.42)

        text_rect = QRectF(
            panel.left() + panel.width() * 0.50,
            panel.top(),
            panel.width() * 0.44,
            panel.height() * 0.70,
        )
        self._fit_font(painter, text_rect, entry.headline, 0.46)
        painter.setPen(QPen(colour))
        painter.drawText(text_rect, Qt.AlignCenter, entry.headline)

        if entry.detail:
            small = painter.font()
            small.setBold(False)
            small.setPixelSize(max(7, int(panel.height() * 0.17)))
            painter.setFont(small)
            width = painter.fontMetrics().horizontalAdvance(entry.detail)

            if width > panel.width() * 0.94:
                small.setPixelSize(max(6, int(small.pixelSize() * panel.width() * 0.94 / width)))
                painter.setFont(small)

            painter.setPen(QPen(self._ink(palette, brightness * 0.7, alert=alert)))
            painter.drawText(
                QRectF(panel.left(), panel.bottom() - panel.height() * 0.30,
                       panel.width(), panel.height() * 0.26),
                Qt.AlignCenter,
                entry.detail,
            )

    def _paint_activity(
        self,
        painter: QPainter,
        panel: QRectF,
        palette: HologramPalette,
        entry: _Entry,
        brightness: float,
    ) -> None:
        """Movement, not text: bars, dots, or a waveform."""
        colour = self._ink(palette, brightness)
        painter.setPen(Qt.NoPen)
        painter.setBrush(colour)

        cx = panel.center().x()
        cy = panel.center().y()

        if entry.headline == Activity.LISTENING.value:
            # Rising and falling bars, like a level meter.
            count = 5
            bar_w = panel.width() * 0.045
            gap = bar_w * 1.1
            total = count * bar_w + (count - 1) * gap
            max_h = panel.height() * 0.52

            for index in range(count):
                wave = 0.5 + 0.5 * math.sin(self._clock * 7.0 + index * 0.9)
                height = max(bar_w, max_h * wave)
                x = cx - total / 2.0 + index * (bar_w + gap)
                painter.drawRoundedRect(
                    QRectF(x, cy - height / 2.0, bar_w, height),
                    bar_w / 2.0, bar_w / 2.0,
                )
            return

        if entry.headline == Activity.THINKING.value:
            # Three dots, each at a different point in the same pulse.
            radius = panel.height() * 0.10
            spacing = radius * 3.2

            for index in range(3):
                phase = self._clock * 4.0 - index * 0.9
                lift = math.sin(phase) * panel.height() * 0.10
                painter.drawEllipse(
                    QPointF(cx + (index - 1) * spacing, cy + lift), radius, radius
                )
            return

        # Speaking: a single travelling waveform.
        path = QPainterPath()
        width = panel.width() * 0.72
        amplitude = panel.height() * 0.22
        steps = 24

        for step in range(steps + 1):
            x = cx - width / 2.0 + width * step / steps
            y = cy + math.sin(self._clock * 9.0 - step * 0.55) * amplitude * math.sin(
                math.pi * step / steps
            )

            if step == 0:
                path.moveTo(x, y)
            else:
                path.lineTo(x, y)

        painter.setBrush(Qt.NoBrush)
        painter.setPen(QPen(colour, max(1.2, panel.height() * 0.07), Qt.SolidLine, Qt.RoundCap))
        painter.drawPath(path)


def weather_kind(detail: str) -> str:
    """The backdrop a weather description calls for: rain, sun or none."""
    text = detail.lower()

    if any(word in text for word in ("rain", "drizzle", "shower", "thunder")):
        return "rain"

    if "clear" in text or "sunny" in text:
        return "sun"

    return ""


def _clock_text(seconds: float) -> str:
    """Formats a duration as ``M:SS``, or ``H:MM:SS`` past an hour."""
    total = int(max(0.0, seconds) + 0.5)
    minutes, secs = divmod(total, 60)
    hours, minutes = divmod(minutes, 60)

    if hours:
        return f"{hours}:{minutes:02d}:{secs:02d}"

    return f"{minutes}:{secs:02d}"
