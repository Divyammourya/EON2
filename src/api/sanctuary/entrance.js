// The way in and out: the door in the left wall, the porch and stone path
// outside it, and a small garden fence with a gate. The door and gate open
// when EON goes out and come back, and close again behind it.

import * as THREE from "three";
import { add, box, lit, put, rbox, cylinder } from "./builders.js";
import { DOOR } from "./layout.js";

const approach = (value, target, step) => value + Math.max(-step, Math.min(step, target - value));

/**
 * Builds the door, porch, path, fence and gate.
 *
 * @returns {{group: THREE.Group, update: Function}} ``update(dt, doorOpen, gateOpen)`` swings them.
 */
export function buildEntrance() {
  const group = new THREE.Group();
  const z0 = DOOR.z - DOOR.width / 2, z1 = DOOR.z + DOOR.width / 2;
  const white = lit(0xf1f3f6, 0.5);
  const timber = lit(0x6b4a2e, 0.5);

  // frame
  add(group,
    box(0.3, DOOR.height + 0.06, 0.06, white, -7.14, DOOR.height / 2, z0),
    box(0.3, DOOR.height + 0.06, 0.06, white, -7.14, DOOR.height / 2, z1),
    box(0.3, 0.06, DOOR.width + 0.12, white, -7.14, DOOR.height + 0.03, DOOR.z));

  // door leaf, hinged at z0 and opening into the room
  const leaf = new THREE.Group();
  leaf.position.set(-6.98, 0, z0);
  add(leaf,
    rbox(0.05, DOOR.height - 0.02, DOOR.width - 0.04, timber, 0, DOOR.height / 2, DOOR.width / 2, 0.01),
    rbox(0.02, 0.8, 0.38, lit(0x5a3a22, 0.6), 0.03, 1.55, DOOR.width / 2, 0.01),
    rbox(0.02, 0.8, 0.38, lit(0x5a3a22, 0.6), 0.03, 0.6, DOOR.width / 2, 0.01),
    cylinder(0.025, 0.025, 0.06, lit(0xc9ccd4, 0.3, 0.9), 0.05, 1.0, DOOR.width - 0.1, 12));
  group.add(leaf);

  // porch and a stone path to the gate
  const stone = lit(0x9aa0a8, 0.9);
  group.add(box(2.0, 0.42, 2.0, stone, -8.4, -0.21, DOOR.z));
  const path = box(6.4, 0.42, 1.2, lit(0x8a8f96, 0.95), -12.4, -0.21, DOOR.z);
  group.add(path);

  // fence and gate
  const fenceX = -14.6;
  const white2 = lit(0xe9ecef, 0.6);
  const pickets = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.9, 0.03), white2, 90);
  const matrix = new THREE.Matrix4();
  let count = 0;
  for (let z = -11; z <= 11 && count < 90; z += 0.25) {
    if (z > z0 - 0.15 && z < z1 + 0.15) continue;
    matrix.makeTranslation(fenceX, 0.0, z);
    pickets.setMatrixAt(count++, matrix);
  }
  pickets.count = count;
  pickets.castShadow = true;
  group.add(pickets);
  for (const y of [0.25, 0.6]) group.add(box(0.05, 0.05, 22, white2, fenceX, y - 0.2, 0));
  group.add(box(0.12, 1.1, 0.12, white2, fenceX, 0.1, z0 - 0.1), box(0.12, 1.1, 0.12, white2, fenceX, 0.1, z1 + 0.1));
  const gates = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.set(fenceX, -0.1, DOOR.z + side * (DOOR.width / 2 - 0.02));
    const panel = new THREE.Group();
    panel.position.z = -side * 0.25;
    for (let i = -2; i <= 2; i++) panel.add(put(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.85, 0.03), white2), 0, 0.45, i * 0.1));
    panel.add(box(0.05, 0.05, 0.5, white2, 0, 0.25, 0), box(0.05, 0.05, 0.5, white2, 0, 0.65, 0));
    hinge.add(panel);
    return { hinge, side };
  });
  gates.forEach((g) => group.add(g.hinge));

  let doorAngle = 0, gateAngle = 0;
  function update(dt, doorOpen, gateOpen) {
    doorAngle = approach(doorAngle, doorOpen ? Math.PI * 0.5 : 0, dt * 2.2);
    gateAngle = approach(gateAngle, gateOpen ? 1.45 : 0, dt * 2.2);
    leaf.rotation.y = doorAngle;
    gates.forEach((g) => { g.hinge.rotation.y = -g.side * gateAngle; });
  }
  return { group, update };
}
