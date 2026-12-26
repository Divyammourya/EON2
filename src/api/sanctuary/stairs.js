// The staircase in the central lounge: one straight flight of 21 white-oak
// treads on a slim steel stringer, with a glass balustrade, rising north from
// the ground floor to the first-floor landing.

import * as THREE from "three";
import { add, box, lit } from "./builders.js";
import { FLOOR_H, STAIRS } from "./layout.js";

/**
 * Builds the stairs.
 *
 * @returns {{group: THREE.Group}} Floor-0 local, ready to add to the ground floor's interior.
 */
export function buildStairs() {
  const group = new THREE.Group();
  const tread = lit(0xcdb596, 0.55);
  const steel = lit(0x2a2f36, 0.4, 0.7);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe6ee, transparent: true, opacity: 0.25, roughness: 0.05, depthWrite: false });
  const width = STAIRS.x1 - STAIRS.x0;
  const cx = (STAIRS.x0 + STAIRS.x1) / 2;
  const run = (STAIRS.zBottom - STAIRS.zTop) / STAIRS.steps;
  const rise = FLOOR_H[0] / STAIRS.steps;
  for (let i = 0; i < STAIRS.steps; i++) {
    const z = STAIRS.zBottom - run * (i + 0.5);
    add(group, box(width, 0.06, run + 0.04, tread, cx, rise * (i + 1) - 0.03, z));
  }
  const length = Math.hypot(STAIRS.zBottom - STAIRS.zTop, FLOOR_H[0]);
  const angle = Math.atan2(FLOOR_H[0], STAIRS.zBottom - STAIRS.zTop);
  const midZ = (STAIRS.zBottom + STAIRS.zTop) / 2;
  for (const x of [STAIRS.x0 + 0.04, STAIRS.x1 - 0.04]) {
    const stringer = box(0.06, 0.3, length, steel, x, FLOOR_H[0] / 2 - 0.15, midZ);
    stringer.rotation.x = angle;
    group.add(stringer);
  }
  const rail = box(0.02, 0.9, length, glass, STAIRS.x1 - 0.02, FLOOR_H[0] / 2 + 0.45, midZ);
  rail.rotation.x = angle;
  rail.castShadow = false;
  group.add(rail);
  return { group };
}
