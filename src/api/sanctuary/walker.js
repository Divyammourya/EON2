// Finds a way across the room that avoids the furniture, and walks along it.
// The floor is cut into small squares; squares touching furniture are
// blocked, A* searches the rest, and the path is then pulled straight.

import { MinHeap } from "./heap.js";

const wrapAngle = (a) => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

export class Walker {
  /**
   * @param {object} options ``bounds`` {x0,x1,z0,z1}, ``obstacles`` [[x0,x1,z0,z1]...],
   *   ``cell`` size in metres and ``radius`` of the walker.
   */
  constructor({ bounds, obstacles, cell = 0.2, radius = 0.34 }) {
    this.bounds = bounds;
    this.cell = cell;
    this.nx = Math.ceil((bounds.x1 - bounds.x0) / cell);
    this.nz = Math.ceil((bounds.z1 - bounds.z0) / cell);
    this.blocked = new Uint8Array(this.nx * this.nz);
    for (let iz = 0; iz < this.nz; iz++) {
      for (let ix = 0; ix < this.nx; ix++) {
        const [x, z] = this.#centre(ix, iz);
        if (obstacles.some(([x0, x1, z0, z1]) => x > x0 - radius && x < x1 + radius && z > z0 - radius && z < z1 + radius)) {
          this.blocked[ix + iz * this.nx] = 1;
        }
      }
    }
    this.x = 0;
    this.z = 0;
    this.heading = 0;
    this.path = [];
    this.moving = false;
    this.phase = 0;
  }

  #centre(ix, iz) {
    return [this.bounds.x0 + (ix + 0.5) * this.cell, this.bounds.z0 + (iz + 0.5) * this.cell];
  }

  #cellOf(x, z) {
    const ix = Math.min(this.nx - 1, Math.max(0, Math.floor((x - this.bounds.x0) / this.cell)));
    const iz = Math.min(this.nz - 1, Math.max(0, Math.floor((z - this.bounds.z0) / this.cell)));
    return [ix, iz];
  }

  #free(ix, iz) {
    return ix >= 0 && iz >= 0 && ix < this.nx && iz < this.nz && !this.blocked[ix + iz * this.nx];
  }

  /** The closest unblocked square to a point, for goals that sit near furniture. */
  #nearestFree(x, z) {
    const [ix, iz] = this.#cellOf(x, z);
    if (this.#free(ix, iz)) return [ix, iz];
    for (let ring = 1; ring < Math.max(this.nx, this.nz); ring++) {
      let best = null;
      let bestDistance = Infinity;
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring || !this.#free(ix + dx, iz + dz)) continue;
          const distance = dx * dx + dz * dz;
          if (distance < bestDistance) {
            best = [ix + dx, iz + dz];
            bestDistance = distance;
          }
        }
      }
      if (best) return best;
    }
    return [ix, iz];
  }

  #lineClear(a, b) {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (this.cell * 0.5));
    for (let i = 0; i <= steps; i++) {
      const t = steps ? i / steps : 0;
      const [ix, iz] = this.#cellOf(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
      if (!this.#free(ix, iz)) return false;
    }
    return true;
  }

  /**
   * Plans a route that avoids the furniture.
   *
   * @param {number} fromX Start x.
   * @param {number} fromZ Start z.
   * @param {number} toX Goal x.
   * @param {number} toZ Goal z.
   * @returns {number[][]} Waypoints as [x, z], ending at the goal square.
   */
  plan(fromX, fromZ, toX, toZ) {
    const start = this.#nearestFree(fromX, fromZ);
    const goal = this.#nearestFree(toX, toZ);
    const index = ([ix, iz]) => ix + iz * this.nx;
    const cost = new Map([[index(start), 0]]);
    const parent = new Map();
    const open = new MinHeap();
    const heuristic = ([ix, iz]) => Math.hypot(ix - goal[0], iz - goal[1]);
    open.push(start, heuristic(start));
    const closed = new Set();
    while (open.size) {
      const current = open.pop();
      const key = index(current);
      if (closed.has(key)) continue;
      closed.add(key);
      if (current[0] === goal[0] && current[1] === goal[1]) break;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const next = [current[0] + dx, current[1] + dz];
          if (!this.#free(next[0], next[1])) continue;
          if (dx && dz && (!this.#free(current[0] + dx, current[1]) || !this.#free(current[0], current[1] + dz))) continue;
          const nextKey = index(next);
          const total = cost.get(key) + Math.hypot(dx, dz);
          if (total < (cost.get(nextKey) ?? Infinity)) {
            cost.set(nextKey, total);
            parent.set(nextKey, current);
            open.push(next, total + heuristic(next));
          }
        }
      }
    }
    // If the requested station is unreachable, stop at the closest cell
    // that A* actually reached. Reconstructing from an unreachable goal
    // would otherwise create a straight-line path through blocked furniture.
    let destination = goal;
    if (!closed.has(index(goal))) {
      let best = start;
      let bestDistance = heuristic(start);
      for (const key of closed) {
        const cell = [key % this.nx, Math.floor(key / this.nx)];
        const distance = heuristic(cell);
        if (distance < bestDistance) {
          best = cell;
          bestDistance = distance;
        }
      }
      destination = best;
    }

    const cells = [];
    for (let at = destination; at; at = parent.get(index(at))) {
      cells.unshift(at);
      if (at[0] === start[0] && at[1] === start[1]) break;
    }
    let points = cells.map(([ix, iz]) => this.#centre(ix, iz));
    points.unshift([fromX, fromZ]);
    if (destination[0] === goal[0] && destination[1] === goal[1]) {
      points.push([toX, toZ]);
    }
    // pull the path straight wherever the way is clear
    const straight = [points[0]];
    let anchor = 0;
    while (anchor < points.length - 1) {
      let reach = points.length - 1;
      while (reach > anchor + 1 && !this.#lineClear(points[anchor], points[reach])) reach--;
      straight.push(points[reach]);
      anchor = reach;
    }
    return straight.slice(1);
  }

  /** Starts walking to a point. Returns the number of waypoints planned. */
  goTo(x, z) {
    this.path = this.plan(this.x, this.z, x, z);
    return this.path.length;
  }

  /** Puts the walker down without walking (used after lying down). */
  place(x, z) {
    this.x = x;
    this.z = z;
    this.path = [];
  }

  get arrived() {
    return this.path.length === 0;
  }

  /**
   * Moves along the path.
   *
   * @param {number} dt Seconds since the last frame.
   * @returns {boolean} Whether the walker is moving.
   */
  step(dt) {
    this.moving = false;
    if (this.path.length) {
      const [tx, tz] = this.path[0];
      const dx = tx - this.x, dz = tz - this.z, distance = Math.hypot(dx, dz);
      if (distance < 0.06) {
        this.path.shift();
      } else {
        const want = Math.atan2(dx, dz);
        const diff = wrapAngle(want - this.heading);
        this.heading += Math.sign(diff) * Math.min(Math.abs(diff), 6 * dt);
        if (Math.abs(diff) < 0.5) {
          const speed = Math.min(2.0, distance * 4 + 0.4) * dt;
          this.x += Math.sin(this.heading) * speed;
          this.z += Math.cos(this.heading) * speed;
          this.moving = true;
        }
      }
    }
    this.phase += this.moving ? dt * 7.5 : 0;
    return this.moving;
  }

  /** Turns on the spot towards a heading. Returns true once it faces that way. */
  turnTo(heading, dt) {
    const diff = wrapAngle(heading - this.heading);
    this.heading += Math.sign(diff) * Math.min(Math.abs(diff), 5 * dt);
    return Math.abs(diff) < 0.06;
  }
}
