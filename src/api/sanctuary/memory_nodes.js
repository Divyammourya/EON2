// EON's memories, drawn as glowing nodes that float around the house.
// Each node is one real memory from EON's store (via /state "memory_nodes"):
// its colour is the kind of memory, its size is how much it matters. Click
// a node and its label opens beside it.

import * as THREE from "three";
import { glowTexture, makeCanvas, toTexture } from "./textures.js";

const KIND_COLOURS = {
  working: 0x9fb4c8,
  conversation: 0x4dd0e1,
  long_term: 0xffc857,
  knowledge: 0xb48cff,
};
const KIND_NAMES = {
  working: "Working",
  conversation: "Conversation",
  long_term: "Long-term",
  knowledge: "Knowledge",
};
const CENTRE = new THREE.Vector3(0, 8, 0);
const FADE_SECONDS = 1.2;

/** A stable number in 0..1 for a string and a salt, so a memory keeps its place. */
export function unit(text, salt) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return ((h >>> 0) % 100000) / 100000;
}

/**
 * Where a memory floats: a loose shell around the house, never inside it.
 *
 * @param {string} id The memory's id.
 * @returns {THREE.Vector3} Resting position in world metres.
 */
export function nodeHome(id) {
  const angle = unit(id, 1) * Math.PI * 2;
  const radius = 24 + unit(id, 2) * 14;
  const height = 5 + unit(id, 3) * 20;
  return new THREE.Vector3(Math.cos(angle) * radius * 1.2, height, Math.sin(angle) * radius * 0.9);
}

function labelTexture(node) {
  const canvas = makeCanvas(512, 160);
  const g = canvas.getContext("2d");
  g.fillStyle = "rgba(5,18,34,0.88)";
  g.strokeStyle = "#4dd0e1";
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(4, 4, 504, 152, 18);
  g.fill();
  g.stroke();
  g.fillStyle = "#4dd0e1";
  g.font = "600 22px system-ui, sans-serif";
  const when = node.when ? node.when.slice(0, 10) : "";
  g.fillText(`${(KIND_NAMES[node.kind] || "Memory").toUpperCase()}  ${when}`, 22, 38);
  g.fillStyle = "#e8f6ff";
  g.font = "24px system-ui, sans-serif";
  const words = String(node.text).split(" ");
  let line = "";
  let y = 74;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > 460 && line) {
      g.fillText(line, 22, y);
      line = word;
      y += 30;
      if (y > 142) break;
    } else {
      line = next;
    }
  }
  if (y <= 142) g.fillText(line, 22, y);
  return toTexture(canvas);
}

/** The floating cloud of memories. */
export class MemoryNodes {
  /** @param {THREE.Scene} scene Where the cloud lives. */
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = "memory-nodes";
    this.visible = true;
    this.glow = glowTexture();
    this.nodes = new Map();
    this.label = null;
    this.labelFor = null;
    this.lines = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x4dd0e1, transparent: true, opacity: 0.16, depthWrite: false }));
    this.lines.frustumCulled = false;
    this.group.add(this.lines);
    scene.add(this.group);
  }

  /** Shows or hides the whole cloud. */
  setVisible(on) {
    this.visible = on;
    this.group.visible = on;
    if (!on) this.closeLabel();
  }

  /**
   * Brings the cloud in line with the memories EON reports.
   *
   * @param {Array<object>} list ``memory_nodes`` from ``/state``.
   */
  setMemories(list) {
    const wanted = new Map((list || []).map((item) => [item.id, item]));
    for (const [id, node] of this.nodes) {
      if (!wanted.has(id)) node.leaving = true;
    }
    for (const [id, item] of wanted) {
      const known = this.nodes.get(id);
      if (known) {
        known.leaving = false;
        known.data = item;
        continue;
      }
      const colour = KIND_COLOURS[item.kind] || 0xffffff;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glow, color: colour, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      const size = 1.0 + 0.5 * (item.importance || 2);
      sprite.userData.memoryId = id;
      this.group.add(sprite);
      this.nodes.set(id, {
        sprite, data: item, size, home: nodeHome(id), life: 0, leaving: false,
        heat: 0, phase: unit(id, 4) * Math.PI * 2, speed: 0.25 + unit(id, 5) * 0.35,
      });
    }
    this.relink();
  }

  /** Draws faint threads between each memory and its two nearest neighbours. */
  relink() {
    const live = [...this.nodes.values()].filter((n) => !n.leaving);
    const points = [];
    for (const a of live) {
      const near = live.filter((b) => b !== a)
        .sort((p, q) => p.home.distanceToSquared(a.home) - q.home.distanceToSquared(a.home))
        .slice(0, 2);
      for (const b of near) points.push(a.sprite.position, b.sprite.position);
    }
    this.links = points;
  }

  /** Moves the nodes: a slow drift, a pulse, and fading in or out. */
  update(dt, t) {
    for (const [id, node] of this.nodes) {
      node.life = Math.min(1, Math.max(0, node.life + (node.leaving ? -dt : dt) / FADE_SECONDS));
      const drift = node.phase + t * node.speed;
      node.sprite.position.set(
        node.home.x + Math.cos(drift) * 0.9,
        node.home.y + Math.sin(drift * 1.3) * 0.7,
        node.home.z + Math.sin(drift) * 0.9);
      const pulse = 1 + 0.12 * Math.sin(t * 1.6 + node.phase);
      node.heat = Math.max(0, node.heat - dt * 0.35);
      const picked = (this.labelFor === id ? 1.35 : 1) * (1 + node.heat * 1.2);
      node.sprite.scale.setScalar(node.size * pulse * picked);
      node.sprite.material.opacity = Math.min(1, (0.9 + node.heat) * node.life);
      if (node.leaving && node.life <= 0) {
        if (this.labelFor === id) this.closeLabel();
        this.group.remove(node.sprite);
        node.sprite.material.dispose();
        this.nodes.delete(id);
        this.relink();
      }
    }
    if (this.label && this.labelFor && this.nodes.has(this.labelFor)) {
      this.label.position.copy(this.nodes.get(this.labelFor).sprite.position);
      this.label.position.y += 2.6 + this.nodes.get(this.labelFor).size * 0.5;
    }
    this.drawLinks();
  }

  drawLinks() {
    const pts = this.links || [];
    const attr = this.lines.geometry.getAttribute("position");
    if (!attr || attr.count !== pts.length) {
      this.lines.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts.length * 3), 3));
    }
    const out = this.lines.geometry.getAttribute("position");
    pts.forEach((p, i) => out.setXYZ(i, p.x, p.y, p.z));
    out.needsUpdate = true;
  }

  /**
   * Opens the label of the node under a ray, if any.
   *
   * @param {THREE.Raycaster} raycaster A raycaster already aimed at the click.
   * @returns {object|null} The memory that was hit, or null.
   */
  pick(raycaster) {
    if (!this.visible) return null;
    const sprites = [...this.nodes.values()].filter((n) => !n.leaving).map((n) => n.sprite);
    const hit = raycaster.intersectObjects(sprites, false)[0];
    if (!hit) return null;
    const id = hit.object.userData.memoryId;
    this.openLabel(id);
    return this.nodes.get(id).data;
  }

  openLabel(id) {
    this.closeLabel();
    const node = this.nodes.get(id);
    if (!node) return;
    this.label = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(node.data), transparent: true, depthTest: false,
    }));
    this.label.scale.set(12, 3.75, 1);
    this.label.renderOrder = 10;
    this.labelFor = id;
    this.group.add(this.label);
  }

  /** Makes one memory flash, as when EON recalls it. */
  excite(id) {
    const node = this.nodes.get(id);
    if (node) node.heat = 1;
  }

  closeLabel() {
    if (!this.label) return;
    this.group.remove(this.label);
    this.label.material.map.dispose();
    this.label.material.dispose();
    this.label = null;
    this.labelFor = null;
  }
}
