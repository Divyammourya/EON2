// EON's face on the phone.
//
// The same robot as the desktop hologram, drawn on a canvas: a head with
// two eyes, a body panel, and the small reactions the desktop one has.
// It is driven from outside (setState, react, alert, ...) and knows
// nothing about the network, so the page decides what EON is doing and
// the face only shows it.

(function () {
  "use strict";

  // Logical drawing space. The canvas is scaled to fit, centred.
  const WIDTH = 300;
  const HEIGHT = 272;

  // The desktop's cyan theme.
  const RING = [80, 230, 230];
  const GLOW = [40, 210, 210];
  const PARTICLE = [150, 245, 245];
  const ACCENT = [200, 250, 250];

  const GESTURE_SECONDS = { nod: 0.7, shake: 0.7, hop: 0.55, wink: 0.5, stretch: 0.9 };

  // How each expression draws the eyes. A screen face has no mouth, so
  // the eye shape does nearly all of the emotional work.
  const LOOKS = {
    neutral: { eye: "round", tall: 1, wide: 1, brow: 0, slant: 0, drop: 0 },
    listening: { eye: "round", tall: 1.12, wide: 1.05, brow: 3, slant: 0, drop: 0 },
    happy: { eye: "happy" },
    love: { eye: "heart" },
    sad: { eye: "round", tall: 0.82, wide: 1, brow: 0, slant: 0.4, drop: 5 },
    surprised: { eye: "round", tall: 1.28, wide: 1.12, brow: 9, slant: 0, drop: 0 },
    sleepy: { eye: "flat" },
  };

  const colour = (rgb, alpha) => "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + alpha + ")";
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

  function roundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function heart(ctx, x, y, width) {
    const h = width * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.4);
    ctx.bezierCurveTo(x - width * 0.9, y - h * 0.1, x - width * 0.4, y - h * 0.8, x, y - h * 0.3);
    ctx.bezierCurveTo(x + width * 0.4, y - h * 0.8, x + width * 0.9, y - h * 0.1, x, y + h * 0.4);
    ctx.fill();
  }

  function star(ctx, x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.quadraticCurveTo(x, y, x + size, y);
    ctx.quadraticCurveTo(x, y, x, y + size);
    ctx.quadraticCurveTo(x, y, x - size, y);
    ctx.quadraticCurveTo(x, y, x, y - size);
    ctx.fill();
  }

  class EonHologram {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");

      this.state = "idle";          // idle | listening | thinking | speaking
      this.look = "neutral";        // an expression held for a while
      this.lookUntil = 0;
      this.gestures = [];
      this.sparkles = [];
      this.pulses = [];

      this.time = 0;
      this.blinkAt = 2.2;
      this.blinkStart = -1;
      this.blink = 0;
      this.winkSide = 1;

      this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      this.gaze = { x: 0, y: 0 };

      this.micLevel = 0;
      this.level = 0;
      this.levelSource = null;      // () => 0..1, the loudness of EON's voice

      this.activeAt = 0;
      this.drowsy = 0;
      this.awake = 1;
      this.glowBoost = 0;

      this.watch();
      this.start();
    }

    // --- what the page tells it --------------------------------------------

    setState(state) {
      this.state = state;
      if (state !== "idle") this.poke();
    }

    feel(name, seconds) {
      this.look = LOOKS[name] ? name : "neutral";
      this.lookUntil = this.time + (seconds || 2.5);
      this.poke();
    }

    gesture(name) {
      if (!GESTURE_SECONDS[name]) return;
      if (name === "wink") this.winkSide = Math.random() < 0.5 ? -1 : 1;
      this.gestures.push({ name: name, start: this.time });
      this.poke();
    }

    // Both reactions from one exchange: what was said, and how it went.
    react(reaction) {
      if (!reaction) return;
      if (reaction.expression) this.feel(reaction.expression, reaction.seconds);
      if (reaction.gesture) this.gesture(reaction.gesture);
      if (reaction.outcome === "success") {
        this.burst();
        this.gesture("nod");
      } else if (reaction.outcome === "failure") {
        this.feel("sad", 2.2);
        this.gesture("shake");
      }
    }

    // A reminder or timer: the glow pulses and the head hops.
    alert() {
      this.pulses.push({ start: this.time });
      this.gesture("hop");
    }

    // Anything the person does counts as company; it wakes a drowsy face.
    poke() {
      const wasDrowsy = this.drowsy > 0.5;
      this.activeAt = this.time;
      if (wasDrowsy) this.gestures.push({ name: "stretch", start: this.time });
    }

    setMicLevel(value) {
      this.micLevel = clamp(value, 0, 1);
    }

    burst() {
      for (let i = 0; i < 9; i++) {
        const angle = Math.random() * Math.PI * 2;
        this.sparkles.push({
          x: 150 + Math.cos(angle) * (60 + Math.random() * 40),
          y: 92 + Math.sin(angle) * (45 + Math.random() * 30),
          vy: -(14 + Math.random() * 16),
          size: 3 + Math.random() * 4,
          start: this.time + Math.random() * 0.25,
        });
      }
    }

    // --- plumbing ---------------------------------------------------------

    watch() {
      const canvas = this.canvas;

      window.addEventListener("pointermove", (event) => {
        const box = canvas.getBoundingClientRect();
        this.pointer.tx = clamp((event.clientX - (box.left + box.width / 2)) / (window.innerWidth / 2), -1, 1);
        this.pointer.ty = clamp((event.clientY - (box.top + box.height / 2)) / (window.innerHeight / 2), -1, 1);
      });

      const release = () => setTimeout(() => { this.pointer.tx = 0; this.pointer.ty = 0; }, 900);
      window.addEventListener("pointerup", release);
      window.addEventListener("pointercancel", release);

      // A tap is an acknowledgement; a second one soon after is delight.
      let lastTap = 0;
      canvas.addEventListener("click", () => {
        const now = performance.now();
        if (now - lastTap < 350) {
          this.feel("love", 2.5);
          this.burst();
        } else {
          this.feel("happy", 1.4);
          this.gesture("hop");
        }
        lastTap = now;
      });
    }

    start() {
      let previous = performance.now();

      const frame = (now) => {
        requestAnimationFrame(frame);
        const dt = Math.min((now - previous) / 1000, 0.1);

        // 30 frames a second is plenty for a face, and kinder to a battery.
        if (dt < 1 / 32) return;
        previous = now;

        if (!this.canvas.clientWidth || !this.canvas.clientHeight) return;
        this.update(dt);
        this.draw();
      };

      requestAnimationFrame(frame);
    }

    // --- movement ---------------------------------------------------------

    update(dt) {
      this.time += dt;

      if (this.look !== "neutral" && this.time > this.lookUntil) this.look = "neutral";

      this.updateBlink();
      this.updateDrowsiness(dt);

      this.pointer.x = ease(this.pointer.x, this.pointer.tx, 8, dt);
      this.pointer.y = ease(this.pointer.y, this.pointer.ty, 8, dt);

      const wander = Math.sin(this.time * 0.7) * 0.3;
      let wantX = this.pointer.x * 0.7 + wander;
      let wantY = this.pointer.y * 0.4;

      if (this.state === "thinking") {
        wantX = 0.55 + Math.sin(this.time * 1.3) * 0.25;
        wantY = -0.6;
      }

      this.gaze.x = ease(this.gaze.x, wantX, 6, dt);
      this.gaze.y = ease(this.gaze.y, wantY, 6, dt);

      this.awake = ease(this.awake, 1, 5, dt);

      const source = this.levelSource ? this.levelSource() : 0;
      let target = this.state === "listening" ? this.micLevel : source;

      // The phone's own voice has no level to read, so give it a rhythm.
      if (this.state === "speaking" && source < 0.02) {
        target = 0.28 * Math.abs(Math.sin(this.time * 10) * Math.sin(this.time * 2.3));
      }
      this.level = ease(this.level, target, 18, dt);

      this.gestures = this.gestures.filter((g) => this.time - g.start < GESTURE_SECONDS[g.name]);
      this.sparkles = this.sparkles.filter((s) => this.time - s.start < 1.3);
      this.pulses = this.pulses.filter((p) => this.time - p.start < 1.6);

      let glow = this.state === "idle" ? 0 : 0.18;
      this.pulses.forEach((p) => { glow = Math.max(glow, 0.7 * (1 - (this.time - p.start) / 1.6)); });
      this.glowBoost = ease(this.glowBoost, glow, 10, dt);
    }

    updateBlink() {
      if (this.blinkStart < 0 && this.time >= this.blinkAt) this.blinkStart = this.time;

      if (this.blinkStart >= 0) {
        const progress = (this.time - this.blinkStart) / 0.18;
        this.blink = progress >= 1 ? 0 : 1 - Math.abs(progress * 2 - 1);

        if (progress >= 1) {
          this.blinkStart = -1;
          this.blinkAt = this.time + 2.2 + Math.random() * 3.3;
        }
      }
    }

    updateDrowsiness(dt) {
      const hour = new Date().getHours();
      const night = hour >= 23 || hour < 5;
      const after = night ? 300 : 1200;
      const sleepy = this.state === "idle" && this.time - this.activeAt > after;
      this.drowsy = ease(this.drowsy, sleepy ? 1 : 0, 0.8, dt);
    }

    // The head's offset and stretch from whatever gestures are running.
    motion() {
      let dx = 0, dy = 0, stretch = 0, wink = 0;

      this.gestures.forEach((g) => {
        const p = (this.time - g.start) / GESTURE_SECONDS[g.name];
        if (g.name === "nod") dy += Math.sin(p * Math.PI * 2) * 7 * (1 - p);
        if (g.name === "shake") dx += Math.sin(p * Math.PI * 4) * 8 * (1 - p);
        if (g.name === "hop") dy -= Math.sin(p * Math.PI) * 16;
        if (g.name === "stretch") stretch = Math.sin(p * Math.PI) * 0.06;
        if (g.name === "wink") wink = Math.sin(p * Math.PI);
      });

      if (this.state === "speaking") dy += this.level * 3;

      return { dx: dx, dy: dy, stretch: stretch, wink: wink };
    }

    currentLook() {
      if (this.look !== "neutral") return LOOKS[this.look];
      if (this.drowsy > 0.6) return LOOKS.neutral;
      if (this.state === "listening") return LOOKS.listening;
      return LOOKS.neutral;
    }

    // --- painting ---------------------------------------------------------

    draw() {
      const canvas = this.canvas;
      const ratio = window.devicePixelRatio || 1;
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const ctx = this.ctx;
      const scale = Math.min(width / WIDTH, height / HEIGHT);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.setTransform(scale, 0, 0, scale, (width - WIDTH * scale) / 2, (height - HEIGHT * scale) / 2 + 12 * scale);

      const move = this.motion();

      this.paintGlow(ctx);
      this.paintHead(ctx, move);
      this.paintBody(ctx);
      this.paintSparkles(ctx);
      this.paintSleep(ctx);
    }

    paintGlow(ctx) {
      const strength = 0.2 + this.glowBoost * 0.45 + this.level * 0.15;
      const halo = ctx.createRadialGradient(150, 105, 20, 150, 105, 120);
      halo.addColorStop(0, colour(GLOW, strength));
      halo.addColorStop(1, colour(GLOW, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(-WIDTH, -HEIGHT, WIDTH * 3, HEIGHT * 3);
    }

    paintHead(ctx, move) {
      ctx.save();
      ctx.translate(move.dx, move.dy);
      ctx.translate(150, 154);
      ctx.scale(1, 1 + move.stretch);
      ctx.translate(-150, -154);

      // Antenna, with a bright bead that breathes.
      ctx.strokeStyle = colour(RING, 0.85);
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(150, 34);
      ctx.lineTo(150, 14);
      ctx.stroke();
      ctx.fillStyle = colour(PARTICLE, 0.7 + 0.3 * Math.sin(this.time * 2.4));
      ctx.beginPath();
      ctx.arc(150, 11, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Head and its glass screen.
      roundedRect(ctx, 60, 34, 180, 120, 26);
      ctx.fillStyle = colour(GLOW, 0.2);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = colour(RING, 0.9);
      ctx.stroke();

      roundedRect(ctx, 71, 45, 158, 98, 16);
      ctx.fillStyle = "rgba(4, 38, 46, 0.92)";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = colour(RING, 0.25);
      ctx.stroke();

      this.paintEyes(ctx, move);
      ctx.restore();
    }

    paintEyes(ctx, move) {
      const look = this.currentLook();
      const eyeW = 34 * (look.wide || 1);
      const baseH = 46 * (look.tall || 1);

      const lids = (1 - 0.88 * this.blink) * (1 - 0.45 * this.drowsy) * this.awake;
      const eyeH = Math.max(0, baseH * lids);

      const spacing = eyeW / 2 + 21 / 2 + 6;
      const cy = 90 + (look.drop || 0);
      const driftX = clamp(this.gaze.x * 5, -5, 5);
      const driftY = clamp(this.gaze.y * 4, -4, 4);

      const eyeColour = colour(PARTICLE, 0.95);

      [-1, 1].forEach((side) => {
        const cx = 150 + side * spacing;
        let style = look.eye;

        if (this.drowsy > 0.6 && this.look === "neutral") style = "round";
        if (move.wink > 0.5 && side === this.winkSide) style = "happy";

        ctx.fillStyle = eyeColour;
        ctx.strokeStyle = eyeColour;

        if (style === "heart") {
          ctx.fillStyle = colour([255, 120, 160], 0.95);
          heart(ctx, cx, cy, eyeW * 0.85);
        } else if (style === "happy") {
          ctx.lineWidth = 5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.arc(cx, cy + 8, eyeW * 0.5, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
        } else if (style === "flat" || eyeH < 5) {
          ctx.lineWidth = 5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(cx - eyeW * 0.45, cy + 3);
          ctx.lineTo(cx + eyeW * 0.45, cy + 3);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.ellipse(cx, cy, eyeW / 2, eyeH / 2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Pupil and catch-light, steered by the gaze.
          const pupil = eyeW * 0.3 * Math.min(1, eyeH / 30);
          ctx.fillStyle = "rgba(6, 40, 50, 0.95)";
          ctx.beginPath();
          ctx.arc(cx + driftX, cy + driftY, pupil, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
          ctx.beginPath();
          ctx.arc(cx + driftX - pupil * 0.3, cy + driftY - pupil * 0.35, pupil * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }

        if (style === "round") this.paintBrow(ctx, cx, cy - eyeH / 2, eyeW, side, look);
      });
    }

    paintBrow(ctx, cx, top, eyeW, side, look) {
      ctx.save();
      ctx.translate(cx, top - 7 - (look.brow || 0));
      ctx.rotate(side * (look.slant || 0));
      ctx.strokeStyle = colour(ACCENT, 0.7);
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 8, eyeW * 0.52, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
    }

    paintBody(ctx) {
      roundedRect(ctx, 100, 168, 100, 66, 16);
      ctx.fillStyle = colour(GLOW, 0.14);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = colour(RING, 0.8);
      ctx.stroke();

      const t = this.time;
      ctx.fillStyle = colour(PARTICLE, 0.9);
      ctx.strokeStyle = colour(PARTICLE, 0.9);

      if (this.state === "listening") {
        for (let i = 0; i < 7; i++) {
          const wave = 0.5 + 0.5 * Math.sin(t * 8 + i * 1.1);
          const h = 6 + (0.15 + this.level) * 34 * wave;
          roundedRect(ctx, 114 + i * 11.5, 201 - h / 2, 6, h, 3);
          ctx.fill();
        }
      } else if (this.state === "thinking") {
        for (let i = 0; i < 3; i++) {
          const lift = Math.max(0, Math.sin(t * 6 - i * 0.9)) * 8;
          ctx.beginPath();
          ctx.arc(132 + i * 18, 203 - lift, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (this.state === "speaking") {
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        const amp = 3 + this.level * 24;
        for (let x = 0; x <= 70; x += 2) {
          const y = 201 + Math.sin(x * 0.28 + t * 14) * amp * Math.sin((x / 70) * Math.PI);
          if (x === 0) ctx.moveTo(115 + x, y);
          else ctx.lineTo(115 + x, y);
        }
        ctx.stroke();
      } else {
        const pulse = 0.55 + 0.45 * Math.sin(t * 2);
        ctx.fillStyle = colour(PARTICLE, 0.35 + 0.5 * pulse * (1 - this.drowsy * 0.6));
        ctx.beginPath();
        ctx.arc(150, 201, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    paintSparkles(ctx) {
      ctx.fillStyle = colour(ACCENT, 1);

      this.sparkles.forEach((s) => {
        const age = this.time - s.start;
        if (age < 0) return;
        ctx.globalAlpha = Math.max(0, 1 - age / 1.3);
        star(ctx, s.x, s.y + s.vy * age, s.size * (1 + 0.5 * Math.sin(age * 9)));
      });

      ctx.globalAlpha = 1;
    }

    paintSleep(ctx) {
      if (this.drowsy < 0.5) return;

      ctx.fillStyle = colour(ACCENT, 0.8 * this.drowsy);
      ctx.font = "bold 22px system-ui, sans-serif";

      for (let i = 0; i < 3; i++) {
        const phase = (this.time * 0.5 + i / 3) % 1;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.9 * this.drowsy;
        ctx.font = "bold " + (14 + phase * 14) + "px system-ui, sans-serif";
        ctx.fillText("z", 228 + phase * 22, 56 - phase * 40);
      }

      ctx.globalAlpha = 1;
    }
  }

  window.EonHologram = EonHologram;
})();
