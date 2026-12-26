// The property around the mansion: lawn and hills, the driveway and entrance
// court, the reflecting pool on the north terrace, hedges and trees.

import * as THREE from "three";
import { box, lit } from "./builders.js";
import { MANSION, SITE } from "./layout.js";
import { seeded } from "./textures.js";

const SOUTH_EDGE = MANSION.z1 + SITE.mansionSouthEdge;
const NORTH_EDGE = SOUTH_EDGE - SITE.depth;
const HALF_WIDTH = SITE.width / 2;

function hill(x, z, radius, height, material) {
  const geometry = new THREE.SphereGeometry(radius, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  geometry.scale(1, height / radius, 1);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, -0.05, z);
  mesh.receiveShadow = true;
  return mesh;
}

function tree(m, x, z, rand) {
  const g = new THREE.Group();
  const h = 5 + rand() * 4;
  g.add(box(0.4, h * 0.45, 0.4, m.bark, 0, h * 0.225, 0));
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + rand() * 1.2, 1), m.leaf);
  crown.position.y = h * 0.6;
  crown.castShadow = true;
  g.add(crown);
  g.position.set(x, 0, z);
  return g;
}

/**
 * Builds the grounds.
 *
 * @returns {{group: THREE.Group, pool: THREE.Mesh}} The grounds and the pool's water surface.
 */
export function buildSite() {
  const m = {
    grass: lit(0x4f7d3f, 1),
    hill: lit(0x5b8a47, 1),
    gravel: lit(0xc9c2b2, 0.95),
    stone: lit(0xe9e5dc, 0.7),
    hedge: lit(0x2f5a2c, 1),
    bark: lit(0x5a4630, 1),
    leaf: lit(0x3f7a3a, 0.9, 0, { flatShading: true }),
    water: new THREE.MeshPhysicalMaterial({
      color: 0x3e8fb0, roughness: 0.02, metalness: 0.2, transparent: true, opacity: 0.85,
      clearcoat: 1, clearcoatRoughness: 0.02,
    }),
  };
  const group = new THREE.Group();
  const rand = seeded(11);

  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(SITE.width, SITE.depth), m.grass);
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.02, (SOUTH_EDGE + NORTH_EDGE) / 2);
  lawn.receiveShadow = true;
  group.add(lawn);
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), lit(0x41693a, 1));
  beyond.rotation.x = -Math.PI / 2;
  beyond.position.y = -0.06;
  group.add(beyond);

  // Rolling hills at the back and sides.
  group.add(hill(-40, NORTH_EDGE + 8, 34, 9, m.hill), hill(35, NORTH_EDGE + 4, 40, 12, m.hill),
    hill(-HALF_WIDTH + 6, -10, 26, 7, m.hill), hill(HALF_WIDTH - 4, 12, 24, 6, m.hill));

  // House plinth, entrance court and driveway.
  group.add(box(MANSION.x1 - MANSION.x0 + 3, 0.12, MANSION.z1 - MANSION.z0 + 3, m.stone, 0, 0.06 - 0.02, 0));
  group.add(box(14, 0.06, 14, m.gravel, 3.7, 0.01, MANSION.z1 + 8));
  group.add(box(5.5, 0.06, SOUTH_EDGE - MANSION.z1 - 15, m.gravel, 3.7, 0.01, (SOUTH_EDGE + MANSION.z1 + 15) / 2));
  group.add(box(2.6, 0.1, 3.4, m.stone, 3.7, 0.05, MANSION.z1 + 1.7));

  // North terrace and the reflecting pool, 36 x 10 m.
  group.add(box(42, 0.1, 16, m.stone, 0, 0.04, MANSION.z0 - 9));
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(36, 10), m.water);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.12, MANSION.z0 - 9);
  group.add(pool);
  for (const [w, d, x, z] of [[36.8, 0.4, 0, -5], [36.8, 0.4, 0, 5], [0.4, 10, -18.2, 0], [0.4, 10, 18.2, 0]]) {
    group.add(box(w, 0.16, d, m.stone, x, 0.1, MANSION.z0 - 9 + z));
  }

  // Hedges along the boundary, trees scattered on the lawn.
  group.add(box(SITE.width, 1.4, 0.8, m.hedge, 0, 0.7, SOUTH_EDGE - 0.4));
  group.add(box(0.8, 1.4, SITE.depth, m.hedge, -HALF_WIDTH + 0.4, 0.7, (SOUTH_EDGE + NORTH_EDGE) / 2));
  group.add(box(0.8, 1.4, SITE.depth, m.hedge, HALF_WIDTH - 0.4, 0.7, (SOUTH_EDGE + NORTH_EDGE) / 2));
  for (let i = 0; i < 46; i++) {
    const x = (rand() - 0.5) * (SITE.width - 8);
    const z = NORTH_EDGE + 6 + rand() * (SITE.depth - 12);
    const nearHouse = Math.abs(x) < 24 && z > MANSION.z0 - 22 && z < MANSION.z1 + 22;
    const onDrive = Math.abs(x - 3.7) < 8 && z > MANSION.z1;
    if (!nearHouse && !onDrive) group.add(tree(m, x, z, rand));
  }
  return { group, pool };
}
