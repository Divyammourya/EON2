// The roof: a red-tiled mansard with dormers and chimneys, the attic turret
// with its cone roof and weather vane, and the pyramid roofs over bay windows.

import * as THREE from "three";
import { box, cylinder, lit, put, sphere } from "./builders.js";
import { CEILINGS, TURRET, floorY } from "./layout.js";
import { roofTexture, wallpaper } from "./retro_textures.js";
import { THICKNESS as T, windowUnit } from "./walls.js";

let tiles = null;
const tileMaterial = () => {
  tiles ||= new THREE.MeshStandardMaterial({ map: roofTexture(), roughness: 0.75, side: THREE.DoubleSide });
  return tiles;
};

/** Adds one flat-shaded face to a position/uv list. */
function face(positions, uvs, corners, uvOf) {
  const order = corners.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2];
  for (const i of order) {
    positions.push(...corners[i]);
    uvs.push(...uvOf(corners[i]));
  }
}

function toMesh(positions, uvs, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A hip roof stage: rectangle ``(hx0, hz0)`` at ``y0`` rising to ``(hx1, hz1)`` at ``y1``. */
function hipStage(hx0, hz0, hx1, hz1, y0, y1, material) {
  const positions = [], uvs = [];
  const slantX = Math.hypot(hx0 - hx1, y1 - y0), slantZ = Math.hypot(hz0 - hz1, y1 - y0);
  const corners = (sx, sz) => [[sx * hx0, y0, sz * hz0], [sx * hx1, y1, sz * hz1]];
  // south, north, east and west faces
  const faces = [
    [[-hx0, y0, hz0], [hx0, y0, hz0], [hx1, y1, hz1], [-hx1, y1, hz1], (p) => [p[0], (p[1] - y0) / Math.max(1e-6, y1 - y0) * slantZ]],
    [[hx0, y0, -hz0], [-hx0, y0, -hz0], [-hx1, y1, -hz1], [hx1, y1, -hz1], (p) => [-p[0], (p[1] - y0) / Math.max(1e-6, y1 - y0) * slantZ]],
    [[hx0, y0, hz0], [hx0, y0, -hz0], [hx1, y1, -hz1], [hx1, y1, hz1], (p) => [p[2], (p[1] - y0) / Math.max(1e-6, y1 - y0) * slantX]],
    [[-hx0, y0, -hz0], [-hx0, y0, hz0], [-hx1, y1, hz1], [-hx1, y1, -hz1], (p) => [-p[2], (p[1] - y0) / Math.max(1e-6, y1 - y0) * slantX]],
  ];
  void corners;
  for (const f of faces) {
    const quad = f.slice(0, 4);
    const unique = quad.filter((p, i) => quad.findIndex((q) => q[0] === p[0] && q[1] === p[1] && q[2] === p[2]) === i);
    face(positions, uvs, unique.length === 4 ? quad : unique, f[4]);
  }
  return toMesh(positions, uvs, material);
}

/** A pyramid over a floor plan, for the little roofs on bay windows. */
export function pyramidRoof(polygon, y, rise, overhang = 0.2) {
  const cx = polygon.reduce((s, p) => s + p[0], 0) / polygon.length;
  const cz = polygon.reduce((s, p) => s + p[1], 0) / polygon.length;
  const grown = polygon.map(([x, z]) => {
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
    return [x + (dx / d) * overhang, z + (dz / d) * overhang];
  });
  const positions = [], uvs = [];
  grown.forEach((p, i) => {
    const q = grown[(i + 1) % grown.length];
    face(positions, uvs, [[p[0], y, p[1]], [q[0], y, q[1]], [cx, y + rise, cz]], (c) => [c[0] + c[2], c[1] * 1.3]);
  });
  return toMesh(positions, uvs, tileMaterial());
}

function dormer(z, base) {
  const group = new THREE.Group();
  group.position.set(base.x, base.y, z);
  group.rotation.y = Math.PI / 2;
  const white = lit(0xf1eee6, 0.6);
  const wall = box(1.5, 1.3, 1.3, lit(0xcdbfa6, 0.9), 0, 0.65, 0.65);
  group.add(wall);
  group.add(windowUnit({ u: 0, w: 0.8, y0: 0.25, y1: 1.15, arch: false }, 0.12));
  const gable = new THREE.Shape();
  gable.moveTo(-0.85, 1.25);
  gable.lineTo(0.85, 1.25);
  gable.lineTo(0, 2.05);
  gable.closePath();
  const prism = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 1.5, bevelEnabled: false }), [white, tileMaterial()]);
  prism.position.z = -0.1;
  prism.castShadow = true;
  group.add(prism);
  return group;
}

function chimney(x, z, y) {
  const brick = lit(0x9a4a35, 0.9);
  const group = new THREE.Group();
  group.add(box(0.9, 2.4, 0.9, brick, x, y + 1.2, z), box(1.1, 0.12, 1.1, lit(0xbdb6a8, 0.8), x, y + 2.46, z));
  return group;
}

function vane(x, y, z) {
  const metal = lit(0x1d2026, 0.4, 0.8);
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.add(cylinder(0.02, 0.02, 1.3, metal, 0, 0.65, 0, 8), box(0.9, 0.03, 0.03, metal, 0, 0.55, 0), box(0.03, 0.03, 0.9, metal, 0, 0.55, 0));
  const bird = new THREE.Group();
  bird.position.y = 1.25;
  bird.add(sphere(0.12, metal, 0, 0, 0, 12, 8), box(0.5, 0.03, 0.03, metal, 0.3, 0.02, 0), box(0.2, 0.22, 0.03, metal, -0.2, 0.12, 0));
  bird.rotation.y = 0.6;
  group.add(bird);
  return group;
}

/** The turret's walls (rising from the attic floor) and, separately, its roof. */
export function buildTurretShell() {
  const { cx, cz, r } = TURRET;
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);
  const wallHeight = CEILINGS[3] + 2.8;
  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, wallHeight, 40, 1, true, 2.02, 3.81),
    lit(0xcdbfa6, 0.9));
  outer.position.y = wallHeight / 2;
  outer.castShadow = outer.receiveShadow = true;
  const inner = new THREE.Mesh(
    outer.geometry,
    new THREE.MeshStandardMaterial({ map: wallpaper("pine"), roughness: 0.8, side: THREE.BackSide }));
  inner.position.y = wallHeight / 2;
  inner.receiveShadow = true;
  group.add(outer, inner);
  const corbel = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 0.72, 1.1, 40, 1, true, 2.19, 3.47),
    new THREE.MeshStandardMaterial({ color: 0xcdbfa6, roughness: 0.9, side: THREE.DoubleSide }));
  corbel.position.y = -0.55;
  corbel.castShadow = true;
  group.add(corbel);
  // arched slit windows round the outside
  const glass = new THREE.MeshStandardMaterial({ color: 0x2a3a52, roughness: 0.2, metalness: 0.2, emissive: 0x0b1220 });
  for (const angle of [2.6, 3.4, 4.2, 5.0]) {
    const slit = box(0.34, 1.1, 0.06, glass, Math.sin(angle) * (r + 0.02), 1.7, Math.cos(angle) * (r + 0.02));
    slit.rotation.y = angle;
    group.add(slit);
    const surround = box(0.44, 1.2, 0.04, lit(0xf1eee6, 0.6), Math.sin(angle) * (r + 0.01), 1.7, Math.cos(angle) * (r + 0.01));
    surround.rotation.y = angle;
    group.add(surround);
  }
  return group;
}

/** The roof group, in world coordinates; shown only when the house is closed up. */
export function buildRoof() {
  const group = new THREE.Group();
  const material = tileMaterial();
  const yt = floorY(3) + CEILINGS[3];
  const eaveX = 7 + T + 0.55, eaveZ = 5 + T + 0.55;
  group.add(hipStage(eaveX, eaveZ, 6.5, 4.4, yt - 0.1, yt + 1.7, material));
  group.add(hipStage(6.5, 4.4, 2.6, 0.001, yt + 1.7, yt + 3.8, material));
  group.add(box(eaveX * 2, 0.15, eaveZ * 2, lit(0x3a2a22, 0.8), 0, yt - 0.15, 0));

  for (const z of [-2.4, 2.4]) group.add(dormer(z, { x: -7.15, y: yt + 0.25 }));
  group.add(chimney(3.6, 0.8, yt + 1.7), chimney(-3.0, -2.0, yt + 2.2));

  const { cx, cz, r } = TURRET;
  const capBase = yt + 2.8;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(r + 0.3, 3.6, 40, 1, true), material);
  cone.position.set(cx, capBase + 1.8, cz);
  cone.castShadow = true;
  group.add(cone);
  group.add(cylinder(r + 0.1, r + 0.1, 0.14, lit(0xc9a45c, 0.6, 0.2), cx, capBase + 0.05, cz, 40));
  group.add(vane(cx, capBase + 3.5, cz));
  return { group };
}
