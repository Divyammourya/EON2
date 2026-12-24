// Getting between floors: a wooden staircase that turns at each landing,
// and a 1980s lift with brass doors, wood-panelled walls and a dial that
// shows which floor the car is at.

import * as THREE from "three";
import { box, cylinder, lit, put, rbox, screen } from "./builders.js";
import { CEILINGS, FLOORS, FLOOR_H, LIFT, STAIRS, floorY } from "./layout.js";

const STEPS = 20;
const brass = () => lit(0xc9a45c, 0.3, 0.85);

function flight(index) {
  const f = STAIRS.flights[index];
  const group = new THREE.Group();
  const up = f.top[1] > f.bottom[1] ? 1 : -1;
  const width = STAIRS.x1 - STAIRS.x0, cx = (STAIRS.x0 + STAIRS.x1) / 2;
  const length = Math.abs(f.top[1] - f.bottom[1]);
  const run = length / STEPS, rise = FLOOR_H / STEPS;
  const tread = lit(0x7a4f2e, 0.55), riser = lit(0xe9e0cf, 0.8), dark = lit(0x3a2616, 0.6);
  for (let i = 0; i < STEPS; i++) {
    const zEdge = f.bottom[1] + up * i * run, zMid = zEdge + up * run / 2;
    group.add(box(width, 0.05, run + 0.04, tread, cx, (i + 1) * rise - 0.025, zMid));
    group.add(box(width, rise, 0.02, riser, cx, (i + 0.5) * rise, zEdge + up * 0.01));
  }
  const slope = Math.atan2(FLOOR_H, length);
  const span = Math.hypot(length, FLOOR_H);
  const zMid = (f.bottom[1] + f.top[1]) / 2;
  for (const x of [STAIRS.x0 + 0.03, STAIRS.x1 - 0.03]) {
    const stringer = box(0.06, 0.32, span, dark, x, FLOOR_H / 2 - 0.1, zMid);
    stringer.rotation.x = -up * slope;
    group.add(stringer);
    const rail = box(0.06, 0.06, span, lit(0x5a3a22, 0.4), x, FLOOR_H / 2 + 0.95, zMid);
    rail.rotation.x = -up * slope;
    group.add(rail);
    for (let i = 1; i < STEPS; i += 2) {
      group.add(box(0.03, 0.9, 0.03, brass(), x, (i + 1) * rise + 0.43, f.bottom[1] + up * (i + 0.5) * run));
    }
  }
  return group;
}

function landingDoor(side) {
  return put(new THREE.Mesh(new THREE.BoxGeometry(0.04, LIFT.doorHeight, LIFT.doorWidth / 2), brass()), LIFT.x0 - 0.02,
    LIFT.doorHeight / 2, LIFT.doorZ + side * LIFT.doorWidth / 4);
}

function drawDial(g, w, h, floorFloat = 0) {
  {
    g.fillStyle = "#141414";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c9a45c";
    g.lineWidth = 3;
    g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = "#e8d9a8";
    g.font = "bold 22px monospace";
    g.textAlign = "center";
    ["G", "1", "2", "3"].forEach((label, i) => {
      const a = Math.PI * (1 - i / 3);
      g.fillText(label, w / 2 + Math.cos(a) * w * 0.36, h * 0.82 - Math.sin(a) * h * 0.55);
    });
    const a = Math.PI * (1 - Math.min(3, Math.max(0, floorFloat)) / 3);
    g.strokeStyle = "#ff5a3c";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(w / 2, h * 0.9);
    g.lineTo(w / 2 + Math.cos(a) * w * 0.26, h * 0.9 - Math.sin(a) * h * 0.62);
    g.stroke();
  }
}

/**
 * Builds the stairs, the shaft on each floor and the car.
 *
 * @returns {{floorGroup: Function, cabin: THREE.Group, lift: object, update: Function}}
 *   ``floorGroup(k)`` is what belongs to floor ``k``; ``lift`` has ``request``, ``ready``, ``y``.
 */
export function buildCirculation() {
  const plaster = lit(0xe2d8c3, 0.9);
  const landingDoors = [];
  const indicators = [];
  const floorGroups = [];

  for (let k = 0; k < FLOORS; k++) {
    const g = new THREE.Group();
    if (k < FLOORS - 1) g.add(flight(k));
    const h = CEILINGS[k] + (k < FLOORS - 1 ? 0.3 : 0);
    const cz = (LIFT.z0 + LIFT.z1) / 2, depth = LIFT.z1 - LIFT.z0;
    const doorLow = LIFT.doorZ - LIFT.doorWidth / 2, doorHigh = LIFT.doorZ + LIFT.doorWidth / 2;
    g.add(
      box(0.1, h, 0.1 + 0.0, plaster, LIFT.x0, h / 2, LIFT.z0),
      box(LIFT.x1 - LIFT.x0, h, 0.1, plaster, (LIFT.x0 + LIFT.x1) / 2, h / 2, LIFT.z0),
      box(LIFT.x1 - LIFT.x0, h, 0.1, plaster, (LIFT.x0 + LIFT.x1) / 2, h / 2, LIFT.z1),
      box(0.1, h, depth, plaster, LIFT.x1, h / 2, cz),
      box(0.1, h, doorLow - LIFT.z0, plaster, LIFT.x0, h / 2, (LIFT.z0 + doorLow) / 2),
      box(0.1, h, LIFT.z1 - doorHigh, plaster, LIFT.x0, h / 2, (doorHigh + LIFT.z1) / 2),
      box(0.1, h - LIFT.doorHeight, LIFT.doorWidth, plaster, LIFT.x0, (h + LIFT.doorHeight) / 2, LIFT.doorZ),
      box(0.04, 0.06, LIFT.doorWidth + 0.2, brass(), LIFT.x0 - 0.06, LIFT.doorHeight + 0.03, LIFT.doorZ),
      box(0.04, LIFT.doorHeight, 0.06, brass(), LIFT.x0 - 0.06, LIFT.doorHeight / 2, doorLow - 0.03),
      box(0.04, LIFT.doorHeight, 0.06, brass(), LIFT.x0 - 0.06, LIFT.doorHeight / 2, doorHigh + 0.03));
    const doors = [landingDoor(-1), landingDoor(1)];
    doors.forEach((d) => g.add(d));
    landingDoors.push(doors);
    const face = screen(0.5, 0.26, 200, drawDial);
    face.mesh.position.set(LIFT.x0 - 0.075, LIFT.doorHeight + 0.3, LIFT.doorZ);
    face.mesh.rotation.y = -Math.PI / 2;
    g.add(face.mesh);
    indicators.push({ face, last: -1 });
    // call button
    g.add(cylinder(0.035, 0.035, 0.02, brass(), LIFT.x0 - 0.07, 1.1, doorHigh + 0.25, 16).rotateZ(Math.PI / 2));
    g.position.y = floorY(k);
    floorGroups.push(g);
  }

  // the car
  const cabin = new THREE.Group();
  const cx = (LIFT.inside[0]), cz = LIFT.inside[1];
  cabin.position.set(0, 0, 0);
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b3f22, roughness: 0.5, emissive: 0x2a1408, emissiveIntensity: 0.6 });
  const trim = brass();
  const inner = 1.4;
  cabin.add(
    box(inner, 0.04, inner, lit(0x2a2622, 0.8), cx, 0.02, cz),
    box(inner, 0.04, inner, new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffe2a8, emissiveIntensity: 1.6 }), cx, 2.3, cz),
    box(0.04, 2.3, inner, wood, cx + inner / 2, 1.15, cz),
    box(inner, 2.3, 0.04, wood, cx, 1.15, cz - inner / 2),
    box(inner, 2.3, 0.04, wood, cx, 1.15, cz + inner / 2),
    box(0.05, 0.05, inner - 0.2, trim, cx + inner / 2 - 0.06, 1.0, cz),
    box(0.04, 0.4, 0.22, lit(0x1b1b1b, 0.5), cx - 0.1, 1.2, cz - inner / 2 + 0.03));
  for (let i = 0; i < 4; i++) {
    const button = cylinder(0.025, 0.025, 0.02, trim, cx - 0.1 + (i % 2) * 0.07 - 0.035, 1.14 + Math.floor(i / 2) * 0.08, cz - inner / 2 + 0.06, 14);
    button.rotation.x = Math.PI / 2;
    cabin.add(button);
  }
  const carDoors = [-1, 1].map((side) => {
    const door = put(new THREE.Mesh(new THREE.BoxGeometry(0.04, LIFT.doorHeight, LIFT.doorWidth / 2), brass()),
      LIFT.x0 + 0.04, LIFT.doorHeight / 2, LIFT.doorZ + side * LIFT.doorWidth / 4);
    cabin.add(door);
    return { door, side };
  });
  // two blocks of wall so the car looks closed beside the doors
  cabin.add(rbox(0.04, 2.1, 0.3, brass(), LIFT.x0 + 0.04, 1.05, LIFT.doorZ - LIFT.doorWidth / 2 - 0.2, 0.01));

  const lift = {
    y: 0, target: 0, open: 1, wantOpen: true, cabin,
    request(floor) { this.target = floor; this.wantOpen = true; },
    ready(floor) { return this.target === floor && Math.abs(this.y - floorY(floor)) < 0.03 && this.open > 0.95; },
    get floatingFloor() { return this.y / FLOOR_H; },
  };

  function update(dt) {
    const goal = floorY(lift.target);
    const gap = goal - lift.y;
    if (Math.abs(gap) > 0.01) {
      if (lift.open > 0) lift.open = Math.max(0, lift.open - dt * 1.1);
      else {
        const speed = Math.min(2.6, Math.abs(gap) * 1.4 + 0.5) * dt;
        lift.y += Math.sign(gap) * Math.min(Math.abs(gap), speed);
      }
    } else {
      lift.y = goal;
      if (lift.wantOpen) lift.open = Math.min(1, lift.open + dt * 1.1);
    }
    cabin.position.y = lift.y;
    const slide = lift.open * (LIFT.doorWidth / 2 - 0.04);
    for (const { door, side } of carDoors) door.position.z = LIFT.doorZ + side * (LIFT.doorWidth / 4 + slide);
    landingDoors.forEach((pair, k) => {
      const here = Math.abs(lift.y - floorY(k)) < 0.04 ? lift.open : 0;
      pair[0].position.z = LIFT.doorZ - (LIFT.doorWidth / 4 + here * (LIFT.doorWidth / 2 - 0.04));
      pair[1].position.z = LIFT.doorZ + (LIFT.doorWidth / 4 + here * (LIFT.doorWidth / 2 - 0.04));
    });
    const quantised = Math.round(lift.floatingFloor * 8);
    indicators.forEach((ind) => {
      if (ind.last !== quantised) {
        ind.last = quantised;
        ind.face.draw(lift.floatingFloor);
      }
    });
  }
  return { floorGroup: (k) => floorGroups[k], cabin, lift, update };
}
