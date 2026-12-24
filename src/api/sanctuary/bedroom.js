// The bedroom on the first floor, in 1980s style: a wooden bed with a bold
// patterned duvet, pleated-shade lamps, a clock radio, a walnut wardrobe, a
// dresser with a lit mirror, a small tube TV and a Memphis poster.

import * as THREE from "three";
import { add, box, cylinder, glow, lit, put, rbox, screen, sphere } from "./builders.js";
import { crt, lavaLamp } from "./retro.js";
import { roomKit } from "./roomkit.js";
import { bedroomRug } from "./retro_textures.js";
import { makeCanvas, toTexture } from "./textures.js";

/** A canvas duvet: diagonal teal, pink and cream bands. */
function duvetTexture() {
  const canvas = makeCanvas(256, 256);
  const g = canvas.getContext("2d");
  const colors = ["#2e8a8a", "#e873a5", "#f6ecd2", "#7a5cd6"];
  for (let i = -8; i < 20; i++) {
    g.fillStyle = colors[((i % 4) + 4) % 4];
    g.beginPath();
    g.moveTo(i * 24, 0);
    g.lineTo(i * 24 + 24, 0);
    g.lineTo(i * 24 + 24 - 256, 256);
    g.lineTo(i * 24 - 256, 256);
    g.fill();
  }
  return toTexture(canvas, { repeat: [1, 1] });
}

/** A static colour-bar test card for the television. */
function testCard() {
  return screen(0.8, 0.6, 200, (g, w, h) => {
    const bars = ["#e8e8e8", "#e8e800", "#00e8e8", "#00e800", "#e800e8", "#e80000", "#0000e8"];
    bars.forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect((i * w) / 7, 0, w / 7 + 1, h * 0.7);
    });
    g.fillStyle = "#111";
    g.fillRect(0, h * 0.7, w, h * 0.3);
    g.fillStyle = "#e8e8e8";
    g.font = "bold 20px monospace";
    g.fillText("CH 3", 10, h * 0.92);
  });
}

/** A Memphis-style poster. */
function posterTexture() {
  const canvas = makeCanvas(256, 340);
  const g = canvas.getContext("2d");
  g.fillStyle = "#f7e9d4";
  g.fillRect(0, 0, 256, 340);
  g.fillStyle = "#2e8a8a";
  g.fillRect(14, 14, 228, 312);
  const shapes = [["#f06ca6", 60, 80, 36], ["#f7d84a", 180, 110, 30], ["#8a63d2", 90, 220, 40], ["#ff8a4a", 190, 250, 26]];
  for (const [color, x, y, r] of shapes) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = "#f7e9d4";
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(30, 170);
  for (let k = 1; k <= 9; k++) g.lineTo(30 + k * 22, 170 + (k % 2 ? -14 : 14));
  g.stroke();
  return toTexture(canvas);
}

/**
 * Builds the bedroom.
 *
 * @returns {object} ``group``, ``lamps``, ``plants``, ``hotspots`` and ``animate``.
 */
export function buildBedroom() {
  const kit = roomKit(1);
  const { group, contact, tag, cloth } = kit;
  const walnut = lit(0x6a4426, 0.45);
  const brass = lit(0xc9a45c, 0.3, 0.85);

  const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.2),
    new THREE.MeshStandardMaterial({ map: bedroomRug(), bumpMap: cloth, bumpScale: 0.6, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-1.0, 0.012, -2.2);
  rug.receiveShadow = true;
  group.add(rug);

  // ---- bed, head against the back wall
  const bed = new THREE.Group();
  bed.position.set(-1.0, 0, -3.8);
  group.add(bed);
  const sheet = new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.95, bumpMap: cloth, bumpScale: 0.5 });
  const duvet = new THREE.MeshStandardMaterial({ map: duvetTexture(), roughness: 0.95, bumpMap: cloth, bumpScale: 0.8 });
  const pillow = new THREE.MeshStandardMaterial({ color: 0xf6e4ee, roughness: 0.95, bumpMap: cloth, bumpScale: 0.4 });
  add(bed,
    rbox(2.3, 1.4, 0.14, walnut, 0, 0.7, -1.1, 0.05),
    rbox(2.1, 0.34, 2.3, walnut, 0, 0.27, 0, 0.03),
    rbox(2.0, 0.26, 2.2, sheet, 0, 0.57, 0, 0.1),
    rbox(2.04, 0.12, 1.5, duvet, 0, 0.72, 0.35, 0.05),
    rbox(0.8, 0.15, 0.5, pillow, -0.5, 0.78, -0.75, 0.07),
    rbox(0.8, 0.15, 0.5, pillow, 0.5, 0.78, -0.75, 0.07),
    rbox(2.3, 0.1, 0.14, brass, 0, 1.42, -1.1, 0.02));
  for (const x of [-1.05, 1.05]) add(bed, rbox(0.1, 0.08, 0.1, walnut, x, 1.4, -1.1, 0.02));
  contact(-1.0, -3.8, 3.0, 3.0, 0.6);
  tag("bed", 2.2, 0.9, 2.4, -1.0, 0.6, -3.8);

  // ---- bedside tables with lamps, a clock radio and a lava lamp
  for (const [x, lava] of [[-2.55, false], [0.55, true]]) {
    add(group, rbox(0.6, 0.55, 0.6, walnut, x, 0.275, -4.65, 0.02), box(0.5, 0.01, 0.01, brass, x, 0.35, -4.34));
    kit.tableLamp(x - 0.12, 0.55, -4.7, { shade: 0xf6c8dc, glow: 0xffb4d0, base: 3.5, height: 0.4, color: 0xffb8d0, stand: 0xc9a45c });
    if (lava) {
      const lamp = lavaLamp(0x4fd0ff);
      lamp.group.position.set(x + 0.15, 0.55, -4.6);
      group.add(lamp.group);
    } else {
      add(group, rbox(0.22, 0.1, 0.1, lit(0x2a2a2e, 0.5), x + 0.16, 0.6, -4.55, 0.01),
        box(0.14, 0.04, 0.005, glow(0xff3030), x + 0.16, 0.61, -4.495));
    }
  }

  // ---- wardrobe
  add(group,
    rbox(3.2, 2.3, 0.7, walnut, 3.6, 1.15, -4.62, 0.03),
    box(0.02, 2.1, 0.02, lit(0x2a1a10, 0.6), 2.55, 1.15, -4.27),
    box(0.02, 2.1, 0.02, lit(0x2a1a10, 0.6), 4.65, 1.15, -4.27),
    box(1.0, 2.0, 0.01, lit(0xcfe3ea, 0.08, 0.9), 3.6, 1.15, -4.265));
  for (const x of [2.95, 4.25]) add(group, cylinder(0.02, 0.02, 0.25, brass, x, 1.15, -4.25, 8));
  contact(3.6, -4.6, 3.6, 1.1, 0.5);

  // ---- small tube TV on a rolling stand, with VHS and a gaming handheld
  const card = testCard();
  const tv = crt(card.mesh, { width: 0.8, height: 0.66, depth: 0.7, body: 0x24242a });
  tv.position.set(6.05, 0.95, -4.4);
  group.add(tv);
  add(group,
    box(1.2, 0.04, 0.7, lit(0x1a1a1e, 0.5, 0.6), 6.1, 0.95, -4.4),
    box(1.2, 0.03, 0.7, lit(0x1a1a1e, 0.5, 0.6), 6.1, 0.4, -4.4),
    box(0.04, 0.95, 0.04, lit(0x1a1a1e, 0.5, 0.6), 5.55, 0.47, -4.1), box(0.04, 0.95, 0.04, lit(0x1a1a1e, 0.5, 0.6), 6.65, 0.47, -4.1),
    box(0.04, 0.95, 0.04, lit(0x1a1a1e, 0.5, 0.6), 5.55, 0.47, -4.7), box(0.04, 0.95, 0.04, lit(0x1a1a1e, 0.5, 0.6), 6.65, 0.47, -4.7));
  tag("bedtv", 1.2, 0.9, 0.9, 6.05, 1.4, -4.4);

  // ---- dresser with a mirror framed in light bulbs
  const dresser = new THREE.Group();
  dresser.position.set(-6.7, 0, 0);
  dresser.rotation.y = Math.PI / 2;
  group.add(dresser);
  add(dresser,
    rbox(1.7, 0.85, 0.5, walnut, 0, 0.425, 0, 0.02),
    box(1.6, 0.012, 0.01, lit(0x2a1a10, 0.6), 0, 0.28, 0.255),
    box(1.6, 0.012, 0.01, lit(0x2a1a10, 0.6), 0, 0.56, 0.255),
    rbox(1.1, 1.0, 0.04, lit(0xd6ecf2, 0.05, 0.95), 0, 1.4, -0.2, 0.01));
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    dresser.add(sphere(0.025, glow(0xfff0c0), -0.55 + t * 1.1, 1.93, -0.17, 8, 6), sphere(0.025, glow(0xfff0c0), -0.55 + t * 1.1, 0.88, -0.17, 8, 6));
  }
  for (const [x, c] of [[-0.5, 0xe873a5], [-0.3, 0x7a5cd6], [0.35, 0x2e8a8a]]) add(dresser, cylinder(0.04, 0.05, 0.16, lit(c, 0.2, 0.1), x, 0.93, 0.05, 12));
  contact(-6.6, 0, 1.0, 2.0, 0.5);
  tag("dresser", 0.6, 1.8, 1.7, -6.7, 1.0, 0);

  // ---- plush armchair with a floor lamp (front left)
  const chair = new THREE.Group();
  chair.position.set(-4.9, 0, 4.3);
  chair.rotation.y = -2.4;
  group.add(chair);
  const plush = new THREE.MeshStandardMaterial({ color: 0xcf7aa2, roughness: 0.95, bumpMap: cloth, bumpScale: 0.6 });
  add(chair,
    rbox(0.95, 0.3, 0.95, plush, 0, 0.25, 0, 0.07),
    rbox(0.7, 0.16, 0.7, plush, 0, 0.46, 0.05, 0.08),
    rbox(0.95, 0.75, 0.22, plush, 0, 0.7, -0.37, 0.09),
    rbox(0.2, 0.42, 0.95, plush, -0.42, 0.5, 0, 0.07),
    rbox(0.2, 0.42, 0.95, plush, 0.42, 0.5, 0, 0.07));
  contact(-4.9, 4.3, 1.4, 1.4, 0.5);
  add(group, cylinder(0.14, 0.16, 0.03, brass, -3.8, 0.02, 4.4), cylinder(0.014, 0.014, 1.5, brass, -3.8, 0.78, 4.4, 8));
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.3, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffd9a0, emissiveIntensity: 1.3, side: THREE.DoubleSide }));
  put(shade, -3.8, 1.65, 4.4, false);
  group.add(shade);
  kit.addLamp({ x: -3.8, y: 1.6, z: 4.4, base: 6, color: 0xffc27a, materials: [shade.material] });

  // ---- poster and plant
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.06), new THREE.MeshStandardMaterial({ map: posterTexture(), roughness: 0.7 }));
  poster.position.set(-3.1, 1.9, -4.97);
  group.add(poster, box(0.86, 1.12, 0.02, brass, -3.1, 1.9, -4.985));
  kit.plant(-6.2, -4.3, 1.4, 0xc97a3a);

  const animate = (t) => {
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
