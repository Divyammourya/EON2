// The library and study on the second floor: floor-to-ceiling shelves, an
// executive desk with a typewriter and a green banker's lamp, a burgundy
// leather wingback chair, a brick fireplace with a flickering fire, a
// globe and a grandfather clock.

import * as THREE from "three";
import { add, box, cylinder, lit, put, rbox, sphere } from "./builders.js";
import { rotaryPhone } from "./retro.js";
import { roomKit } from "./roomkit.js";
import { persianRug } from "./retro_textures.js";
import { shelfUnit } from "./shelving.js";
import { makeCanvas, seeded, toTexture } from "./textures.js";

function globeTexture() {
  const canvas = makeCanvas(256, 128);
  const g = canvas.getContext("2d");
  g.fillStyle = "#2f6f9a";
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = "#6a9a4a";
  const rand = seeded(3);
  for (let i = 0; i < 14; i++) {
    g.beginPath();
    g.ellipse(rand() * 256, 20 + rand() * 90, 10 + rand() * 24, 8 + rand() * 14, rand() * 3, 0, Math.PI * 2);
    g.fill();
  }
  return toTexture(canvas);
}

/**
 * Builds the library.
 *
 * @returns {object} ``group``, ``lamps``, ``plants``, ``hotspots`` and ``animate``.
 */
export function buildLibrary() {
  const kit = roomKit(2);
  const { group, contact, tag, cloth } = kit;
  const mahogany = lit(0x5a2a1a, 0.4);
  const leather = new THREE.MeshStandardMaterial({ color: 0x6a1f26, roughness: 0.55, bumpMap: cloth, bumpScale: 0.3 });
  const brass = lit(0xc9a45c, 0.3, 0.85);

  const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.3),
    new THREE.MeshStandardMaterial({ map: persianRug(), bumpMap: cloth, bumpScale: 0.6, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-3.0, 0.012, 0.6);
  rug.receiveShadow = true;
  group.add(rug);

  // ---- shelves along the back wall
  for (const [x, seed] of [[-5.4, 21], [-2.6, 33]]) {
    const unit = shelfUnit({ width: 2.8, shelves: 5, seed, wood: 0x3a2214, fill: 0.95 });
    unit.group.position.set(x, 0, -4.72);
    group.add(unit.group);
  }
  contact(-4.0, -4.6, 6.0, 1.0, 0.4);
  tag("shelves", 5.6, 3.2, 0.6, -4.0, 1.6, -4.6);
  const ladder = new THREE.Group();
  ladder.position.set(-1.0, 0, -4.35);
  ladder.rotation.x = -0.12;
  for (const x of [-0.22, 0.22]) ladder.add(box(0.04, 3.1, 0.04, lit(0x8a5a32, 0.5), x, 1.55, 0));
  for (let i = 0; i < 9; i++) ladder.add(box(0.44, 0.03, 0.05, lit(0x8a5a32, 0.5), 0, 0.3 + i * 0.33, 0));
  group.add(ladder);

  // ---- executive desk, typewriter, banker's lamp
  const desk = new THREE.Group();
  desk.position.set(2.35, 0, -4.5);
  group.add(desk);
  add(desk,
    rbox(3.3, 0.08, 0.9, mahogany, 0, 0.78, 0, 0.02),
    rbox(0.9, 0.74, 0.8, mahogany, -1.15, 0.37, 0, 0.02),
    rbox(0.9, 0.74, 0.8, mahogany, 1.15, 0.37, 0, 0.02),
    box(1.6, 0.5, 0.03, mahogany, 0, 0.5, -0.38),
    rbox(1.4, 0.01, 0.6, lit(0x1f3a2a, 0.8), 0, 0.825, 0.05, 0.003));
  for (const x of [-1.15, 1.15]) for (const y of [0.2, 0.5]) {
    add(desk, box(0.7, 0.012, 0.01, lit(0x2a1008, 0.6), x, y, 0.405), cylinder(0.02, 0.02, 0.02, brass, x, y + 0.08, 0.42, 10).rotateX(Math.PI / 2));
  }
  // typewriter
  add(desk,
    rbox(0.4, 0.12, 0.34, lit(0xd8cfb8, 0.5), -0.3, 0.9, 0.05, 0.03),
    rbox(0.34, 0.06, 0.2, lit(0xd8cfb8, 0.5), -0.3, 0.97, 0.12, 0.02),
    cylinder(0.03, 0.03, 0.4, lit(0x222226, 0.5), -0.3, 1.0, -0.06, 10).rotateZ(Math.PI / 2),
    box(0.3, 0.2, 0.002, lit(0xf6f2e4, 0.9), -0.3, 1.1, -0.08));
  // blotter, papers, phone
  add(desk, rbox(0.5, 0.012, 0.3, lit(0xf1ead8, 0.9), 0.6, 0.835, 0.1, 0.002), rbox(0.3, 0.05, 0.22, lit(0x1a1a1e, 0.6), 1.2, 0.85, -0.2, 0.01));
  const phone = rotaryPhone(0x1c1c20);
  phone.position.set(1.0, 0.83, -0.2);
  desk.add(phone);
  kit.tableLamp(2.35 + 0.65, 0.83, -4.5 - 0.1, { shade: 0x1f6a46, glow: 0x9fe8b0, base: 3.2, height: 0.34, color: 0xffe0a0 });
  // chair
  const chair = new THREE.Group();
  chair.position.set(2.1, 0, -3.65);
  chair.rotation.y = Math.PI;
  group.add(chair);
  add(chair,
    rbox(0.6, 0.12, 0.6, leather, 0, 0.5, 0, 0.05),
    rbox(0.58, 0.75, 0.12, leather, 0, 0.95, 0.28, 0.06),
    cylinder(0.04, 0.04, 0.4, lit(0x222226, 0.4, 0.7), 0, 0.27, 0),
    box(0.6, 0.03, 0.04, lit(0x222226, 0.4, 0.7), 0, 0.06, 0));
  contact(2.35, -4.5, 3.6, 1.4);
  contact(2.1, -3.65, 0.9, 0.9, 0.5);
  tag("study", 3.3, 1.0, 1.4, 2.35, 0.9, -4.3);

  // ---- brick fireplace with a flickering fire
  const brick = lit(0x9a4a35, 0.9);
  add(group,
    rbox(1.8, 3.3, 0.6, brick, 5.4, 1.65, -4.7, 0.02),
    rbox(2.1, 0.12, 0.8, lit(0x4a2a18, 0.4), 5.4, 1.35, -4.6, 0.02),
    box(1.0, 0.9, 0.05, lit(0x0a0806, 0.9), 5.4, 0.5, -4.4),
    box(1.2, 0.08, 0.2, lit(0x2a2622, 0.8), 5.4, 0.04, -4.35));
  const fireMaterial = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const flames = [0, 1, 2].map((i) => {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 8), fireMaterial);
    flame.position.set(5.15 + i * 0.25, 0.3, -4.5);
    group.add(flame);
    return flame;
  });
  for (const x of [5.2, 5.5, 5.65]) add(group, cylinder(0.05, 0.05, 0.6, lit(0x3a2410, 0.9), x, 0.08, -4.5, 8).rotateZ(Math.PI / 2));
  const fireLamp = { x: 5.4, y: 0.9, z: -4.0, base: 4, color: 0xff8a3a, materials: [] };
  kit.addLamp(fireLamp);
  add(group, rbox(0.9, 0.7, 0.04, lit(0x20304f, 0.5), 5.4, 2.2, -4.38, 0.01));
  tag("fireplace", 1.8, 3.0, 0.6, 5.4, 1.5, -4.6);
  // grandfather clock
  add(group,
    rbox(0.5, 2.3, 0.4, mahogany, 6.6, 1.15, -4.72, 0.02),
    cylinder(0.17, 0.17, 0.03, lit(0xf1ead8, 0.5), 6.6, 1.8, -4.5, 24).rotateX(Math.PI / 2),
    box(0.012, 0.13, 0.01, lit(0x111111, 0.5), 6.6, 1.84, -4.48),
    box(0.1, 0.012, 0.01, lit(0x111111, 0.5), 6.64, 1.8, -4.48),
    cylinder(0.025, 0.025, 0.5, brass, 6.6, 1.0, -4.52, 8),
    sphere(0.09, brass, 6.6, 0.72, -4.52, 16, 12));
  contact(6.6, -4.7, 0.8, 0.8, 0.5);

  // ---- library table with a lamp and open books
  const table = new THREE.Group();
  table.position.set(-2.0, 0, -0.8);
  group.add(table);
  add(table,
    rbox(2.8, 0.07, 1.3, mahogany, 0, 0.76, 0, 0.02),
    ...[[-1.25, -0.5], [1.25, -0.5], [-1.25, 0.5], [1.25, 0.5]].map(([x, z]) => cylinder(0.06, 0.05, 0.74, mahogany, x, 0.37, z, 10)),
    rbox(0.4, 0.04, 0.3, lit(0x7a2e2e, 0.7), -0.6, 0.82, 0.1, 0.01),
    rbox(0.38, 0.04, 0.28, lit(0xf1ead8, 0.8), -0.6, 0.86, 0.1, 0.01),
    rbox(0.4, 0.04, 0.3, lit(0x2e4a7a, 0.7), 0.5, 0.82, -0.2, 0.01));
  kit.tableLamp(-2.0 + 0.2, 0.8, -0.8, { shade: 0x1f6a46, glow: 0x9fe8b0, base: 3.2, height: 0.34, color: 0xffe0a0 });
  contact(-2.0, -0.8, 3.2, 1.7, 0.5);

  // ---- wingback chair in the reading nook, with a side table and lamp
  const wing = new THREE.Group();
  wing.position.set(-5.9, 0, 2.8);
  wing.rotation.y = Math.PI / 2;
  group.add(wing);
  add(wing,
    rbox(0.95, 0.32, 0.95, leather, 0, 0.26, 0, 0.07),
    rbox(0.7, 0.16, 0.7, leather, 0, 0.48, 0.06, 0.07),
    rbox(0.95, 1.05, 0.2, leather, 0, 0.85, -0.38, 0.09),
    rbox(0.2, 0.7, 0.9, leather, -0.43, 0.7, 0.0, 0.08),
    rbox(0.2, 0.7, 0.9, leather, 0.43, 0.7, 0.0, 0.08),
    rbox(0.18, 0.55, 0.4, leather, -0.4, 1.1, -0.3, 0.07),
    rbox(0.18, 0.55, 0.4, leather, 0.4, 1.1, -0.3, 0.07));
  contact(-5.9, 2.8, 1.5, 1.5, 0.5);
  add(group, cylinder(0.3, 0.28, 0.6, mahogany, -6.5, 0.3, 1.6, 16));
  kit.tableLamp(-6.5, 0.6, 1.6, { shade: 0xfff0d0, glow: 0xffd9a0, base: 4, height: 0.34, color: 0xffc27a });
  contact(-6.5, 1.6, 0.8, 0.8, 0.5);

  // ---- globe on a stand
  const globe = new THREE.Group();
  globe.position.set(0.05, 0, 3.05);
  group.add(globe);
  add(globe,
    cylinder(0.2, 0.25, 0.04, mahogany, 0, 0.02, 0, 16),
    cylinder(0.025, 0.025, 0.9, mahogany, 0, 0.47, 0, 8),
    put(new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), new THREE.MeshStandardMaterial({ map: globeTexture(), roughness: 0.5 })), 0, 1.15, 0));
  const meridian = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.012, 8, 40, Math.PI * 1.5), brass);
  meridian.position.y = 1.15;
  meridian.rotation.y = Math.PI / 2;
  globe.add(meridian);
  contact(0.05, 3.05, 0.9, 0.9, 0.5);

  kit.plant(6.3, 4.3, 1.5, 0x6b4426);
  kit.plant(-6.4, 4.3, 1.3, 0xc97a3a);

  const animate = (t) => {
    for (const plant of kit.plants) {
      for (const leaf of plant.userData.leaves) {
        const sway = Math.sin(t * 0.9 + leaf.userData.phase) * 0.035;
        leaf.rotation.x = leaf.userData.base.x + sway;
        leaf.rotation.z = leaf.userData.base.z - sway * 0.6;
      }
    }
    flames.forEach((flame, i) => {
      const flicker = 0.8 + Math.sin(t * 9 + i * 2) * 0.2 + Math.sin(t * 17 + i) * 0.1;
      flame.scale.set(1, flicker, 1);
      flame.position.y = 0.05 + 0.25 * flicker;
    });
    fireMaterial.opacity = 0.75 + Math.sin(t * 11) * 0.1;
  };
  return { group, lamps: kit.lamps, plants: kit.plants, hotspots: kit.hotspots, animate };
}
