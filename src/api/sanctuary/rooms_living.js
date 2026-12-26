// The living spaces of the white mansion: the living room with its fireplace
// and paintings, the entry foyer with EON's home platform, the central lounge
// with the weather and reminder screens, and the first-floor landing lounge.
// Everything is calm, white and tonal: ivory fabric, pale stone, brushed
// metal and plants for colour. Footprints come from ``layout.F``.

import * as THREE from "three";
import { add, box, cylinder, glow, lit, put, rbox, sphere, CYAN } from "./builders.js";
import { F } from "./layout.js";
import { krishnaPainting, tajMahalPainting } from "./paintings.js";
import { roomKit } from "./roomkit.js";
import { makeCanvas, seeded, toTexture } from "./textures.js";

const IVORY = 0xece6d8;
const WHITE = 0xf5f3ee;
const GREY = 0xd2d3d3;
const METAL = () => lit(0xbcbfc3, 0.32, 0.9);
const STONE = () => lit(0xe6e2d8, 0.4);

/** Centre and size of a footprint rectangle. */
function spot([x0, x1, z0, z1]) {
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 };
}

/** A tonal, woven rug: cream with faint stripes and fibre noise. */
function neutralRug(seed) {
  const canvas = makeCanvas(512, 512);
  const g = canvas.getContext("2d");
  const rand = seeded(seed);
  g.fillStyle = "#e9e2d3";
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(190,178,155,0.28)";
  for (let i = 0; i < 6; i++) g.fillRect(0, 70 + i * 74, 512, 22);
  g.strokeStyle = "rgba(160,148,125,0.5)";
  g.lineWidth = 6;
  g.strokeRect(26, 26, 460, 460);
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = `rgba(${rand() > 0.5 ? "255,255,255" : "120,108,90"},${0.05 + rand() * 0.08})`;
    g.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  return toTexture(canvas);
}

/** An abstract colour-field painting for the landing gallery. */
function abstractArt() {
  const canvas = makeCanvas(480, 640);
  const g = canvas.getContext("2d");
  g.fillStyle = "#f0e9da";
  g.fillRect(0, 0, 480, 640);
  g.fillStyle = "#c9795a";
  g.beginPath();
  g.arc(240, 250, 130, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#8aa38a";
  g.fillRect(70, 400, 340, 120);
  g.fillStyle = "#26364f";
  g.beginPath();
  g.arc(240, 460, 60, Math.PI, 0);
  g.fill();
  g.strokeStyle = "#26364f";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(60, 120);
  g.lineTo(420, 70);
  g.stroke();
  return toTexture(canvas);
}

/**
 * Builds the living spaces on the ground floor and the first-floor landing.
 *
 * @param {import("./screens.js").Screens} screens The screens mounted on the walls.
 * @returns {object} ``group`` (the ground-floor furniture), ``groups`` (``0`` ground, ``1`` landing),
 *   ``lamps``, ``plants``, ``hotspots``, ``animate`` and ``setSwitch``.
 */
export function buildLivingRooms(screens) {
  const ground = roomKit(0);
  const upper = roomKit(1);
  const metal = METAL();
  const fabric = (kit, color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, bumpMap: kit.cloth, bumpScale: 0.5 });

  /** A sofa facing +z, ``width`` metres long, in the kit's fabric. */
  const makeSofa = (kit, width, depth, color) => {
    const body = fabric(kit, color), accent = fabric(kit, 0xc9a98a), sage = fabric(kit, 0x9fb09a);
    const sofa = new THREE.Group();
    const seats = Math.max(2, Math.round((width - 0.5) / 0.9));
    const cw = (width - 0.5) / seats;
    add(sofa,
      rbox(width, 0.3, depth, body, 0, 0.27, 0, 0.07),
      rbox(width, 0.62, 0.26, body, 0, 0.74, -depth / 2 + 0.15, 0.08),
      rbox(0.25, 0.5, depth, body, -(width / 2 - 0.125), 0.55, 0, 0.09),
      rbox(0.25, 0.5, depth, body, width / 2 - 0.125, 0.55, 0, 0.09));
    for (let i = 0; i < seats; i++) {
      const x = -(width - 0.5) / 2 + cw * (i + 0.5);
      add(sofa,
        rbox(cw - 0.02, 0.16, depth - 0.34, body, x, 0.5, 0.1, 0.06),
        put(new THREE.Mesh(new THREE.BoxGeometry(cw - 0.06, 0.4, 0.16), body), x, 0.8, -depth / 2 + 0.36));
      sofa.children[sofa.children.length - 1].rotation.x = -0.12;
    }
    for (const x of [-width / 2 + 0.5, width / 2 - 0.5]) {
      add(sofa, cylinder(0.025, 0.02, 0.13, metal, x, 0.065, depth / 2 - 0.15, 10), cylinder(0.025, 0.02, 0.13, metal, x, 0.065, -depth / 2 + 0.15, 10));
    }
    const a = rbox(0.45, 0.42, 0.13, accent, -width / 2 + 0.55, 0.78, -depth / 2 + 0.52, 0.06);
    a.rotation.set(-0.2, 0.25, 0.06);
    const s = rbox(0.4, 0.4, 0.13, sage, width / 2 - 0.58, 0.78, -depth / 2 + 0.52, 0.06);
    s.rotation.set(-0.2, -0.3, -0.05);
    return add(sofa, a, s);
  };

  /** A one-person armchair facing +z. */
  const makeArmchair = (kit, width, depth, color) => {
    const body = fabric(kit, color);
    const chair = new THREE.Group();
    add(chair,
      rbox(width, 0.28, depth, body, 0, 0.26, 0, 0.07),
      rbox(width - 0.5, 0.15, depth - 0.3, body, 0, 0.48, 0.1, 0.06),
      rbox(width, 0.62, 0.24, body, 0, 0.7, -depth / 2 + 0.14, 0.09),
      rbox(0.24, 0.42, depth - 0.1, body, -(width / 2 - 0.12), 0.5, 0.02, 0.09),
      rbox(0.24, 0.42, depth - 0.1, body, width / 2 - 0.12, 0.5, 0.02, 0.09));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      chair.add(cylinder(0.022, 0.018, 0.12, metal, x * (width / 2 - 0.12), 0.06, z * (depth / 2 - 0.12), 10));
    }
    return chair;
  };

  /** A slim floor lamp with a glowing drum shade, registered with the lighting. */
  const floorLamp = (kit, x, z, height = 1.55) => {
    const shade = new THREE.MeshStandardMaterial({ color: 0xfff6e6, emissive: 0xffe0b0, emissiveIntensity: 1.2, side: THREE.DoubleSide });
    add(kit.group,
      cylinder(0.17, 0.19, 0.03, metal, x, 0.015, z),
      cylinder(0.012, 0.012, height, metal, x, 0.03 + height / 2, z, 8),
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 28, 1, true), shade), x, height + 0.05, z, false));
    kit.addLamp({ x, y: height + 0.05, z, base: 3.6, color: 0xffd09a, materials: [shade] });
    kit.contact(x, z, 0.7, 0.7, 0.45);
  };

  const rug = (kit, x, z, w, d, seed) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ map: neutralRug(seed), bumpMap: kit.cloth, bumpScale: 0.5, roughness: 1 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.012, z);
    mesh.receiveShadow = true;
    kit.group.add(mesh);
  };

  /** A thin white picture frame with a mat, hung on a wall (facing +z before ``turn``). */
  const hang = (kit, texture, w, h, x, y, z, turn, name) => {
    const frame = new THREE.Group();
    frame.position.set(x, y, z);
    frame.rotation.y = turn;
    const white = lit(WHITE, 0.5), t = 0.045, m = 0.07;
    add(frame,
      box(w + 2 * (t + m), t, 0.05, white, 0, h / 2 + m + t / 2, 0),
      box(w + 2 * (t + m), t, 0.05, white, 0, -h / 2 - m - t / 2, 0),
      box(t, h + 2 * m, 0.05, white, -w / 2 - m - t / 2, 0, 0),
      box(t, h + 2 * m, 0.05, white, w / 2 + m + t / 2, 0, 0),
      box(w + 2 * m, h + 2 * m, 0.01, lit(0xfaf8f2, 0.9), 0, 0, -0.012));
    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 }));
    canvas.position.z = 0.004;
    canvas.receiveShadow = true;
    frame.add(canvas);
    kit.group.add(frame);
    if (name) {
      const wx = Math.abs(Math.sin(turn)) > 0.5;
      kit.tag(name, wx ? 0.4 : w + 0.3, h + 0.3, wx ? w + 0.3 : 0.4, x, y, z - Math.cos(turn) * 0.15);
    }
  };

  // ======================= LIVING ROOM =======================
  rug(ground, -8.3, -0.3, 9.0, 5.0, 5);

  const sofaSpot = spot(F.sofa);
  const sofa = makeSofa(ground, sofaSpot.w, sofaSpot.d, IVORY);
  sofa.position.set(sofaSpot.x, 0, sofaSpot.z);
  sofa.rotation.y = Math.PI;
  ground.group.add(sofa);
  ground.contact(sofaSpot.x, sofaSpot.z, sofaSpot.w + 0.5, sofaSpot.d + 0.5);
  ground.tag("sofa", sofaSpot.w, 1.2, sofaSpot.d, sofaSpot.x, 0.6, sofaSpot.z);

  const table = spot(F.coffeeTable);
  const coffee = new THREE.Group();
  coffee.position.set(table.x, 0, table.z);
  ground.group.add(coffee);
  add(coffee,
    rbox(table.w, 0.07, table.d, STONE(), 0, 0.41, 0, 0.02),
    cylinder(0.33, 0.33, 0.38, lit(WHITE, 0.55), -table.w / 4, 0.19, 0, 32),
    cylinder(0.33, 0.33, 0.38, lit(WHITE, 0.55), table.w / 4, 0.19, 0, 32),
    rbox(0.34, 0.04, 0.24, lit(0x7d8f7a, 0.6), -0.6, 0.465, -0.1, 0.01),
    rbox(0.3, 0.04, 0.22, lit(0xd7c3a4, 0.6), -0.6, 0.505, -0.1, 0.01),
    rbox(0.26, 0.04, 0.2, lit(0xf1ece0, 0.6), -0.6, 0.545, -0.1, 0.01),
    cylinder(0.07, 0.09, 0.22, lit(WHITE, 0.3), 0.55, 0.55, 0.05, 20),
    cylinder(0.2, 0.17, 0.07, lit(0xcfc7b6, 0.5), 0.0, 0.485, 0.15, 24));
  for (const [dx, tilt] of [[-0.02, -0.2], [0.02, 0.15], [0.0, 0.0]]) {
    const branch = cylinder(0.006, 0.006, 0.5, lit(0x6f6a50, 0.8), 0.55 + dx, 0.82, 0.05, 6);
    branch.rotation.z = tilt;
    coffee.add(branch);
  }
  ground.contact(table.x, table.z, table.w + 0.5, table.d + 0.5, 0.45);

  for (const [key, turn, cname] of [["armchairWest", Math.PI / 2, null], ["armchairEast", -Math.PI / 2, "armchair"]]) {
    const s = spot(F[key]);
    const chair = makeArmchair(ground, s.d, s.w, key === "armchairWest" ? 0xdad6cb : IVORY);
    chair.position.set(s.x, 0, s.z);
    chair.rotation.y = turn;
    ground.group.add(chair);
    ground.contact(s.x, s.z, s.w + 0.5, s.d + 0.4, 0.5);
    if (cname) ground.tag(cname, s.w, 1.0, s.d, s.x, 0.5, s.z);
  }

  // contemporary fireplace set into the north wall
  const fp = spot(F.fireplace);
  const faceZ = fp.z;
  const surround = rbox(fp.w, 3.9, fp.d, lit(WHITE, 0.6), fp.x, 1.95, fp.z, 0.01);
  const dark = lit(0x0d0b0a, 0.9);
  add(ground.group,
    surround,
    rbox(2.1, 0.86, 0.05, dark, fp.x, 0.78, fp.z + fp.d / 2 + 0.005, 0.005),
    box(2.2, 0.04, 0.07, metal, fp.x, 1.23, fp.z + fp.d / 2 + 0.02),
    box(2.2, 0.04, 0.07, metal, fp.x, 0.33, fp.z + fp.d / 2 + 0.02),
    box(0.04, 0.94, 0.07, metal, fp.x - 1.1, 0.78, fp.z + fp.d / 2 + 0.02),
    box(0.04, 0.94, 0.07, metal, fp.x + 1.1, 0.78, fp.z + fp.d / 2 + 0.02),
    rbox(fp.w + 0.3, 0.07, fp.d + 0.12, STONE(), fp.x, 1.45, faceZ + 0.06, 0.01),
    rbox(2.6, 0.09, 0.28, STONE(), fp.x, 0.045, fp.z + fp.d / 2 + 0.1, 0.01));
  const fireFace = fp.z + fp.d / 2 - 0.02;
  const flameMaterial = new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const emberMaterial = new THREE.MeshBasicMaterial({ color: 0xff5a1a });
  const flames = [];
  for (let i = 0; i < 7; i++) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 8), flameMaterial);
    flame.position.set(fp.x - 0.78 + i * 0.26, 0.55, fireFace);
    flame.userData.phase = i * 1.3;
    ground.group.add(flame);
    flames.push(flame);
  }
  for (let i = 0; i < 6; i++) {
    ground.group.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8), emberMaterial), fp.x - 0.65 + i * 0.26, 0.37, fireFace, false)
      .rotateZ(Math.PI / 2));
  }
  ground.addLamp({ x: fp.x, y: 0.9, z: fp.z + 0.9, base: 4.2, color: 0xff9a4a, materials: [] });
  ground.tag("fireplace", fp.w, 1.4, 0.5, fp.x, 0.9, fp.z + 0.2);

  // floor lamp, plants, window tag
  const lampSpot = spot(F.livingLamp);
  floorLamp(ground, lampSpot.x, lampSpot.z);
  for (const key of ["livingPlantA", "livingPlantB"]) {
    const s = spot(F[key]);
    ground.plant(s.x, s.z, 1.6, 0xf1ede4);
  }
  const plantA = spot(F.livingPlantA);
  ground.tag("plant", 1.0, 1.9, 1.0, plantA.x, 1.0, plantA.z);
  ground.tag("window", 0.3, 3.4, 7.0, -14.8, 1.7, -0.3);

  // paintings: Taj Mahal over the south wall, Krishna beside the fireplace
  hang(ground, tajMahalPainting(), 1.8, 1.2, -12.6, 2.0, 3.6, Math.PI, "taj");
  hang(ground, krishnaPainting(), 0.9, 1.12, -5.8, 2.0, -4.2, 0, "krishna");

  // ======================= ENTRY FOYER =======================
  const consoleSpot = spot(F.console);
  const cx = 0.55;
  add(ground.group,
    rbox(0.5, 0.06, consoleSpot.d, lit(WHITE, 0.5), cx, 0.84, consoleSpot.z, 0.015),
    rbox(0.42, 0.04, consoleSpot.d - 0.1, STONE(), cx, 0.35, consoleSpot.z, 0.01),
    box(0.03, 0.84, 0.03, metal, cx - 0.18, 0.42, consoleSpot.z - consoleSpot.d / 2 + 0.06),
    box(0.03, 0.84, 0.03, metal, cx + 0.18, 0.42, consoleSpot.z - consoleSpot.d / 2 + 0.06),
    box(0.03, 0.84, 0.03, metal, cx - 0.18, 0.42, consoleSpot.z + consoleSpot.d / 2 - 0.06),
    box(0.03, 0.84, 0.03, metal, cx + 0.18, 0.42, consoleSpot.z + consoleSpot.d / 2 - 0.06),
    cylinder(0.08, 0.1, 0.24, lit(0xcfc7b6, 0.4), cx, 1.0, consoleSpot.z + 0.65, 20),
    rbox(0.26, 0.03, 0.2, lit(0xd7c3a4, 0.6), cx, 0.375, consoleSpot.z - 0.2, 0.01));
  const handset = new THREE.Group();
  handset.position.set(cx, 0.87, consoleSpot.z - 0.4);
  add(handset,
    rbox(0.18, 0.04, 0.2, lit(WHITE, 0.35), 0, 0.02, 0, 0.015),
    rbox(0.05, 0.2, 0.035, lit(0xfbfaf7, 0.3), 0, 0.13, -0.03, 0.015),
    box(0.035, 0.1, 0.004, lit(0x20262e, 0.2), 0, 0.14, -0.011));
  handset.children[1].rotation.x = -0.12;
  ground.group.add(handset);
  ground.contact(cx, consoleSpot.z, 0.9, consoleSpot.d + 0.4, 0.45);
  ground.tag("phone", 0.7, 0.5, 0.7, cx, 1.0, consoleSpot.z - 0.4);

  const clock = new THREE.Group();
  clock.position.set(0.3, 2.1, 8.6);
  clock.rotation.y = Math.PI / 2;
  const rim = cylinder(0.28, 0.28, 0.05, metal, 0, 0, 0.0, 48);
  rim.rotation.x = Math.PI / 2;
  add(clock, rim, screens.clock.mesh);
  screens.clock.mesh.position.z = 0.027;
  ground.group.add(clock);
  ground.tag("clock", 0.4, 0.7, 0.7, 0.45, 2.1, 8.6);

  // light switches by the front door
  const plate = new THREE.Group();
  plate.position.set(1.6, 1.3, 10.68);
  plate.rotation.y = Math.PI;
  ground.group.add(plate);
  plate.add(rbox(0.16, 0.4, 0.02, lit(WHITE, 0.35), 0, 0, 0, 0.006));
  const rockers = {};
  for (const [name, y] of [["main", 0.09], ["lamps", -0.09]]) {
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.03), lit(0xd9dbde, 0.3, 0.6));
    rocker.position.set(0, y, 0.02);
    rocker.castShadow = true;
    plate.add(rocker);
    rockers[name] = rocker;
    ground.tag(`switch-${name}`, 0.2, 0.2, 0.25, 1.6, 1.3 + y, 10.5);
  }
  ground.tag("switches", 0.3, 0.55, 0.2, 1.6, 1.3, 10.35);
  const setSwitch = (name, on) => {
    if (rockers[name]) rockers[name].rotation.x = on ? 0.3 : -0.3;
  };
  setSwitch("main", true);
  setSwitch("lamps", true);

  // bench along the east wall
  const benchSpot = spot(F.bench);
  add(ground.group,
    rbox(benchSpot.w, 0.06, benchSpot.d, lit(0xd9c6a3, 0.55), benchSpot.x, 0.43, benchSpot.z, 0.015),
    rbox(benchSpot.w - 0.06, 0.09, benchSpot.d - 0.08, fabric(ground, 0xe3dccb), benchSpot.x, 0.5, benchSpot.z, 0.04),
    box(0.03, 0.43, benchSpot.d - 0.1, metal, benchSpot.x - 0.2, 0.215, benchSpot.z),
    box(0.03, 0.43, benchSpot.d - 0.1, metal, benchSpot.x + 0.2, 0.215, benchSpot.z));
  ground.contact(benchSpot.x, benchSpot.z, benchSpot.w + 0.4, benchSpot.d + 0.4, 0.45);

  const foyerA = spot(F.foyerPlantA), foyerB = spot(F.foyerPlantB);
  ground.plant(foyerA.x, foyerA.z, 1.7, 0xf1ede4);
  ground.plant(foyerB.x, foyerB.z, 1.4, 0xcfcac0);

  // EON's home platform
  const plinth = new THREE.Group();
  plinth.position.set(3.7, 0, 6.6);
  ground.group.add(plinth);
  add(plinth,
    cylinder(0.85, 0.88, 0.12, lit(WHITE, 0.35), 0, 0.06, 0, 64),
    cylinder(0.7, 0.7, 0.01, lit(0xe9e7e1, 0.3), 0, 0.125, 0, 64));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.012, 8, 96), glow(CYAN));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.128;
  plinth.add(ring);
  ground.contact(3.7, 6.6, 2.4, 2.4, 0.5);
  ground.tag("home", 1.8, 0.4, 1.8, 3.7, 0.2, 6.6);
  ground.tag("door", 2.4, 3.0, 0.4, 3.7, 1.5, 10.4);

  // ======================= CENTRAL LOUNGE =======================
  const poufSpot = spot(F.loungePouf);
  add(ground.group,
    cylinder(0.3, 0.3, 0.4, fabric(ground, 0xdad4c4), poufSpot.x, 0.2, poufSpot.z, 32),
    cylinder(0.31, 0.31, 0.02, metal, poufSpot.x, 0.01, poufSpot.z, 32));
  ground.contact(poufSpot.x, poufSpot.z, 1.0, 1.0, 0.45);
  const loungePlant = spot(F.loungePlant);
  ground.plant(loungePlant.x, loungePlant.z, 1.5, 0xf1ede4);

  const mount = (mesh, w, h, x, y, z, name) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = -Math.PI / 2;
    add(g, rbox(w + 0.1, h + 0.1, 0.05, lit(WHITE, 0.45), 0, 0, -0.03, 0.015), mesh);
    ground.group.add(g);
    ground.tag(name, 0.3, h + 0.1, w + 0.1, x - 0.05, y, z);
  };
  mount(screens.weather.mesh, 1.5, 1.9, 4.18, 1.8, -2.2, "weather");
  mount(screens.board.mesh, 1.15, 0.85, 4.18, 1.7, 2.4, "board");

  // ======================= FIRST-FLOOR LANDING =======================
  rug(upper, -3.0, -0.4, 4.4, 3.0, 9);
  const landingSofa = spot(F.landingSofa);
  const lsofa = makeSofa(upper, landingSofa.w, landingSofa.d, 0xe0dacb);
  lsofa.position.set(landingSofa.x, 0, landingSofa.z);
  upper.group.add(lsofa);
  upper.contact(landingSofa.x, landingSofa.z, landingSofa.w + 0.5, landingSofa.d + 0.5);
  upper.tag("landingsofa", landingSofa.w, 1.0, landingSofa.d, landingSofa.x, 0.5, landingSofa.z);
  const lp = spot(F.landingPlant);
  upper.plant(lp.x, lp.z, 1.6, 0xf1ede4);
  floorLamp(upper, -1.5, 1.2);

  // a freestanding gallery wall carrying one abstract painting
  add(upper.group, rbox(2.6, 2.6, 0.1, lit(WHITE, 0.55), -3.0, 1.3, -3.7, 0.01));
  hang(upper, abstractArt(), 0.9, 1.2, -3.0, 1.45, -3.64, 0, null);
  upper.tag("landing", 2.0, 2.4, 0.5, -3.0, 1.3, -3.5);

  const kits = [ground, upper];
  const animate = (t) => {
    for (const kit of kits) {
      for (const plant of kit.plants) {
        for (const leaf of plant.userData.leaves) {
          const sway = Math.sin(t * 0.9 + leaf.userData.phase) * 0.035;
          leaf.rotation.x = leaf.userData.base.x + sway;
          leaf.rotation.z = leaf.userData.base.z - sway * 0.6;
        }
      }
    }
    for (const flame of flames) {
      const k = 0.75 + Math.sin(t * 8 + flame.userData.phase) * 0.2 + Math.sin(t * 15 + flame.userData.phase * 2) * 0.1;
      flame.scale.set(1, k, 1);
      flame.position.y = 0.38 + 0.21 * k;
    }
    flameMaterial.opacity = 0.8 + Math.sin(t * 11) * 0.1;
    emberMaterial.color.setHSL(0.04, 1, 0.45 + Math.sin(t * 3) * 0.05);
  };

  return {
    group: ground.group,
    groups: { 0: ground.group, 1: upper.group },
    lamps: [...ground.lamps, ...upper.lamps],
    plants: [...ground.plants, ...upper.plants],
    hotspots: [...ground.hotspots, ...upper.hotspots],
    animate,
    setSwitch,
  };
}
