// A bookshelf unit: walnut frame, shelves and a few hundred books drawn as
// one instanced mesh. Books can be taken from and returned to the shelf.

import * as THREE from "three";
import { add, box, lit } from "./builders.js";
import { seeded } from "./textures.js";

const PALETTE = [0x7a2e2e, 0x2e4a7a, 0x2e6a4f, 0x8a6a2f, 0x4a3a6e, 0x1f3a40, 0x9a5a2a, 0x303a4a, 0x6e2e5a, 0xb08a4a, 0x3a5a3a];

/**
 * Builds a shelf unit facing +z, with its back at z = -0.25.
 *
 * @param {object} options ``width``, ``shelves`` (count), ``spacing``, ``seed``, ``wood`` colour.
 * @returns {{group: THREE.Group, height: number, take: Function, giveBack: Function, topY: number}}
 */
export function shelfUnit({ width = 2.8, shelves = 5, spacing = 0.78, seed = 19, wood = 0x5a3a22, fill = 1 } = {}) {
  const group = new THREE.Group();
  const walnut = lit(wood, 0.5);
  const height = 0.05 + (shelves - 1) * spacing + spacing;
  add(group,
    box(0.06, height, 0.5, walnut, -width / 2, height / 2, 0),
    box(0.06, height, 0.5, walnut, width / 2, height / 2, 0),
    box(width + 0.06, 0.05, 0.5, walnut, 0, height, 0),
    box(width, height, 0.03, lit(0x2a1c10, 0.8), 0, height / 2, -0.24));
  const rand = seeded(seed);
  const specs = [];
  for (let s = 0; s < shelves; s++) {
    const y = 0.05 + s * spacing;
    group.add(box(width, 0.045, 0.5, walnut, 0, y, 0));
    if (s === shelves - 1 && fill === 1) {
      // the top shelf is half empty, for ornaments
      let x = -width / 2 + 0.1;
      while (x < 0.2) {
        const w = 0.045 + rand() * 0.07, h = 0.3 + rand() * 0.32;
        specs.push({ x: x + w / 2, y: y + h / 2 + 0.025, w, h, lean: false, color: PALETTE[Math.floor(rand() * PALETTE.length)] });
        x += w + 0.004;
      }
      continue;
    }
    let x = -width / 2 + 0.1;
    while (x < width / 2 - 0.1) {
      if (rand() > fill) { x += 0.2; continue; }
      const w = 0.045 + rand() * 0.07, h = 0.3 + rand() * 0.32, lean = rand() < 0.05;
      specs.push({ x: x + w / 2, y: y + h / 2 + 0.025, w, h, lean, color: PALETTE[Math.floor(rand() * PALETTE.length)] });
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
  group.add(books);

  const taken = new Map();
  const take = () => {
    const candidates = specs.map((b, i) => i).filter((i) => !specs[i].lean && !taken.has(i));
    const index = candidates[Math.floor(Math.random() * candidates.length)];
    const original = new THREE.Matrix4();
    books.getMatrixAt(index, original);
    taken.set(index, original);
    books.setMatrixAt(index, new THREE.Matrix4().makeScale(0, 0, 0));
    books.instanceMatrix.needsUpdate = true;
    return { index, color: specs[index].color };
  };
  const giveBack = (token) => {
    const original = taken.get(token.index);
    if (!original) return;
    books.setMatrixAt(token.index, original);
    books.instanceMatrix.needsUpdate = true;
    taken.delete(token.index);
  };
  return { group, height, take, giveBack, topY: 0.05 + (shelves - 1) * spacing };
}
