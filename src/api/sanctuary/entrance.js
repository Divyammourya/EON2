// The mansion's front door: a tall white leaf in the south wall that swings
// outward when EON goes out and closes again behind it. The driveway leaves
// the property through an open gap in the hedge, so there is no gate.

import * as THREE from "three";
import { add, lit, rbox, cylinder } from "./builders.js";
import { DOOR, MANSION, WALL } from "./layout.js";

const approach = (value, target, step) => value + Math.max(-step, Math.min(step, target - value));

/**
 * Builds the door.
 *
 * @returns {{group: THREE.Group, update: Function}} ``update(dt, doorOpen)`` swings it.
 */
export function buildEntrance() {
  const group = new THREE.Group();
  const white = lit(0xfafafa, 0.45);
  const frame = lit(0x1c2128, 0.45, 0.4);
  const z = MANSION.z1 - WALL / 2;
  const x0 = DOOR.x - DOOR.width / 2;
  add(group,
    rbox(0.08, DOOR.height, WALL + 0.06, frame, x0 - 0.04, DOOR.height / 2, z, 0.01),
    rbox(0.08, DOOR.height, WALL + 0.06, frame, x0 + DOOR.width + 0.04, DOOR.height / 2, z, 0.01),
    rbox(DOOR.width + 0.16, 0.08, WALL + 0.06, frame, DOOR.x, DOOR.height + 0.04, z, 0.01));

  const leaf = new THREE.Group();
  leaf.position.set(x0, 0, z + WALL / 2 - 0.05);
  add(leaf,
    rbox(DOOR.width - 0.04, DOOR.height - 0.04, 0.06, white, DOOR.width / 2, DOOR.height / 2, 0, 0.01),
    cylinder(0.018, 0.018, 0.5, lit(0xc9ccd4, 0.25, 0.9), DOOR.width - 0.2, 1.1, 0.07, 12));
  leaf.children[1].rotation.x = 0;
  group.add(leaf);

  let angle = 0;
  function update(dt, doorOpen) {
    angle = approach(angle, doorOpen ? Math.PI * 0.55 : 0, dt * 2.2);
    leaf.rotation.y = -angle;
  }
  return { group, update };
}
