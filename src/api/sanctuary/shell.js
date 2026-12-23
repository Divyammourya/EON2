// The room itself: floor, painted walls with a window cut into the back
// wall, curtains, ceiling and trim. Only the back and left walls are solid;
// the front and right walls draw from the inside only, so the room opens
// up like a doll's house when the camera goes outside.

import * as THREE from "three";
import { add, box, glow, lit, put, CYAN } from "./builders.js";
import { DOOR, ROOM, WINDOW } from "./layout.js";
import { floorTextures, plasterTextures, glassDropsTexture } from "./textures.js";

const WALL_THICKNESS = 0.28;

function wallMaterial(base) {
  const { map, bump } = plasterTextures(base, 3, 2);
  return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.25, roughness: 0.92 });
}

/** A curtain panel with soft vertical folds. */
function curtain(width, height, color, x, y, z) {
  const geometry = new THREE.PlaneGeometry(width, height, 48, 1);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) / width;
    position.setZ(i, Math.sin(u * Math.PI * 9) * 0.045 + Math.sin(u * Math.PI * 3.3) * 0.02);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color, roughness: 0.95, side: THREE.DoubleSide,
  }));
  return put(mesh, x, y, z);
}

/**
 * Builds the room.
 *
 * @returns {{group: THREE.Group, fadeWalls: Function, drops: THREE.Mesh,
 *   downlights: THREE.Mesh[], cove: THREE.Mesh[]}} Parts the rest of the page needs.
 */
export function buildShell() {
  const group = new THREE.Group();
  const { width: RW, depth: RD, height: RH } = ROOM;

  // floor and the slab it sits on
  const floorMaps = floorTextures(RW / 2, RD / 2);
  const floor = put(new THREE.Mesh(
    new THREE.PlaneGeometry(RW, RD),
    new THREE.MeshPhysicalMaterial({
      map: floorMaps.map, bumpMap: floorMaps.bump, bumpScale: 0.5,
      roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3,
    })), 0, 0, 0);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  group.add(floor);
  group.add(box(RW + 0.8, 0.4, RD + 0.8, lit(0x151a24, 0.8), 0, -0.21, 0));

  // painted walls; the window opening is framed by four boxes
  const backMat = wallMaterial("#b4bac4");
  const leftMat = wallMaterial("#8d9aae");
  const back = [];
  const left = [];
  const backBox = (x0, x1, y0, y1) => {
    const mesh = box(x1 - x0, y1 - y0, WALL_THICKNESS, backMat, (x0 + x1) / 2, (y0 + y1) / 2, -5 - WALL_THICKNESS / 2);
    mesh.castShadow = true;
    group.add(mesh);
    back.push(mesh);
  };
  const { x0, x1, y0, y1 } = WINDOW;
  backBox(-7 - WALL_THICKNESS, x0, 0, RH);
  backBox(x1, 7, 0, RH);
  backBox(x0, x1, 0, y0);
  backBox(x0, x1, y1, RH);
  const leftBox = (z0, z1, y0, y1) => {
    const mesh = box(WALL_THICKNESS, y1 - y0, z1 - z0, leftMat, -7 - WALL_THICKNESS / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    group.add(mesh);
    left.push(mesh);
  };
  const doorZ0 = DOOR.z - DOOR.width / 2, doorZ1 = DOOR.z + DOOR.width / 2;
  leftBox(-5 - WALL_THICKNESS, doorZ0, 0, RH);
  leftBox(doorZ1, 5 + WALL_THICKNESS, 0, RH);
  leftBox(doorZ0, doorZ1, DOOR.height, RH);

  // front and right walls: one-sided, so they vanish from outside
  const veil = new THREE.MeshStandardMaterial({ color: 0x8d9aae, roughness: 0.95 });
  for (const [rotation, x, z, span] of [[Math.PI, 0, 5, RW], [-Math.PI / 2, 7, 0, RD]]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(span, RH), veil);
    wall.rotation.y = rotation;
    wall.position.set(x, RH / 2, z);
    wall.receiveShadow = true;
    group.add(wall);
  }

  // ceiling: seen only from inside
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), lit(0xbfc4cd, 0.9));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = RH;
  ceiling.receiveShadow = true;
  ceiling.castShadow = true;
  ceiling.material.shadowSide = THREE.DoubleSide;
  group.add(ceiling);

  // skirting boards and crown moulding
  const trim = lit(0xe6e9ee, 0.5);
  for (const [w, d, px, pz] of [[RW, 0.1, 0, -4.95], [0.1, RD, -6.95, 0]]) {
    group.add(box(w, 0.14, d, trim, px, 0.07, pz));
    group.add(box(w, 0.1, d, trim, px, RH - 0.05, pz));
  }

  // a faint cyan line where the invisible walls would meet the floor and ceiling
  const edges = [];
  for (const y of [0.03, RH - 0.03]) {
    for (const [w, d, px, pz] of [[RW, 0.04, 0, 5], [0.04, RD, 7, 0]]) {
      const line = put(new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), glow(CYAN, 0.55)), px, y, pz, false);
      group.add(line);
      edges.push(line);
    }
  }
  group.add(put(new THREE.Mesh(new THREE.BoxGeometry(0.04, RH, 0.04), glow(CYAN, 0.5)), 7, RH / 2, 5, false));

  // ceiling lights: recessed discs, cove light strips and EON's ring
  const downlights = [];
  for (let i = 0; i < 6; i++) {
    const disc = put(new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.03, 20),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d8, emissiveIntensity: 2 })),
    -4.5 + i * 1.8, RH - 0.02, i % 2 ? -2.2 : 2.2, false);
    group.add(disc);
    downlights.push(disc);
  }
  const cove = [];
  for (const x of [-2.4, 2.4]) {
    const strip = put(new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.04, 7),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbfdcff, emissiveIntensity: 1.2 })),
    x, RH - 0.03, 0, false);
    group.add(strip);
    cove.push(strip);
  }
  const ring = put(new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.035, 8, 64), glow(CYAN, 0.45)), 0, RH - 0.04, 0, false);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  const fixtures = [...downlights, ...cove, ring];

  // window: frame, mullions, sill, glass, rain on the glass, curtains
  const frameMat = lit(0xf1f3f6, 0.45);
  const wx = (x0 + x1) / 2, ww = x1 - x0, wh = y1 - y0, wy = (y0 + y1) / 2;
  add(group,
    box(ww + 0.12, 0.08, 0.2, frameMat, wx, y0, -4.9),
    box(ww + 0.12, 0.08, 0.2, frameMat, wx, y1, -4.9),
    box(0.08, wh, 0.2, frameMat, x0, wy, -4.9),
    box(0.08, wh, 0.2, frameMat, x1, wy, -4.9),
    box(0.05, wh, 0.12, frameMat, wx, wy, -4.93),
    box(ww, 0.05, 0.12, frameMat, wx, wy + 0.12, -4.93),
    box(ww + 0.4, 0.06, 0.38, frameMat, wx, y0 - 0.02, -4.82),
  );
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(ww, wh),
    new THREE.MeshPhysicalMaterial({
      color: 0xcfe6ff, transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0.2, depthWrite: false,
    }));
  glass.position.set(wx, wy, -4.96);
  group.add(glass);
  const dropsTexture = glassDropsTexture();
  dropsTexture.wrapS = dropsTexture.wrapT = THREE.RepeatWrapping;
  dropsTexture.repeat.set(3, 2);
  const drops = new THREE.Mesh(
    new THREE.PlaneGeometry(ww, wh),
    new THREE.MeshBasicMaterial({ map: dropsTexture, transparent: true, opacity: 0, depthWrite: false }));
  drops.position.set(wx, wy, -4.955);
  group.add(drops);
  for (const side of [-1, 1]) {
    group.add(curtain(0.7, wh + 0.6, 0x6f7f96, wx + side * (ww / 2 + 0.25), wy + 0.1, -4.8));
  }
  group.add(box(ww + 1.6, 0.04, 0.05, lit(0x2b2f38, 0.4, 0.8), wx, y1 + 0.42, -4.78));

  // fade a solid wall when the camera is behind it, so it never blocks the view
  function fadeWalls(camera) {
    const set = (meshes, hidden) => {
      for (const mesh of meshes) {
        const material = mesh.material;
        if (material.transparent !== hidden) material.needsUpdate = true;
        material.transparent = hidden;
        material.opacity = hidden ? 0.08 : 1;
        material.depthWrite = !hidden;
        mesh.castShadow = !hidden;
      }
    };
    set(back, camera.position.z < -5.4);
    set(left, camera.position.x < -7.4);
  }

  /** Hides the ceiling from view without letting the sun through it. */
  function showCeiling(shown) {
    if (ceiling.material.transparent === shown) ceiling.material.needsUpdate = true;
    ceiling.material.transparent = !shown;
    ceiling.material.opacity = shown ? 1 : 0;
    ceiling.material.depthWrite = shown;
    for (const fixture of fixtures) fixture.visible = shown;
  }

  return { group, fadeWalls, showCeiling, drops, downlights, cove, edges };
}
