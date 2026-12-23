// Furniture and decoration: rug and EON's platform, computer desk and chair,
// TV, bookshelf, bed, sofa, armchair, coffee table, lamps, plants, the
// paintings, wall clock and reminder board. Positions come from layout.js.

import * as THREE from "three";
import { add, box, cylinder, glow, hotspot, lit, put, rbox, sphere, CYAN } from "./builders.js";
import { tajMahalPainting, krishnaPainting } from "./paintings.js";
import { contactShadowTexture, fabricBump, makeCanvas, seeded, toTexture } from "./textures.js";

const WOOD = () => lit(0x6b4a2e, 0.45, 0.02);
const DARK_METAL = () => lit(0x1a2130, 0.4, 0.7);

function rugTexture() {
  const canvas = makeCanvas(768, 512);
  const g = canvas.getContext("2d");
  g.fillStyle = "#1c3a46";
  g.fillRect(0, 0, 768, 512);
  g.strokeStyle = "#d7c9a7";
  g.lineWidth = 14;
  g.strokeRect(22, 22, 724, 468);
  g.strokeStyle = "#7fb6bd";
  g.lineWidth = 3;
  g.strokeRect(46, 46, 676, 420);
  g.strokeStyle = "rgba(215,201,167,0.55)";
  g.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.arc(384, 256, 40 + i * 24, 0, Math.PI * 2);
    g.stroke();
  }
  const rand = seeded(4);
  for (let i = 0; i < 6000; i++) {
    g.fillStyle = `rgba(255,255,255,${rand() * 0.05})`;
    g.fillRect(rand() * 768, rand() * 512, 2, 2);
  }
  return toTexture(canvas);
}

/**
 * Builds all the furniture.
 *
 * @param {import("./screens.js").Screens} screens The screens to mount on the furniture.
 * @returns {{group: THREE.Group, lamps: object[], plants: THREE.Group[], hotspots: THREE.Mesh[],
 *   animate: Function}} What the page needs to light and animate the room.
 */
export function buildProps(screens) {
  const group = new THREE.Group();
  const lamps = [];
  const plants = [];
  const hotspots = [];
  const shadowTexture = contactShadowTexture();
  const cloth = fabricBump(8);

  const contact = (x, z, w, d, opacity = 0.7) => {
    const patch = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity, depthWrite: false }));
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(x, 0.014, z);
    group.add(patch);
  };
  const addLamp = (light, base, materials) => {
    group.add(light);
    lamps.push({ light, base, materials });
  };
  const tag = (station, w, h, d, x, y, z) => {
    const spot = hotspot(station, w, h, d, x, y, z);
    group.add(spot);
    hotspots.push(spot);
  };

  // ---- rug and EON's platform
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 3.6),
    new THREE.MeshStandardMaterial({ map: rugTexture(), bumpMap: cloth, bumpScale: 0.6, roughness: 1 }));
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

  // ---- computer desk (back wall)
  const desk = new THREE.Group();
  desk.position.set(1.9, 0, -4.5);
  group.add(desk);
  const metal = DARK_METAL();
  add(desk,
    rbox(2.9, 0.06, 0.9, WOOD(), 0, 0.75, 0, 0.02),
    box(0.06, 0.72, 0.84, metal, -1.38, 0.36, 0),
    box(0.06, 0.72, 0.84, metal, 1.38, 0.36, 0),
    box(2.7, 0.45, 0.03, lit(0x1a2130, 0.5, 0.5), 0, 0.5, -0.4),
    rbox(0.8, 0.5, 0.78, lit(0x2a3140, 0.5, 0.3), 1.0, 0.28, 0, 0.02));
  const monitor = new THREE.Group();
  add(monitor, rbox(1.06, 0.7, 0.04, lit(0x0b121e, 0.4, 0.6), 0, 0, -0.03, 0.02), screens.monitor.mesh);
  monitor.position.set(0, 1.18, -0.12);
  desk.add(monitor);
  add(desk,
    cylinder(0.03, 0.03, 0.32, metal, 0, 0.93, -0.14),
    cylinder(0.15, 0.17, 0.02, metal, 0, 0.79, -0.14),
    rbox(0.52, 0.025, 0.17, lit(0x1b2338, 0.5, 0.3), 0, 0.79, 0.2),
    rbox(0.07, 0.03, 0.11, lit(0x1b2338, 0.5, 0.3), 0.48, 0.79, 0.2),
    rbox(0.3, 0.5, 0.42, lit(0x121a2a, 0.4, 0.6), 1.15, 1.04, -0.05),
    box(0.02, 0.32, 0.01, glow(CYAN), 1.15, 1.04, 0.17),
    cylinder(0.04, 0.04, 0.09, lit(0xf2f2f2, 0.4), -0.7, 0.83, 0.15, 16),
    rbox(0.22, 0.05, 0.3, lit(0x7a2e2e, 0.7), -1.05, 0.81, 0.05, 0.01),
    rbox(0.2, 0.05, 0.28, lit(0x2e4a7a, 0.7), -1.05, 0.86, 0.05, 0.01));
  // desk lamp
  add(desk,
    cylinder(0.1, 0.12, 0.03, metal, -1.2, 0.79, -0.15),
    cylinder(0.012, 0.012, 0.42, metal, -1.2, 1.0, -0.15, 8));
  const deskShade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.14, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d0, emissiveIntensity: 1.2, side: THREE.DoubleSide }));
  put(deskShade, -1.2, 1.22, -0.15, false);
  desk.add(deskShade);
  const deskLight = new THREE.PointLight(0xffe6c0, 4, 4, 2);
  deskLight.position.set(1.9 - 1.2, 1.18, -4.5 - 0.1);
  addLamp(deskLight, 4, [deskShade.material]);
  contact(1.9, -4.5, 3.4, 1.4);
  tag("computer", 1.1, 0.75, 0.25, 1.9, 1.95, -4.62);

  // desk chair
  const chair = new THREE.Group();
  chair.position.set(1.9, 0, -3.5);
  chair.rotation.y = 0.28;
  group.add(chair);
  const fabric = new THREE.MeshStandardMaterial({ color: 0x20304f, roughness: 0.9, bumpMap: cloth, bumpScale: 0.5 });
  add(chair,
    rbox(0.56, 0.1, 0.56, fabric, 0, 0.5, 0, 0.04),
    rbox(0.5, 0.62, 0.08, fabric, 0, 0.88, 0.27, 0.04),
    rbox(0.06, 0.04, 0.4, metal, -0.3, 0.68, 0.0, 0.01),
    rbox(0.06, 0.04, 0.4, metal, 0.3, 0.68, 0.0, 0.01),
    cylinder(0.035, 0.035, 0.38, metal, 0, 0.27, 0),
  );
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = box(0.3, 0.025, 0.04, metal, Math.cos(a) * 0.15, 0.075, Math.sin(a) * 0.15);
    leg.rotation.y = -a;
    chair.add(leg);
    chair.add(sphere(0.03, metal, Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3, 10, 8));
  }
  contact(1.9, -3.5, 0.9, 0.9, 0.55);

  // ---- TV on the back wall, with its console
  add(group,
    rbox(2.6, 0.55, 0.5, lit(0x1a1410, 0.5, 0.1), 5.4, 0.28, -4.72, 0.03),
    rbox(0.18, 0.5, 0.2, lit(0x0e121a, 0.5, 0.4), 4.25, 0.8, -4.65, 0.02),
    rbox(0.18, 0.5, 0.2, lit(0x0e121a, 0.5, 0.4), 6.55, 0.8, -4.65, 0.02),
    rbox(0.8, 0.07, 0.14, lit(0x0e121a, 0.4, 0.5), 5.4, 0.6, -4.6, 0.02));
  const tv = new THREE.Group();
  add(tv, rbox(2.06, 1.22, 0.07, lit(0x080c14, 0.3, 0.6), 0, 0, -0.045, 0.02), screens.tv.mesh);
  tv.position.set(5.4, 1.75, -4.93);
  group.add(tv);
  contact(5.4, -4.7, 3.0, 1.0, 0.6);
  tag("tv", 2.1, 1.25, 0.3, 5.4, 1.75, -4.8);

  // ---- weather panel, reminder board, wall clock
  const weather = new THREE.Group();
  add(weather, rbox(1.6, 2.0, 0.06, lit(0x0b121e, 0.4, 0.6), 0, 0, -0.04, 0.02), screens.weather.mesh);
  weather.position.set(-1.55, 2.05, -4.93);
  group.add(weather);
  tag("weather", 1.6, 2.0, 0.3, -1.55, 2.05, -4.8);

  const board = new THREE.Group();
  add(board, rbox(1.25, 0.95, 0.06, lit(0xe8ecf2, 0.4, 0.1), 0, 0, -0.04, 0.02), screens.board.mesh);
  board.position.set(-0.05, 1.75, -4.93);
  group.add(board);
  tag("board", 1.25, 0.95, 0.3, -0.05, 1.75, -4.8);

  const clockFace = new THREE.Group();
  add(clockFace, cylinder(0.27, 0.27, 0.05, lit(0x1a2130, 0.4, 0.6), 0, 0, -0.025, 40), screens.clock.mesh);
  clockFace.children[0].rotation.x = Math.PI / 2;
  clockFace.position.set(3.85, 2.3, -4.93);
  screens.clock.mesh.position.z = 0.002;
  group.add(clockFace);
  tag("clock", 0.6, 0.6, 0.3, 3.85, 2.3, -4.8);

  // ---- bookshelf (left wall)
  const shelf = new THREE.Group();
  shelf.position.set(-6.72, 0, -2.6);
  shelf.rotation.y = Math.PI / 2;
  group.add(shelf);
  const walnut = lit(0x5a3a22, 0.5);
  const WIDTH = 2.8, HEIGHT = 3.2;
  add(shelf,
    box(0.06, HEIGHT, 0.5, walnut, -WIDTH / 2, HEIGHT / 2, 0),
    box(0.06, HEIGHT, 0.5, walnut, WIDTH / 2, HEIGHT / 2, 0),
    box(WIDTH + 0.06, 0.05, 0.5, walnut, 0, HEIGHT, 0),
    box(WIDTH, HEIGHT, 0.03, lit(0x2a1c10, 0.8), 0, HEIGHT / 2, -0.24));
  const palette = [0x7a2e2e, 0x2e4a7a, 0x2e6a4f, 0x8a6a2f, 0x4a3a6e, 0x1f3a40, 0x9a5a2a, 0x303a4a, 0x6e2e5a, 0xb08a4a, 0x3a5a3a];
  const rand = seeded(19);
  const specs = [];
  for (let s = 0; s < 5; s++) {
    const y = 0.05 + s * 0.78;
    shelf.add(box(WIDTH, 0.045, 0.5, walnut, 0, y, 0));
    let x = -WIDTH / 2 + 0.1;
    const limit = s === 4 ? 0.2 : WIDTH / 2 - 0.1;
    while (x < limit) {
      const w = 0.045 + rand() * 0.07, h = 0.3 + rand() * 0.32, lean = rand() < 0.05;
      specs.push({ x: x + w / 2, y: y + h / 2 + 0.025, w, h, lean, color: palette[Math.floor(rand() * palette.length)] });
      x += w + 0.004;
    }
  }
  const books = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lit(0xffffff, 0.65), specs.length);
  const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion(), tint = new THREE.Color();
  specs.forEach((b, i) => {
    rotation.setFromAxisAngle(new THREE.Vector3(0, 0, 1), b.lean ? 0.18 : 0);
    matrix.compose(new THREE.Vector3(b.x, b.y, 0.02), rotation, new THREE.Vector3(b.w, b.h, 0.3));
    books.setMatrixAt(i, matrix);
    books.setColorAt(i, tint.set(b.color));
  });
  books.castShadow = books.receiveShadow = true;
  shelf.add(books);
  const taken = new Map();
  const takeBook = () => {
    const candidates = specs.map((b, i) => i).filter((i) => !specs[i].lean && !taken.has(i));
    const index = candidates[Math.floor(Math.random() * candidates.length)];
    const original = new THREE.Matrix4();
    books.getMatrixAt(index, original);
    taken.set(index, original);
    books.setMatrixAt(index, new THREE.Matrix4().makeScale(0, 0, 0));
    books.instanceMatrix.needsUpdate = true;
    return { index, color: specs[index].color };
  };
  const returnBook = (token) => {
    const original = taken.get(token.index);
    if (!original) return;
    books.setMatrixAt(token.index, original);
    books.instanceMatrix.needsUpdate = true;
    taken.delete(token.index);
  };
  const top = 0.05 + 4 * 0.78;
  add(shelf,
    sphere(0.2, lit(0x2a6f9e, 0.3, 0.2), 0.75, top + 0.27, 0),
    cylinder(0.03, 0.05, 0.1, walnut, 0.75, top + 0.07, 0),
    rbox(0.28, 0.38, 0.03, lit(0x20304f, 0.5), 1.15, top + 0.22, 0.05),
    rbox(0.5, 0.1, 0.3, lit(0x8a6a2f, 0.5), -0.55, top + 0.07, 0));
  contact(-6.5, -2.6, 0.9, 3.0, 0.5);
  tag("books", 0.6, 3.2, 3.0, -6.6, 1.6, -2.6);
  const shelfLight = new THREE.PointLight(0xffc890, 3, 5, 2);
  shelfLight.position.set(-6.1, 3.3, -2.6);
  addLamp(shelfLight, 3, []);

  // ---- paintings (left wall)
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

  // ---- sofa under the paintings
  const sofa = new THREE.Group();
  sofa.position.set(-6.4, 0, 1.6);
  sofa.rotation.y = Math.PI / 2;
  group.add(sofa);
  const sofaCloth = new THREE.MeshStandardMaterial({ color: 0x3d5a73, roughness: 0.95, bumpMap: cloth, bumpScale: 0.6 });
  add(sofa,
    rbox(2.2, 0.32, 0.95, sofaCloth, 0, 0.26, 0, 0.05),
    rbox(1.04, 0.18, 0.78, sofaCloth, -0.52, 0.5, 0.08, 0.07),
    rbox(1.04, 0.18, 0.78, sofaCloth, 0.52, 0.5, 0.08, 0.07),
    rbox(2.2, 0.62, 0.22, sofaCloth, 0, 0.74, -0.37, 0.07),
    rbox(0.22, 0.52, 0.95, sofaCloth, -1.09, 0.5, 0, 0.06),
    rbox(0.22, 0.52, 0.95, sofaCloth, 1.09, 0.5, 0, 0.06),
    rbox(0.42, 0.4, 0.14, new THREE.MeshStandardMaterial({ color: 0xd9c9a7, roughness: 1, bumpMap: cloth, bumpScale: 0.6 }), -0.7, 0.78, -0.2, 0.06),
    rbox(0.42, 0.4, 0.14, new THREE.MeshStandardMaterial({ color: 0x2e6a6f, roughness: 1, bumpMap: cloth, bumpScale: 0.6 }), 0.7, 0.78, -0.2, 0.06));
  contact(-6.3, 1.6, 1.4, 2.6);

  // ---- coffee table and armchair
  const table = new THREE.Group();
  table.position.set(-3.7, 0, 1.6);
  group.add(table);
  add(table,
    rbox(1.1, 0.05, 0.7, lit(0x2a2018, 0.3, 0.1), 0, 0.42, 0, 0.02),
    box(0.05, 0.4, 0.05, metal, -0.5, 0.2, -0.3), box(0.05, 0.4, 0.05, metal, 0.5, 0.2, -0.3),
    box(0.05, 0.4, 0.05, metal, -0.5, 0.2, 0.3), box(0.05, 0.4, 0.05, metal, 0.5, 0.2, 0.3),
    cylinder(0.04, 0.035, 0.09, lit(0xf2f2f2, 0.4), 0.25, 0.49, 0.1, 16),
    rbox(0.28, 0.04, 0.2, lit(0x7a2e2e, 0.7), -0.25, 0.46, -0.05, 0.01),
    rbox(0.26, 0.04, 0.18, lit(0xd9c9a7, 0.7), -0.25, 0.5, -0.05, 0.01));
  contact(-4.4, 1.6, 1.5, 1.1, 0.5);

  const armchair = new THREE.Group();
  armchair.position.set(-3.4, 0, 3.3);
  armchair.rotation.y = 2.34;
  group.add(armchair);
  const chairCloth = new THREE.MeshStandardMaterial({ color: 0x7a4a2e, roughness: 0.9, bumpMap: cloth, bumpScale: 0.6 });
  add(armchair,
    rbox(0.9, 0.3, 0.9, chairCloth, 0, 0.25, 0, 0.06),
    rbox(0.66, 0.16, 0.66, chairCloth, 0, 0.46, 0.05, 0.07),
    rbox(0.9, 0.7, 0.2, chairCloth, 0, 0.68, -0.35, 0.07),
    rbox(0.18, 0.4, 0.9, chairCloth, -0.4, 0.5, 0, 0.05),
    rbox(0.18, 0.4, 0.9, chairCloth, 0.4, 0.5, 0, 0.05));
  contact(-3.4, 3.3, 1.2, 1.2, 0.5);

  // ---- floor lamp
  add(group,
    cylinder(0.16, 0.18, 0.03, metal, -6.35, 0.02, -0.35),
    cylinder(0.014, 0.014, 1.6, metal, -6.35, 0.82, -0.35, 8));
  const floorShade = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.32, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 1.4, side: THREE.DoubleSide }));
  put(floorShade, -6.35, 1.72, -0.35, false);
  group.add(floorShade);
  const floorLight = new THREE.PointLight(0xffc27a, 8, 7, 2);
  floorLight.position.set(-6.2, 1.7, -0.35);
  addLamp(floorLight, 8, [floorShade.material]);

  // ---- bed (right side, head against the invisible wall)
  const bed = new THREE.Group();
  bed.position.set(5.55, 0, 2.6);
  group.add(bed);
  const sheet = new THREE.MeshStandardMaterial({ color: 0xeef1f6, roughness: 0.95, bumpMap: cloth, bumpScale: 0.5 });
  const duvet = new THREE.MeshStandardMaterial({ color: 0x2f6f86, roughness: 0.95, bumpMap: cloth, bumpScale: 0.8 });
  const pillow = new THREE.MeshStandardMaterial({ color: 0xf6f7fa, roughness: 0.95, bumpMap: cloth, bumpScale: 0.4 });
  add(bed,
    rbox(0.14, 1.3, 2.3, lit(0x3a2a1e, 0.5), 1.4, 0.65, 0, 0.03),
    rbox(2.7, 0.34, 2.1, lit(0x3a2a1e, 0.55), 0, 0.27, 0, 0.03),
    rbox(2.6, 0.26, 2.0, sheet, 0, 0.57, 0, 0.1),
    rbox(1.7, 0.15, 2.04, duvet, -0.4, 0.72, 0, 0.07),
    rbox(0.55, 0.15, 0.85, pillow, 1.05, 0.78, -0.5, 0.07),
    rbox(0.55, 0.15, 0.85, pillow, 1.05, 0.78, 0.5, 0.07),
    rbox(0.5, 0.05, 2.06, new THREE.MeshStandardMaterial({ color: 0xd9c9a7, roughness: 1 }), -0.95, 0.81, 0, 0.02));
  for (const z of [-1.4, 1.4]) {
    add(bed,
      rbox(0.5, 0.5, 0.45, lit(0x3a2a1e, 0.55), 1.15, 0.25, z, 0.03),
      cylinder(0.06, 0.08, 0.04, metal, 1.15, 0.52, z),
      cylinder(0.015, 0.015, 0.3, metal, 1.15, 0.67, z, 8));
  }
  const bedShadeMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffb066, emissiveIntensity: 1.5, side: THREE.DoubleSide });
  for (const z of [-1.4, 1.4]) {
    bed.add(put(new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.2, 20, 1, true), bedShadeMaterial), 1.15, 0.88, z, false));
  }
  const bedLight = new THREE.PointLight(0xffb066, 6, 6, 2);
  bedLight.position.set(6.7, 1.2, 2.6);
  addLamp(bedLight, 6, [bedShadeMaterial]);
  contact(5.55, 2.6, 3.3, 2.7, 0.6);
  tag("bed", 2.8, 0.9, 2.2, 5.55, 0.6, 2.6);

  // ---- light switches beside the door
  const switchPlate = rbox(0.03, 0.4, 0.15, lit(0xf1f3f6, 0.4), -6.985, 1.3, 4.72, 0.01);
  group.add(switchPlate);
  const rockers = {};
  for (const [name, y] of [["main", 1.4], ["lamps", 1.2]]) {
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.06), lit(0xd9dde4, 0.35));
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
  const leafGeometry = new THREE.SphereGeometry(0.16, 10, 8);
  const leafMaterials = [0x1f7a4f, 0x2b8a4a, 0x186a45].map((c) => lit(c, 0.6));
  const makePlant = (x, z, scale, potColor) => {
    const plant = new THREE.Group();
    plant.position.set(x, 0, z);
    plant.scale.setScalar(scale);
    add(plant,
      cylinder(0.22, 0.17, 0.4, lit(potColor, 0.45, 0.1), 0, 0.2, 0),
      cylinder(0.2, 0.2, 0.02, lit(0x3a2a1e, 1), 0, 0.4, 0));
    plant.userData.leaves = [];
    for (let i = 0; i < 16; i++) {
      const leaf = put(new THREE.Mesh(leafGeometry, leafMaterials[i % 3]), 0, 0, 0);
      leaf.scale.set(0.55, 1.7, 0.16);
      const a = (i / 16) * Math.PI * 2 + (i % 2) * 0.3;
      const lift = 0.7 + (i % 4) * 0.1;
      leaf.position.set(Math.cos(a) * 0.17, lift, Math.sin(a) * 0.17);
      leaf.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      leaf.userData.base = leaf.rotation.clone();
      leaf.userData.phase = i * 0.8;
      plant.add(leaf);
      plant.userData.leaves.push(leaf);
    }
    group.add(plant);
    plants.push(plant);
    contact(x, z, 0.8 * scale, 0.8 * scale, 0.5);
  };
  makePlant(-6.2, -4.4, 1.7, 0x2a3548);
  makePlant(6.3, -4.3, 1.5, 0xd9d3c4);
  makePlant(-2.2, 4.3, 1.4, 0x8a5a3a);
  makePlant(6.3, 0.0, 1.3, 0x2a3548);
  tag("plant", 0.8, 1.6, 0.8, 6.3, 0.9, 0.0);

  const animate = (t) => {
    for (const plant of plants) {
      for (const leaf of plant.userData.leaves) {
        const sway = Math.sin(t * 0.9 + leaf.userData.phase) * 0.035;
        leaf.rotation.x = leaf.userData.base.x + sway;
        leaf.rotation.z = leaf.userData.base.z - sway * 0.6;
      }
    }
  };

  return { group, lamps, plants, hotspots, animate, takeBook, returnBook, setSwitch };
}
