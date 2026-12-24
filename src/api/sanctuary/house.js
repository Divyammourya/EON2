// The house: four floors of walls with windows, floors and ceilings, bay
// windows, the attic turret and the roof. Rooms are added to each floor's
// group afterwards. Two of the walls (front and east) are open sides: from
// outside they vanish so the rooms show like a doll's house, unless the
// whole house is closed up.

import * as THREE from "three";
import { box, glow, lit, put, CYAN } from "./builders.js";
import { BAYS, CEILINGS, DOOR, FLOORS, LIFT, STAIRS, TURRET, WINDOWS, ROOM } from "./layout.js";
import { buildBay } from "./bays.js";
import { buildRoof, buildTurretShell } from "./roof.js";
import { floorTextures, plasterTextures, fabricBump } from "./textures.js";
import { stoneTexture, wallpaper } from "./retro_textures.js";
import {
  OPEN_WALLS, THICKNESS as T, WALL_FRAMES, dropsMaterial, segmentShape, windowUnit,
} from "./walls.js";
import { floorY } from "./layout.js";

const WALLPAPER = ["stripes", "floral", "library", "pine"];
const GOLD = 0xc9a45c;
let cachedStone = null;
const stone = () => (cachedStone ||= stoneTexture());

function curtain(width, height, color, u, y) {
  const geometry = new THREE.PlaneGeometry(width, height, 40, 1);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const k = position.getX(i) / width;
    position.setZ(i, Math.sin(k * Math.PI * 9) * 0.045 + Math.sin(k * Math.PI * 3.3) * 0.02);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide }));
  return put(mesh, u, y, 0.14);
}

const rect = (x0, x1, z0, z1, sign) => {
  const path = new THREE.Path();
  path.moveTo(x0, sign * z0);
  path.lineTo(x1, sign * z0);
  path.lineTo(x1, sign * z1);
  path.lineTo(x0, sign * z1);
  path.closePath();
  return path;
};

/** A flat shape of the house plan with the stair and lift openings cut out. */
function plan(half, withHoles, sign) {
  const shape = new THREE.Shape();
  shape.moveTo(-half[0], sign * -half[1]);
  shape.lineTo(half[0], sign * -half[1]);
  shape.lineTo(half[0], sign * half[1]);
  shape.lineTo(-half[0], sign * half[1]);
  shape.closePath();
  if (withHoles) {
    const h = STAIRS.hole;
    shape.holes.push(rect(h.x0, h.x1, h.z0, h.z1, sign));
    shape.holes.push(rect(LIFT.x0, LIFT.x1, LIFT.z0, LIFT.z1, sign));
  }
  return shape;
}

function floorMaterial(floor) {
  if (floor === 1) {
    const { map, bump } = plasterTextures("#e9d6d2", 0.5, 0.5);
    return new THREE.MeshStandardMaterial({ map, bumpMap: fabricBump(40), bumpScale: 0.6, roughness: 1 });
  }
  if (floor === 3) {
    const map = wallpaper("pine");
    map.repeat.set(0.7, 0.7);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.7 });
  }
  const maps = floorTextures(0.5, 0.5);
  return new THREE.MeshPhysicalMaterial({
    map: maps.map, bumpMap: maps.bump, bumpScale: 0.5, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3,
    color: floor === 2 ? 0x9a7f6a : 0xffffff,
  });
}

/**
 * Builds the whole house.
 *
 * @returns {object} ``group``, ``floors`` (each with its own ``group``), ``roof``,
 *   ``downlights``, ``cove``, ``drops`` and the view controls ``setMode`` and ``fade``.
 */
export function buildHouse() {
  const group = new THREE.Group();
  const floors = [];
  const downlights = [];
  const cove = [];
  const stoneMaps = stone();
  const plaster = plasterTextures("#cdbfa6", 0.25, 0.25);
  const edge = lit(0xd8cdb8, 0.9);
  const half = [ROOM.width / 2, ROOM.depth / 2];

  for (let floor = 0; floor < FLOORS; floor++) {
    const g = new THREE.Group();
    g.position.y = floorY(floor);
    const height = CEILINGS[floor];
    const entry = { group: g, back: [], west: [], open: [], ceilingMeshes: [], fixtures: [], edges: [] };

    // ---- floor and the slab beneath it
    const top = new THREE.Mesh(new THREE.ShapeGeometry(plan(half, floor > 0, -1)), floorMaterial(floor));
    top.rotation.x = -Math.PI / 2;
    top.position.y = floor === 0 ? 0 : 0.004;
    top.receiveShadow = true;
    g.add(top);
    if (floor === 0) {
      g.add(box(ROOM.width + 0.8, 0.4, ROOM.depth + 0.8, new THREE.MeshStandardMaterial({ map: stoneMaps, roughness: 0.95 }), 0, -0.21, 0));
    } else {
      const slab = new THREE.Mesh(
        new THREE.ExtrudeGeometry(plan([half[0] + T, half[1] + T], true, 1), { depth: 0.3, bevelEnabled: false }), edge);
      slab.rotation.x = Math.PI / 2;
      slab.castShadow = slab.receiveShadow = true;
      g.add(slab);
    }

    // ---- walls
    const paper = new THREE.MeshStandardMaterial({ map: wallpaper(WALLPAPER[floor]), roughness: 0.92 });
    const wallKit = {};
    for (const name of Object.keys(WALL_FRAMES)) {
      wallKit[name] = buildWall(floor, name, paper.clone(), floor === 0
        ? new THREE.MeshStandardMaterial({ map: stoneMaps, roughness: 0.95, side: THREE.BackSide })
        : new THREE.MeshStandardMaterial({ map: plaster.map, bumpMap: plaster.bump, bumpScale: 0.25, roughness: 0.92, side: THREE.BackSide }));
      g.add(wallKit[name].group);
      if (name === "back") entry.back.push(wallKit[name]);
      if (name === "west") entry.west.push(wallKit[name]);
      if (OPEN_WALLS.includes(name)) entry.open.push(...wallKit[name].exterior);
    }
    entry.walls = wallKit;

    // corner posts
    const postMaterial = floor === 0 ? new THREE.MeshStandardMaterial({ map: stoneMaps, roughness: 0.95 }) : lit(0xcdbfa6, 0.9);
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const post = box(T, height, T, postMaterial, sx * (half[0] + T / 2), height / 2, sz * (half[1] + T / 2));
      g.add(post);
      if (sx > 0 || sz > 0) entry.open.push(post);
      else (sx < 0 ? entry.west : entry.back).push({ plain: [post] });
    }

    // golden cornice at the top of each floor
    if (floor < FLOORS - 1) {
      const band = lit(GOLD, 0.6, 0.15);
      const y = height + 0.12;
      const spans = [
        ["back", ROOM.width + 2 * T + 0.5, 0.2, 0.3, 0, -(half[1] + T + 0.1)],
        ["front", ROOM.width + 2 * T + 0.5, 0.2, 0.3, 0, half[1] + T + 0.1],
        ["west", 0.3, 0.2, ROOM.depth + 2 * T + 0.5, -(half[0] + T + 0.1), 0],
        ["east", 0.3, 0.2, ROOM.depth + 2 * T + 0.5, half[0] + T + 0.1, 0],
      ];
      for (const [name, w, h, d, x, z] of spans) {
        const strip = box(w, h, d, band, x, y, z);
        g.add(strip);
        if (name === "front" || name === "east") entry.open.push(strip);
        else (name === "back" ? entry.back : entry.west).push({ plain: [strip] });
      }
    }

    // ---- bay windows on the front
    for (const bay of BAYS) {
      if (!bay.floors.includes(floor)) continue;
      const built = buildBay(bay, height, floor);
      g.add(built.group);
      entry.west.push({ plain: [built.group] });
    }

    if (floor === TURRET.floor) g.add(buildTurretShell());

    // ---- ceiling, with lights
    const ceilingMaterial = lit(0xe6dfcf, 0.9);
    ceilingMaterial.shadowSide = THREE.DoubleSide;
    const ceiling = new THREE.Mesh(new THREE.ShapeGeometry(plan(half, floor < FLOORS - 1, 1)), ceilingMaterial);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = height;
    ceiling.receiveShadow = ceiling.castShadow = true;
    g.add(ceiling);
    entry.ceilingMeshes.push(ceiling);
    if (floor === TURRET.floor) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(TURRET.r, 32), ceilingMaterial);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(TURRET.cx, height, TURRET.cz);
      disc.castShadow = true;
      g.add(disc);
      entry.ceilingMeshes.push(disc);
    }
    entry.ceilingMaterial = ceilingMaterial;
    addFixtures(floor, g, height, entry, downlights, cove);

    // faint cyan lines on the two open sides, where the hologram walls would be
    for (const y of [0.03, height - 0.03]) {
      for (const [w, d, px, pz] of [[ROOM.width, 0.04, 0, 5], [0.04, ROOM.depth, 7, 0]]) {
        const line = put(new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), glow(CYAN, 0.45)), px, y, pz, false);
        g.add(line);
        entry.edges.push(line);
      }
    }
    floors.push(entry);
    group.add(g);
  }

  const roof = buildRoof();
  group.add(roof.group);

  const mode = { floor: 3, closed: false, inside: false, ceilings: false };

  /**
   * Chooses what to show.
   *
   * @param {object} next ``floor`` (the highest floor to draw), ``closed`` (whole house),
   *   ``inside`` (camera within the walls), ``ceilings`` (draw the ceiling of ``floor``).
   */
  function setMode(next) {
    Object.assign(mode, next);
    floors.forEach((entry, k) => {
      entry.group.visible = mode.closed || k <= mode.floor;
      const showOpen = mode.closed || mode.inside;
      for (const mesh of entry.open) mesh.visible = showOpen;
      const shown = mode.closed || (mode.ceilings && k === mode.floor);
      for (const mesh of entry.ceilingMeshes) mesh.visible = true;
      const material = entry.ceilingMaterial;
      if (material.transparent === shown) material.needsUpdate = true;
      material.transparent = !shown;
      material.opacity = shown ? 1 : 0;
      material.depthWrite = shown;
      for (const fixture of entry.fixtures) fixture.visible = shown;
      for (const line of entry.edges) line.visible = !mode.closed;
    });
    roof.group.visible = mode.closed;
  }

  /** Fades a solid wall when the camera is behind it, so it never blocks the view. */
  function fade(camera) {
    const behindBack = !mode.closed && camera.position.z < -5.5;
    const behindWest = !mode.closed && camera.position.x < -7.6;
    for (const entry of floors) {
      for (const [list, hidden] of [[entry.back, behindBack], [entry.west, behindWest]]) {
        for (const wall of list) {
          if (wall.plain) wall.plain.forEach((m) => { m.visible = !hidden; });
          else wall.setFaded(hidden);
        }
      }
    }
  }

  setMode({});
  return { group, floors, roof, downlights, cove, drops: { material: dropsMaterial() }, setMode, fade, mode };
}

function addFixtures(floor, g, height, entry, downlights, cove) {
  const bulb = () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d8, emissiveIntensity: 2 });
  if (floor === 0) {
    for (let i = 0; i < 6; i++) {
      const disc = put(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 20), bulb()),
        -4.5 + i * 1.8, height - 0.02, i % 2 ? -2.2 : 2.2, false);
      g.add(disc);
      downlights.push(disc);
      entry.fixtures.push(disc);
    }
    for (const x of [-2.4, 2.4]) {
      const strip = put(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 7),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbfdcff, emissiveIntensity: 1.2 })),
      x, height - 0.03, 0, false);
      g.add(strip);
      cove.push(strip);
      entry.fixtures.push(strip);
    }
    const ring = put(new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.035, 8, 64), glow(CYAN, 0.45)), 0, height - 0.04, 0, false);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    entry.fixtures.push(ring);
    return;
  }
  // 1980s flush-mounted glass domes with a brass rim
  const brass = lit(0xb8923f, 0.35, 0.8);
  for (const [x, z] of [[-3.8, 0.5], [0, 0.5], [3.4, 0.5]]) {
    const dome = put(new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), bulb()),
      x, height, z, false);
    const rim = put(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 24), brass), x, height - 0.01, z, false);
    g.add(dome, rim);
    downlights.push(dome);
    entry.fixtures.push(dome, rim);
  }
}

/** One wall of one floor, with its window and door openings. */
function buildWall(floor, name, interiorMaterial, exteriorMaterial) {
  const frame = WALL_FRAMES[name];
  const height = CEILINGS[floor];
  const group = new THREE.Group();
  const [ox, oz] = frame.origin(0);
  group.position.set(ox, 0, oz);
  group.rotation.y = frame.rotY;

  // sections of the wall that are open to a bay or the turret
  const cuts = [];
  if (name === "west") {
    for (const bay of BAYS) if (bay.floors.includes(floor)) cuts.push([frame.toU(bay.c) - bay.w / 2, frame.toU(bay.c) + bay.w / 2]);
    if (floor === TURRET.floor) cuts.push([2.86, 5]);
  }
  if (name === "back" && floor === TURRET.floor) cuts.push([-7, -4.86]);
  cuts.sort((p, q) => p[0] - q[0]);
  const segments = [];
  let cursor = frame.span[0];
  for (const [c0, c1] of cuts) {
    if (c0 > cursor) segments.push([cursor, c0]);
    cursor = Math.max(cursor, c1);
  }
  if (cursor < frame.span[1]) segments.push([cursor, frame.span[1]]);

  const notches = [];
  if (name === "west" && floor === 0) {
    notches.push({ u0: frame.toU(DOOR.z + DOOR.width / 2), u1: frame.toU(DOOR.z - DOOR.width / 2), height: DOOR.height });
  }
  const windows = WINDOWS[floor].filter((w) => w.wall === name).map((w) => ({ ...w, u: frame.toU(w.c) }));

  const interior = [], exterior = [], units = [];
  const interiorMeshes = [];
  const outerMeshes = [];
  for (const [a, b] of segments) {
    const inside = windows.filter((w) => w.u - w.w / 2 > a && w.u + w.w / 2 < b);
    const shape = segmentShape(a, b, height, notches.filter((n) => n.u0 >= a && n.u1 <= b), inside);
    const inner = new THREE.Mesh(new THREE.ShapeGeometry(shape), interiorMaterial);
    inner.receiveShadow = true;
    const outer = new THREE.Mesh(new THREE.ShapeGeometry(shape), exteriorMaterial);
    outer.position.z = -T;
    outer.castShadow = true;
    outer.receiveShadow = true;
    // a thin cap along the top and sides keeps the wall solid from the sun's side
    group.add(inner, outer);
    interiorMeshes.push(inner);
    outerMeshes.push(outer);
    for (const w of inside) {
      const unit = windowUnit(w);
      group.add(unit);
      units.push(unit);
      if (w.tall) {
        for (const side of [-1, 1]) {
          const drape = curtain(0.7, w.y1 - w.y0 + 0.6, 0x6f7f96, w.u + side * (w.w / 2 + 0.25), (w.y0 + w.y1) / 2 + 0.1);
          group.add(drape);
          units.push(drape);
        }
        const rod = box(w.w + 1.6, 0.04, 0.05, lit(0x2b2f38, 0.4, 0.8), w.u, w.y1 + 0.42, 0.18);
        group.add(rod);
        units.push(rod);
      }
    }
  }

  const fadeMaterials = [interiorMaterial, exteriorMaterial];
  const setFaded = (faded) => {
    for (const material of fadeMaterials) {
      if (material.transparent !== faded) material.needsUpdate = true;
      material.transparent = faded;
      material.opacity = faded ? 0.08 : 1;
      material.depthWrite = !faded;
    }
    for (const mesh of [...interiorMeshes, ...outerMeshes]) mesh.castShadow = !faded;
    for (const unit of units) unit.visible = !faded;
  };

  const openExterior = OPEN_WALLS.includes(name) ? [...outerMeshes, ...units] : [];
  return { group, setFaded, exterior: openExterior, interiorMaterial, exteriorMaterial };
}
