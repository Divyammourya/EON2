"""Effects drawn around the robot: sparkles, Zzz, weather, and alert pulses.

``HologramEffects`` keeps only timing and on/off state. Everything is a
pure function of a running clock, so no particle lists are stored and a
dropped frame never leaves anything stuck.

Drawn in two layers: ``paint_behind`` before the body (weather, pulses) and
``paint_front`` on top of the head (sparkles, Zzz), so the sparkles and Zzz
move with the head during a nod or hop.

Requires: Python 3.12+, PySide6
"""

from __future__ import annotations

import math

from PySide6.QtCore import QPointF, Qt
from PySide6.QtGui import QColor, QPainter, QPainterPath, QPen, QRadialGradient

from src.ui.hologram.theme import HologramPalette

#: Seconds the sparkles last, and the alert pulse lasts.
SPARKLE_SECONDS = 1.4
PULSE_SECONDS = 3.0

_RAIN_STREAKS = 16
_SPARKLES = 7


class HologramEffects:
    """Timing state for the decorative effects."""

    def __init__(self) -> None:
        self._clock = 0.0
        self._sparkle_left = 0.0
        self._pulse_left = 0.0
        self._weather = ""
        self._warning = False
        self._asleep = False
        self._sleep_fade = 0.0

    # ---- control -----------------------------------------------------

    def sparkle(self) -> None:
        self._sparkle_left = SPARKLE_SECONDS

    def pulse(self, seconds: float = PULSE_SECONDS) -> None:
        self._pulse_left = seconds

    def set_weather(self, kind: str) -> None:
        """``"rain"``, ``"sun"``, ``"moon"`` or empty for none."""
        self._weather = kind if kind in {"rain", "sun", "moon"} else ""

    def set_warning(self, warning: bool) -> None:
        self._warning = bool(warning)

    def set_asleep(self, asleep: bool) -> None:
        self._asleep = bool(asleep)

    def advance(self, dt: float) -> None:
        self._clock += dt
        self._sparkle_left = max(0.0, self._sparkle_left - dt)
        self._pulse_left = max(0.0, self._pulse_left - dt)
        target = 1.0 if self._asleep else 0.0
        self._sleep_fade += (target - self._sleep_fade) * min(1.0, dt * 2.5)

    @property
    def sparkling(self) -> bool:
        return self._sparkle_left > 0.0

    @property
    def pulsing(self) -> bool:
        return self._pulse_left > 0.0 or self._warning

    @property
    def weather(self) -> str:
        return self._weather

    @property
    def sleep_visible(self) -> bool:
        return self._sleep_fade > 0.05

    # ---- painting ----------------------------------------------------

    def paint_behind(
        self,
        painter: QPainter,
        center: QPointF,
        radius: float,
        palette: HologramPalette,
        brightness: float = 1.0,
    ) -> None:
        self._paint_pulse(painter, center, radius, palette)

        if self._weather == "rain":
            self._paint_rain(painter, center, radius, palette, brightness)
        elif self._weather == "sun":
            self._paint_sun(painter, center, radius, palette, brightness)
        elif self._weather == "moon":
            self._paint_moon(painter, center, radius, palette, brightness)

    def paint_front(
        self,
        painter: QPainter,
        head_center: QPointF,
        head_w: float,
        head_h: float,
        palette: HologramPalette,
    ) -> None:
        if self.sparkling:
            self._paint_sparkles(painter, head_center, head_w, head_h, palette)

        if self.sleep_visible:
            self._paint_zzz(painter, head_center, head_w, head_h, palette)

    def _paint_pulse(
        self, painter: QPainter, center: QPointF, radius: float, palette: HologramPalette
    ) -> None:
        """A breathing coloured halo: quick for an alert, slow for a warning."""
        if not self.pulsing:
            return

        if self._pulse_left > 0.0:
            strength = (0.5 + 0.5 * math.sin(self._clock * 7.0)) * min(1.0, self._pulse_left)
        else:
            strength = 0.8 * (0.5 + 0.5 * math.sin(self._clock * 3.2))

        inner = QColor(palette.accent)
        inner.setAlphaF(min(1.0, 0.70 * strength))
        outer = QColor(palette.accent)
        outer.setAlphaF(0.0)

        gradient = QRadialGradient(center, radius * 1.45)
        gradient.setColorAt(0.0, inner)
        gradient.setColorAt(1.0, outer)
        painter.setPen(Qt.NoPen)
        painter.setBrush(gradient)
        painter.drawEllipse(center, radius * 1.45, radius * 1.45)

    def _paint_rain(
        self,
        painter: QPainter,
        center: QPointF,
        radius: float,
        palette: HologramPalette,
        brightness: float,
    ) -> None:
        length = radius * 0.13

        for index in range(_RAIN_STREAKS):
            phase = (self._clock * 0.9 + index * 0.37) % 1.0
            x = center.x() - radius + ((index * 0.618) % 1.0) * radius * 2.0
            y = center.y() - radius + phase * radius * 2.0

            colour = QColor(palette.particle)
            colour.setAlphaF(min(1.0, 0.75 * math.sin(phase * math.pi) * brightness))
            painter.setPen(QPen(colour, max(1.2, radius * 0.016), Qt.SolidLine, Qt.RoundCap))
            painter.drawLine(QPointF(x, y), QPointF(x - length * 0.25, y + length))

    def _paint_sun(
        self,
        painter: QPainter,
        center: QPointF,
        radius: float,
        palette: HologramPalette,
        brightness: float,
    ) -> None:
        sun = QPointF(center.x() - radius * 0.72, center.y() - radius * 0.80)
        colour = QColor(palette.particle)
        colour.setAlphaF(min(1.0, 0.75 * brightness))

        painter.setPen(Qt.NoPen)
        painter.setBrush(colour)
        painter.drawEllipse(sun, radius * 0.12, radius * 0.12)

        painter.setPen(QPen(colour, max(1.2, radius * 0.016), Qt.SolidLine, Qt.RoundCap))

        for ray in range(8):
            angle = self._clock * 0.5 + ray * math.pi / 4.0
            start = QPointF(sun.x() + math.cos(angle) * radius * 0.18, sun.y() + math.sin(angle) * radius * 0.18)
            end = QPointF(sun.x() + math.cos(angle) * radius * 0.27, sun.y() + math.sin(angle) * radius * 0.27)
            painter.drawLine(start, end)

    def _paint_moon(
        self,
        painter: QPainter,
        center: QPointF,
        radius: float,
        palette: HologramPalette,
        brightness: float,
    ) -> None:
        moon = QPointF(center.x() - radius * 0.72, center.y() - radius * 0.80)
        colour = QColor(palette.particle)
        colour.setAlphaF(min(1.0, 0.75 * brightness))

        disc = QPainterPath()
        disc.addEllipse(moon, radius * 0.14, radius * 0.14)
        bite = QPainterPath()
        bite.addEllipse(QPointF(moon.x() + radius * 0.08, moon.y() - radius * 0.04), radius * 0.12, radius * 0.12)

        painter.setPen(Qt.NoPen)
        painter.setBrush(colour)
        painter.drawPath(disc.subtracted(bite))

    def _paint_sparkles(
        self,
        painter: QPainter,
        head_center: QPointF,
        head_w: float,
        head_h: float,
        palette: HologramPalette,
    ) -> None:
        elapsed = SPARKLE_SECONDS - self._sparkle_left

        for index in range(_SPARKLES):
            progress = max(0.0, min(1.0, (elapsed - index * 0.12) / 0.8))

            if progress <= 0.0 or progress >= 1.0:
                continue

            fade = math.sin(progress * math.pi)
            angle = index * 2.4
            reach = head_w * 0.56 + (index % 3) * head_h * 0.08 + progress * head_h * 0.10
            size = head_h * 0.075 * (0.5 + fade)
            spin = self._clock * 2.0 + index

            colour = QColor(palette.particle).lighter(130)
            colour.setAlphaF(min(1.0, fade))

            centre = QPointF(
                head_center.x() + math.cos(angle) * reach,
                head_center.y() + math.sin(angle) * reach * 0.75,
            )

            star = QPainterPath()

            for point in range(8):
                length = size if point % 2 == 0 else size * 0.3
                theta = spin + point * math.pi / 4.0
                spot = QPointF(centre.x() + math.cos(theta) * length, centre.y() + math.sin(theta) * length)

                if point == 0:
                    star.moveTo(spot)
                else:
                    star.lineTo(spot)

            star.closeSubpath()
            painter.setPen(Qt.NoPen)
            painter.setBrush(colour)
            painter.drawPath(star)

    def _paint_zzz(
        self,
        painter: QPainter,
        head_center: QPointF,
        head_w: float,
        head_h: float,
        palette: HologramPalette,
    ) -> None:
        font = painter.font()
        font.setBold(True)

        for letter in range(3):
            phase = (self._clock * 0.35 + letter / 3.0) % 1.0
            font.setPixelSize(max(8, int(head_h * (0.20 + 0.07 * letter))))
            painter.setFont(font)

            colour = QColor(palette.particle)
            colour.setAlphaF(min(1.0, math.sin(phase * math.pi) * 0.85 * self._sleep_fade))
            painter.setPen(QPen(colour))

            x = head_center.x() + head_w * 0.34 + phase * head_w * 0.16 + math.sin(phase * 5.0) * head_w * 0.02
            y = head_center.y() - head_h * 0.45 - phase * head_h * 0.45
            painter.drawText(QPointF(x, y), "z")
