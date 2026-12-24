// A three-sided bay window that bulges out of the front (west) wall.

import * as THREE from "three";
import { box, lit } from "./builders.js";
import { pyramidRoof } from "./roof.js";
import { THICKNESS as T, windowUnit } from "./walls.js";

const PANEL = 0.16;

/**
 * Builds a bay in floor-local coordinates.
 *
 * @param {{c: number, w: number}} bay Centre (z) and opening width.
 * @param {number} height The floor's ceiling height.
 * @param {number} floor Which floor, for the wall colour.
 */
export function buildBay(bay, height, floor) {
  const group = new THREE.Group();
  const x0 = -7 - T, x1 = -8.05;
  const half = bay.w / 2, narrow = half - 0.55;
  const points = [[x0, bay.c + half], [x1, bay.c + narrow], [x1, bay.c - narrow], [x0, bay.c - half]];
  const plaster = lit(0xcdbfa6, 0.9);

  // floor of the bay
  const outline = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
  const slab = new THREE.Mesh(
    new THREE.ExtrudeGeometry(outline, { depth: 0.3, bevelEnabled: false }),
    [lit(0x8a6a4a, 0.6), plaster]);
  slab.rotation.x = Math.PI / 2;
  slab.receiveShadow = slab.castShadow = true;
  group.add(slab);

  for (let i = 0; i < 3; i++) {
    const a = points[i], b = points[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
    const panel = new THREE.Group();
    panel.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
    panel.rotation.y = Math.atan2(-dz, dx);
    panel.add(
      box(length, 0.9, PANEL, plaster, 0, 0.45, -PANEL / 2),
      box(length, height - 2.7, PANEL, plaster, 0, (height + 2.7) / 2, -PANEL / 2),
      box(0.14, height, PANEL, plaster, -length / 2 + 0.07, height / 2, -PANEL / 2),
      box(0.14, height, PANEL, plaster, length / 2 - 0.07, height / 2, -PANEL / 2));
    panel.add(windowUnit({ u: 0, w: length - 0.36, y0: 0.9, y1: 2.7, arch: floor === 2 }, PANEL));
    group.add(panel);
  }
  group.add(pyramidRoof(points, height + 0.02, 1.0, 0.25));
  return { group };
}
