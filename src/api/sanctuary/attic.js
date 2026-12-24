// The attic on the top floor: pine boards, a beanbag corner with a tube TV
// on crates, an arcade cabinet, a plaid couch, a record player, a steamer
// trunk, a telescope in the turret and a mirror ball over a rainbow rug.

import * as THREE from "three";
import { add, box, cylinder, lit, put, rbox, screen, sphere } from "./builders.js";
import { crt, boombox, lavaLamp } from "./retro.js";
import { roomKit } from "./roomkit.js";
import { rainbowRug } from "./retro_textures.js";
import { makeCanvas, toTexture } from "./textures.js";

/** A plaid canvas for the couch. */
function plaidTexture() {
  const canvas = makeCanvas(128, 128);
  const g = canvas.getContext("2d");
  g.fillStyle = "#7a2a2a";
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = "rgba(20,60,50,0.7)";
  for (let i = 0; i < 128; i += 32) { g.fillRect(i + 8, 0, 14, 128); g.fillRect(0, i + 8, 128, 14); }
  g.fillStyle = "rgba(240,220,150,0.8)";
  for (let i = 0; i < 128; i += 32) { g.fillRect(i + 2, 0, 2, 128); g.fillRect(0, i + 2, 128, 2); }
  return toTexture(canvas, { repeat: [2, 1] });
}

/** An 80s arcade marquee and screen. */
function arcadeScreen() {
  return screen(0.5, 0.4, 200, (g, w, h) => {
    g.fillStyle = "#05060f";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#6cf";
    for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) g.fillRect(20 + c * 24, 20 + r * 18, 14, 9);
    g.fillStyle = "#fd4";
    g.fillRect(w / 2 - 10, h - 24, 20, 8);
    g.fillRect(w / 2 - 2, h - 32, 4, 8);
    g.fillStyle = "#f55";
    g.font = "bold 12px monospace";
    g.fillText("HI-SCORE 04200", 10, h - 6);
  });
}

/** A small tube television showing static-free blue. */
function blueScreen() {
  return screen(0.8, 0.6, 160, (g, w, h) => {
    g.fillStyle = "#1c3fbf";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff";
    g.font = "bold 22px monospace";
    g.fillText("PLAY \u25B6", 14, 30);
  });
}

/**
 * Builds the attic.
 *
 * @returns {object} ``group``, ``lamps``, ``plants``, ``hotspots`` and ``animate``.
 */
export function buildAttic() {
  const kit = roomKit(3);
  const { group, contact, tag, cloth } = kit;
  const brass = lit(0xc9a45c, 0.3, 0.85);
  const crate = lit(0x9a7a4a, 0.85);

  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40),
    new THREE.MeshStandardMaterial({ map: rainbowRug(), bumpMap: cloth, bumpScale: 0.5, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(1.0, 0.012, -0.2);
  rug.receiveShadow = true;
  group.add(rug);

  // ---- tube TV on crates, with a game console and a boombox on top
  const stand = new THREE.Group();
  stand.position.set(5.7, 0, -4.5);
  group.add(stand);
  add(stand,
    rbox(1.1, 0.4, 0.7, crate, -0.0, 0.2, 0, 0.02),
    rbox(1.1, 0.4, 0.7, crate, 0.0, 0.6, 0, 0.02));
  const tv = crt(blueScreen().mesh, { width: 0.9, height: 0.7, depth: 0.7, body: 0x3a2f28 });
  tv.position.set(0, 0.8, 0);
  stand.add(tv);
  const radio = boombox(0xc0c0c8);
  radio.position.set(-0.2, 1.52, 0);
  radio.scale.setScalar(0.75);
  stand.add(radio);
  add(group, box(0.3, 0.05, 0.22, lit(0x15151a, 0.5), 5.1, 0.43, -3.9));
  contact(5.7, -4.5, 1.8, 1.2, 0.6);
  tag("beanbag", 1.4, 1.6, 0.8, 5.7, 1.0, -4.5);

  // ---- beanbag, two of them
  const bag = (x, z, color, scale) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.55 * scale, 24, 16),
      new THREE.MeshStandardMaterial({ color, roughness: 0.8, bumpMap: cloth, bumpScale: 0.5 }));
    m.scale.set(1, 0.55, 1);
    put(m, x, 0.3 * scale, z);
    group.add(m);
    contact(x, z, 1.3 * scale, 1.3 * scale, 0.6);
  };
  bag(4.5, -2.3, 0xe86a2a, 1.1);
  bag(5.6, -1.2, 0x2a9a9a, 0.9);

  // ---- arcade cabinet
  const arcade = new THREE.Group();
  arcade.position.set(2.95, 0, -4.5);
  group.add(arcade);
  add(arcade,
    rbox(0.8, 1.7, 0.7, lit(0x1a2a6a, 0.4), 0, 0.85, 0, 0.02),
    rbox(0.8, 0.12, 0.7, lit(0x1a2a6a, 0.4), 0, 0.55, 0.4, 0.02),
    box(0.7, 0.2, 0.05, lit(0xff4fa0, 0.3, 0, { emissive: 0xff2a80, emissiveIntensity: 0.9 }), 0, 1.6, 0.34),
    cylinder(0.015, 0.015, 0.12, lit(0xcc2222, 0.4), -0.15, 0.64, 0.45, 8),
    sphere(0.03, lit(0xcc2222, 0.4), -0.15, 0.71, 0.45, 10, 8),
    cylinder(0.03, 0.03, 0.01, lit(0xffd84a, 0.4), 0.1, 0.62, 0.45, 12),
    cylinder(0.03, 0.03, 0.01, lit(0x4ac0ff, 0.4), 0.22, 0.62, 0.45, 12));
  const scr = arcadeScreen().mesh;
  scr.position.set(0, 1.15, 0.355);
  scr.rotation.x = -0.12;
  arcade.add(scr);
  contact(2.95, -4.4, 1.3, 1.2, 0.6);
  tag("arcade", 0.9, 1.8, 0.8, 2.95, 0.9, -4.4);

  // ---- plaid couch
  const plaid = new THREE.MeshStandardMaterial({ map: plaidTexture(), roughness: 0.9, bumpMap: cloth, bumpScale: 0.4 });
  const couch = new THREE.Group();
  couch.position.set(-1.3, 0, -0.2);
  group.add(couch);
  add(couch,
    rbox(2.8, 0.34, 1.0, plaid, 0, 0.27, 0, 0.08),
    rbox(2.8, 0.7, 0.24, plaid, 0, 0.7, -0.38, 0.09),
    rbox(0.26, 0.55, 1.0, plaid, -1.4, 0.5, 0, 0.09),
    rbox(0.26, 0.55, 1.0, plaid, 1.4, 0.5, 0, 0.09),
    rbox(0.8, 0.14, 0.78, lit(0xd4b868, 0.85), -0.5, 0.5, 0.05, 0.06),
    rbox(0.8, 0.14, 0.78, lit(0xd4b868, 0.85), 0.5, 0.5, 0.05, 0.06),
    rbox(0.4, 0.4, 0.14, lit(0x2a9a9a, 0.8), -1.0, 0.72, -0.2, 0.06));
  contact(-1.3, -0.2, 3.3, 1.5, 0.6);
  tag("atticsofa", 2.8, 0.9, 1.0, -1.3, 0.6, -0.2);

  // ---- record player and crates along the west wall
  const deck = new THREE.Group();
  deck.position.set(-6.55, 0, 0.8);
  deck.rotation.y = Math.PI / 2;
  group.add(deck);
  add(deck,
    rbox(1.2, 0.55, 0.55, crate, 0, 0.275, 0, 0.02),
    rbox(0.5, 0.07, 0.4, lit(0x2a1c10, 0.5), 0, 0.6, 0, 0.02),
    cylinder(0.17, 0.17, 0.012, lit(0x0a0a0c, 0.3, 0.3), 0, 0.65, 0, 32),
    cylinder(0.04, 0.04, 0.014, lit(0xd44a3a, 0.5), 0, 0.652, 0, 16),
    box(0.012, 0.012, 0.22, lit(0xbfbfc6, 0.3, 0.8), 0.16, 0.7, 0.02));
  for (let i = 0; i < 5; i++) add(group, rbox(0.34, 0.34, 0.03, lit([0xd44a3a, 0x2a6a9a, 0xe0b84a, 0x4a9a5a, 0x8a4aa0][i], 0.7), -6.85, 0.2, 1.5 + i * 0.07, 0.003).rotateY(Math.PI / 2));
  contact(-6.5, 1.0, 1.4, 2.0, 0.6);
  tag("records", 1.0, 1.0, 1.6, -6.6, 0.5, 1.0);

  // ---- steamer trunk
  add(group,
    rbox(1.2, 0.55, 0.75, lit(0x4a3222, 0.7), -4.5, 0.275, -2.65, 0.03),
    box(1.22, 0.04, 0.77, brass, -4.5, 0.4, -2.65),
    box(1.22, 0.04, 0.77, brass, -4.5, 0.15, -2.65),
    box(0.08, 0.12, 0.02, brass, -4.5, 0.4, -2.26));
  contact(-4.5, -2.65, 1.6, 1.1, 0.6);

  // ---- telescope in the turret corner
  const scope = new THREE.Group();
  scope.position.set(-6.2, 0, -4.35);
  scope.rotation.y = Math.PI / 4;
  group.add(scope);
  for (const a of [0, 2.1, 4.2]) {
    const leg = cylinder(0.015, 0.02, 1.2, lit(0x3a2a1e, 0.5), Math.cos(a) * 0.22, 0.58, Math.sin(a) * 0.22, 8);
    leg.rotation.set(Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18);
    scope.add(leg);
  }
  const tube = new THREE.Group();
  tube.position.set(0, 1.22, 0);
  tube.rotation.z = -0.45;
  tube.rotation.y = 0.5;
  scope.add(tube);
  add(tube,
    cylinder(0.055, 0.055, 0.95, brass, 0, 0, 0, 16).rotateZ(Math.PI / 2),
    cylinder(0.07, 0.07, 0.2, lit(0x16202e, 0.4, 0.5), 0.55, 0, 0, 16).rotateZ(Math.PI / 2),
    cylinder(0.025, 0.025, 0.12, lit(0x222226, 0.5), -0.5, 0, 0.0, 10).rotateZ(Math.PI / 2));
  contact(-6.2, -4.35, 1.0, 1.0, 0.5);
  tag("telescope", 0.9, 1.6, 0.9, -6.2, 0.9, -4.35);

  // ---- mirror ball, hung from the ceiling
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 2),
    new THREE.MeshStandardMaterial({ color: 0xdddde8, metalness: 1, roughness: 0.12, flatShading: true }));
  put(ball, 1.0, 2.55, -0.2, true);
  group.add(ball);
  group.add(box(0.008, 0.6, 0.008, lit(0x888888, 0.5), 1.0, 2.96, -0.2));
  kit.addLamp({ x: 1.0, y: 2.7, z: -0.2, base: 3, color: 0xffd9a0 });

  // ---- lava lamp on the trunk and string lights along the beam
  const lava = lavaLamp(0x6cd0ff);
  lava.group.position.set(-4.2, 0.55, -2.65);
  group.add(lava.group);
  kit.addLamp({ x: -4.2, y: 0.9, z: -2.5, base: 2, color: 0x6cd0ff, materials: [lava.material] });
  const bulbMaterials = [];
  for (let i = 0; i < 16; i++) {
    const color = [0xff5a5a, 0xffd84a, 0x5adf7a, 0x5ab0ff][i % 4];
    const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4 });
    bulbMaterials.push(material);
    group.add(sphere(0.04, material, -6 + i * 0.75, 2.85 - Math.sin((i / 15) * Math.PI) * -0.0 - 0.1 * Math.abs(Math.sin(i * 1.3)), 4.3, 8, 6));
  }
  kit.addLamp({ x: 0, y: 2.7, z: 3.8, base: 3, color: 0xffe0b0, materials: [] });

  // ---- posters on the north wall (back) of the attic
  const poster = (x, color) => group.add(box(0.6, 0.85, 0.01, lit(color, 0.8), x, 1.9, -4.93));
  poster(-3.0, 0x2a6a9a); poster(0.1, 0xd44a3a);

  kit.plant(-6.3, 4.1, 1.3, 0xc97a3a);

  const animate = (t) => {
    ball.rotation.y = t * 0.6;
    bulbMaterials.forEach((m, i) => { m.emissiveIntensity = 1.0 + 0.5 * Math.sin(t * 2.5 + i); });
    for (const plant of kit.plants) {
      for (const leaf of plant.userData.leaves) {
        const sway = Math.sin(t * 0.9 + leaf.userData.phase) * 0.035;
        leaf.rotation.x = leaf.userData.base.x + sway;
        leaf.rotation.z = leaf.userData.base.z - sway * 0.6;
      }
    }
  };
  return { group, lamps: kit.lamps, plants: kit.plants, hotspots: kit.hotspots, animate };
}
