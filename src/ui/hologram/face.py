"""The hologram character: a small robot with a screen for a face.

Replaces the earlier dial. There are no rings, no bezel and no rotating
arcs — just a compact robot: a rounded head with a rectangular screen
set into it, a simple torso beneath, and a soft glow behind the whole
thing. The screen is where the personality lives, which is the idea
borrowed from EMO-style companion robots: a face drawn on a small
screen can be far more expressive than a physical one, because nothing
has to be moulded or moved.

Original artwork throughout — rectangles, rounded corners and
gradients built from scratch. No character's design is reproduced; the
colours come from the active hologram palette, so the robot follows
whatever theme is set rather than hard-coding a scheme.

What moves:
    - **Expression** — idle, listening, thinking, speaking, happy,
      concerned — shapes the eyes (open, squinted, narrowed) and lifts
      or lowers the brows.
    - **Blinking** — every few seconds, easing closed and open.
    - **Looking** — the pupils drift slowly so the face never freezes.
    - **Speaking** — a row of small level bars along the bottom of the
      screen, driven by the same activity value the glow uses.
    - **Hover** — the whole character brightens slightly. Deliberately
      *not* an expression change: reacting to the pointer with a
      personality shift gets tiring, a small lift does not.

Threading: everything here runs on the Qt thread that owns the widget.
``advance`` is called from the overlay's timer, ``paint`` from its
paint event.

Requires: Python 3.12+, PySide6
"""

from __future__ import annotations

import math
import random
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from enum import Enum

from PySide6.QtCore import QPointF, QRectF, Qt
from PySide6.QtGui import QColor, QPainter, QPainterPath, QPen, QRadialGradient

from src.ui.hologram.body import Activity, BodyDisplay, HologramBody
from src.ui.hologram.effects import HologramEffects
from src.ui.hologram.motion import HeadMotion
from src.ui.hologram.theme import HologramPalette


class FaceExpression(str, Enum):
    """The states the face can hold.

    A ``str`` enum so a value can travel through a Qt ``Signal(str)``
    without a lookup table on either side.

    The set is deliberately broad: a companion robot that can only look
    neutral and busy reads as a status light, not a companion. These are
    the emotions people actually read off a screen face at a glance.
    """

    IDLE = "idle"
    HAPPY = "happy"
    LOVE = "love"
    EXCITED = "excited"
    CURIOUS = "curious"
    THINKING = "thinking"
    LISTENING = "listening"
    SPEAKING = "speaking"
    SLEEPY = "sleepy"
    SURPRISED = "surprised"
    SAD = "sad"
    ANGRY = "angry"


class EyeStyle(str, Enum):
    """How the eyes are drawn — the single strongest expression cue.

    A screen face has no mouth to work with and no eyelids to mould, so
    the *shape* of the eye is doing most of the emotional work: arcs up
    read as delight, flat lines as drowsiness, inward slants as anger.
    """

    ROUND = "round"    # normal open eyes
    HAPPY = "happy"    # upward arcs — ^ ^
    FLAT = "flat"      # narrow lines, sleepy or thinking
    ANGRY = "angry"    # inward slants
    WIDE = "wide"      # larger, startled or excited
    HEART = "heart"    # hearts, for love


@dataclass(frozen=True)
class _Shape:
    """How one expression shapes the screen face.

    ``eye_style`` picks the eye drawing, ``eye_height`` scales it,
    ``brow_lift`` raises the brows (negative lowers them toward a
    frown), ``brow_tilt`` angles them, and ``glow`` scales the screen
    brightness so a delighted face is literally brighter than a sad one.
    """

    eye_style: EyeStyle
    eye_height: float
    brow_lift: float
    brow_tilt: float
    glow: float


_SHAPES: dict[FaceExpression, _Shape] = {
    FaceExpression.IDLE: _Shape(EyeStyle.ROUND, 1.00, 0.00, 0.00, 1.00),
    FaceExpression.HAPPY: _Shape(EyeStyle.HAPPY, 0.80, 0.16, 0.30, 1.30),
    FaceExpression.LOVE: _Shape(EyeStyle.HEART, 1.15, 0.20, 0.26, 1.45),
    FaceExpression.EXCITED: _Shape(EyeStyle.WIDE, 1.30, 0.22, 0.34, 1.40),
    FaceExpression.CURIOUS: _Shape(EyeStyle.WIDE, 1.15, 0.14, 0.28, 1.20),
    FaceExpression.THINKING: _Shape(EyeStyle.FLAT, 0.55, -0.08, -0.26, 0.85),
    FaceExpression.LISTENING: _Shape(EyeStyle.ROUND, 1.12, 0.10, 0.22, 1.15),
    FaceExpression.SPEAKING: _Shape(EyeStyle.ROUND, 1.00, 0.05, 0.08, 1.10),
    FaceExpression.SLEEPY: _Shape(EyeStyle.FLAT, 0.35, -0.04, -0.10, 0.65),
    FaceExpression.SURPRISED: _Shape(EyeStyle.WIDE, 1.45, 0.26, 0.10, 1.25),
    FaceExpression.SAD: _Shape(EyeStyle.ROUND, 0.85, -0.18, -0.36, 0.70),
    FaceExpression.ANGRY: _Shape(EyeStyle.ANGRY, 0.75, -0.16, -0.42, 1.05),
}


class HologramFace:
    """Draws the robot and keeps its blink, drift and speech bars running.

    Attributes:
        expression: The expression currently held.
        _blink: 0.0 (open) .. 1.0 (closed), eased so it reads as a blink.
        _hover: 0.0 .. 1.0, eased toward 1 while the pointer is over it.
        _bars: Heights of the speaking level bars, 0.0 .. 1.0 each.
    """

    #: How long a blink takes, closing and opening again.
    _BLINK_SECONDS = 0.16

    #: Range the wait between blinks is drawn from, in seconds.
    _BLINK_MIN_WAIT = 2.6
    _BLINK_MAX_WAIT = 7.4

    #: How many level bars the speaking meter shows.
    _BAR_COUNT = 5

    #: How long the eyes keep following after the pointer stops.
    _POINTER_HOLD_SECONDS = 2.0

    #: Range between idle behaviours, in seconds. Long enough that the
    #: robot is mostly still, short enough that a pattern never forms.
    _IDLE_MIN_WAIT = 30.0
    _IDLE_MAX_WAIT = 60.0

    #: How long the eyes take to open on start and close on shutdown.
    _WAKE_SECONDS = 1.1
    _SLEEP_SECONDS = 0.8

    #: How long an outcome expression holds before reverting.
    _OUTCOME_SECONDS = 1.6

    #: Seconds without interaction before the eyes go drowsy.
    _DROWSY_AFTER = 20 * 60.0

    #: The same, late at night, when a robot has every reason to nod off.
    _DROWSY_AFTER_NIGHT = 5 * 60.0

    #: How long a tap acknowledgement and a double-tap delight hold.
    _TAP_SECONDS = 0.8
    _DOUBLE_TAP_SECONDS = 1.5

    #: How far the eyes drop while a tool is running, as a fraction of
    #: the eye height. Enough to read as "looking at its own panel",
    #: not enough to look like it has fallen asleep.
    _WORKING_DROP = 0.30

    def __init__(
        self,
        seed: int | None = None,
        now: Callable[[], datetime] = datetime.now,
    ) -> None:
        self._random = random.Random(seed)
        self._now = now

        self._motion = HeadMotion(self._random)
        self._effects = HologramEffects()
        self._feeling = FaceExpression.IDLE
        self._feeling_left = 0.0
        self._was_drowsy = False

        self._expression = FaceExpression.IDLE

        self._body = HologramBody()
        self._clock_revision = 0

        self._speaking = False
        self._blink = 0.0
        self._blink_wait = self._random.uniform(self._BLINK_MIN_WAIT, self._BLINK_MAX_WAIT)
        self._blink_running = False

        self._drift_phase = self._random.uniform(0.0, math.tau)
        self._pointer_x = 0.0
        self._pointer_y = 0.0
        self._pointer_target_x = 0.0
        self._pointer_target_y = 0.0
        self._pointer_hold = 0.0

        self._idle_wait = self._random.uniform(self._IDLE_MIN_WAIT, self._IDLE_MAX_WAIT)
        self._idle_kind = ""
        self._idle_left = 0.0
        self._idle_glance = 0.0

        self._awake = 0.0
        self._sleeping = False

        self._outcome = ""
        self._outcome_left = 0.0

        self._tap = ""
        self._tap_left = 0.0
        self._bump = 0.0

        self._working = False
        self._working_glance = 0.0
        self._idle_seconds = 0.0
        self._drowsy = 0.0
        self._mouth_phase = 0.0
        self._hover = 0.0
        self._hover_target = 0.0

        self._bars = [0.0] * self._BAR_COUNT
        self._bar_phases = [
            self._random.uniform(0.0, math.tau) for _ in range(self._BAR_COUNT)
        ]

    # ---- state -------------------------------------------------------

    @property
    def expression(self) -> FaceExpression:
        """The expression currently being held."""
        return self._expression

    @property
    def _shape(self) -> _Shape:
        """The shape actually drawn, after hover and speech override it.

        Precedence is deliberate: speaking beats hovering, hovering beats
        whatever was set explicitly. A robot that stops showing it is
        talking because a pointer drifted over it would be worse than one
        that ignores the pointer.
        """
        # A feeling the conversation just caused outranks everything: it
        # is the whole point of reacting, and it is brief.
        if self._feeling_left > 0.0:
            return _SHAPES[self._feeling]

        if self._speaking:
            return _SHAPES[FaceExpression.SPEAKING]

        # An outcome outranks hover: a pointer drifting over the robot
        # should not hide the fact that the thing it just tried failed.
        if self._outcome == "success":
            return _SHAPES[FaceExpression.HAPPY]

        if self._outcome == "failure":
            return _SHAPES[FaceExpression.SAD]

        if self._tap == "double":
            return _SHAPES[FaceExpression.LOVE]

        if self._tap == "tap":
            return _SHAPES[FaceExpression.CURIOUS]

        if self._hover > 0.5:
            return _SHAPES[FaceExpression.CURIOUS]

        return _SHAPES[self._expression]

    def set_expression(self, expression: FaceExpression | str) -> None:
        """Changes the expression. Unknown values fall back to idle."""
        try:
            resolved = FaceExpression(expression)
        except ValueError:
            resolved = FaceExpression.IDLE

        self._expression = resolved

    def set_hovered(self, hovered: bool) -> None:
        """Reacts to the pointer moving over the character.

        The reaction is an expression — a curious, wide-eyed look —
        layered on top of whatever was set explicitly, so it never
        destroys the caller's intent. Speech outranks it (see
        ``_shape``).
        """
        self._hover_target = 1.0 if hovered else 0.0

    def set_pointer(self, x: float, y: float) -> None:
        """Aims the pupils at a point, given as -1..1 from the centre.

        Eased rather than snapped: eyes that jump straight to the
        cursor read as a machine tracking a target. A little lag and
        overshoot is what makes them read as looking.

        Args:
            x: -1 is the far left of the window, +1 the far right.
            y: -1 is the top, +1 the bottom.
        """
        target_x = max(-1.0, min(1.0, x))
        target_y = max(-1.0, min(1.0, y))

        # Only movement re-arms the gaze. A cursor parked on the
        # screen is not something to stare at, and eyes locked on a
        # still pointer read as a tracking device rather than a face.
        #
        # A threshold, not equality: these are floats derived from
        # pixel positions, so sub-pixel wobble would otherwise count
        # as movement and keep the eyes locked on forever.
        self._idle_seconds = 0.0

        if (
            abs(target_x - self._pointer_target_x)
            + abs(target_y - self._pointer_target_y)
            > 0.01
        ):
            self._pointer_hold = self._POINTER_HOLD_SECONDS

        self._pointer_target_x = target_x
        self._pointer_target_y = target_y

    def wake(self) -> None:
        """Opens the eyes from closed. Called when the overlay appears."""
        self._sleeping = False
        self._awake = 0.0

    def sleep(self) -> None:
        """Closes the eyes. Called when EON is shutting down."""
        self._sleeping = True

    def set_outcome(self, outcome: str) -> None:
        """Flashes a reaction to what just happened.

        Args:
            outcome: ``"success"`` or ``"failure"``; anything else clears.
        """
        self._outcome = outcome if outcome in {"success", "failure"} else ""
        self._outcome_left = self._OUTCOME_SECONDS if self._outcome else 0.0

        # Success earns a little celebration, failure a shake of the head.
        if self._outcome == "success":
            self._effects.sparkle()
            self._motion.trigger("nod")
        elif self._outcome == "failure":
            self._motion.trigger("shake")

    def react(self, gesture: str) -> None:
        """Reacts to a click on the robot.

        Args:
            gesture: ``"tap"`` for a single click, ``"double"`` for a
                double click. Anything else is ignored.

        A single tap is deliberately small — an acknowledgement, not a
        performance — because the second click is where the delight
        lives, and it needs somewhere to go.
        """
        if gesture == "double":
            self._tap = "double"
            self._tap_left = self._DOUBLE_TAP_SECONDS
            self._bump = 1.0
        elif gesture == "tap":
            self._tap = "tap"
            self._tap_left = self._TAP_SECONDS
            self._bump = 1.0

        self._idle_seconds = 0.0

    def feel(self, expression: FaceExpression | str, seconds: float = 2.5) -> None:
        """Holds an expression for a few seconds, whatever else is going on.

        Args:
            expression: A ``FaceExpression`` value. Unknown ones are ignored.
            seconds: How long to hold it before going back.
        """
        try:
            self._feeling = FaceExpression(expression)
        except ValueError:
            return

        self._feeling_left = max(0.0, seconds)
        self._idle_seconds = 0.0

    def gesture(self, name: str) -> None:
        """Plays a head gesture: nod, shake, hop, stretch or wink."""
        self._motion.trigger(name)
        self._idle_seconds = 0.0

    def alert(self, kind: str) -> None:
        """Draws attention: a pulsing glow and a hop.

        Args:
            kind: What happened, e.g. ``"timer"`` or ``"reminder"``. Every
                kind looks the same for now; the name is there so they can
                diverge without changing callers.
        """
        self._effects.pulse()
        self._motion.trigger("hop")
        self._idle_seconds = 0.0

    def set_working(self, working: bool) -> None:
        """Notes that a tool is running, so the eyes can look at the panel.

        A robot that stares straight ahead while it works looks idle; one
        that glances down at its own body looks busy. This is the whole
        trick, and it costs a single offset on the pupil.
        """
        self._working = bool(working)
        self._idle_seconds = 0.0

    def advance(self, dt: float, speaking: bool, activity: float) -> None:
        """Steps the animation forward by ``dt`` seconds.

        Args:
            dt: Seconds since the last call. Clamped, so a stalled
                timer cannot make the blink jump or the bars thrash.
            speaking: Whether EON is producing speech, which drives the
                level bars.
            activity: The overlay's eased 0..1 speaking intensity.
        """
        dt = max(0.0, min(dt, 0.25))

        self._speaking = speaking

        # Wake and sleep are one number: how open the eyes are. Sleeping
        # runs it down, waking runs it up, and paint multiplies the eye
        # height by it — so the eyes close rather than vanishing.
        target = 0.0 if self._sleeping else 1.0
        rate = dt / max(0.01, self._SLEEP_SECONDS if self._sleeping else self._WAKE_SECONDS)
        self._awake += max(-rate, min(rate, target - self._awake))

        if self._tap_left > 0.0:
            self._tap_left -= dt

            if self._tap_left <= 0.0:
                self._tap = ""

        # The bump is a quick out-and-back, not a decay: a companion that
        # grows and stays grown ends up a different size every click.
        self._bump = max(0.0, self._bump - dt * 4.0)

        if self._outcome_left > 0.0:
            self._outcome_left -= dt

            if self._outcome_left <= 0.0:
                self._outcome = ""

        self._advance_idle(dt)

        # Drowsiness is earned by quiet, not guessed from the clock: any
        # interaction resets the counter, so the eyes only droop after
        # twenty minutes of genuinely nothing happening.
        if speaking or self._working:
            self._idle_seconds = 0.0
        else:
            self._idle_seconds += dt

        target_drowsy = 1.0 if self._idle_seconds > self._drowsy_after() else 0.0
        self._drowsy += (target_drowsy - self._drowsy) * min(1.0, dt * 0.6)

        # The working glance eases in and out rather than snapping, so
        # the eyes travel to the panel the way a person's would.
        target_glance = 1.0 if self._working else 0.0
        self._working_glance += (target_glance - self._working_glance) * min(1.0, dt * 6.0)

        # Follow the pointer while it is moving; look forward again once
        # it has been still for a couple of seconds. The easing lives here
        # rather than in set_pointer so it is frame-rate independent —
        # set_pointer is called once per tick, and the tick rate is
        # configurable.
        if self._pointer_hold > 0.0:
            self._pointer_hold -= dt
            self._pointer_x += (
                self._pointer_target_x - self._pointer_x
            ) * min(1.0, dt * 13.0)
            self._pointer_y += (
                self._pointer_target_y - self._pointer_y
            ) * min(1.0, dt * 13.0)
        else:
            self._pointer_x += (0.0 - self._pointer_x) * min(1.0, dt * 3.0)
            self._pointer_y += (0.0 - self._pointer_y) * min(1.0, dt * 3.0)

        self._advance_blink(dt)
        self._advance_bars(dt, speaking, activity)

        self._body.set_activity(self._activity_now(speaking))
        self._body.advance(dt)

        if self._feeling_left > 0.0:
            self._feeling_left -= dt

        # Waking from a doze earns a stretch. Two thresholds, so hovering
        # around the edge cannot trigger it repeatedly.
        if self._drowsy > 0.5:
            self._was_drowsy = True
        elif self._drowsy < 0.3 and self._was_drowsy:
            self._was_drowsy = False
            self._motion.trigger("stretch")

        self._motion.advance(dt)
        self._effects.set_asleep(self._sleeping or self._drowsy > 0.5)
        self._effects.set_weather(self._weather_effect())
        self._effects.set_warning(self._body.low_battery)
        self._effects.advance(dt)

        self._hover += (self._hover_target - self._hover) * min(1.0, dt * 9.0)
        self._drift_phase = (self._drift_phase + dt * 0.35) % math.tau

    def _activity_now(self, speaking: bool) -> Activity:
        """The panel's movement, matching what the eyes are doing."""
        if speaking:
            return Activity.SPEAKING

        if self._expression is FaceExpression.LISTENING:
            return Activity.LISTENING

        if self._expression is FaceExpression.THINKING:
            return Activity.THINKING

        return Activity.NONE

    def _advance_idle(self, dt: float) -> None:
        """Runs the occasional unscripted behaviour.

        A loop with three fixed states is learned in about a minute. This
        adds nothing new to the vocabulary — a glance, a double blink, an
        antenna twitch — but choosing *when* at random is what stops the
        eye finding the pattern.
        """
        if self._idle_left > 0.0:
            self._idle_left -= dt

            if self._idle_left <= 0.0:
                self._idle_kind = ""
                self._idle_glance = 0.0

            return

        self._idle_wait -= dt

        if self._idle_wait > 0.0:
            return

        self._idle_wait = self._random.uniform(self._IDLE_MIN_WAIT, self._IDLE_MAX_WAIT)
        self._idle_kind = self._random.choice(("glance", "double_blink", "antenna"))

        if self._idle_kind == "glance":
            self._idle_glance = self._random.choice((-0.85, 0.85))
            self._idle_left = 0.9
        elif self._idle_kind == "double_blink":
            self._idle_left = 0.45
            self._blink_wait = 0.0
        else:
            self._idle_left = 0.5

    def _advance_blink(self, dt: float) -> None:
        if self._blink_running:
            self._blink += dt / self._BLINK_SECONDS

            if self._blink >= 1.0:
                self._blink_running = False
                self._blink = 0.0
                self._blink_wait = self._random.uniform(
                    self._BLINK_MIN_WAIT, self._BLINK_MAX_WAIT
                )

            return

        # Drowsy eyes blink slowly — the same blink, further apart.
        self._blink_wait -= dt * (1.0 - 0.55 * self._drowsy)

        if self._blink_wait <= 0.0:
            self._blink_running = True
            self._blink = 0.0

    def _advance_bars(self, dt: float, speaking: bool, activity: float) -> None:
        """Moves the level bars.

        Each bar has its own phase so the meter looks like speech rather
        than a single block pulsing — the same trick the dial's
        indicator dots used, applied to something readable.
        """
        for index in range(self._BAR_COUNT):
            if not speaking:
                self._bars[index] += (0.0 - self._bars[index]) * min(1.0, dt * 7.0)
                continue

            self._bar_phases[index] = (
                self._bar_phases[index] + dt * (6.5 + index * 1.3)
            ) % math.tau

            wave = 0.5 + 0.5 * math.sin(self._bar_phases[index])
            target = wave * (0.45 + 0.55 * activity)

            self._bars[index] += (target - self._bars[index]) * min(1.0, dt * 16.0)

    # ---- painting -----------------------------------------------------

    def paint(
        self,
        painter: QPainter,
        center: QPointF,
        radius: float,
        palette: HologramPalette,
        reminder_text: str = "",
        reminder_seconds: float | None = None,
        clock_text: str = "",
        clock_revision: int = 0,
        clock_kept: bool = False,
    ) -> None:
        """Draws the robot, centred on ``center``.

        Args:
            painter: The overlay's painter, already antialiased.
            center: Where the character sits.
            radius: Half the widget's shorter side — everything scales
                from it, so the character grows and shrinks with the
                window.
            palette: The active palette; the robot follows the theme.
            reminder_text: Message for a pending reminder, if any.
            reminder_seconds: Seconds until it fires, or ``None``.
            clock_text: The time to show on the body, or empty for none.
            clock_revision: Goes up each time the time is asked for.
            clock_kept: The time is only being left up.
        """
        self._body.set_clock(
            clock_text,
            fresh=clock_revision != self._clock_revision,
            kept=clock_kept,
        )
        self._clock_revision = clock_revision

        # A tap swells the whole robot by two percent and settles back.
        # Applied to the radius rather than the widget, so nothing about
        # the window or its mask changes.
        if self._bump > 0.0:
            radius *= 1.0 + 0.02 * math.sin(self._bump * math.pi)

        self._paint_glow(painter, center, radius, palette)
        self._effects.paint_behind(painter, center, radius, palette, self._brightness())

        head_w = radius * 1.42
        head_h = radius * 0.94
        head_center = QPointF(center.x(), center.y() - radius * 0.16)

        self._paint_torso(painter, center, radius, palette, head_h)

        # Gestures move the head only; the body stays put.
        painter.save()
        self._apply_head_motion(painter, head_center, head_w, head_h)
        self._paint_head(painter, head_center, head_w, head_h, palette)
        self._paint_screen(
            painter,
            head_center,
            head_w,
            head_h,
            palette,
            reminder_text,
            reminder_seconds,
        )
        self._paint_antenna(painter, head_center, head_w, head_h, palette)
        self._effects.paint_front(painter, head_center, head_w, head_h, palette)
        painter.restore()

    def _apply_head_motion(
        self,
        painter: QPainter,
        head_center: QPointF,
        head_w: float,
        head_h: float,
    ) -> None:
        """Moves and stretches the painter for this frame's head gesture."""
        motion = self._motion

        painter.translate(motion.dx * head_w, motion.dy * head_h)

        if motion.stretch != 1.0:
            # Grow upward from the neck, narrowing slightly, like a stretch.
            anchor = QPointF(head_center.x(), head_center.y() + head_h / 2.0)
            painter.translate(anchor)
            painter.scale(1.0 - (motion.stretch - 1.0) * 0.4, motion.stretch)
            painter.translate(-anchor.x(), -anchor.y())

    def _is_night(self, start: int, end: int) -> bool:
        hour = self._now().hour
        return hour >= start or hour < end

    def _drowsy_after(self) -> float:
        """Seconds of quiet before the eyes droop: sooner late at night."""
        return self._DROWSY_AFTER_NIGHT if self._is_night(23, 5) else self._DROWSY_AFTER

    def _weather_effect(self) -> str:
        """The weather backdrop, with a moon in place of a sun after dark."""
        kind = self._body.weather_kind

        if kind == "sun" and self._is_night(19, 6):
            return "moon"

        return kind

    def _brightness(self) -> float:
        """Overall brightness, raised a little while hovered."""
        return 1.0 + 0.35 * self._hover

    def _paint_glow(
        self,
        painter: QPainter,
        center: QPointF,
        radius: float,
        palette: HologramPalette,
    ) -> None:
        """A soft halo behind the character.

        This is what keeps it looking like a hologram rather than a
        sticker on the desktop, now that the dial's rings are gone.
        """
        intensity = (0.55 + 0.35 * self._hover) * self._shape.glow

        gradient = QRadialGradient(center, radius * 1.25)
        inner = QColor(palette.glow)
        inner.setAlphaF(min(1.0, 0.34 * intensity))
        outer = QColor(palette.glow)
        outer.setAlphaF(0.0)
        gradient.setColorAt(0.0, inner)
        gradient.setColorAt(1.0, outer)

        painter.setPen(Qt.NoPen)
        painter.setBrush(gradient)
        painter.drawEllipse(center, radius * 1.25, radius * 1.25)

    def _paint_torso(
        self,
        painter: QPainter,
        center: QPointF,
        radius: float,
        palette: HologramPalette,
        head_h: float,
    ) -> None:
        """A simple body under the head, with the status panel on it."""
        body_w = radius * 0.92
        body_h = radius * 0.58
        body_rect = QRectF(
            center.x() - body_w / 2.0,
            center.y() + head_h * 0.42,
            body_w,
            body_h,
        )

        line = QColor(palette.accent)
        line.setAlphaF(min(1.0, 0.55 * self._brightness()))
        painter.setPen(QPen(line, max(1.2, radius * 0.014)))
        painter.setBrush(Qt.NoBrush)
        painter.drawRoundedRect(body_rect, radius * 0.16, radius * 0.16)

        if self._body.current is not BodyDisplay.EMPTY:
            self._body.paint(painter, body_rect, palette, self._brightness())
            return

        # Nothing to report: the plain chest light.
        light = QColor(palette.particle)
        light.setAlphaF(min(1.0, 0.85 * self._brightness() * self._shape.glow))
        painter.setPen(Qt.NoPen)
        painter.setBrush(light)
        painter.drawEllipse(body_rect.center(), radius * 0.055, radius * 0.055)

    def _paint_head(
        self,
        painter: QPainter,
        head_center: QPointF,
        head_w: float,
        head_h: float,
        palette: HologramPalette,
    ) -> None:
        """The head shell: a rounded rectangle, filled faintly."""
        shell = QRectF(
            head_center.x() - head_w / 2.0,
            head_center.y() - head_h / 2.0,
            head_w,
            head_h,
        )

        fill = QColor(palette.ring)
        fill.setAlphaF(min(1.0, 0.20 * self._brightness()))
        painter.setBrush(fill)

        line = QColor(palette.accent)
        line.setAlphaF(min(1.0, 0.75 * self._brightness()))
        painter.setPen(QPen(line, max(1.4, head_h * 0.030)))
        painter.drawRoundedRect(shell, head_h * 0.26, head_h * 0.26)

    def _paint_screen(
        self,
        painter: QPainter,
        head_center: QPointF,
        head_w: float,
        head_h: float,
        palette: HologramPalette,
        reminder_text: str,
        reminder_seconds: float | None,
    ) -> None:
        """The face screen, and everything drawn on it."""
        inset_x = head_w * 0.09
        inset_y = head_h * 0.13
        screen = QRectF(
            head_center.x() - head_w / 2.0 + inset_x,
            head_center.y() - head_h / 2.0 + inset_y,
            head_w - inset_x * 2.0,
            head_h - inset_y * 2.0,
        )

        # A darker screen so the bright face reads against it — the
        # single biggest reason the earlier hollow-eyed version looked
        # unsettling was a face with no ground behind it.
        glass = QColor(palette.glow).darker(320)
        glass.setAlphaF(min(1.0, 0.80 * self._brightness()))
        painter.setBrush(glass)
        painter.setPen(Qt.NoPen)
        painter.drawRoundedRect(screen, head_h * 0.16, head_h * 0.16)

        if reminder_seconds is not None:
            self._paint_countdown(painter, screen, palette, reminder_text, reminder_seconds)
            return

        self._paint_eyes(painter, screen, palette)
        self._paint_brows(painter, screen, palette)

        if any(bar > 0.04 for bar in self._bars):
            self._paint_bars(painter, screen, palette)

    def _paint_eyes(
        self,
        painter: QPainter,
        screen: QRectF,
        palette: HologramPalette,
    ) -> None:
        """Two bright eyes with pupils and catch-lights."""
        eye_w = screen.width() * 0.21
        eye_h_base = screen.height() * 0.46 * self._shape.eye_height
        drowsy_scale = 1.0 - 0.45 * self._drowsy
        eye_h = max(
            0.0,
            eye_h_base * (1.0 - 0.88 * self._blink) * self._awake * drowsy_scale,
        )
        gap = screen.width() * 0.13
        eye_y = screen.center().y() - screen.height() * 0.04

        # The pointer steers; the idle wander keeps the face alive when
        # the cursor is still. Both are scaled small — a screen face has
        # no eye sockets, so a large offset reads as a sliding sticker.
        wander = math.sin(self._drift_phase) * 0.30
        glance = self._idle_glance if self._idle_kind == "glance" else 0.0
        drift = (self._pointer_x * 0.70 + glance * 0.55 + wander) * eye_w * 0.30

        eye_colour = QColor(palette.particle)
        eye_colour.setAlphaF(min(1.0, 0.95 * self._brightness() * self._shape.glow))

        style = self._shape.eye_style

        for side in (-1.0, 1.0):
            cx = screen.center().x() + side * (eye_w / 2.0 + gap / 2.0)

            if style is EyeStyle.HEART:
                self._paint_heart_eye(painter, QPointF(cx, eye_y), eye_w, eye_colour)
                continue

            if style is EyeStyle.HAPPY:
                self._paint_arc_eye(painter, QPointF(cx, eye_y), eye_w, side, eye_colour)
                continue

            if style is EyeStyle.FLAT:
                self._paint_line_eye(painter, QPointF(cx, eye_y), eye_w, eye_h, side, eye_colour)
                continue

            # A wink: one eye closes into an upturned arc, the other stays open.
            if self._motion.wink > 0.5 and side == self._motion.wink_side:
                self._paint_arc_eye(painter, QPointF(cx, eye_y), eye_w, side, eye_colour)
                continue

            self._paint_round_eye(
                painter,
                QPointF(cx, eye_y),
                eye_w,
                eye_h,
                drift,
                side,
                eye_colour,
                palette,
                slanted=style is EyeStyle.ANGRY,
            )

    def _paint_round_eye(
        self,
        painter: QPainter,
        centre: QPointF,
        eye_w: float,
        eye_h: float,
        drift: float,
        side: float,
        colour: QColor,
        palette: HologramPalette,
        slanted: bool = False,
    ) -> None:
        """An open eye: rounded white, pupil, catch-light.

        ``slanted`` tilts the top edge inward, which is the whole
        difference between a neutral eye and an angry one.
        """
        painter.setPen(Qt.NoPen)
        painter.setBrush(colour)

        if slanted:
            # A quadrilateral rather than a rounded rect: the inward
            # slope is what reads as a frown, and no amount of corner
            # rounding gives you that.
            slope = eye_h * 0.42
            path = QPainterPath()
            inner = centre.x() - side * eye_w / 2.0
            outer = centre.x() + side * eye_w / 2.0
            path.moveTo(inner, centre.y() - eye_h / 2.0 + slope)
            path.lineTo(outer, centre.y() - eye_h / 2.0)
            path.lineTo(outer, centre.y() + eye_h / 2.0)
            path.lineTo(inner, centre.y() + eye_h / 2.0)
            path.closeSubpath()
            painter.drawPath(path)
        else:
            painter.drawRoundedRect(
                QRectF(
                    centre.x() - eye_w / 2.0,
                    centre.y() - eye_h / 2.0,
                    eye_w,
                    eye_h,
                ),
                eye_w * 0.42,
                eye_w * 0.42,
            )

        if eye_h < eye_w * 0.34:
            return

        pupil_w = eye_w * 0.42
        pupil_h = min(eye_h * 0.80, pupil_w * 1.25)
        look_y = (
            eye_h * 0.06
            + self._pointer_y * eye_h * 0.16
            + eye_h * self._WORKING_DROP * self._working_glance
        )
        pupil = QPointF(centre.x() + drift, centre.y() + look_y)

        ink = QColor(palette.glow).darker(340)
        ink.setAlphaF(0.95)
        painter.setBrush(ink)
        painter.drawEllipse(pupil, pupil_w / 2.0, pupil_h / 2.0)

        sparkle = QColor(palette.particle).lighter(140)
        sparkle.setAlphaF(min(1.0, 0.9 * self._brightness()))
        painter.setBrush(sparkle)
        painter.drawEllipse(
            QPointF(pupil.x() + pupil_w * 0.16, pupil.y() - pupil_h * 0.18),
            pupil_w * 0.17,
            pupil_w * 0.17,
        )

    def _paint_arc_eye(
        self,
        painter: QPainter,
        centre: QPointF,
        eye_w: float,
        side: float,
        colour: QColor,
    ) -> None:
        """A closed, upturned eye — the ^ ^ that reads as delight.

        No pupil: a happy eye that is still looking at you looks
        attentive, not pleased. The curve alone carries it.
        """
        painter.setBrush(Qt.NoBrush)
        painter.setPen(
            QPen(colour, max(2.0, eye_w * 0.20), Qt.SolidLine, Qt.RoundCap)
        )

        path = QPainterPath()
        path.moveTo(centre.x() - eye_w / 2.0, centre.y() + eye_w * 0.16)
        path.quadTo(
            centre.x(),
            centre.y() - eye_w * 0.40,
            centre.x() + eye_w / 2.0,
            centre.y() + eye_w * 0.16,
        )
        painter.drawPath(path)

    def _paint_line_eye(
        self,
        painter: QPainter,
        centre: QPointF,
        eye_w: float,
        eye_h: float,
        side: float,
        colour: QColor,
    ) -> None:
        """A narrow line, angled slightly down at the outer edge.

        Sleepy and thinking both use it; the difference between them is
        the brow and the screen brightness, not the eye.
        """
        painter.setBrush(Qt.NoBrush)
        painter.setPen(
            QPen(colour, max(1.8, eye_w * 0.15), Qt.SolidLine, Qt.RoundCap)
        )

        drop = min(eye_w * 0.18, max(1.0, eye_h * 0.5))
        painter.drawLine(
            QPointF(centre.x() - eye_w / 2.0, centre.y() - drop),
            QPointF(centre.x() + eye_w / 2.0, centre.y() + drop * 0.4),
        )

    def _paint_heart_eye(
        self,
        painter: QPainter,
        centre: QPointF,
        eye_w: float,
        colour: QColor,
    ) -> None:
        """A filled heart, for the love expression.

        Two arcs meeting at a point at the bottom — the simplest shape
        that reads unambiguously as a heart at this size.
        """
        width = eye_w * 0.62
        height = eye_w * 0.58
        top = centre.y() - height * 0.45
        bottom = centre.y() + height * 0.55

        path = QPainterPath()
        path.moveTo(centre.x(), bottom)
        path.cubicTo(
            centre.x() - width,
            top + height * 0.35,
            centre.x() - width * 0.45,
            top - height * 0.25,
            centre.x(),
            top + height * 0.18,
        )
        path.cubicTo(
            centre.x() + width * 0.45,
            top - height * 0.25,
            centre.x() + width,
            top + height * 0.35,
            centre.x(),
            bottom,
        )

        painter.setPen(Qt.NoPen)
        painter.setBrush(colour)
        painter.drawPath(path)

    def _paint_brows(
        self,
        painter: QPainter,
        screen: QRectF,
        palette: HologramPalette,
    ) -> None:
        """Short arcs above the eyes.

        ``brow_tilt`` rotates each arc — outward-up reads friendly,
        inward-down reads worried — and ``brow_lift`` raises the pair.
        """
        brow_w = screen.width() * 0.19
        gap = screen.width() * 0.13
        eye_w = screen.width() * 0.21
        base_y = screen.center().y() - screen.height() * (0.30 + self._shape.brow_lift * 0.5)
        rise = screen.height() * 0.07 * self._shape.brow_tilt

        colour = QColor(palette.particle)
        colour.setAlphaF(min(1.0, 0.75 * self._brightness() * self._shape.glow))
        painter.setBrush(Qt.NoBrush)
        painter.setPen(QPen(colour, max(1.2, screen.height() * 0.045), Qt.SolidLine, Qt.RoundCap))

        for side in (-1.0, 1.0):
            cx = screen.center().x() + side * (eye_w / 2.0 + gap / 2.0)

            path = QPainterPath()
            path.moveTo(cx - brow_w / 2.0, base_y + side * rise)
            path.quadTo(
                cx,
                base_y - screen.height() * 0.06,
                cx + brow_w / 2.0,
                base_y - side * rise,
            )
            painter.drawPath(path)

    def _paint_bars(
        self,
        painter: QPainter,
        screen: QRectF,
        palette: HologramPalette,
    ) -> None:
        """A small level meter along the bottom of the screen.

        The stand-in for a mouth: it moves only while EON is speaking,
        and reads as "sound is coming out" without needing a face that
        mimes words.
        """
        bar_w = screen.width() * 0.035
        gap = bar_w * 1.4
        total = self._BAR_COUNT * bar_w + (self._BAR_COUNT - 1) * gap
        start_x = screen.center().x() - total / 2.0
        base_y = screen.bottom() - screen.height() * 0.10
        max_h = screen.height() * 0.20

        colour = QColor(palette.particle)
        colour.setAlphaF(min(1.0, 0.85 * self._brightness() * self._shape.glow))
        painter.setPen(Qt.NoPen)
        painter.setBrush(colour)

        for index, bar in enumerate(self._bars):
            height = max(bar_w, max_h * bar)
            x = start_x + index * (bar_w + gap)
            painter.drawRoundedRect(
                QRectF(x, base_y - height, bar_w, height),
                bar_w / 2.0,
                bar_w / 2.0,
            )

    def _paint_countdown(
        self,
        painter: QPainter,
        screen: QRectF,
        palette: HologramPalette,
        text: str,
        seconds_left: float,
    ) -> None:
        """The reminder countdown, shown on the screen in place of the face.

        Takes the whole screen rather than sharing it: a countdown and a
        pair of eyes competing for the same small rectangle reads as
        neither.
        """
        remaining = max(0.0, seconds_left)
        minutes, seconds = divmod(int(remaining + 0.5), 60)
        clock = f"{minutes}:{seconds:02d}"

        colour = QColor(palette.particle)
        colour.setAlphaF(min(1.0, 0.95 * self._brightness()))

        font = painter.font()
        font.setPointSizeF(max(8.0, screen.height() * 0.34))
        font.setBold(True)
        painter.setFont(font)
        painter.setPen(QPen(colour))

        painter.drawText(
            QRectF(
                screen.left(),
                screen.top() + screen.height() * 0.10,
                screen.width(),
                screen.height() * 0.50,
            ),
            Qt.AlignHCenter | Qt.AlignVCenter,
            clock,
        )

        if not text:
            return

        small = painter.font()
        small.setPointSizeF(max(6.0, screen.height() * 0.15))
        small.setBold(False)
        painter.setFont(small)

        label = QColor(palette.accent)
        label.setAlphaF(min(1.0, 0.85 * self._brightness()))
        painter.setPen(QPen(label))

        painter.drawText(
            QRectF(
                screen.left() + screen.width() * 0.08,
                screen.top() + screen.height() * 0.58,
                screen.width() * 0.84,
                screen.height() * 0.34,
            ),
            Qt.AlignHCenter | Qt.AlignTop | Qt.TextWordWrap,
            text,
        )

    def _paint_antenna(
        self,
        painter: QPainter,
        head_center: QPointF,
        head_w: float,
        head_h: float,
        palette: HologramPalette,
    ) -> None:
        """A short antenna with a tip that pulses.

        One small asymmetry stops the silhouette reading as a plain box,
        and the pulse doubles as an "I'm running" indicator.
        """
        top = head_center.y() - head_h / 2.0
        base_x = head_center.x() + head_w * 0.22
        tip = QPointF(base_x, top - head_h * 0.26)

        colour = QColor(palette.accent)
        colour.setAlphaF(min(1.0, 0.7 * self._brightness()))
        painter.setBrush(Qt.NoBrush)
        painter.setPen(QPen(colour, max(1.2, head_h * 0.028)))
        painter.drawLine(QPointF(base_x, top), tip)

        # The idle twitch: a quick side-to-side flick of the tip, only
        # while that idle behaviour is running.
        if self._idle_kind == "antenna" and self._idle_left > 0.0:
            wiggle = math.sin(self._idle_left * 42.0) * head_h * 0.05
            tip = QPointF(tip.x() + wiggle, tip.y())

        pulse = 0.5 + 0.5 * math.sin(self._drift_phase * 2.0)
        tip_colour = QColor(palette.particle)
        tip_colour.setAlphaF(min(1.0, (0.5 + 0.5 * pulse) * self._brightness()))

        painter.setPen(Qt.NoPen)
        painter.setBrush(tip_colour)
        painter.drawEllipse(tip, head_h * 0.045, head_h * 0.045)

    @property
    def body(self) -> HologramBody:
        """The body panel, so callers can set what it shows."""
        return self._body
