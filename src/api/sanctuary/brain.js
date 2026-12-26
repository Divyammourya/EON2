// EON's brain, floating above the mansion. Each glowing node is one of EON's
// own modules (perception, intent, memory, reasoning, planner, tools,
// execution, conversation, identity, learning). When a request comes in the
// modules it needs light up in order and signals run along the connections;
// memories that match the request flash and are tied back to the memory
// module. The sequence comes from the kind of request, so it shows which
// parts of EON a task calls on rather than live module telemetry.

import * as THREE from "three";
import { glowTexture, makeCanvas, toTexture } from "./textures.js";

const CENTRE = new THREE.Vector3(0, 33, -2);

/** The modules, placed in a loose brain-shaped cloud. */
export const REGIONS = {
  perception: { label: "Perception", at: [-8, -1, 4], colour: 0x4dd0e1 },
  intent: { label: "Intent", at: [-5, 3, 1], colour: 0x80deea },
  conversation: { label: "Conversation", at: [-9, 2, -3], colour: 0xa5d6a7 },
  identity: { label: "Identity", at: [-4, -3, -4], colour: 0xffcc80 },
  memory: { label: "Memory", at: [1, -3, 4], colour: 0xffc857 },
  reasoning: { label: "Reasoning", at: [1, 4, -1], colour: 0xb48cff },
  planner: { label: "Planner", at: [6, 3, 2], colour: 0x90caf9 },
  tools: { label: "Tools", at: [8, -1, -2], colour: 0xff8a65 },
  execution: { label: "Execution", at: [5, -3, -5], colour: 0xff7043 },
  learning: { label: "Learning", at: [-1, 0, -6], colour: 0xf48fb1 },
};

const LINKS = [
  ["perception", "intent"], ["intent", "reasoning"], ["intent", "planner"], ["memory", "reasoning"],
  ["reasoning", "planner"], ["reasoning", "conversation"], ["planner", "tools"], ["tools", "execution"],
  ["execution", "conversation"], ["identity", "conversation"], ["identity", "reasoning"],
  ["learning", "memory"], ["learning", "conversation"], ["perception", "memory"], ["execution", "learning"],
];

const THINKING = ["perception", "intent", "memory", "reasoning"];
const DOING = ["perception", "intent", "planner", "tools", "execution"];
const PLANS = {
  question: THINKING, chat: ["perception", "intent", "identity", "reasoning"], code: THINKING,
  time: ["perception", "intent", "reasoning"], weather: DOING, reminders: DOING, music: DOING,
  lights: DOING, leave: ["perception", "intent", "planner", "execution"], sleep: ["perception", "intent", "planner", "execution"],
  wake: ["perception", "intent", "identity"], default: ["perception", "intent", "planner", "execution"],
};
const STEP_SECONDS = 0.55;

function labelSprite(text) {
  const canvas = makeCanvas(256, 64);
  const g = canvas.getContext("2d");
  g.fillStyle = "#e8f6ff";
  g.font = "600 30px system-ui, sans-serif";
  g.textAlign = "center";
  g.fillText(text, 128, 42);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: toTexture(canvas), transparent: true, depthWrite: false, opacity: 0.3 }));
  sprite.scale.set(5, 1.25, 1);
  return sprite;
}

export class Brain {
  /**
   * @param {THREE.Scene} scene The scene to float in.
   * @param {import("./memory_nodes.js").MemoryNodes} memoryNodes The memory cloud, so recalled memories can flash.
   */
  constructor(scene, memoryNodes) {
    this.memoryNodes = memoryNodes;
    this.group = new THREE.Group();
    this.group.position.copy(CENTRE);
    this.group.scale.setScalar(2.4);
    this.glow = glowTexture();
    this.regions = {};
    this.queue = [];
    this.holding = new Set();
    this.pulses = [];
    this.recalled = [];
    this.visible = true;
    for (const [id, spec] of Object.entries(REGIONS)) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glow, color: spec.colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35,
      }));
      const label = labelSprite(spec.label);
      const position = new THREE.Vector3(...spec.at);
      sprite.position.copy(position);
      label.position.copy(position).add(new THREE.Vector3(0, -2.2, 0));
      this.group.add(sprite, label);
      this.regions[id] = { id, sprite, label, position, level: 0, hold: 0 };
    }
    this.lines = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(LINKS.flatMap(([a, b]) => [this.regions[a].position, this.regions[b].position])),
      new THREE.LineBasicMaterial({ color: 0x7fdcf0, transparent: true, opacity: 0.18, depthWrite: false }));
    this.group.add(this.lines);
    this.recallLines = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.5, depthWrite: false }));
    this.recallLines.frustumCulled = false;
    scene.add(this.recallLines);
    for (let i = 0; i < 20; i++) {
      const dot = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glow, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
      }));
      dot.scale.setScalar(1.1);
      dot.visible = false;
      this.group.add(dot);
      this.pulses.push({ dot, from: null, to: null, p: 1 });
    }
    scene.add(this.group);
  }

  /** Shows or hides the brain. */
  setVisible(on) {
    this.visible = on;
    this.group.visible = on;
    this.recallLines.visible = on;
  }

  /**
   * Starts the sequence for a request: the modules it needs light up in turn.
   *
   * @param {string} kind The request kind from ``classify``.
   * @param {string} text What was asked, used to find memories to recall.
   * @param {boolean} needsServer Whether the answer will come from EON's server (reasoning stays lit until it does).
   */
  think(kind, text, needsServer) {
    this.queue = [];
    const plan = PLANS[kind] || PLANS.default;
    plan.forEach((id, i) => this.queue.push({ at: i * STEP_SECONDS, id }));
    if (plan.includes("memory")) this.#recall(text);
    if (needsServer) this.holding = new Set(["reasoning"]);
    this.clock = 0;
    this.sequence = plan;
  }

  /** Called when the answer is ready: the brain speaks, then learns from it. */
  answered() {
    this.holding.clear();
    this.queue.push({ at: this.clock + 0.2, id: "conversation" }, { at: this.clock + 0.9, id: "learning" });
  }

  #recall(text) {
    const words = String(text).toLowerCase().match(/[a-z]{4,}/g) || [];
    this.recalled = [];
    if (!words.length) return;
    for (const [id, node] of this.memoryNodes.nodes) {
      const hay = String(node.data.text).toLowerCase();
      if (words.some((w) => hay.includes(w))) this.recalled.push(id);
    }
    this.recalled = this.recalled.slice(0, 6);
    for (const id of this.recalled) this.memoryNodes.excite(id);
  }

  #light(id) {
    const region = this.regions[id];
    region.level = 1;
    const index = this.sequence ? this.sequence.indexOf(id) : -1;
    const before = index > 0 ? this.sequence[index - 1] : null;
    const link = LINKS.find(([a, b]) => (a === before && b === id) || (b === before && a === id));
    if (before && link) this.#pulse(this.regions[before], region);
    else if (id === "conversation" || id === "learning") this.#pulse(this.regions.reasoning, region);
  }

  #pulse(from, to) {
    const free = this.pulses.find((p) => p.p >= 1);
    if (!free) return;
    Object.assign(free, { from, to, p: 0 });
    free.dot.visible = true;
  }

  update(dt) {
    if (!this.visible) return;
    this.clock = (this.clock || 0) + dt;
    this.queue = this.queue.filter((step) => {
      if (this.clock < step.at) return true;
      this.#light(step.id);
      return false;
    });
    for (const region of Object.values(this.regions)) {
      const held = this.holding.has(region.id) ? 0.55 + 0.25 * Math.sin(this.clock * 6) : 0;
      region.level = Math.max(held, region.level - dt * 0.45);
      const l = region.level;
      region.sprite.scale.setScalar(2.6 + l * 3.4);
      region.sprite.material.opacity = 0.35 + l * 0.65;
      region.label.material.opacity = 0.3 + l * 0.7;
    }
    for (const pulse of this.pulses) {
      if (pulse.p >= 1) { pulse.dot.visible = false; continue; }
      pulse.p = Math.min(1, pulse.p + dt / 0.5);
      pulse.dot.position.lerpVectors(pulse.from.position, pulse.to.position, pulse.p);
      pulse.dot.material.opacity = Math.sin(pulse.p * Math.PI);
    }
    this.#drawRecall();
  }

  #drawRecall() {
    const memory = this.regions.memory;
    const from = memory.position.clone().add(this.group.position);
    const points = [];
    for (const id of this.recalled) {
      const node = this.memoryNodes.nodes.get(id);
      if (node && node.heat > 0.05) points.push(from, node.sprite.position.clone().add(this.memoryNodes.group.position));
    }
    this.recallLines.geometry.setFromPoints(points);
    this.recallLines.material.opacity = 0.2 + 0.5 * memory.level;
  }
}
