// Walls with windows. A wall is built in its own flat frame: ``u`` runs along
// the wall, ``v`` up, and local +z points into the house. The inside face
// sits at z = 0 and the outside face at z = -THICKNESS, so the same code
// builds all four walls; the frame places each one in the house.

import * as THREE from "three";
import { box, lit } from "./builders.js";
import { glassDropsTexture } from "./textures.js";

export const THICKNESS = 0.28;

/** Frame of each wall: rotation about y, where its origin is, and how a world coordinate maps to ``u``. */
export const WALL_FRAMES = {
  back: { rotY: 0, origin: (off) => [0, -5 - off], toU: (c) => c, span: [-7, 7] },
  front: { rotY: Math.PI, origin: (off) => [0, 5 + off], toU: (c) => -c, span: [-7, 7] },
  west: { rotY: Math.PI / 2, origin: (off) => [-7 - off, 0], toU: (c) => -c, span: [-5, 5] },
  east: { rotY: -Math.PI / 2, origin: (off) => [7 + off, 0], toU: (c) => c, span: [-5, 5] },
};

/** Whether the camera can see the outside of this wall from the house's open sides. */
export const OPEN_WALLS = ["front", "east"];

const bump = (path, x, y) => path;

/** The outline of a window opening: a rectangle, or one with a round top. */
export function openingPath(u, width, y0, y1, arch, grow = 0, target = new THREE.Path()) {
  const x0 = u - width / 2 - grow, x1 = u + width / 2 + grow;
  const bottom = y0 - grow, top = y1 + grow;
  target.moveTo(x0, bottom);
  target.lineTo(x1, bottom);
  if (arch) {
    const r = (x1 - x0) / 2;
    target.lineTo(x1, top - r);
    target.absarc(u, top - r, r, 0, Math.PI, false);
  } else {
    target.lineTo(x1, top);
    target.lineTo(x0, top);
  }
  target.closePath();
  return target;
}

/**
 * The outline of one wall segment with its door notches and window holes.
 *
 * @param {number} a Start along the wall.
 * @param {number} b End along the wall.
 * @param {number} height Wall height.
 * @param {{u0: number, u1: number, height: number}[]} notches Doors that reach the floor.
 * @param {{u: number, w: number, y0: number, y1: number, arch?: boolean}[]} windows Holes.
 */
export function segmentShape(a, b, height, notches, windows) {
  const shape = new THREE.Shape();
  shape.moveTo(a, 0);
  for (const n of [...notches].sort((p, q) => p.u0 - q.u0)) {
    shape.lineTo(n.u0, 0);
    shape.lineTo(n.u0, n.height);
    shape.lineTo(n.u1, n.height);
    shape.lineTo(n.u1, 0);
  }
  shape.lineTo(b, 0);
  shape.lineTo(b, height);
  shape.lineTo(a, height);
  shape.closePath();
  for (const w of windows) shape.holes.push(openingPath(w.u, w.w, w.y0, w.y1, w.arch));
  return shape;
}

const frameWood = () => lit(0xf3efe6, 0.5);
let sharedDrops = null;

/** One rain-on-glass material shared by every window. */
export function dropsMaterial() {
  if (!sharedDrops) {
    const texture = glassDropsTexture();
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 1);
    sharedDrops = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0, depthWrite: false });
  }
  return sharedDrops;
}

/**
 * A window: frame, bars, glass and sills, in the wall's own frame.
 *
 * @param {object} spec ``u``, ``w``, ``y0``, ``y1``, ``arch``.
 * @param {number} depth How thick the wall (or bay panel) is.
 * @returns {THREE.Group} Everything to place at the window.
 */
export function windowUnit(spec, depth = THICKNESS) {
  const { u, w, y0, y1, arch } = spec;
  const group = new THREE.Group();
  const white = frameWood();
  const bar = 0.07;

  const outer = new THREE.Shape();
  openingPath(u, w, y0, y1, arch, bar, outer);
  outer.holes.push(openingPath(u, w, y0, y1, arch));
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false }), white);
  frame.position.z = -depth;
  frame.castShadow = true;
  group.add(frame);

  const glassShape = openingPath(u, w, y0, y1, arch, 0, new THREE.Shape());
  const glass = new THREE.Mesh(
    new THREE.ShapeGeometry(glassShape),
    new THREE.MeshPhysicalMaterial({
      color: 0xcfe6ff, transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0.2, depthWrite: false,
      side: THREE.DoubleSide,
    }));
  glass.position.z = -depth / 2;
  group.add(glass);
  const drops = new THREE.Mesh(new THREE.ShapeGeometry(glassShape), dropsMaterial());
  drops.position.z = -depth / 2 - 0.01;
  group.add(drops);

  const height = y1 - y0;
  const mid = (y0 + y1) / 2;
  const centreBar = box(0.045, height, 0.07, white, u, mid, -depth / 2);
  group.add(centreBar);
  const rows = arch ? [y0 + height * 0.55] : height > 1.7 ? [y0 + height / 3, y0 + (2 * height) / 3] : [y0 + height / 2];
  for (const y of rows) group.add(box(w, 0.04, 0.07, white, u, y, -depth / 2));

  const sill = lit(0xd9d6cc, 0.8);
  group.add(box(w + 0.3, 0.06, 0.22, sill, u, y0 - 0.03, -depth - 0.08));
  group.add(box(w + 0.18, 0.04, 0.14, white, u, y0 + 0.01, 0.06));
  return group;
}
