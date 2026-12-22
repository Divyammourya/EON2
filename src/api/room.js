// EON's room.
//
// A 2D room built around the hologram. Everything on its walls is real:
// the window shows the sky outside at the actual hour with the actual
// weather, the screens show EON's reminders, lists, timer, memory and
// activity, and the furniture reacts to what EON is doing. The page only
// draws; the laptop supplies the facts through /state.

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const room = $("room");

  const store = {
    get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
  };
  const passcode = store.get("eon.code") || "";

  const holo = window.EonHologram ? new EonHologram($("holo")) : null;

  let latest = null;
  let timerEndsAt = 0;          // when the running timer reaches zero, in performance.now() time
  let lastRemaining = -1;       // what the laptop last said was left, to spot a new timer
  let rung = false;             // whether this timer's alarm has already gone off
  let previousReminders = new Map();

  const esc = (text) => String(text).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const pad = (n) => String(n).padStart(2, "0");

  // ---------------------------------------------------------------- weather

  // WMO weather codes, grouped into the few things a window can show.
  function skyKind(weather) {
    if (!weather) return { clouds: 1, rain: 0, snow: 0, fog: 0, storm: 0 };
    const c = weather.code;
    if (c === 0) return { clouds: 0, rain: 0, snow: 0, fog: 0, storm: 0 };
    if (c === 1) return { clouds: 1, rain: 0, snow: 0, fog: 0, storm: 0 };
    if (c === 2) return { clouds: 3, rain: 0, snow: 0, fog: 0, storm: 0 };
    if (c === 3) return { clouds: 6, rain: 0, snow: 0, fog: 0, storm: 0 };
    if (c === 45 || c === 48) return { clouds: 4, rain: 0, snow: 0, fog: 1, storm: 0 };
    if (c >= 51 && c <= 57) return { clouds: 5, rain: 0.4, snow: 0, fog: 0, storm: 0 };
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return { clouds: 6, rain: 1, snow: 0, fog: 0, storm: 0 };
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return { clouds: 5, rain: 0, snow: 1, fog: 0, storm: 0 };
    if (c >= 95) return { clouds: 7, rain: 1, snow: 0, fog: 0, storm: 1 };
    return { clouds: 3, rain: weather.wet ? 0.6 : 0, snow: 0, fog: 0, storm: 0 };
  }

  // Top and bottom colours of the sky through the day. The list wraps at 24.
  const SKY = [
    [0, [3, 7, 20], [11, 23, 54]],
    [5, [11, 23, 54], [59, 42, 85]],
    [6.5, [246, 164, 90], [90, 169, 230]],
    [9, [98, 181, 240], [207, 234, 255]],
    [16, [74, 163, 232], [191, 227, 255]],
    [18, [255, 159, 90], [106, 76, 147]],
    [19.5, [27, 35, 80], [6, 9, 26]],
    [24, [3, 7, 20], [11, 23, 54]],
  ];

  function mix(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)); }

  function skyColours(hour) {
    for (let i = 0; i < SKY.length - 1; i++) {
      const [h0, t0, b0] = SKY[i];
      const [h1, t1, b1] = SKY[i + 1];
      if (hour >= h0 && hour <= h1) {
        const t = (hour - h0) / (h1 - h0);
        return [mix(t0, t1, t), mix(b0, b1, t)];
      }
    }
    return [SKY[0][1], SKY[0][2]];
  }

  const rgb = (c, a) => "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (a === undefined ? 1 : a) + ")";

  // A fixed little skyline and star field, so they do not reshuffle each frame.
  const seeded = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const STARS = Array.from({ length: 46 }, () => ({ x: seeded(), y: seeded() * 0.7, r: 0.4 + seeded() * 1.1, p: seeded() * 6 }));
  const ROOFS = (() => {
    const out = []; let x = 0;
    while (x < 1) { const w = 0.05 + seeded() * 0.09; out.push({ x: x, w: w, h: 0.1 + seeded() * 0.2 }); x += w + 0.004; }
    return out;
  })();
  const CLOUDS = Array.from({ length: 8 }, () => ({ x: seeded(), y: 0.08 + seeded() * 0.4, s: 0.6 + seeded() * 0.9, v: 0.004 + seeded() * 0.008 }));
  const DROPS = Array.from({ length: 70 }, () => ({ x: seeded(), y: seeded(), v: 0.9 + seeded() * 0.8 }));

  let lightning = 0;

  function paintSky(time) {
    const canvas = $("sky");
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(canvas.clientWidth * ratio);
    const h = Math.round(canvas.clientHeight * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }

    const ctx = canvas.getContext("2d");
    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;
    const sky = skyKind(latest && latest.weather);
    const [top, bottom] = skyColours(hour);
    const dull = sky.clouds >= 5 ? 0.55 : sky.clouds >= 3 ? 0.25 : 0;
    const grey = (c) => mix(c, [92, 100, 112].map((v, i) => v * (hour > 6 && hour < 18 ? 1 : 0.4)), dull);

    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgb(grey(top)));
    g.addColorStop(1, rgb(grey(bottom)));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const night = hour < 5.5 || hour > 19.5 ? 1 : hour < 6.5 ? 6.5 - hour : hour > 18.5 ? hour - 18.5 : 0;
    if (night > 0) {
      STARS.forEach((s) => {
        ctx.fillStyle = "rgba(255,255,255," + (night * (0.4 + 0.4 * Math.sin(time / 700 + s.p)) * (1 - dull)) + ")";
        ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r * ratio, 0, 6.3); ctx.fill();
      });
    }

    // Sun by day, moon by night, each along an arc across the window.
    const daytime = hour >= 6 && hour <= 18;
    const along = daytime ? (hour - 6) / 12 : ((hour + 6) % 24) / 12;
    const bx = w * (0.1 + along * 0.8);
    const by = h * (0.62 - Math.sin(along * Math.PI) * 0.5);
    const hidden = 1 - dull * 0.8;
    if (daytime) {
      const halo = ctx.createRadialGradient(bx, by, 0, bx, by, h * 0.35);
      halo.addColorStop(0, "rgba(255,225,150," + 0.55 * hidden + ")"); halo.addColorStop(1, "rgba(255,225,150,0)");
      ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,238,180," + hidden + ")"; ctx.beginPath(); ctx.arc(bx, by, h * 0.075, 0, 6.3); ctx.fill();
    } else {
      ctx.fillStyle = "rgba(235,240,255," + hidden + ")"; ctx.beginPath(); ctx.arc(bx, by, h * 0.065, 0, 6.3); ctx.fill();
      ctx.fillStyle = rgb(skyColours(hour)[0], 1); ctx.beginPath(); ctx.arc(bx + h * 0.03, by - h * 0.01, h * 0.058, 0, 6.3); ctx.fill();
    }

    // Clouds drift; heavier weather has more of them and they are darker.
    const shade = sky.clouds >= 5 ? 90 : 235;
    const tint = hour > 6 && hour < 18 ? 1 : 0.35;
    for (let i = 0; i < sky.clouds; i++) {
      const c = CLOUDS[i];
      const x = (((c.x + time / 1000 * c.v) % 1.3) - 0.15) * w;
      ctx.fillStyle = "rgba(" + shade * tint + "," + shade * tint + "," + (shade + 10) * tint + ",0.75)";
      [[0, 0, 0.09], [0.07, -0.02, 0.07], [-0.07, 0.01, 0.06], [0.14, 0.015, 0.05]].forEach(([dx, dy, r]) => {
        ctx.beginPath(); ctx.arc(x + dx * w * c.s, c.y * h + dy * h, r * h * c.s * 1.5, 0, 6.3); ctx.fill();
      });
    }

    if (sky.fog) { ctx.fillStyle = "rgba(190,200,210,0.35)"; ctx.fillRect(0, h * 0.3, w, h * 0.7); }

    // Rain and snow fall across the glass.
    DROPS.forEach((d, i) => {
      const y = ((d.y + time / 1000 * d.v * (sky.snow ? 0.18 : 0.9)) % 1) * h;
      if (sky.rain && i < sky.rain * DROPS.length) {
        ctx.strokeStyle = "rgba(170,210,255,0.6)"; ctx.lineWidth = ratio;
        ctx.beginPath(); ctx.moveTo(d.x * w, y); ctx.lineTo(d.x * w - 3 * ratio, y + 12 * ratio); ctx.stroke();
      } else if (sky.snow && i < DROPS.length * 0.7) {
        ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.beginPath();
        ctx.arc(d.x * w + Math.sin(time / 600 + i) * 6 * ratio, y, 1.8 * ratio, 0, 6.3); ctx.fill();
      }
    });

    if (sky.storm && Math.random() < 0.004) lightning = 1;
    if (lightning > 0) { ctx.fillStyle = "rgba(255,255,255," + lightning * 0.5 + ")"; ctx.fillRect(0, 0, w, h); lightning -= 0.12; }

    // The skyline.
    ctx.fillStyle = hour > 6 && hour < 18 ? "rgba(18,34,48,0.92)" : "rgba(4,8,16,0.96)";
    ROOFS.forEach((b) => ctx.fillRect(b.x * w, h * (1 - b.h), b.w * w, h * b.h));
    if (night > 0.5) {
      ctx.fillStyle = "rgba(255,214,120,0.8)";
      ROOFS.forEach((b, i) => { if (i % 2) ctx.fillRect(b.x * w + b.w * w * 0.35, h * (1 - b.h * 0.7), 2.4 * ratio, 3 * ratio); });
    }
  }

  // ---------------------------------------------------------------- the walls

  function renderWindow(weather) {
    const el = $("weather");
    if (!weather) { el.innerHTML = "<span class='empty'>No weather yet</span>"; return; }
    const air = weather.air_quality_text ? " &middot; air " + esc(weather.air_quality_text) : "";
    el.innerHTML = "<b>" + weather.temperature + "&deg;</b>" + esc(weather.description) + "<br><small>" +
      esc(weather.place) + " &middot; feels " + weather.feels_like + "&deg;" + air + "</small>";
  }

  function renderClock() {
    const now = new Date();
    const h = now.getHours();
    $("time").innerHTML = pad(h % 12 || 12) + ":" + pad(now.getMinutes()) + "<small>" + (h < 12 ? "AM" : "PM") + "</small>";
    $("date").textContent = now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

    const timer = $("timer");
    const sinceEnd = timerEndsAt ? (performance.now() - timerEndsAt) / 1000 : -1;
    const total = latest && latest.timer ? latest.timer.total : 0;

    // After the alarm has been up for a minute the wall forgets it.
    if (!total || !timerEndsAt || sinceEnd > 60) {
      timer.className = "timer";
      timer.innerHTML = "<span class='empty'>No timer running</span>";
      return;
    }

    const left = Math.max(0, -sinceEnd);
    const ringing = left <= 0;
    const whole = Math.ceil(left);
    const circumference = 2 * Math.PI * 19;
    const progress = ringing ? 0 : left / total;
    timer.className = "timer" + (ringing ? " ring" : "");
    timer.innerHTML =
      "<svg viewBox='0 0 46 46'><circle class='track' cx='23' cy='23' r='19'/>" +
      "<circle class='fill' cx='23' cy='23' r='19' stroke-dasharray='" + circumference + "' stroke-dashoffset='" +
      circumference * (1 - progress) + "'/></svg><span class='left'>" +
      (ringing ? "Time's up" : pad(Math.floor(whole / 60)) + ":" + pad(whole % 60)) + "</span>";
  }

  function when(reminder) {
    if (reminder.minutes < 1) return "now";
    if (reminder.minutes < 60) return "in " + reminder.minutes + " min";
    const due = new Date(reminder.due);
    return due.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function renderReminders(items) {
    $("reminders").querySelector(".body").innerHTML = items.length
      ? items.map((r, i) => "<div class='row" + (r.minutes < 10 ? " soon" : "") + (i >= 4 ? " more" : "") + "'><span class='when'>" +
          esc(when(r)) + "</span><span>" + esc(r.message) + "</span></div>").join("")
      : "<div class='empty'>Nothing coming up.</div>";
  }

  function renderLists(lists) {
    const names = Object.keys(lists);
    $("lists").querySelector(".body").innerHTML = names.length
      ? names.map((name) => "<div class='list-name'>" + esc(name) + "</div>" +
          lists[name].map((item, i) => { const more = i >= 3 ? " more" : "";
            return "<div class='row" + more + "'><span class='mark'>&#9702;</span><span>" + esc(item) + "</span></div>"; }).join("")).join("")
      : "<div class='empty'>Your lists are empty.</div>";
  }

  function renderActivity(items) {
    $("activity").querySelector(".body").innerHTML = items.length
      ? items.map((a, i) => {
          const at = new Date(a.when).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
          return "<div class='row" + (i >= 5 ? " more" : "") + "'><span class='when'>" + esc(at) + "</span><span class='mark " +
            (a.success ? "ok'>&#10003;" : "no'>&#10007;") + "</span><span>" + esc(a.summary) + "</span></div>";
        }).join("")
      : "<div class='empty'>Nothing yet today.</div>";
  }

  function meter(name, value) {
    if (value === null || value === undefined) return "";
    const level = value > 90 ? "bad" : value > 75 ? "warn" : "";
    return "<div class='meter'><span>" + name + "</span><i><b class='" + level + "' style='width:" + clamp(value, 0, 100) +
      "%'></b></i><em>" + value + "%</em></div>";
  }

  function renderSystem(state) {
    const parts = [];
    if (state.battery) {
      const b = state.battery;
      parts.push("<div class='meter'><span>Battery</span><i><b class='" + (b.percent < 15 && !b.charging ? "bad" : b.percent < 30 && !b.charging ? "warn" : "") +
        "' style='width:" + clamp(b.percent, 0, 100) + "%'></b></i><em>" + b.percent + "%</em></div>");
      parts.push("<div class='status'>" + (b.charging ? "Plugged in" : "On battery") + "</div>");
    }
    if (state.system) { parts.push(meter("CPU", state.system.cpu)); parts.push(meter("Memory", state.system.ram)); }
    $("system").querySelector(".body").innerHTML = parts.join("") || "<div class='empty'>No readings.</div>";
  }

  function renderMemory(memories) {
    $("memory").querySelector(".shelf").innerHTML = memories.length
      ? memories.map((m) => "<div class='note'>" + esc(m) + "</div>").join("")
      : "<span class='empty'>Nothing remembered yet.</span>";
    $("memoryCount").textContent = memories.length ? memories.length + " notes" : "";
  }

  function renderMedia(state) {
    const music = state.music;
    const recent = music && Date.now() - new Date(music.started).getTime() < 5 * 60 * 1000;
    $("music").className = recent ? "on" : "";
    $("musicText").textContent = music ? (recent ? "Now playing: " : "Last played: ") + music.title : "Nothing playing";
  }

  function renderDesk(coding) {
    $("desk").classList.toggle("on", coding);
    $("deskStatus").textContent = coding ? "Coding mode is on" : "Coding mode is off";
  }

  function render(state) {
    latest = state;

    const t = state.timer;

    if (t && t.total > 0 && !t.cancelled && t.remaining > 0) {
      // A larger amount left than before means a new timer was set.
      if (t.remaining > lastRemaining + 1.5) rung = false;
      timerEndsAt = performance.now() + t.remaining * 1000;
      lastRemaining = t.remaining;
    } else if (!t || t.cancelled || (timerEndsAt === 0)) {
      // Nothing running, or it was cancelled: no alarm to show.
      timerEndsAt = 0;
      lastRemaining = -1;
    }

    noticeReminders(state.reminders);
    renderWindow(state.weather);
    renderReminders(state.reminders);
    renderLists(state.lists);
    renderActivity(state.activity);
    renderSystem(state);
    renderMemory(state.memories);
    renderMedia(state);
    renderDesk(state.coding);
  }

  // ---------------------------------------------------------------- alerts

  let alertUntil = 0;

  function alertRoom() {
    if (holo) holo.alert();
    room.dataset.mood = "alert";
    alertUntil = Date.now() + 4000;
  }

  // A reminder that was on the board and is gone by the time it was due has just rung.
  function noticeReminders(items) {
    const current = new Map(items.map((r) => [r.due + "|" + r.message, r]));
    previousReminders.forEach((reminder, key) => {
      if (!current.has(key) && new Date(reminder.due).getTime() <= Date.now() + 15000) alertRoom();
    });
    previousReminders = current;
  }

  // A timer that has counted down to zero without being cancelled is ringing.
  function noticeTimer() {
    if (!timerEndsAt || rung || performance.now() < timerEndsAt) return;
    rung = true;
    alertRoom();
  }

  // ---------------------------------------------------------------- EON's place

  const wide = window.matchMedia("(min-width: 860px)");
  let spot = "home";

  function wantedSpot() {
    if (latest && latest.coding) return "desk";
    if (holo && holo.drowsy > 0.6) return "pod";
    return "home";
  }

  function place() {
    const eon = $("eon");
    const stage = $("stage");

    if (!wide.matches) { eon.style.cssText = ""; return; }

    const anchors = { home: "spotHome", desk: "spotDesk", pod: "spotPod" };
    const box = stage.getBoundingClientRect();
    const target = $(anchors[spot]).getBoundingClientRect();

    // At home she stands at full size in the middle; at the desk or in the pod she is further away.
    const full = Math.min(box.width * 0.62, box.height * 0.98 * (230 / 250), 300);
    const size = spot === "home" ? full : full * 0.52;
    const width = size;
    const height = size * (250 / 230);

    eon.style.width = width + "px";
    eon.style.height = height + "px";
    eon.style.left = (target.left - box.left - width / 2) + "px";
    eon.style.top = (target.top - box.top - height) + "px";
  }

  function settle() {
    const want = wantedSpot();
    const sleeping = want === "pod";

    if (want !== spot) { spot = want; place(); }

    $("pod").classList.toggle("occupied", sleeping);
    $("podStatus").textContent = sleeping ? "EON is resting" : "Empty";
    room.dataset.sleeping = sleeping ? "1" : "0";

    const hour = new Date().getHours();
    room.dataset.night = hour >= 22 || hour < 5 ? "1" : "0";

    if (Date.now() > alertUntil && room.dataset.mood === "alert") room.dataset.mood = "idle";
  }

  wide.addEventListener("change", place);
  window.addEventListener("resize", place);

  // ---------------------------------------------------------------- talking

  let bubbleTimer = 0;

  function say(text) {
    const bubble = $("bubble");
    bubble.textContent = text;
    bubble.classList.add("on");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove("on"), Math.min(14000, 3500 + text.length * 55));
  }

  function mood(name) {
    if (room.dataset.mood !== "alert") room.dataset.mood = name;
    if (holo) holo.setState(name === "idle" ? "idle" : name);
  }

  $("chat").addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = $("say");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";

    mood("thinking");
    try {
      const response = await fetch("/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-EON-Passcode": passcode },
        body: JSON.stringify({ text: text }),
      });
      if (response.status === 401 || response.status === 429) { location.href = "/"; return; }
      const data = await response.json();
      mood("idle");
      if (holo) holo.react(data.error ? { outcome: "failure" } : data.reaction);
      say(data.reply || data.error || "I have nothing to say to that.");
      poll(true);
    } catch (error) {
      mood("idle");
      say("I could not reach EON: " + error.message);
    }
  });

  // ---------------------------------------------------------------- opening screens

  function closeScreens() {
    document.querySelectorAll(".item.open").forEach((el) => el.classList.remove("open"));
    $("scrim").classList.remove("on");
  }

  document.querySelectorAll(".item").forEach((el) => {
    el.addEventListener("click", () => {
      if (el.classList.contains("open")) return;
      closeScreens();
      el.classList.add("open");
      $("scrim").classList.add("on");
    });
    const heading = el.querySelector("h2");
    if (heading) heading.addEventListener("click", (event) => {
      if (el.classList.contains("open")) { event.stopPropagation(); closeScreens(); }
    });
  });
  $("scrim").addEventListener("click", closeScreens);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeScreens(); });

  // ---------------------------------------------------------------- polling

  let pollTimer = 0;

  async function poll(once) {
    clearTimeout(pollTimer);
    try {
      const response = await fetch("/state", { headers: { "X-EON-Passcode": passcode } });
      if (response.status === 401 || response.status === 429) { location.href = "/"; return; }
      if (!response.ok) throw new Error("status " + response.status);
      render(await response.json());
      $("link").textContent = "live";
      $("link").className = "";
    } catch (error) {
      $("link").textContent = "reconnecting...";
      $("link").className = "off";
    }
    if (!once) pollTimer = setTimeout(poll, 3000);
  }

  // ---------------------------------------------------------------- run

  function tick(time) {
    requestAnimationFrame(tick);
    paintSky(time);
  }

  // Exposed so the face can be inspected from the browser console.
  window.eonRoom = { hologram: holo };

  setInterval(() => { renderClock(); noticeTimer(); settle(); }, 500);
  requestAnimationFrame(tick);
  place();
  poll();
})();
