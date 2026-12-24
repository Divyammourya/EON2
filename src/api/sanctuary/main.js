// EON's Sanctuary: puts the room, EON and the controls together.
//
// The page polls /state for the live facts (weather, reminders, timer,
// system), sends requests to /ask, and walks EON to the right place in the
// room for each one.

import * as THREE from "three";
import { RoomEnvironment } from "/sanctuary/vendor/RoomEnvironment.js";
import { Activities } from "./activities.js";
import { CameraRig } from "./camera.js";
import { Director } from "./director.js";
import { buildEntrance } from "./entrance.js";
import { Eon } from "./eon.js";
import { Hud } from "./hud.js";
import { classify, localReply, weatherLine } from "./intents.js";
import { requestSanctuaryPlan } from "./autonomy.js";
import { Lighting } from "./lighting.js";
import { ROOM, OBSTACLES, WALK_BOUNDS, STATIONS } from "./layout.js";
import { Outside } from "./outside.js";
import { buildProps } from "./props.js";
import { Screens } from "./screens.js";
import { buildShell } from "./shell.js";
import { Walker } from "./walker.js";

const $ = (id) => document.getElementById(id);
const store = { get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private window */ } } };

const DEMO_WEATHER = { place: "Agra", temperature: 24, feels_like: 25, humidity: 48, wind: 9, description: "Clear sky", wet: false, code: 0 };
const params = new URLSearchParams(location.search);
const IDLE_SPOTS = ["window", "books", "taj", "krishna", "plant", "tv", "weather", "clock", "home"];

// ---- renderer, scene, camera
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$("stage").appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
const cameraRig = new CameraRig(camera, renderer.domElement);

// ---- the world
const outside = new Outside(scene);
const shell = buildShell();
const screens = new Screens();
const props = buildProps(screens);
const eon = new Eon();
const walker = new Walker({ bounds: WALK_BOUNDS, obstacles: OBSTACLES });
const director = new Director(eon, walker);
const activities = new Activities(director, eon, props);
const entrance = buildEntrance();
scene.add(shell.group, props.group, entrance.group, eon.rig);
const switches = { main: true, lamps: true };
const lighting = new Lighting(scene, shell, props.lamps);

// ---- live facts
let state = null;
let online = false;
let clockOffset = 0;
let busy = false;
let waiting = null;
let alarmUntil = 0;
let timerWasRunning = false;
let timerRung = false;
const rungReminders = new Set();
let idleFor = 0;
let nextIdle = 20;
let autoSlept = false;

const passcode = () => store.get("eon.code") || "";

function hourNow() {
  const forced = parseFloat(params.get("hour"));
  if (Number.isFinite(forced)) return forced;
  const now = new Date(Date.now() + clockOffset);
  return now.getHours() + now.getMinutes() / 60;
}

function currentState() {
  return state || { weather: DEMO_WEATHER, reminders: [], lists: {}, timer: null };
}

async function poll() {
  try {
    const response = await fetch("/state", { headers: { "X-EON-Passcode": passcode() } });
    if (response.ok) {
      state = await response.json();
      online = true;
      if (state.now) clockOffset = new Date(state.now).getTime() - Date.now();
      hud.setNote("");
      screens.setState(state);
      checkAlarms();
      return;
    }
    online = false;
    state = null;
    screens.setState({ weather: DEMO_WEATHER });
    hud.setNote(response.status === 401 || response.status === 429
      ? "Showing sample data. Enter the phone passcode to go live." : "Showing sample data.",
    response.status === 401 || response.status === 429 ? "Go live" : "");
  } catch (error) {
    online = false;
    state = null;
    screens.setState({ weather: DEMO_WEATHER });
    hud.setNote("Showing sample data. Open this page from your EON server for live data.");
  }
}

function checkAlarms() {
  for (const item of state.reminders || []) {
    const key = `${item.due}|${item.message}`;
    if (item.minutes === 0 && !rungReminders.has(key)) {
      rungReminders.add(key);
      ring(`Reminder: ${item.message}`);
    }
  }
}

function ring(message) {
  alarmUntil = performance.now() + 9000;
  eon.jump();
  hud.say(message);
  if (!busy) director.goTo("board");
}

// ---- asking EON
async function serverAnswer(text) {
  if (!online) {
    return { reply: "I cannot reach the EON server from here, sir, so I can only answer what the room already knows." };
  }
  try {
    const response = await fetch("/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-EON-Passcode": passcode() },
      body: JSON.stringify({ text }),
    });
    const data = await response.json();
    return { reply: data.reply || data.error || "I have nothing to say to that.", reaction: data.error ? { outcome: "failure" } : data.reaction };
  } catch (error) {
    return { reply: "I could not reach EON just now." };
  }
}

async function ask(raw) {
  const text = String(raw || "").trim();
  if (!text) return;
  if (busy) {
    hud.say("One moment, sir. I am still on your last request.", "", true);
    return;
  }
  busy = true;
  idleFor = 0;
  hud.closeCard();
  screens.clearAnswer();
  activities.cancel();
  const { kind, station: fallbackStation, detail } = classify(text);
  // The local model chooses the capability destination. Regex classification is
  // retained only as an offline fallback and for legacy local interactions.
  let station = fallbackStation;
  try {
    const plan = await requestSanctuaryPlan(text, passcode);
    station = plan.destination;
  } catch (error) {
    hud.setNote("Autonomous planning is offline; using the limited local fallback.");
  }
  if (kind === "lights") {
    const names = detail.target === "lamps" ? ["lamps"] : ["main", "lamps"];
    detail.on = detail.action === "toggle" ? !names.some((n) => switches[n]) : detail.action === "on";
    detail.names = names;
  }
  const local = localReply(kind, currentState(), new Date(), detail);
  let settled = false;
  const answer = local ? Promise.resolve({ reply: local }) : serverAnswer(text);
  answer.then(() => { settled = true; });
  let walk;
  if (kind === "sleep") walk = director.sleep();
  else if (kind === "leave") walk = director.leave();
  else if (kind === "read") walk = activities.readBook(detail.seat);
  else if (kind === "sit") walk = activities.sitAt(detail.seat);
  else walk = director.goTo(station);
  if (kind === "sleep") autoSlept = false;
  if (kind === "lights") {
    walk = walk.then(() => detail.names.forEach((n) => { switches[n] = detail.on; props.setSwitch(n, detail.on); }));
  }
  walk.then(() => {
    if (station === "computer" && kind === "question" && !director.pending) director.sit("desk");
    if (!settled) waiting = station === "computer" ? "typing" : "thinking";
  });
  let result;
  try {
    [result] = await Promise.all([answer, walk]);
  } catch (error) {
    // A failed movement must not leave the whole Sanctuary permanently busy.
    waiting = null;
    hud.say("I could not reach that part of the room. Please try again.");
    busy = false;
    return;
  }
  waiting = null;
  const reply = result.reply;
  if (station === "computer") screens.showAnswer(text, reply);
  hud.say(reply, text);
  if (result.reaction) {
    if (result.reaction.expression) eon.express(result.reaction.expression, result.reaction.seconds || 3);
    if (result.reaction.outcome === "success") eon.jump();
  }
  if (kind === "reminders" || kind === "music" || kind === "question") poll();
  busy = false;
}

/** What a click on a piece of furniture does. */
async function visit(name) {
  if (busy) return;
  activities.cancel();
  if (name === "computer" && screens.answer) {
    hud.showCard();
    return;
  }
  if (name.startsWith("switch-")) {
    const lamps = name === "switch-lamps";
    const on = lamps ? switches.lamps : switches.main;
    await ask(`turn ${on ? "off" : "on"} the ${lamps ? "lamps" : "lights"}`);
    return;
  }
  if (name === "bed") {
    await ask(director.asleep ? "good morning" : "time to rest");
    return;
  }
  const ask_ = {
    weather: "what is the weather", window: "what is outside the window", clock: "what time is it",
    taj: "taj mahal", krishna: "krishna", plant: "plants",
  }[name];
  if (ask_) {
    await ask(ask_);
    return;
  }
  busy = true;
  idleFor = 0;
  await director.goTo(name);
  const data = currentState();
  const lines = {
    board: () => {
      const items = data.reminders || [];
      return items.length
        ? `You have ${items.length} reminder${items.length === 1 ? "" : "s"}: ${items.slice(0, 3).map((i) => i.message).join("; ")}.`
        : "Nothing coming up, sir. The board is clear.";
    },
    tv: () => (data.music ? `Now playing: ${data.music.title}.` : "Nothing is playing, sir. Ask me to put some music on."),
    books: () => "A fine shelf, sir. Plenty to read when you tire of asking me things.",
    computer: () => "At your service, sir. What shall I look up?",
  };
  hud.say((lines[name] || (() => "Here I am, sir."))());
  busy = false;
}

// ---- controls
const hud = new Hud({
  ask,
  view: (name) => { cameraRig.setView(name); hud.setView(name); },
  goLive: (code) => { store.set("eon.code", code); poll(); },
  passcode,
});

const raycaster = new THREE.Raycaster();
renderer.domElement.addEventListener("pointerup", (event) => {
  if (cameraRig.movedPixels > 8) return;
  const rect = renderer.domElement.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1), camera);
  const hit = raycaster.intersectObjects(props.hotspots, false)[0];
  if (hit) visit(hit.object.userData.station);
});

function resize() {
  const width = innerWidth, height = innerHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.fov = width / height < 1 ? 78 : 60;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

// ---- once a second: clocks, timers, idle behaviour
function chooseMood() {
  if (director.asleep) return "asleep";
  if (performance.now() < alarmUntil) return "alert";
  if (waiting) return waiting;
  if (activities.reading) return "reading";
  if (hud.bubbleOpen || hud.speaking) return "speaking";
  if (currentState().coding && director.station === "computer") return "typing";
  return "idle";
}

function secondTick() {
  const hour = hourNow();
  screens.tick(hour);

  if (screens.timerEndsAt) {
    timerWasRunning = true;
    if (performance.now() >= screens.timerEndsAt && !timerRung) {
      timerRung = true;
      ring("Your timer is up, sir.");
    }
  } else {
    if (timerWasRunning && !timerRung && !(state && state.timer && state.timer.cancelled)) ring("Your timer is up, sir.");
    timerWasRunning = false;
    timerRung = false;
  }

  idleFor += 1;
  if (busy || director.pending || hud.bubbleOpen || activities.active) return;
  if (director.outside) {
    if (idleFor > 45) director.goTo("home");
    return;
  }
  const night = hour >= 23 || hour < 6;
  if (director.asleep) {
    if (autoSlept && !night) { autoSlept = false; director.goTo("home"); }
    return;
  }
  if (night && idleFor > 20) {
    autoSlept = true;
    director.sleep();
    return;
  }
  if (currentState().coding && director.station !== "computer") {
    director.goTo("computer").then(() => { if (!director.pending) director.sit("desk"); });
    return;
  }
  if (idleFor > nextIdle) {
    idleFor = 0;
    nextIdle = 22 + Math.random() * 30;
    const roll = Math.random();
    if (!night && roll < 0.22) {
      activities.readBook(["sofa", "armchair", "bed"][Math.floor(Math.random() * 3)]);
      return;
    }
    if (roll < 0.34) {
      activities.sitAt(["sofa", "armchair"][Math.floor(Math.random() * 2)], 25);
      return;
    }
    const spots = IDLE_SPOTS.filter((s) => s !== director.station);
    director.goTo(spots[Math.floor(Math.random() * spots.length)]);
  }
}

// ---- frame loop
const clock = new THREE.Clock();
const head = new THREE.Vector3();
poll();
setInterval(poll, 4000);
setInterval(secondTick, 1000);

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  const env = outside.update(dt, hourNow(), currentState().weather);
  const alarm = performance.now() < alarmUntil ? 1 : 0;
  lighting.update(env, alarm, t, switches);
  entrance.update(dt, director.outside || (walker.x < -5.1 && Math.abs(walker.z - 3.9) < 1.3), director.outside || walker.x < -9);

  director.update(dt, camera.position);
  eon.setMood(chooseMood());
  eon.update(dt, t, walker);
  props.animate(t);
  cameraRig.update(dt, t, eon.rig.position, hud.bubbleOpen);
  shell.fadeWalls(camera);
  shell.showCeiling(camera.aspect >= 1);

  head.copy(eon.rig.position);
  head.y += eon.lie > 0.5 ? 1.1 : 1.85;
  head.project(camera);
  hud.placeBubble((head.x * 0.5 + 0.5) * innerWidth, (-head.y * 0.5 + 0.5) * innerHeight, head.z < 1);
  renderer.render(scene, camera);
});

window.__eon = { ask, visit, director, activities, switches, props, eon, walker, screens, camera: cameraRig, hud, scene, room: ROOM, stations: STATIONS, weatherLine, state: () => state };
