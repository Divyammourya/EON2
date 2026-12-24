// The living room on the ground floor, furnished the way a 1980s home was:
// teak desk with a beige PC and CRT monitor, a tube TV in a wooden cabinet
// with a VCR, a dusty-rose sofa, a glass coffee table, a rotary telephone and
// a lava lamp. EON's platform sits on a Memphis-pattern rug in the middle.

import * as THREE from "three";
import { add, box, cylinder, glow, lit, put, rbox, sphere, CYAN } from "./builders.js";
import { tajMahalPainting, krishnaPainting } from "./paintings.js";
import { boombox, crt, lavaLamp, rotaryPhone, vcr, vhsStack } from "./retro.js";
import { roomKit } from "./roomkit.js";
import { shelfUnit } from "./shelving.js";
import { memphisRug } from "./retro_textures.js";

const TEAK = () => lit(0x8a5a32, 0.45, 0.02);
const BEIGE = 0xd8cfb8;

/**
 * Builds the living room furniture.
 *
 * @param {import("./screens.js").Screens} screens The screens to mount on the furniture.
 * @returns {object} ``group``, ``lamps``, ``plants``, ``hotspots``, ``animate``,
 *   ``takeBook``, ``returnBook`` and ``setSwitch``.
 */
export function buildProps(screens) {
  const kit = roomKit(0);
  const { group, contact, tag, cloth } = kit;
  const metal = lit(0x2a2a2e, 0.4, 0.7);
  const chrome = lit(0xc8ccd2, 0.2, 0.95);

  // ---- rug and EON's platform
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 3.6),
    new THREE.MeshStandardMaterial({ map: memphisRug(), bumpMap: cloth, bumpScale: 0.6, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.012, 0.1);
  rug.receiveShadow = true;
  group.add(rug);
  group.add(cylinder(1.3, 1.4, 0.1, lit(0x0b1424, 0.3, 0.8), 0, 0.06, 0, 48));
  for (const [radius, color] of [[1.2, CYAN], [0.9, 0x1de9b6], [0.6, CYAN]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.015, 8, 64), glow(color));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.115;
    group.add(ring);
  }

  // ---- teak desk with a beige PC (back wall)
  const desk = new THREE.Group();
  desk.position.set(1.9, 0, -4.5);
  group.add(desk);
  add(desk,
    rbox(2.9, 0.06, 0.9, TEAK(), 0, 0.75, 0, 0.02),
    box(0.06, 0.72, 0.84, TEAK(), -1.38, 0.36, 0),
    box(0.06, 0.72, 0.84, TEAK(), 1.38, 0.36, 0),
    box(2.7, 0.45, 0.03, TEAK(), 0, 0.5, -0.4),
    rbox(0.8, 0.62, 0.78, TEAK(), 1.0, 0.36, 0, 0.02));
  for (const y of [0.18, 0.4, 0.58]) {
    add(desk,
      box(0.7, 0.012, 0.01, lit(0x3a2410, 0.6), 1.0, y, 0.395),
      cylinder(0.02, 0.02, 0.02, lit(0xb8923f, 0.3, 0.8), 1.0, y + 0.06, 0.41, 10).rotateX(Math.PI / 2));
  }
  const monitor = crt(screens.monitor.mesh, { width: 0.7, height: 0.6, depth: 0.62 });
  monitor.position.set(-0.1, 0.78, -0.08);
  desk.add(monitor);
  add(desk,
    rbox(0.2, 0.62, 0.5, lit(BEIGE, 0.55), 1.15, 1.1, -0.1, 0.02),
    box(0.14, 0.02, 0.01, lit(0x2a2a2a, 0.5), 1.15, 1.25, 0.16),
    box(0.14, 0.02, 0.01, lit(0x2a2a2a, 0.5), 1.15, 1.2, 0.16),
    box(0.012, 0.012, 0.01, glow(0x66ff66), 1.2, 1.34, 0.16),
    rbox(0.5, 0.03, 0.17, lit(BEIGE, 0.55), -0.1, 0.795, 0.22, 0.01),
    rbox(0.07, 0.03, 0.11, lit(BEIGE, 0.55), 0.35, 0.795, 0.22, 0.01),
    rbox(0.22, 0.012, 0.2, lit(0x1a2a4a, 0.9), 0.35, 0.785, 0.2, 0.003),
    cylinder(0.04, 0.04, 0.09, lit(0xf2f2f2, 0.4), -0.9, 0.83, 0.15, 16),
    rbox(0.22, 0.05, 0.3, lit(0x7a2e2e, 0.7), -1.05, 0.81, -0.1, 0.01),
    rbox(0.2, 0.05, 0.28, lit(0x2e4a7a, 0.7), -1.05, 0.86, -0.1, 0.01),
    rbox(0.09, 0.008, 0.09, lit(0x2a2a34, 0.6), 0.8, 0.785, 0.15, 0.002),
    rbox(0.09, 0.008, 0.09, lit(0x7a2e2e, 0.6), 0.9, 0.795, 0.17, 0.002));
  kit.tableLamp(1.9 - 1.2, 0.78, -4.5 - 0.15, { base: 4, shade: 0x2e6a4f, glow: 0xffe6b0, height: 0.4, stand: 0xb8923f });
  contact(1.9, -4.5, 3.4, 1.4);
  tag("computer", 1.1, 0.75, 0.25, 1.9, 1.95, -4.62);

  // desk chair: teal swivel chair on castors
  const chair = new THREE.Group();
  chair.position.set(1.9, 0, -3.5);
  chair.rotation.y = 0.28;
  group.add(chair);
  const fabric = new THREE.MeshStandardMaterial({ color: 0x2f7f86, roughness: 0.9, bumpMap: cloth, bumpScale: 0.5 });
  add(chair,
    rbox(0.56, 0.1, 0.56, fabric, 0, 0.5, 0, 0.04),
    rbox(0.5, 0.62, 0.08, fabric, 0, 0.88, 0.27, 0.04),
    rbox(0.06, 0.04, 0.4, metal, -0.3, 0.68, 0, 0.01),
    rbox(0.06, 0.04, 0.4, metal, 0.3, 0.68, 0, 0.01),
    cylinder(0.035, 0.035, 0.38, chrome, 0, 0.27, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = box(0.3, 0.025, 0.04, chrome, Math.cos(a) * 0.15, 0.075, Math.sin(a) * 0.15);
    leg.rotation.y = -a;
    chair.add(leg);
    chair.add(sphere(0.03, metal, Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3, 10, 8));
  }
  contact(1.9, -3.5, 0.9, 0.9, 0.55);

  // ---- tube TV in a walnut cabinet, with a VCR, speakers and a boombox
  add(group,
    rbox(2.6, 0.62, 0.62, lit(0x5a3a22, 0.45), 5.4, 0.31, -4.62, 0.02),
    rbox(0.42, 1.2, 0.34, lit(0x4a2e1a, 0.5), 4.0, 0.6, -4.7, 0.02),
    rbox(0.42, 1.2, 0.34, lit(0x4a2e1a, 0.5), 6.8, 0.6, -4.7, 0.02));
  for (const x of [4.0, 6.8]) {
    for (const y of [0.85, 0.4]) {
      const cone = cylinder(0.13, 0.13, 0.02, lit(0x1a1a1e, 0.8), x, y, -4.52, 24);
      cone.rotation.x = Math.PI / 2;
      group.add(cone);
    }
  }
  const tv = crt(screens.tv.mesh, { width: 1.3, height: 1.0, depth: 0.9, body: 0x3a2a1e });
  tv.position.set(5.4, 0.62, -4.7);
  group.add(tv);
  const deck = vcr();
  deck.position.set(4.7, 0.62, -4.62);
  group.add(deck);
  const tapes = vhsStack(5);
  tapes.position.set(6.3, 0.62, -4.55);
  group.add(tapes);
  const radio = boombox();
  radio.position.set(4.9, 1.62, -4.7);
  radio.rotation.y = 0.15;
  group.add(radio);
  contact(5.4, -4.6, 3.4, 1.1, 0.6);
  tag("tv", 1.5, 1.2, 0.5, 5.4, 1.3, -4.5);

  // ---- weather panel, reminder board, wall clock (in wooden frames)
  const frameWood = lit(0x4a2e1a, 0.5);
  const weather = new THREE.Group();
  add(weather, rbox(1.6, 2.0, 0.06, frameWood, 0, 0, -0.04, 0.02), screens.weather.mesh);
  weather.position.set(-1.55, 2.05, -4.93);
  group.add(weather);
  tag("weather", 1.6, 2.0, 0.3, -1.55, 2.05, -4.8);

  const board = new THREE.Group();
  add(board, rbox(1.25, 0.95, 0.06, frameWood, 0, 0, -0.04, 0.02), screens.board.mesh);
  board.position.set(-0.05, 1.75, -4.93);
  group.add(board);
  tag("board", 1.25, 0.95, 0.3, -0.05, 1.75, -4.8);

  const clockFace = new THREE.Group();
  add(clockFace, cylinder(0.27, 0.27, 0.05, lit(0xb8923f, 0.35, 0.8), 0, 0, -0.025, 40), screens.clock.mesh);
  clockFace.children[0].rotation.x = Math.PI / 2;
  clockFace.position.set(3.85, 2.3, -4.93);
  screens.clock.mesh.position.z = 0.002;
  group.add(clockFace);
  tag("clock", 0.6, 0.6, 0.3, 3.85, 2.3, -4.8);

  // ---- bookshelf wall unit (west wall)
  const unit = shelfUnit({ width: 2.8, shelves: 5, seed: 19, wood: 0x6a4426 });
  unit.group.position.set(-6.72, 0, -2.6);
  unit.group.rotation.y = Math.PI / 2;
  group.add(unit.group);
  add(unit.group,
    sphere(0.2, lit(0x2a6f9e, 0.3, 0.2), 0.75, unit.topY + 0.27, 0),
    cylinder(0.03, 0.05, 0.1, lit(0x5a3a22, 0.5), 0.75, unit.topY + 0.07, 0),
    rbox(0.28, 0.38, 0.03, lit(0x20304f, 0.5), 1.15, unit.topY + 0.22, 0.05),
    rbox(0.5, 0.1, 0.3, lit(0x8a6a2f, 0.5), -0.55, unit.topY + 0.07, 0));
  contact(-6.5, -2.6, 0.9, 3.0, 0.5);
  tag("books", 0.6, 3.2, 3.0, -6.6, 1.6, -2.6);
  kit.addLamp({ x: -6.1, y: 3.3, z: -2.6, base: 3, color: 0xffc890 });

  // ---- paintings (west wall)
  const painting = (texture, w, h, z, name) => {
    const frame = new THREE.Group();
    frame.position.set(-6.96, 2.1, z);
    frame.rotation.y = Math.PI / 2;
    const gold = lit(0xb58a3a, 0.35, 0.85);
    const t = 0.07;
    add(frame,
      box(w + t * 2, t, 0.07, gold, 0, h / 2 + t / 2, 0),
      box(w + t * 2, t, 0.07, gold, 0, -h / 2 - t / 2, 0),
      box(t, h, 0.07, gold, -w / 2 - t / 2, 0, 0),
      box(t, h, 0.07, gold, w / 2 + t / 2, 0, 0));
    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 }));
    canvas.position.z = 0.02;
    canvas.receiveShadow = true;
    frame.add(canvas);
    group.add(frame);
    tag(name, 0.3, h + 0.2, w + 0.2, -6.9, 2.1, z);
  };
  painting(tajMahalPainting(), 1.7, 1.13, 0.62, "taj");
  painting(krishnaPainting(), 1.0, 1.25, 2.7, "krishna");

  // ---- dusty-rose velour sofa under the paintings
  const sofa = new THREE.Group();
  sofa.position.set(-6.4, 0, 1.6);
  sofa.rotation.y = Math.PI / 2;
  group.add(sofa);
  const velour = new THREE.MeshStandardMaterial({ color: 0xb06a82, roughness: 0.95, bumpMap: cloth, bumpScale: 0.6 });
  const cushionTeal = new THREE.MeshStandardMaterial({ color: 0x2e8a8a, roughness: 1, bumpMap: cloth, bumpScale: 0.6 });
  add(sofa,
    rbox(2.2, 0.32, 0.95, velour, 0, 0.26, 0, 0.05),
    rbox(1.04, 0.18, 0.78, velour, -0.52, 0.5, 0.08, 0.07),
    rbox(1.04, 0.18, 0.78, velour, 0.52, 0.5, 0.08, 0.07),
    rbox(2.2, 0.62, 0.22, velour, 0, 0.74, -0.37, 0.07),
    rbox(0.22, 0.52, 0.95, velour, -1.09, 0.5, 0, 0.1),
    rbox(0.22, 0.52, 0.95, velour, 1.09, 0.5, 0, 0.1),
    rbox(0.42, 0.4, 0.14, cushionTeal, -0.7, 0.78, -0.2, 0.06),
    rbox(0.42, 0.4, 0.14, new THREE.MeshStandardMaterial({ color: 0xf2d56b, roughness: 1, bumpMap: cloth, bumpScale: 0.6 }), 0.7, 0.78, -0.2, 0.06));
  contact(-6.3, 1.6, 1.4, 2.6);

  // ---- glass coffee table and teal armchair
  const table = new THREE.Group();
  table.position.set(-3.7, 0, 1.6);
  group.add(table);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xbfe0e0, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.1 });
  const brass = lit(0xc9a45c, 0.3, 0.85);
  add(table,
    rbox(1.1, 0.03, 0.7, glass, 0, 0.42, 0, 0.01),
    cylinder(0.025, 0.025, 0.42, brass, -0.5, 0.21, -0.3, 10), cylinder(0.025, 0.025, 0.42, brass, 0.5, 0.21, -0.3, 10),
    cylinder(0.025, 0.025, 0.42, brass, -0.5, 0.21, 0.3, 10), cylinder(0.025, 0.025, 0.42, brass, 0.5, 0.21, 0.3, 10),
    cylinder(0.04, 0.035, 0.09, lit(0xf2f2f2, 0.4), 0.25, 0.48, 0.1, 16),
    rbox(0.28, 0.03, 0.2, lit(0x7a2e2e, 0.7), -0.25, 0.46, -0.05, 0.01),
    rbox(0.26, 0.03, 0.18, lit(0x2e4a7a, 0.7), -0.25, 0.49, -0.05, 0.01));
  contact(-3.7, 1.6, 1.5, 1.1, 0.5);

  const armchair = new THREE.Group();
  armchair.position.set(-3.4, 0, 3.3);
  armchair.rotation.y = 2.34;
  group.add(armchair);
  const chairCloth = new THREE.MeshStandardMaterial({ color: 0x2f7f86, roughness: 0.9, bumpMap: cloth, bumpScale: 0.6 });
  add(armchair,
    rbox(0.9, 0.3, 0.9, chairCloth, 0, 0.25, 0, 0.06),
    rbox(0.66, 0.16, 0.66, chairCloth, 0, 0.46, 0.05, 0.07),
    rbox(0.9, 0.7, 0.2, chairCloth, 0, 0.68, -0.35, 0.07),
    rbox(0.18, 0.4, 0.9, lit(0x6b4426, 0.5), -0.4, 0.5, 0, 0.05),
    rbox(0.18, 0.4, 0.9, lit(0x6b4426, 0.5), 0.4, 0.5, 0, 0.05));
  contact(-3.4, 3.3, 1.2, 1.2, 0.5);

  // ---- telephone table with a rotary phone and a lava lamp
  const phoneTable = new THREE.Group();
  phoneTable.position.set(-1.95, 0, -1.4);
  group.add(phoneTable);
  add(phoneTable,
    rbox(0.8, 0.04, 0.6, TEAK(), 0, 0.62, 0, 0.01),
    cylinder(0.025, 0.02, 0.6, TEAK(), -0.35, 0.31, -0.25, 8), cylinder(0.025, 0.02, 0.6, TEAK(), 0.35, 0.31, -0.25, 8),
    cylinder(0.025, 0.02, 0.6, TEAK(), -0.35, 0.31, 0.25, 8), cylinder(0.025, 0.02, 0.6, TEAK(), 0.35, 0.31, 0.25, 8),
    rbox(0.5, 0.18, 0.4, TEAK(), 0, 0.5, 0, 0.01));
  const phone = rotaryPhone();
  phone.position.set(-0.15, 0.64, 0.02);
  phoneTable.add(phone);
  const lava = lavaLamp(0xff4fa0);
  lava.group.position.set(0.25, 0.64, -0.05);
  phoneTable.add(lava.group);
  kit.addLamp({ x: -1.7, y: 1.2, z: -1.45, base: 1.6, color: 0xff6fb0, materials: [lava.material] });
  contact(-1.95, -1.4, 1.0, 0.9, 0.5);
  tag("phone", 0.9, 0.9, 0.7, -1.95, 0.8, -1.4);

  // ---- brass torchiere floor lamp
  add(group,
    cylinder(0.16, 0.18, 0.03, metal, -6.35, 0.02, -0.35),
    cylinder(0.014, 0.014, 1.6, lit(0xc9a45c, 0.3, 0.85), -6.35, 0.82, -0.35, 8));
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.1, 0.28, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 1.4, side: THREE.DoubleSide }));
  put(bowl, -6.35, 1.78, -0.35, false);
  group.add(bowl);
  kit.addLamp({ x: -6.2, y: 1.9, z: -0.35, base: 8, color: 0xffc27a, materials: [bowl.material] });

  // ---- light switches beside the door
  group.add(rbox(0.03, 0.4, 0.15, lit(0xe8dcc0, 0.4), -6.985, 1.3, 4.72, 0.01));
  const rockers = {};
  for (const [name, y] of [["main", 1.4], ["lamps", 1.2]]) {
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.06), lit(0xc9a45c, 0.35, 0.6));
    rocker.position.set(-6.955, y, 4.72);
    rocker.castShadow = true;
    group.add(rocker);
    rockers[name] = rocker;
    tag(`switch-${name}`, 0.2, 0.2, 0.26, -6.9, y, 4.72);
  }
  const setSwitch = (name, on) => {
    if (rockers[name]) rockers[name].rotation.z = on ? 0.35 : -0.35;
  };
  setSwitch("main", true);
  setSwitch("lamps", true);

  // ---- plants
  kit.plant(-6.2, -4.4, 1.7, 0x6b4426);
  kit.plant(6.3, -4.3, 1.5, 0xc97a3a);
  kit.plant(-2.2, 4.3, 1.4, 0x8a5a3a);
  tag("plant", 0.8, 1.6, 0.8, -2.2, 0.9, 4.3);

  const animate = (t) => {
    for (const plant of kit.plants) {
      for (const leaf of plant.userData.leaves) {
        const sway = Math.sin(t * 0.9 + leaf.userData.phase) * 0.035;
        leaf.rotation.x = leaf.userData.base.x + sway;
        leaf.rotation.z = leaf.userData.base.z - sway * 0.6;
      }
    }
  };

  return {
    group, lamps: kit.lamps, plants: kit.plants, hotspots: kit.hotspots, animate,
    takeBook: unit.take, returnBook: unit.giveBack, setSwitch,
  };
}
