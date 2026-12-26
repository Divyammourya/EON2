// Shared building blocks for the mansion's modern rooms: the white-and-stone
// material palette and the chairs, stools, pendants and armchairs that the
// dining room, cinema, study and conservatory all reuse.

import * as THREE from "three";
import { add, box, cylinder, lit, rbox, sphere } from "./builders.js";
import { makeCanvas, seeded, toTexture } from "./textures.js";

/** Turns a layout rectangle [x0, x1, z0, z1] into centre and size. */
export function rectOf([x0, x1, z0, z1]) {
  return { x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 };
}

/** White marble with soft grey veins. */
export function marbleTexture() {
  const canvas = makeCanvas(512, 512);
  const g = canvas.getContext("2d");
  g.fillStyle = "#f3f1ec";
  g.fillRect(0, 0, 512, 512);
  const rand = seeded(11);
  g.lineCap = "round";
  for (let i = 0; i < 18; i++) {
    g.strokeStyle = `rgba(${110 + rand() * 40}, ${112 + rand() * 40}, ${120 + rand() * 40}, ${0.12 + rand() * 0.18})`;
    g.lineWidth = 0.6 + rand() * 2.2;
    g.beginPath();
    let x = rand() * 512, y = 0;
    g.moveTo(x, y);
    while (y < 512) {
      x += (rand() - 0.5) * 70;
      y += 30 + rand() * 40;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return toTexture(canvas);
}

/**
 * The palette every service room shares.
 *
 * @param {THREE.Texture} cloth The woven bump map from the room kit.
 * @returns {object} Materials keyed by name.
 */
export function palette(cloth) {
  const fabric = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, bumpMap: cloth, bumpScale: 0.35 });
  return {
    white: lit(0xf6f4ef, 0.5),
    warm: lit(0xeee8da, 0.6),
    ivory: lit(0xe8e0cc, 0.65),
    grey: lit(0xd3d5d8, 0.55),
    darkGrey: lit(0x4a4d53, 0.5, 0.2),
    stone: lit(0xe3dccf, 0.7),
    oak: lit(0xd0b78e, 0.55),
    steel: lit(0xb9bdc2, 0.28, 0.9),
    glass: lit(0x14171b, 0.12, 0.5),
    marble: new THREE.MeshStandardMaterial({ map: marbleTexture(), roughness: 0.22, metalness: 0.02 }),
    cream: fabric(0xf0e8d6),
    linen: fabric(0xe6dfd0),
    sage: fabric(0xb9c4ae),
    fabric,
  };
}

/** A white dining chair facing +z. */
export function diningChair(m) {
  const g = new THREE.Group();
  add(g,
    rbox(0.46, 0.06, 0.46, m.cream, 0, 0.46, 0, 0.02),
    rbox(0.46, 0.5, 0.05, m.white, 0, 0.76, -0.215, 0.02),
    ...[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([x, z]) => box(0.03, 0.44, 0.03, m.steel, x, 0.22, z)));
  return g;
}

/** A bar stool, round seat and a steel foot ring. */
export function stool(m) {
  const g = new THREE.Group();
  add(g,
    cylinder(0.19, 0.19, 0.06, m.cream, 0, 0.68, 0),
    cylinder(0.025, 0.025, 0.65, m.steel, 0, 0.33, 0, 12),
    cylinder(0.2, 0.2, 0.02, m.steel, 0, 0.02, 0, 20));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.008, 6, 24), m.steel);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.3;
  g.add(ring);
  return g;
}

/** A soft low armchair facing +z. */
export function armchair(m, fabricMaterial = m.linen, width = 0.9) {
  const g = new THREE.Group();
  add(g,
    rbox(width, 0.3, 0.85, m.white, 0, 0.2, 0, 0.06),
    rbox(width - 0.2, 0.16, 0.7, fabricMaterial, 0, 0.42, 0.06, 0.07),
    rbox(width, 0.62, 0.2, fabricMaterial, 0, 0.62, -0.34, 0.08),
    rbox(0.15, 0.3, 0.8, m.white, -width / 2 + 0.075, 0.5, 0, 0.06),
    rbox(0.15, 0.3, 0.8, m.white, width / 2 - 0.075, 0.5, 0, 0.06),
    ...[[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].map(([x, z]) => cylinder(0.02, 0.015, 0.1, m.steel, x, 0.05, z, 8)));
  return g;
}

/** A cinema recliner facing +z: wide seat, tilted back, arm rests and a footrest. */
export function recliner(m) {
  const g = new THREE.Group();
  add(g,
    rbox(1.3, 0.32, 1.0, m.white, 0, 0.18, 0, 0.06),
    rbox(1.0, 0.16, 0.72, m.cream, 0, 0.42, 0.08, 0.07),
    rbox(1.0, 0.72, 0.2, m.cream, 0, 0.8, -0.38, 0.08).rotateX(-0.22),
    rbox(0.14, 0.34, 0.95, m.white, -0.6, 0.45, 0, 0.05),
    rbox(0.14, 0.34, 0.95, m.white, 0.6, 0.45, 0, 0.05),
    rbox(0.9, 0.1, 0.34, m.cream, 0, 0.28, 0.62, 0.04));
  return g;
}

/**
 * A pendant lamp hanging from the ceiling.
 *
 * @param {object} kit The room kit.
 * @param {number} x Position x.
 * @param {number} z Position z.
 * @param {object} o ``ceiling`` height, ``y`` of the shade, ``radius`` and light ``base`` strength.
 */
export function pendant(kit, x, z, { ceiling = 3.9, y = 2.2, radius = 0.2, base = 4 } = {}) {
  const shade = new THREE.MeshStandardMaterial({ color: 0xfaf6ee, emissive: 0xffe2b8, emissiveIntensity: 1.1, roughness: 0.6 });
  const steel = lit(0xb9bdc2, 0.28, 0.9);
  add(kit.group,
    cylinder(0.006, 0.006, ceiling - y, steel, x, (ceiling + y) / 2, z, 6),
    cylinder(0.05, 0.05, 0.03, steel, x, ceiling - 0.015, z, 12),
    sphere(radius, shade, x, y, z, 24, 16));
  kit.addLamp({ x, y: y - 0.1, z, base, color: 0xffd9a8, materials: [shade] });
}
