// The screens in the room: weather panel, TV, computer monitor, reminder
// board and the wall clock. Each is a canvas that redraws when EON's live
// facts change, so what is on the wall is what is true.

import { roundRect, screen, wrapText } from "./builders.js";
import { skyKind } from "./outside.js";

const INK = "#e6f4ff";
const DIM = "#8ea6c4";
const CYAN = "#4dd0e1";
const FONT = "system-ui, sans-serif";

/** Draws a small weather icon centred on (cx, cy). */
function weatherIcon(ctx, weather, night, cx, cy) {
  const kind = skyKind(weather);
  const cloud = (color, dy = 0) => {
    ctx.fillStyle = color;
    for (const [dx, y, r] of [[-38, 10, 34], [4, -10, 46], [46, 12, 32]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(cx - 40, cy + 12 + dy, 90, 30);
  };
  if (kind.snow) {
    cloud("#c4d0de", -12);
    ctx.fillStyle = "#ffffff";
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(cx + i * 28, cy + 62 + (i % 2) * 10, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind.rain) {
    cloud(kind.storm ? "#7d8aa0" : "#9fb4c9", -12);
    ctx.strokeStyle = kind.storm ? "#ffd95e" : CYAN;
    ctx.lineWidth = 5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 28, cy + 48);
      ctx.lineTo(cx + i * 28 - 10, cy + 80);
      ctx.stroke();
    }
  } else if (kind.fog) {
    ctx.strokeStyle = "#c4d0de";
    ctx.lineWidth = 8;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 60 + (i % 2) * 14, cy - 30 + i * 22);
      ctx.lineTo(cx + 60 + (i % 2) * 14, cy - 30 + i * 22);
      ctx.stroke();
    }
  } else if (kind.cloud > 0.5) {
    cloud("#c4d0de");
  } else if (night) {
    ctx.fillStyle = "#e8eeff";
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#071426";
    ctx.beginPath();
    ctx.arc(cx + 18, cy - 8, 38, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#ffd95e";
    ctx.shadowColor = "#ffd95e";
    ctx.shadowBlur = 36;
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffd95e";
    ctx.lineWidth = 6;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 62, cy + Math.sin(a) * 62);
      ctx.lineTo(cx + Math.cos(a) * 80, cy + Math.sin(a) * 80);
      ctx.stroke();
    }
  }
}

function bar(ctx, x, y, w, label, value) {
  ctx.fillStyle = DIM;
  ctx.font = `500 22px ${FONT}`;
  ctx.fillText(label, x, y);
  ctx.fillStyle = "#12304d";
  roundRect(ctx, x + 70, y - 16, w - 150, 16, 8);
  ctx.fill();
  ctx.fillStyle = value > 90 ? "#ff6b6b" : value > 75 ? "#ffd95e" : CYAN;
  roundRect(ctx, x + 70, y - 16, Math.max(8, ((w - 150) * Math.min(100, value)) / 100), 16, 8);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.textAlign = "right";
  ctx.fillText(`${Math.round(value)}%`, x + w, y);
  ctx.textAlign = "left";
}

const pad = (n) => String(n).padStart(2, "0");

export class Screens {
  constructor() {
    this.data = { weather: null, timer: null, reminders: [], lists: {}, battery: null, system: null, music: null, coding: false };
    this.hour = new Date().getHours();
    this.answer = null;
    this.timerEndsAt = 0;
    this.signature = "";

    this.weather = screen(1.5, 1.9, 260, (ctx, w, h) => this.#drawWeather(ctx, w, h));
    this.tv = screen(2.0, 1.17, 360, (ctx, w, h) => this.#drawTv(ctx, w, h));
    this.monitor = screen(1.0, 0.64, 600, (ctx, w, h) => this.#drawMonitor(ctx, w, h));
    this.board = screen(1.15, 0.85, 400, (ctx, w, h) => this.#drawBoard(ctx, w, h));
    this.clock = screen(0.5, 0.5, 480, (ctx, w, h) => this.#drawClock(ctx, w, h));
    this.clock.mesh.material.transparent = true;
  }

  /**
   * Takes the latest facts from ``/state`` and redraws whatever changed.
   *
   * @param {object|null} state The parsed ``/state`` reply, or null when offline.
   */
  setState(state) {
    const next = state || {};
    this.data = {
      weather: next.weather || null, timer: next.timer || null, reminders: next.reminders || [],
      lists: next.lists || {}, battery: next.battery || null, system: next.system || null,
      music: next.music || null, coding: Boolean(next.coding),
    };
    if (this.data.timer && !this.data.timer.cancelled && this.data.timer.remaining > 0) {
      this.timerEndsAt = performance.now() + this.data.timer.remaining * 1000;
    } else {
      this.timerEndsAt = 0;
    }
    this.#redrawIfChanged(true);
  }

  /** Shows a question and its answer on the computer monitor. */
  showAnswer(question, answer) {
    this.answer = { question, answer };
    this.monitor.draw();
  }

  clearAnswer() {
    this.answer = null;
    this.monitor.draw();
  }

  /** Call once a second: ticks the clock, the timer and the TV time. */
  tick(hour) {
    this.hour = hour;
    this.clock.draw();
    this.#redrawIfChanged(false);
  }

  #timerText() {
    if (!this.timerEndsAt) return null;
    const left = Math.max(0, Math.ceil((this.timerEndsAt - performance.now()) / 1000));
    return left ? `${pad(Math.floor(left / 60))}:${pad(left % 60)}` : null;
  }

  #redrawIfChanged(force) {
    const now = new Date();
    const signature = JSON.stringify([
      this.data.weather, this.data.reminders, this.data.lists, this.data.battery, this.data.system,
      this.data.music, this.data.coding, `${now.getHours()}:${now.getMinutes()}`, this.#timerText(),
    ]);
    if (!force && signature === this.signature) return;
    this.signature = signature;
    this.weather.draw();
    this.tv.draw();
    this.board.draw();
    this.monitor.draw();
  }

  #drawWeather(ctx, w, h) {
    const weather = this.data.weather;
    const night = this.hour < 6 || this.hour >= 19;
    ctx.fillStyle = "#071426";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = DIM;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText(`WEATHER \u00b7 ${(weather?.place || "").toUpperCase().slice(0, 18)}`, 22, 42);
    if (!weather) {
      ctx.fillStyle = INK;
      ctx.font = `500 28px ${FONT}`;
      wrapText(ctx, "Weather is not available yet.", 22, 140, w - 44, 36, 3);
      return;
    }
    weatherIcon(ctx, weather, night, w / 2, 138);
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.font = `700 92px ${FONT}`;
    ctx.fillText(`${weather.temperature}\u00b0`, w / 2, 292);
    ctx.font = `500 29px ${FONT}`;
    ctx.fillText(String(weather.description || "").slice(0, 22), w / 2, 336);
    ctx.textAlign = "left";
    ctx.fillStyle = DIM;
    ctx.font = `500 23px ${FONT}`;
    const rows = [`Feels like ${weather.feels_like}\u00b0C`, `Humidity ${weather.humidity}%`, `Wind ${weather.wind} km/h`];
    if (weather.air_quality_text) rows.push(`Air ${weather.air_quality_text}`);
    rows.forEach((row, i) => ctx.fillText(row, 26, 384 + i * 32));
  }

  #drawTv(ctx, w, h) {
    const music = this.data.music;
    if (music) {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#10244d");
      g.addColorStop(0.5, "#1de9b6");
      g.addColorStop(1, "#7a5cff");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, h - 120, w, 120);
      ctx.fillStyle = "#fff";
      ctx.font = `700 46px ${FONT}`;
      wrapText(ctx, `\u266a ${music.title}`, 34, h - 62, w - 68, 50, 1);
      ctx.font = `500 28px ${FONT}`;
      ctx.fillText("Now playing", 34, h - 24);
      return;
    }
    const now = new Date();
    ctx.fillStyle = "#050c1c";
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.2, h * 0.2, 10, w * 0.2, h * 0.2, w * 0.8);
    g.addColorStop(0, "rgba(77,208,225,0.28)");
    g.addColorStop(1, "rgba(77,208,225,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = INK;
    ctx.font = `700 120px ${FONT}`;
    ctx.fillText(`${pad(now.getHours())}:${pad(now.getMinutes())}`, 40, 150);
    ctx.fillStyle = DIM;
    ctx.font = `500 30px ${FONT}`;
    ctx.fillText(now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }), 44, 198);
    const system = this.data.system;
    if (system) {
      bar(ctx, 400, 100, 300, "CPU", system.cpu);
      bar(ctx, 400, 150, 300, "RAM", system.ram);
    }
    if (this.data.battery) bar(ctx, 400, 200, 300, "Batt", this.data.battery.percent);
    ctx.fillStyle = CYAN;
    ctx.font = `600 30px ${FONT}`;
    ctx.fillText("EON TV", 40, h - 40);
    ctx.fillStyle = DIM;
    ctx.font = `500 24px ${FONT}`;
    ctx.fillText("Ask me to play something", 160, h - 40);
  }

  #drawMonitor(ctx, w, h) {
    ctx.fillStyle = "#06142b";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#0e2a4d";
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = CYAN;
    ctx.font = `600 27px ${FONT}`;
    ctx.fillText(this.answer ? "EON \u00b7 Answer" : this.data.coding ? "EON \u00b7 Coding" : "EON \u00b7 Search", 18, 32);
    if (this.answer) {
      ctx.fillStyle = DIM;
      ctx.font = `500 26px ${FONT}`;
      wrapText(ctx, `You: ${this.answer.question}`, 20, 90, w - 40, 32, 2);
      ctx.fillStyle = INK;
      ctx.font = `500 31px ${FONT}`;
      const lines = wrapText(ctx, this.answer.answer, 20, 172, w - 40, 38, 5);
      if (this.answer.answer.length > 150 || lines >= 5) {
        ctx.fillStyle = CYAN;
        ctx.font = `600 22px ${FONT}`;
        ctx.fillText("Click the screen to read it all", 20, h - 16);
      }
      return;
    }
    const colours = ["#4dd0e1", "#1de9b6", "#7a5cff", "#8ea6c4"];
    const active = this.data.coding;
    for (let y = 74, i = 0; y < h - 60; y += 30, i++) {
      let x = 22 + (i % 3) * 36;
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = colours[(i + j) % 4];
        ctx.globalAlpha = active ? 0.85 : 0.35;
        const length = 50 + ((i * 37 + j * 53) % 130);
        ctx.fillRect(x, y, length, 10);
        x += length + 14;
      }
    }
    ctx.globalAlpha = 1;
    const system = this.data.system;
    if (system) {
      bar(ctx, 20, h - 38, w - 40, "CPU", system.cpu);
    }
  }

  #drawBoard(ctx, w, h) {
    ctx.fillStyle = "#0a1a30";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = CYAN;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText("REMINDERS", 20, 40);
    const timer = this.#timerText();
    if (timer) {
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffd95e";
      ctx.font = `700 34px ${FONT}`;
      ctx.fillText(`\u23f1 ${timer}`, w - 20, 42);
      ctx.textAlign = "left";
    }
    let y = 82;
    const reminders = this.data.reminders.slice(0, 4);
    ctx.font = `500 25px ${FONT}`;
    if (!reminders.length) {
      ctx.fillStyle = DIM;
      ctx.fillText("Nothing coming up.", 20, y);
      y += 38;
    }
    for (const item of reminders) {
      ctx.fillStyle = INK;
      wrapText(ctx, `\u2022 ${item.message}`, 20, y, w - 160, 30, 1);
      ctx.fillStyle = item.minutes < 10 ? "#ffd95e" : DIM;
      ctx.textAlign = "right";
      ctx.fillText(item.minutes < 1 ? "now" : item.minutes < 60 ? `${item.minutes} min` : `${Math.floor(item.minutes / 60)} h`, w - 20, y);
      ctx.textAlign = "left";
      y += 38;
    }
    const lists = Object.entries(this.data.lists);
    if (lists.length && y < h - 70) {
      ctx.fillStyle = CYAN;
      ctx.font = `700 22px ${FONT}`;
      ctx.fillText("LISTS", 20, y + 14);
      y += 46;
      ctx.font = `500 23px ${FONT}`;
      ctx.fillStyle = INK;
      for (const [name, items] of lists.slice(0, 2)) {
        if (y > h - 12) break;
        wrapText(ctx, `${name}: ${items.length} item${items.length === 1 ? "" : "s"}`, 20, y, w - 40, 28, 1);
        y += 32;
      }
    }
  }

  #drawClock(ctx, w, h) {
    const now = new Date();
    const cx = w / 2, cy = h / 2, r = w / 2 - 6;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#101826";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2f4f8";
    ctx.beginPath();
    ctx.arc(cx, cy, r - 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#202838";
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, long = i % 5 === 0;
      ctx.lineWidth = long ? 4 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(a) * (r - 14), cy - Math.cos(a) * (r - 14));
      ctx.lineTo(cx + Math.sin(a) * (r - (long ? 30 : 22)), cy - Math.cos(a) * (r - (long ? 30 : 22)));
      ctx.stroke();
    }
    const hand = (angle, length, width, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - Math.sin(angle) * 12, cy + Math.cos(angle) * 12);
      ctx.lineTo(cx + Math.sin(angle) * length, cy - Math.cos(angle) * length);
      ctx.stroke();
    };
    const seconds = now.getSeconds(), minutes = now.getMinutes() + seconds / 60, hours = (now.getHours() % 12) + minutes / 60;
    hand((hours / 12) * Math.PI * 2, r * 0.5, 9, "#101826");
    hand((minutes / 60) * Math.PI * 2, r * 0.75, 6, "#101826");
    hand((seconds / 60) * Math.PI * 2, r * 0.82, 2.5, "#e0453a");
    ctx.fillStyle = "#e0453a";
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}
