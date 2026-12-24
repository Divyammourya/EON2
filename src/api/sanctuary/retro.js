// Things that say 1980s and 1990s: CRT televisions and monitors, a boombox,
// a rotary telephone, a lava lamp, VHS tapes, a cassette rack.

import * as THREE from "three";
import { add, box, cylinder, lit, put, rbox, sphere } from "./builders.js";

const BEIGE = 0xd8cfb8;

/**
 * A tube television or monitor around an existing screen mesh.
 *
 * @param {THREE.Mesh} screen The live screen; it is resized to fit.
 * @param {object} options ``width``, ``height``, ``depth``, ``body`` colour.
 * @returns {THREE.Group} The set, with its front facing +z and its base at y = 0.
 */
export function crt(screen, { width = 1.0, height = 0.8, depth = 0.8, body = BEIGE } = {}) {
  const set = new THREE.Group();
  const plastic = lit(body, 0.55);
  add(set,
    rbox(width, height, depth * 0.45, plastic, 0, height / 2, depth * 0.225, 0.03),
    rbox(width * 0.72, height * 0.7, depth * 0.6, plastic, 0, height / 2 - 0.02, -depth * 0.2, 0.05),
    box(width * 0.92, height * 0.88, 0.02, lit(0x10141a, 0.25, 0.3), 0, height / 2, depth * 0.45 + 0.005));
  const params = screen.geometry.parameters;
  const sw = width * 0.8, sh = height * 0.72;
  screen.scale.set(sw / params.width, sh / params.height, 1);
  screen.position.set(0, height / 2 + 0.01, depth * 0.45 + 0.025);
  set.add(screen);
  set.add(box(width * 0.9, 0.04, 0.02, lit(0x2a2a2a, 0.5), 0, 0.07, depth * 0.45 + 0.012));
  for (let i = 0; i < 2; i++) set.add(cylinder(0.022, 0.022, 0.02, lit(0x555555, 0.4, 0.6), width * 0.35 + i * 0.07, 0.07, depth * 0.45 + 0.03, 12).rotateX(Math.PI / 2));
  return set;
}

/** A boombox with two speakers and a cassette door. */
export function boombox(color = 0x1d1d22) {
  const g = new THREE.Group();
  const shell = lit(color, 0.45, 0.2);
  add(g,
    rbox(0.62, 0.26, 0.17, shell, 0, 0.13, 0, 0.02),
    rbox(0.5, 0.03, 0.03, lit(0x8a8a90, 0.4, 0.8), 0, 0.28, 0, 0.01),
    box(0.16, 0.1, 0.01, lit(0x9fd6ff, 0.2, 0.2, { transparent: true, opacity: 0.6 }), 0, 0.17, 0.09));
  for (const side of [-1, 1]) {
    const speaker = cylinder(0.075, 0.075, 0.02, lit(0x2a2a2f, 0.7), side * 0.21, 0.13, 0.09, 24);
    speaker.rotation.x = Math.PI / 2;
    g.add(speaker);
    const cone = cylinder(0.03, 0.03, 0.025, lit(0x888890, 0.4, 0.6), side * 0.21, 0.13, 0.095, 16);
    cone.rotation.x = Math.PI / 2;
    g.add(cone);
  }
  return g;
}

/** A rotary dial telephone. */
export function rotaryPhone(color = 0xc43a2f) {
  const g = new THREE.Group();
  const plastic = lit(color, 0.35);
  add(g,
    rbox(0.24, 0.09, 0.2, plastic, 0, 0.045, 0, 0.03),
    rbox(0.26, 0.04, 0.06, plastic, 0, 0.12, 0, 0.015),
    sphere(0.035, plastic, -0.12, 0.14, 0, 12, 8),
    sphere(0.035, plastic, 0.12, 0.14, 0, 12, 8));
  const dial = cylinder(0.055, 0.055, 0.015, lit(0xf0eadc, 0.4), 0, 0.095, 0.04, 20);
  dial.rotation.x = -0.4;
  g.add(dial);
  return g;
}

/** A lava lamp that glows; returns the group and its glow material. */
export function lavaLamp(color = 0xff4fa0) {
  const g = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: 1.1, transparent: true, opacity: 0.85, roughness: 0.2,
  });
  const metal = lit(0xc9a45c, 0.3, 0.85);
  add(g,
    cylinder(0.07, 0.09, 0.1, metal, 0, 0.05, 0, 16),
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.065, 0.3, 18), material), 0, 0.25, 0, false),
    cylinder(0.025, 0.035, 0.05, metal, 0, 0.43, 0, 12),
    sphere(0.028, metal, 0, 0.47, 0, 10, 8));
  const blobs = [[0, 0.18, 0.035], [0.015, 0.3, 0.04], [-0.01, 0.38, 0.03]];
  for (const [x, y, r] of blobs) g.add(sphere(r, new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffb04a, emissiveIntensity: 1 }), x, y, 0, 10, 8));
  return { group: g, material };
}

/** A stack of VHS tapes. */
export function vhsStack(count = 4) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    g.add(rbox(0.19, 0.03, 0.1, lit(i % 2 ? 0x1c1c20 : 0x2a2a34, 0.6), (i % 2) * 0.01, 0.015 + i * 0.031, 0, 0.004));
    g.add(box(0.15, 0.002, 0.05, lit(0xf0eadc, 0.8), 0, 0.032 + i * 0.031, 0));
  }
  return g;
}

/** A video cassette recorder with a blinking clock. */
export function vcr() {
  const g = new THREE.Group();
  add(g,
    rbox(0.5, 0.09, 0.32, lit(0x17171b, 0.4, 0.3), 0, 0.045, 0, 0.01),
    box(0.22, 0.015, 0.02, lit(0x050505, 0.2), -0.08, 0.05, 0.165),
    box(0.07, 0.03, 0.005, lit(0x66ff88, 0.3, 0, { emissive: 0x2e9d4a, emissiveIntensity: 1.5 }), 0.17, 0.05, 0.162));
  return g;
}
