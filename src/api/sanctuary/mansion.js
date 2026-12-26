// The white mansion's shell: slabs, exterior walls with their openings, the
// ground floor's interior partitions, glazing, the roof slab and the entrance
// canopy. Every number comes from layout.js.

import * as THREE from "three";
import { box, lit } from "./builders.js";
import {
  CEILINGS, FLOORS, FLOOR_H, MANSION, OPENINGS, PARTITION, PARTITIONS, SLAB, STAIRS, WALL, floorY,
} from "./layout.js";

const DOOR_HEIGHT = 2.4;
const LENGTH = MANSION.x1 - MANSION.x0;
const DEPTH = MANSION.z1 - MANSION.z0;

function materials() {
  return {
    white: lit(0xf4f2ee, 0.85),
    trim: lit(0xe6e2da, 0.8),
    frame: lit(0x1c2128, 0.45, 0.4),
    floor: lit(0xd9d2c4, 0.55),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x9fc4d6, transparent: true, opacity: 0.28, roughness: 0.05,
      metalness: 0.1, side: THREE.DoubleSide, depthWrite: false,
    }),
    frosted: new THREE.MeshStandardMaterial({
      color: 0xdfeaf0, transparent: true, opacity: 0.8, roughness: 0.9, depthWrite: false,
    }),
    door: lit(0xfafafa, 0.5),
  };
}

/**
 * Cuts a straight wall into boxes around its openings.
 *
 * @param {THREE.Group} group Where the pieces go.
 * @param {"x"|"z"} along The axis the wall runs along.
 * @param {number} fixed The wall's constant coordinate.
 * @param {number} start Plan coordinate where the wall begins along its axis.
 * @param {number} length Wall length.
 * @param {number} thickness Wall thickness.
 * @param {number} height Wall height from the floor.
 * @param {Array<{c: number, w: number, y0: number, y1: number}>} holes Openings, ``c`` measured along the axis in plan metres.
 * @param {THREE.Material} material The wall material.
 */
export function cutWall(group, along, fixed, start, length, thickness, height, holes, material) {
  const piece = (a0, a1, y0, y1) => {
    if (a1 - a0 < 0.001 || y1 - y0 < 0.001) return;
    const w = a1 - a0, h = y1 - y0, mid = (a0 + a1) / 2;
    group.add(along === "x"
      ? box(w, h, thickness, material, mid, y0 + h / 2, fixed)
      : box(thickness, h, w, material, fixed, y0 + h / 2, mid));
  };
  const sorted = [...holes].sort((p, q) => p.c - q.c);
  let cursor = start;
  for (const hole of sorted) {
    const a0 = hole.c - hole.w / 2, a1 = hole.c + hole.w / 2;
    piece(cursor, a0, 0, height);
    piece(a0, a1, 0, hole.y0);
    piece(a0, a1, hole.y1, height);
    cursor = a1;
  }
  piece(cursor, start + length, 0, height);
}

function sideHoles(floor, wall) {
  return OPENINGS[floor].filter((o) => o.wall === wall);
}

function glaze(group, m, wall, o) {
  if (o.main) return; // the front door is built by entrance.js
  const y = 0;
  const horizontal = wall === "south" || wall === "north";
  const z = wall === "south" ? MANSION.z1 - WALL / 2 : wall === "north" ? MANSION.z0 + WALL / 2 : null;
  const x = wall === "west" ? MANSION.x0 + WALL / 2 : wall === "east" ? MANSION.x1 - WALL / 2 : null;
  const height = o.y1 - o.y0;
  const material = o.door && o.main ? m.door : o.frosted ? m.frosted : m.glass;
  const pane = horizontal
    ? box(o.w - 0.1, height - 0.1, 0.04, material, o.c, y + o.y0 + height / 2, z)
    : box(0.04, height - 0.1, o.w - 0.1, material, x, y + o.y0 + height / 2, o.c);
  pane.castShadow = false;
  group.add(pane);
  // Slim dark frame on the head and sill, plus a mullion for wide panes.
  const bars = [o.y0, o.y1];
  for (const edge of bars) {
    group.add(horizontal
      ? box(o.w, 0.07, WALL + 0.04, m.frame, o.c, y + edge, z)
      : box(WALL + 0.04, 0.07, o.w, m.frame, x, y + edge, o.c));
  }
  const mullions = Math.floor(o.w / 2.2);
  for (let i = 1; i <= mullions; i++) {
    const c = o.c - o.w / 2 + (o.w * i) / (mullions + 1);
    group.add(horizontal
      ? box(0.06, height, WALL + 0.04, m.frame, c, y + o.y0 + height / 2, z)
      : box(WALL + 0.04, height, 0.06, m.frame, x, y + o.y0 + height / 2, c));
  }
}

/**
 * Builds the mansion shell.
 *
 * @returns {{group: THREE.Group, floors: Array<{group: THREE.Group, interior: THREE.Group}>, roof: THREE.Group}}
 *   ``floors[k].group`` holds floor k's walls and slab; ``interior`` is where rooms are added.
 */
export function buildMansion() {
  const m = materials();
  const group = new THREE.Group();
  const floors = [];
  for (let k = 0; k < FLOORS; k++) {
    const y = floorY(k);
    const level = new THREE.Group();
    level.position.y = y;
    const interior = new THREE.Group();
    level.add(interior);
    const height = FLOOR_H[k] - SLAB;

    // Floor slab: its top face is the walking surface.
    if (k === 0) {
      level.add(box(LENGTH, SLAB, DEPTH, m.floor, 0, -SLAB / 2, 0));
    } else {
      // The stairwell is left open in every upper slab.
      const [hx0, hx1, hz0, hz1] = STAIRS.hole;
      level.add(
        box(hx0 - MANSION.x0, SLAB, DEPTH, m.floor, (MANSION.x0 + hx0) / 2, -SLAB / 2, 0),
        box(MANSION.x1 - hx1, SLAB, DEPTH, m.floor, (hx1 + MANSION.x1) / 2, -SLAB / 2, 0),
        box(hx1 - hx0, SLAB, hz0 - MANSION.z0, m.floor, (hx0 + hx1) / 2, -SLAB / 2, (MANSION.z0 + hz0) / 2),
        box(hx1 - hx0, SLAB, MANSION.z1 - hz1, m.floor, (hx0 + hx1) / 2, -SLAB / 2, (hz1 + MANSION.z1) / 2));
    }

    // Exterior walls.
    cutWall(level, "x", MANSION.z1 - WALL / 2, MANSION.x0, LENGTH, WALL, height, sideHoles(k, "south"), m.white);
    cutWall(level, "x", MANSION.z0 + WALL / 2, MANSION.x0, LENGTH, WALL, height, sideHoles(k, "north"), m.white);
    cutWall(level, "z", MANSION.x0 + WALL / 2, MANSION.z0, DEPTH, WALL, height, sideHoles(k, "west"), m.white);
    cutWall(level, "z", MANSION.x1 - WALL / 2, MANSION.z0, DEPTH, WALL, height, sideHoles(k, "east"), m.white);
    for (const wall of ["south", "north", "west", "east"]) {
      for (const o of sideHoles(k, wall)) glaze(level, m, wall, o);
    }

    // Ground floor interior partitions.
    if (k === 0) {
      for (const p of PARTITIONS) {
        const holes = p.doors.map((d) => ({ c: d.c, w: d.w, y0: 0, y1: DOOR_HEIGHT }));
        cutWall(interior, p.axis === "z" ? "x" : "z", p.at, p.from, p.to - p.from, PARTITION, height, holes, m.trim);
      }
    }
    group.add(level);
    floors.push({ group: level, interior });
  }

  // Roof slab with a low parapet, and the entrance canopy.
  const top = floorY(FLOORS - 1) + CEILINGS[FLOORS - 1];
  const roof = new THREE.Group();
  roof.add(box(LENGTH + 1.2, SLAB, DEPTH + 1.2, m.white, 0, top + SLAB / 2, 0));
  const rim = 0.5, t = 0.25;
  roof.add(box(LENGTH + 1.2, rim, t, m.trim, 0, top + SLAB + rim / 2, MANSION.z1 + 0.6 - t / 2));
  roof.add(box(LENGTH + 1.2, rim, t, m.trim, 0, top + SLAB + rim / 2, MANSION.z0 - 0.6 + t / 2));
  roof.add(box(t, rim, DEPTH + 1.2, m.trim, MANSION.x0 - 0.6 + t / 2, top + SLAB + rim / 2, 0));
  roof.add(box(t, rim, DEPTH + 1.2, m.trim, MANSION.x1 + 0.6 - t / 2, top + SLAB + rim / 2, 0));
  group.add(roof);
  group.add(box(6.5, 0.25, 3.2, m.white, 3.7, 3.7, MANSION.z1 + 1.5));
  group.add(box(0.3, 3.7, 0.3, m.white, 0.7, 1.85, MANSION.z1 + 2.9));
  group.add(box(0.3, 3.7, 0.3, m.white, 6.7, 1.85, MANSION.z1 + 2.9));

  group.traverse((o) => { if (o.isMesh && o.material !== m.glass) o.receiveShadow = true; });
  /** Shows the storeys up to ``floor`` and the roof only when the house is closed. */
  const setMode = ({ floor, closed }) => {
    floors.forEach((f, k) => { f.group.visible = closed || k <= floor; });
    roof.visible = closed || floor >= FLOORS - 1;
  };
  return { group, floors, roof, setMode, fade() {}, downlights: [], cove: [], drops: { material: { opacity: 0 } } };
}
