// The mansion's everyday rooms on the ground floor: dining room, kitchen,
// breakfast room, pantry, cinema, utility, reading room, conservatory, guest
// WC and mud room. White geometric furniture, pale stone and oak, soft
// light: calm and expensive rather than futuristic.

import * as THREE from "three";
import { add, box, cylinder, lit, put, rbox, screen, sphere } from "./builders.js";
import { CEILINGS, F } from "./layout.js";
import { roomKit } from "./roomkit.js";
import { shelfUnit } from "./shelving.js";
import { armchair, diningChair, palette, pendant, recliner, rectOf, stool } from "./service_kit.js";
import { makeCanvas, seeded, toTexture } from "./textures.js";

const CEILING = CEILINGS[0];

/** A flat patch of floor covering with a slight lift to avoid flicker. */
function floorPatch(group, material, x, z, w, d) {
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  patch.rotation.x = -Math.PI / 2;
  patch.position.set(x, 0.012, z);
  patch.receiveShadow = true;
  group.add(patch);
}

/** Places a group of furniture and returns it. */
function placed(group, x, z, heading = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = heading;
  group.add(g);
  return g;
}

/** A framed abstract picture in soft neutrals, hung flat on a wall facing +z or -z. */
function abstractArt(seed, w, h) {
  const canvas = makeCanvas(256, Math.round(256 * h / w));
  const g = canvas.getContext("2d");
  g.fillStyle = "#f2ede2";
  g.fillRect(0, 0, canvas.width, canvas.height);
  const rand = seeded(seed);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = ["#d9cbb1", "#b9c4ae", "#c9ced3", "#e4d2c0", "#a9b7c4"][i];
    g.globalAlpha = 0.85;
    g.beginPath();
    g.ellipse(rand() * canvas.width, rand() * canvas.height, 40 + rand() * 70, 25 + rand() * 50, rand() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: toTexture(canvas), roughness: 0.9 }));
  const frame = new THREE.Group();
  frame.add(rbox(w + 0.08, h + 0.08, 0.04, lit(0xf6f4ef, 0.5), 0, 0, -0.025, 0.01), art);
  return frame;
}

// ---------------------------------------------------------------- dining room

function buildDining(kit, m) {
  const { group, contact, tag } = kit;
  const t = rectOf(F.diningTable);
  const table = placed(group, t.cx, t.cz + 0.0);
  add(table,
    rbox(2.3, 0.06, 0.95, m.white, 0, 0.75, 0, 0.02),
    rbox(2.1, 0.02, 0.75, m.oak, 0, 0.71, 0, 0.005),
    box(0.06, 0.72, 0.8, m.steel, -0.95, 0.36, 0),
    box(0.06, 0.72, 0.8, m.steel, 0.95, 0.36, 0),
    box(1.9, 0.04, 0.05, m.steel, 0, 0.12, 0));
  // table settings: bowl, candles, runner
  add(table,
    rbox(1.6, 0.004, 0.28, m.sage, 0, 0.784, 0, 0.001),
    cylinder(0.14, 0.08, 0.1, m.warm, 0, 0.83, 0, 20),
    cylinder(0.018, 0.018, 0.2, m.white, -0.5, 0.88, 0, 10),
    cylinder(0.018, 0.018, 0.2, m.white, 0.5, 0.88, 0, 10));
  const seats = [
    ...[-0.8, 0, 0.8].map((dx) => [dx, -0.62, 0]),
    ...[-0.8, 0, 0.8].map((dx) => [dx, 0.62, Math.PI]),
    [-1.3, 0, Math.PI / 2], [1.3, 0, -Math.PI / 2],
  ];
  for (const [dx, dz, heading] of seats) {
    const chair = diningChair(m);
    chair.position.set(t.cx + dx, 0, t.cz + dz);
    chair.rotation.y = heading;
    group.add(chair);
  }
  contact(t.cx, t.cz, 3.3, 2.1, 0.55);
  for (const dx of [-0.8, 0, 0.8]) pendant(kit, t.cx + dx, t.cz, { ceiling: CEILING, y: 2.15, radius: 0.19, base: 4 });
  tag("dining", 2.6, 1.0, 1.4, t.cx, 0.9, t.cz);

  const s = rectOf(F.sideboard);
  add(group,
    rbox(s.w, 0.75, 0.5, m.white, s.cx, 0.45, s.z0 + 0.3, 0.02),
    box(s.w - 0.06, 0.012, 0.01, m.steel, s.cx, 0.45, s.z0 + 0.56),
    rbox(s.w + 0.04, 0.05, 0.52, m.marble, s.cx, 0.85, s.z0 + 0.3, 0.01),
    cylinder(0.07, 0.05, 0.28, m.warm, s.cx - 0.5, 1.0, s.z0 + 0.3, 16),
    sphere(0.1, m.grey, s.cx + 0.3, 0.97, s.z0 + 0.3, 20, 14),
    rbox(0.25, 0.04, 0.18, m.sage, s.cx + 0.6, 0.9, s.z0 + 0.3, 0.005));
  const art = abstractArt(5, 1.3, 0.9);
  art.position.set(s.cx, 1.75, s.z0 + 0.03);
  group.add(art);
  contact(s.cx, s.z0 + 0.3, s.w + 0.4, 0.9, 0.5);
}

// -------------------------------------------------------------------- kitchen

function counterRun(group, m, rect, { axis = "x", doors = true } = {}) {
  const r = rectOf(rect);
  const long = axis === "x" ? r.w : r.d;
  const depth = axis === "x" ? r.d : r.w;
  const body = new THREE.Group();
  body.position.set(r.cx, 0, r.cz);
  group.add(body);
  const w = axis === "x" ? long : depth;
  const d = axis === "x" ? depth : long;
  add(body,
    rbox(w, 0.84, d, m.white, 0, 0.46, 0, 0.015),
    rbox(w + 0.03, 0.04, d + 0.03, m.marble, 0, 0.92, 0, 0.008),
    box(w - 0.04, 0.08, d - 0.04, m.darkGrey, 0, 0.04, 0));
  if (doors) {
    const n = Math.max(2, Math.round(long / 0.6));
    for (let i = 1; i < n; i++) {
      const p = -long / 2 + (i * long) / n;
      add(body, axis === "x" ? box(0.006, 0.7, 0.012, m.grey, p, 0.5, d / 2 + 0.003) : box(0.012, 0.7, 0.006, m.grey, w / 2 + 0.003, 0.5, p));
    }
  }
  return body;
}

function faucet(parent, m, x, y, z, heading = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = heading;
  add(g,
    cylinder(0.018, 0.018, 0.3, m.steel, 0, 0.15, 0, 10),
    cylinder(0.014, 0.014, 0.22, m.steel, 0, 0.3, 0.11, 10).rotateX(Math.PI / 2),
    cylinder(0.02, 0.02, 0.05, m.steel, 0, 0.275, 0.21, 10));
  parent.add(g);
}

function buildKitchen(kit, m) {
  const { group, contact, tag } = kit;
  const steelDoor = lit(0xc9ccd0, 0.3, 0.85);
  // north run: oven tower, hob, sink, fridge column
  const n = rectOf(F.kitchenNorth);
  counterRun(group, m, F.kitchenNorth);
  add(group,
    rbox(0.8, 2.1, 0.64, m.white, n.x0 + 0.4, 1.05, n.cz, 0.015),
    rbox(0.6, 0.55, 0.01, m.glass, n.x0 + 0.4, 1.35, n.z1 - 0.0 + 0.0, 0.004),
    box(0.55, 0.02, 0.02, m.steel, n.x0 + 0.4, 1.7, n.z1 + 0.005),
    rbox(0.8, 2.15, 0.66, steelDoor, n.x1 - 0.4, 1.08, n.cz, 0.02),
    box(0.012, 1.0, 0.03, m.steel, n.x1 - 0.1, 1.2, n.z1 + 0.02),
    box(0.012, 0.5, 0.03, m.steel, n.x1 - 0.1, 0.45, n.z1 + 0.02));
  add(group,
    rbox(0.62, 0.012, 0.52, m.glass, 12.1, 0.945, n.cz, 0.004),
    ...[[-0.14, -0.1], [0.14, -0.1], [-0.14, 0.12], [0.14, 0.12]].map(([dx, dz]) => cylinder(0.09, 0.09, 0.004, lit(0x3a3d42, 0.4, 0.3), 12.1 + dx, 0.953, n.cz + dz, 24)),
    rbox(0.55, 0.012, 0.4, m.darkGrey, 10.9, 0.945, n.cz, 0.004));
  faucet(group, m, 10.9, 0.94, n.cz - 0.2, Math.PI);
  add(group, rbox(0.3, 0.45, 0.012, m.grey, 11.5, 1.5, n.z0 + 0.02, 0.004), rbox(0.05, 0.4, 0.04, m.steel, 12.9, 1.55, n.z0 + 0.04, 0.01));

  counterRun(group, m, F.kitchenWest, { axis: "z" });
  counterRun(group, m, F.kitchenSouth, { axis: "x" });
  faucet(group, m, 9.62, 0.94, 2.65, Math.PI / 2);

  // island with marble waterfall edge and three stools on its south side
  const i = rectOf(F.island);
  add(group,
    rbox(2.4, 0.86, 0.95, m.white, i.cx, 0.46, i.cz - 0.2, 0.02),
    rbox(2.5, 0.05, 1.05, m.marble, i.cx, 0.93, i.cz - 0.2, 0.01),
    rbox(0.05, 0.92, 1.05, m.marble, i.cx - 1.22, 0.46, i.cz - 0.2, 0.008),
    rbox(0.05, 0.92, 1.05, m.marble, i.cx + 1.22, 0.46, i.cz - 0.2, 0.008),
    box(2.3, 0.08, 0.9, m.darkGrey, i.cx, 0.04, i.cz - 0.2),
    cylinder(0.12, 0.09, 0.1, m.warm, i.cx - 0.5, 1.0, i.cz - 0.2, 20),
    sphere(0.07, lit(0xcf5a3a, 0.5), i.cx - 0.45, 1.1, i.cz - 0.2, 14, 10),
    rbox(0.3, 0.025, 0.2, m.oak, i.cx + 0.5, 0.97, i.cz - 0.2, 0.005));
  for (const dx of [-0.7, 0, 0.7]) {
    const s = stool(m);
    s.position.set(i.cx + dx, 0, i.cz + 0.58);
    group.add(s);
  }
  for (const dx of [-0.6, 0.6]) pendant(kit, i.cx + dx, i.cz - 0.2, { ceiling: CEILING, y: 2.35, radius: 0.15, base: 3 });
  contact(i.cx, i.cz, 3.2, 2.0, 0.5);
  contact(n.cx, n.cz, n.w + 0.3, 1.0, 0.4);
  tag("kitchen", 2.6, 1.0, 1.4, i.cx, 0.9, i.cz);
}

// ------------------------------------------------------------- breakfast room

function buildBreakfast(kit, m) {
  const { group, contact, tag } = kit;
  const t = rectOf(F.breakfastTable);
  const table = placed(group, t.cx, t.cz);
  add(table,
    cylinder(0.72, 0.72, 0.05, m.white, 0, 0.75, 0, 40),
    cylinder(0.05, 0.08, 0.72, m.steel, 0, 0.36, 0, 14),
    cylinder(0.3, 0.32, 0.03, m.steel, 0, 0.02, 0, 24));
  // teapot, cups and saucers
  const pot = new THREE.Group();
  pot.position.set(0, 0.78, 0);
  add(pot,
    sphere(0.1, m.white, 0, 0.1, 0, 20, 14),
    cylinder(0.04, 0.04, 0.04, m.white, 0, 0.21, 0, 12),
    cylinder(0.015, 0.025, 0.14, m.white, 0.14, 0.12, 0, 8).rotateZ(-0.9));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 16), m.white);
  handle.position.set(-0.11, 0.11, 0);
  pot.add(handle);
  table.add(pot);
  for (const a of [0.8, 2.4, 4.0, 5.5]) {
    add(table,
      cylinder(0.075, 0.06, 0.004, m.white, Math.cos(a) * 0.4, 0.78, Math.sin(a) * 0.4, 16),
      cylinder(0.04, 0.032, 0.06, m.white, Math.cos(a) * 0.4, 0.81, Math.sin(a) * 0.4, 14));
  }
  for (const [dx, dz, heading] of [[0, -0.98, 0], [0, 0.98, Math.PI], [-0.98, 0, Math.PI / 2], [0.98, 0, -Math.PI / 2]]) {
    const chair = diningChair(m);
    chair.position.set(t.cx + dx, 0, t.cz + dz);
    chair.rotation.y = heading;
    group.add(chair);
  }
  contact(t.cx, t.cz, 3.0, 3.0, 0.5);
  pendant(kit, t.cx, t.cz, { ceiling: CEILING, y: 2.2, radius: 0.22, base: 4 });
  tag("tea", 2.0, 1.0, 2.0, t.cx, 0.9, t.cz);

  // window seat along the east glazing
  const w = rectOf(F.windowSeat);
  add(group,
    rbox(0.62, 0.42, w.d, m.white, w.x1 - 0.34, 0.21, w.cz, 0.02),
    rbox(0.6, 0.12, w.d - 0.1, m.cream, w.x1 - 0.34, 0.48, w.cz, 0.05));
  for (const z of [-9.4, -8.2, -6.4, -5.2]) {
    const pillow = rbox(0.4, 0.4, 0.12, [m.sage, m.linen, m.cream][Math.abs(Math.round(z)) % 3], w.x1 - 0.5, 0.74, z, 0.05);
    pillow.rotation.set(0, 0.3, 0.1);
    group.add(pillow);
  }
  contact(w.x1 - 0.34, w.cz, 0.9, w.d + 0.2, 0.4);
}

// --------------------------------------------------------------------- pantry

function buildPantry(kit, m) {
  const { group, contact } = kit;
  const p = rectOf(F.pantryShelves);
  const z = p.z1 - 0.18;
  add(group, rbox(p.w, 2.1, 0.36, m.white, p.cx, 1.05, z, 0.01));
  const jarMaterials = [m.cream, m.sage, m.linen, m.oak, m.grey];
  const jars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 14), lit(0xffffff, 0.45), 240);
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  const rand = seeded(23);
  let count = 0;
  for (let s = 0; s < 5; s++) {
    const y = 0.35 + s * 0.4;
    add(group, box(p.w - 0.1, 0.025, 0.32, m.oak, p.cx, y, z + 0.02));
    for (let x = p.x0 + 0.2; x < p.x1 - 0.15 && count < 240; x += 0.16) {
      const h = 0.1 + rand() * 0.16;
      matrix.compose(new THREE.Vector3(x, y + 0.012 + h / 2, z + 0.03), new THREE.Quaternion(), new THREE.Vector3(1, h, 1));
      jars.setMatrixAt(count, matrix);
      jars.setColorAt(count++, tint.copy(jarMaterials[Math.floor(rand() * jarMaterials.length)].color));
    }
  }
  jars.count = count;
  jars.castShadow = jars.receiveShadow = true;
  group.add(jars);
  contact(p.cx, z, p.w + 0.2, 0.8, 0.4);
}

// --------------------------------------------------------------------- cinema

function slatPanels(group, m, x, z0, z1, facing) {
  const width = z1 - z0;
  const slats = Math.round(width / 0.07);
  add(group, box(0.04, 2.5, width, m.darkGrey, x, 1.6, (z0 + z1) / 2));
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 2.4, 0.04), m.cream, slats);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < slats; i++) {
    matrix.makeTranslation(x + facing * 0.035, 1.6, z0 + 0.035 + i * (width / slats));
    mesh.setMatrixAt(i, matrix);
  }
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}

function buildCinema(kit, m, screens) {
  const { group, contact, tag } = kit;
  const carpet = new THREE.MeshStandardMaterial({ color: 0x9a9ca1, roughness: 1, bumpMap: kit.cloth, bumpScale: 0.6 });
  floorPatch(group, carpet, -9.85, 7.2, 8.6, 6.2);

  // the projection screen on the south wall, facing north
  const cx = -9.85, wallZ = 10.62;
  const backing = box(6.14, 3.5, 0.05, lit(0x0d0e10, 0.9), cx, 2.0, wallZ);
  group.add(backing);
  const picture = screens.tv.mesh;
  picture.scale.set(3.0, 2.86, 1);
  picture.position.set(cx, 2.0, wallZ - 0.03);
  picture.rotation.y = Math.PI;
  group.add(picture);
  add(group,
    box(6.2, 0.05, 0.07, m.white, cx, 3.77, wallZ),
    box(6.2, 0.05, 0.07, m.white, cx, 0.23, wallZ),
    box(0.05, 3.6, 0.07, m.white, cx - 3.075, 2.0, wallZ),
    box(0.05, 3.6, 0.07, m.white, cx + 3.075, 2.0, wallZ));
  for (const x of [-13.5, -6.2]) {
    add(group,
      rbox(0.32, 1.25, 0.32, m.white, x, 0.9, 10.35, 0.03),
      cylinder(0.11, 0.11, 0.02, m.darkGrey, x, 1.15, 10.19, 20).rotateX(Math.PI / 2),
      cylinder(0.06, 0.06, 0.02, m.darkGrey, x, 0.75, 10.19, 20).rotateX(Math.PI / 2));
    contact(x, 10.35, 0.7, 0.7, 0.45);
  }
  tag("tv", 6.0, 3.3, 0.4, cx, 2.0, 10.4);
  tag("cinema", 6.0, 3.3, 0.4, cx, 2.0, 10.3);

  // two rows of recliners
  for (const [rect, riser] of [[F.cinemaBack, 0], [F.cinemaFront, 0]]) {
    const r = rectOf(rect);
    for (const dx of [-1.55, 0, 1.55]) {
      const seat = recliner(m);
      seat.position.set(r.cx + dx, riser, r.cz);
      seat.rotation.y = 0;
      group.add(seat);
    }
    contact(r.cx, r.cz, r.w + 0.4, 1.5, 0.5);
  }
  tag("cinema", 4.8, 1.0, 1.2, -9.85, 0.6, 7.9);

  // acoustic panels and cove light strips
  slatPanels(group, m, -14.58, 4.2, 10.4, 1);
  slatPanels(group, m, -5.12, 6.3, 10.4, -1);
  slatPanels(group, m, -14.58, 4.2, 4.2, 1);
  const coveMaterial = new THREE.MeshStandardMaterial({ color: 0xfff1d8, emissive: 0xffd9a0, emissiveIntensity: 1 });
  add(group,
    box(0.1, 0.05, 6.0, coveMaterial, -14.5, CEILING - 0.05, 7.1),
    box(0.1, 0.05, 4.0, coveMaterial, -5.2, CEILING - 0.05, 8.4),
    box(8.0, 0.05, 0.1, coveMaterial, -9.85, CEILING - 0.05, 4.0));
  kit.addLamp({ x: -13.8, y: 3.5, z: 7.0, base: 3, color: 0xffd9a8, materials: [coveMaterial] });
  kit.addLamp({ x: -6.0, y: 3.5, z: 8.4, base: 3, color: 0xffd9a8, materials: [] });
  // ceiling projector
  add(group,
    rbox(0.4, 0.14, 0.36, m.white, cx, CEILING - 0.3, 6.2, 0.03),
    cylinder(0.06, 0.06, 0.06, m.glass, cx, CEILING - 0.3, 6.42, 14).rotateX(Math.PI / 2),
    cylinder(0.01, 0.01, 0.2, m.steel, cx, CEILING - 0.1, 6.2, 6));
}

// -------------------------------------------------------------------- utility

function buildUtility(kit, m) {
  const { group, contact, tag } = kit;
  const slate = lit(0xc8cacd, 0.8);
  floorPatch(group, slate, -2.4, 8.7, 5.2, 4.0);
  const tank = rectOf(F.utilityTank);
  add(group,
    cylinder(0.46, 0.46, 1.9, m.steel, tank.cx, 0.97, tank.cz, 28),
    cylinder(0.48, 0.48, 0.08, m.darkGrey, tank.cx, 0.04, tank.cz, 28),
    sphere(0.46, m.steel, tank.cx, 1.92, tank.cz, 24, 8),
    cylinder(0.03, 0.03, 1.0, m.steel, tank.cx + 0.2, 2.35, tank.cz, 8),
    cylinder(0.025, 0.025, 0.8, m.steel, tank.cx + 0.55, 2.4, tank.cz, 8).rotateZ(Math.PI / 2));
  contact(tank.cx, tank.cz, 1.8, 1.8, 0.5);

  const rack = rectOf(F.utilityRack);
  add(group,
    rbox(rack.w, 1.9, 0.6, m.white, rack.cx, 0.95, rack.z1 - 0.3, 0.015),
    ...[0, 1, 2, 3].map((i) => box(rack.w - 0.2, 0.012, 0.01, m.grey, rack.cx, 0.4 + i * 0.4, rack.z1 - 0.6 - 0.002)),
    ...[0, 1, 2].map((i) => box(0.05, 0.02, 0.01, new THREE.MeshBasicMaterial({ color: 0x7ad7a2 }), rack.x0 + 0.2, 0.65 + i * 0.4, rack.z1 - 0.608)));
  contact(rack.cx, rack.cz, rack.w + 0.4, 1.4, 0.5);

  const panel = screen(0.9, 0.58, 520, (ctx, w, h) => {
    ctx.fillStyle = "#0f1613";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#8be0b0";
    ctx.font = `${Math.round(h * 0.09)}px system-ui, sans-serif`;
    const rows = [["ENERGY", "4.2 kW"], ["WATER", "NOMINAL"], ["AIR", "22.1 \u00b0C"], ["GRID", "STABLE"], ["MIND", "CALM"]];
    rows.forEach(([a, b], i) => {
      ctx.globalAlpha = 0.85;
      ctx.fillText(a, w * 0.07, h * (0.2 + i * 0.16));
      ctx.textAlign = "right";
      ctx.fillText(b, w * 0.93, h * (0.2 + i * 0.16));
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(139,224,176,0.18)";
      ctx.fillRect(w * 0.07, h * (0.22 + i * 0.16), w * 0.86, 2);
      ctx.fillStyle = "#8be0b0";
    });
  });
  panel.mesh.position.set(-2.5, 1.5, 10.6);
  panel.mesh.rotation.y = Math.PI;
  group.add(panel.mesh, rbox(0.98, 0.66, 0.04, m.white, -2.5, 1.5, 10.64, 0.01));
  tag("utility", 1.2, 0.8, 0.3, -2.5, 1.5, 10.5);
}

// -------------------------------------------------------------- reading room

function buildReading(kit, m, screens) {
  const { group, contact, tag } = kit;
  const units = [];
  for (const [rect, shelves] of [[F.bookcaseA, 4], [F.bookcaseB, 4]]) {
    const r = rectOf(rect);
    const unit = shelfUnit({ width: r.w - 0.1, shelves, spacing: 0.85, seed: Math.round(r.cx * 7) + 40, wood: 0xf1eee6, fill: 0.94 });
    unit.group.position.set(r.cx, 0, r.cz - 0.0);
    unit.group.rotation.y = Math.PI;
    group.add(unit.group);
    units.push(unit);
    contact(r.cx, r.cz, r.w + 0.4, 1.0, 0.45);
    tag("books", r.w, 3.2, 0.4, r.cx, 1.7, r.cz);
  }

  const d = rectOf(F.readingDesk);
  const desk = placed(group, d.cx, d.cz);
  add(desk,
    rbox(d.w, 0.05, 0.8, m.white, 0, 0.75, 0.0, 0.015),
    box(0.04, 0.72, 0.74, m.steel, -d.w / 2 + 0.08, 0.36, 0),
    box(0.04, 0.72, 0.74, m.steel, d.w / 2 - 0.08, 0.36, 0),
    box(d.w - 0.3, 0.3, 0.02, m.white, 0, 0.55, -0.35));
  // slim monitor with a thin bezel
  const mon = screens.monitor.mesh;
  mon.scale.set(0.66, 0.66, 1);
  mon.position.set(0, 1.12, -0.14 + 0.012);
  add(desk,
    rbox(0.7, 0.44, 0.02, m.glass, 0, 1.12, -0.15, 0.008),
    mon,
    box(0.03, 0.26, 0.02, m.steel, 0, 0.9, -0.17),
    rbox(0.24, 0.012, 0.16, m.steel, 0, 0.785, -0.15, 0.004),
    rbox(0.46, 0.012, 0.15, m.white, 0.1, 0.785, 0.15, 0.004),
    rbox(0.07, 0.012, 0.1, m.white, 0.5, 0.785, 0.15, 0.004));
  kit.tableLamp(d.cx - 1.3, 0.775, d.cz + 0.05, { shade: 0xf6f4ef, glow: 0xffe3b8, base: 3, height: 0.4, color: 0xffd9a8, stand: 0xb9bdc2 });
  contact(d.cx, d.cz, d.w + 0.4, 1.3, 0.5);
  tag("computer", 1.4, 0.8, 0.3, d.cx, 1.1, d.z1 - 0.2);

  const c = rectOf(F.readingChair);
  const chair = placed(group, c.cx, c.cz, Math.PI);
  add(chair,
    rbox(0.52, 0.08, 0.5, m.cream, 0, 0.5, 0, 0.03),
    rbox(0.5, 0.6, 0.08, m.white, 0, 0.88, -0.25, 0.04),
    cylinder(0.03, 0.03, 0.36, m.steel, 0, 0.28, 0, 10));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = box(0.28, 0.025, 0.04, m.steel, Math.cos(a) * 0.14, 0.06, Math.sin(a) * 0.14);
    leg.rotation.y = -a;
    chair.add(leg);
  }
  contact(c.cx, c.cz, 0.9, 0.9, 0.5);

  const t = rectOf(F.readingTable);
  const table = placed(group, t.cx, t.cz);
  add(table,
    rbox(t.w - 0.1, 0.05, t.d - 0.1, m.oak, 0, 0.74, 0, 0.015),
    cylinder(0.04, 0.04, 0.72, m.steel, -0.8, 0.36, 0, 10), cylinder(0.04, 0.04, 0.72, m.steel, 0.8, 0.36, 0, 10),
    rbox(0.3, 0.04, 0.22, m.sage, -0.4, 0.795, 0.1, 0.006),
    rbox(0.28, 0.04, 0.2, m.warm, -0.4, 0.835, 0.1, 0.006),
    cylinder(0.06, 0.05, 0.2, m.white, 0.5, 0.87, 0, 14),
    sphere(0.12, m.sage, 0.5, 1.07, 0, 12, 8));
  contact(t.cx, t.cz, t.w + 0.4, t.d + 0.4, 0.45);

  const a = rectOf(F.readingArmchair);
  const chairE = armchair(m, m.cream, 0.95);
  chairE.position.set(a.cx, 0, a.cz);
  chairE.rotation.y = Math.PI / 2;
  group.add(chairE);
  contact(a.cx, a.cz, 1.5, 1.5, 0.5);
  add(group,
    cylinder(0.17, 0.18, 0.025, m.steel, -14.35, 0.012, -6.3, 20),
    cylinder(0.012, 0.012, 1.45, m.steel, -14.35, 0.74, -6.3, 8));
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.28, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf6f4ef, emissive: 0xffd9a0, emissiveIntensity: 1.2, side: THREE.DoubleSide }));
  put(shade, -14.35, 1.58, -6.3, false);
  group.add(shade);
  kit.addLamp({ x: -14.35, y: 1.55, z: -6.3, base: 4, color: 0xffd9a8, materials: [shade.material] });
  tag("reading", 1.2, 1.0, 1.2, a.cx, 0.6, a.cz);
  return units[0];
}

// --------------------------------------------------------------- conservatory

function buildConservatory(kit, m) {
  const { group, contact, tag } = kit;
  const c = rectOf(F.conservatoryCluster);
  const weave = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.8), new THREE.MeshStandardMaterial({ color: 0xe9e1cf, roughness: 1, bumpMap: kit.cloth, bumpScale: 0.8 }));
  weave.rotation.x = -Math.PI / 2;
  weave.position.set(c.cx, 0.013, c.cz);
  weave.receiveShadow = true;
  group.add(weave);
  for (const [x, z, heading] of [[c.cx - 1.1, c.cz - 0.5, Math.PI / 2], [c.cx + 1.1, c.cz - 0.5, -Math.PI / 2]]) {
    const chair = armchair(m, m.sage);
    chair.position.set(x, 0, z);
    chair.rotation.y = heading;
    group.add(chair);
  }
  const sofa = placed(group, c.cx, c.z1 - 0.45, Math.PI);
  add(sofa,
    rbox(1.8, 0.3, 0.8, m.white, 0, 0.2, 0, 0.06),
    rbox(0.82, 0.16, 0.66, m.cream, -0.42, 0.42, 0.04, 0.07),
    rbox(0.82, 0.16, 0.66, m.cream, 0.42, 0.42, 0.04, 0.07),
    rbox(1.8, 0.55, 0.2, m.cream, 0, 0.6, -0.32, 0.08),
    rbox(0.16, 0.3, 0.75, m.white, -0.82, 0.48, 0, 0.05),
    rbox(0.16, 0.3, 0.75, m.white, 0.82, 0.48, 0, 0.05),
    rbox(0.35, 0.35, 0.1, m.sage, -0.5, 0.62, -0.1, 0.05));
  add(group,
    cylinder(0.38, 0.38, 0.04, m.marble, c.cx, 0.42, c.cz - 0.5, 28),
    cylinder(0.05, 0.1, 0.4, m.white, c.cx, 0.2, c.cz - 0.5, 14),
    sphere(0.08, m.sage, c.cx, 0.52, c.cz - 0.5, 14, 10));
  contact(c.cx, c.cz, c.w + 0.5, c.d + 0.4, 0.45);
  // plants along the north glazing
  kit.plant(-6.0, -10.1, 1.7, 0xf2efe8);
  kit.plant(2.65, -10.15, 1.7, 0xf2efe8);
  for (const [x, scale] of [[-4.6, 1.3], [-3.3, 1.7], [-0.4, 1.4], [0.9, 1.8], [1.8, 1.2]]) kit.plant(x, -10.25, scale, 0xe6dfd0);
  tag("conservatory", 3.0, 1.0, 2.0, c.cx, 0.6, c.cz);
}

// ------------------------------------------------------------ WC and mud room

function buildWC(kit, m) {
  const { group, contact } = kit;
  const frostedStone = lit(0xe6e8ea, 0.7);
  floorPatch(group, frostedStone, 8.7, 9.2, 3.0, 3.0);
  add(group,
    rbox(0.38, 0.4, 0.55, m.white, 7.9, 0.2, 10.3, 0.07),
    cylinder(0.2, 0.17, 0.04, m.white, 7.9, 0.42, 10.28, 24),
    rbox(0.4, 0.45, 0.18, m.white, 7.9, 0.6, 10.58, 0.03),
    cylinder(0.025, 0.025, 0.012, m.steel, 7.9, 0.84, 10.5, 10),
    rbox(0.5, 0.12, 0.5, m.white, 9.82, 0.88, 9.0, 0.02),
    rbox(0.46, 0.04, 0.4, m.marble, 9.78, 0.96, 9.0, 0.01),
    rbox(0.03, 0.8, 0.5, m.glass, 10.1, 1.7, 9.0, 0.005),
    rbox(0.015, 0.76, 0.46, lit(0xdde6ee, 0.05, 0.9), 10.08, 1.7, 9.0, 0.003));
  faucet(group, m, 9.95, 0.97, 9.0, -Math.PI / 2);
  const sconce = new THREE.MeshStandardMaterial({ color: 0xf6f4ef, emissive: 0xffe2b8, emissiveIntensity: 1 });
  group.add(put(new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), sconce), 9.9, 2.1, 8.2, false));
  kit.addLamp({ x: 9.7, y: 2.1, z: 8.2, base: 2, color: 0xffd9a8, materials: [sconce] });
  contact(7.9, 10.3, 0.9, 1.0, 0.45);
}

function buildMud(kit, m) {
  const { group, contact } = kit;
  floorPatch(group, lit(0xcfd0d2, 0.85), 12.45, 8.7, 4.5, 4.0);
  // coat rail on the west wall, with a few coats
  add(group, rbox(0.04, 0.12, 2.6, m.oak, 10.3, 1.75, 8.9, 0.01));
  for (let i = 0; i < 6; i++) {
    add(group, cylinder(0.012, 0.012, 0.08, m.steel, 10.34, 1.75, 7.8 + i * 0.4, 8).rotateZ(Math.PI / 2));
  }
  for (const [z, material, h] of [[8.0, m.sage, 1.0], [8.8, m.linen, 0.85], [9.6, m.darkGrey, 1.1]]) {
    add(group, rbox(0.12, h, 0.32, material, 10.42, 1.7 - h / 2, z, 0.04));
  }
  // bench under the south window side and a shoe rack
  add(group,
    rbox(1.8, 0.06, 0.42, m.oak, 13.6, 0.44, 10.45, 0.015),
    box(0.04, 0.42, 0.38, m.steel, 12.8, 0.21, 10.45),
    box(0.04, 0.42, 0.38, m.steel, 14.4, 0.21, 10.45),
    rbox(1.6, 0.1, 0.4, m.cream, 13.6, 0.5, 10.45, 0.04));
  add(group,
    rbox(1.4, 0.5, 0.3, m.white, 13.8, 0.25, 6.95, 0.015),
    ...[0.12, 0.28, 0.44].map((y) => box(1.3, 0.012, 0.28, m.grey, 13.8, y, 6.95)),
    ...[0, 1, 2].map((i) => rbox(0.26, 0.09, 0.1, m.darkGrey, 13.3 + i * 0.4, 0.17, 6.95, 0.03)));
  contact(13.6, 10.45, 2.0, 0.8, 0.4);
  contact(13.8, 6.95, 1.6, 0.6, 0.4);
}

// ------------------------------------------------------------------- the lot

/**
 * Builds the dining room, kitchen, breakfast room, pantry, cinema, utility,
 * reading room, conservatory, guest WC and mud room.
 *
 * @param {import("./screens.js").Screens} screens The live screens: the cinema picture and the monitor.
 * @returns {object} ``group``, ``lamps``, ``plants``, ``hotspots``, ``animate``, ``takeBook``, ``returnBook``.
 */
export function buildServiceRooms(screens) {
  const kit = roomKit(0);
  const m = palette(kit.cloth);
  buildDining(kit, m);
  buildKitchen(kit, m);
  buildBreakfast(kit, m);
  buildPantry(kit, m);
  buildCinema(kit, m, screens);
  buildUtility(kit, m);
  const shelves = buildReading(kit, m, screens);
  buildConservatory(kit, m);
  buildWC(kit, m);
  buildMud(kit, m);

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
    group: kit.group, lamps: kit.lamps, plants: kit.plants, hotspots: kit.hotspots, animate,
    takeBook: shelves.take, returnBook: shelves.giveBack,
  };
}
