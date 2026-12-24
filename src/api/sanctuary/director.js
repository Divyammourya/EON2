// Sends EON to the stations in the house, one task at a time. A task is a
// list of small steps: walk across a floor (round the furniture), climb a
// flight of stairs, call and ride the lift, walk out through the front door,
// and finally turn to face the screen. EON stands up first if it was lying
// down or sitting.

import {
  BED_TOP, FLOOR_H, LIFT, OUTSIDE_SPOTS, SEATS, STAIRS, STATIONS, floorY, stationFloor,
} from "./layout.js";

const wrapAngle = (a) => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

const BED_POSE = { x: BED_TOP.x, y: BED_TOP.y, z: BED_TOP.z, heading: BED_TOP.heading };
const CLIMB_SECONDS = 5.2;

export class Director {
  /**
   * @param {import("./eon.js").Eon} eon The character.
   * @param {import("./walker.js").Walker} walker Where EON is and how it walks.
   * @param {{request: Function, ready: Function, y: number}} lift The lift car.
   */
  constructor(eon, walker, lift) {
    this.eon = eon;
    this.walker = walker;
    this.lift = lift;
    this.pending = null;
    this.station = "home";
    this.standing = false;
    this.outside = false;
    this.sleeping = false;
    this.floor = 0;
    this.level = 0;
    walker.place(...STATIONS.home.at);
  }

  /**
   * Walks EON to a station, on whichever floor it is.
   *
   * @param {string} name A key of ``STATIONS``.
   * @returns {Promise<void>} Resolves once EON is there and facing the right way.
   */
  goTo(name) {
    if (!STATIONS[name]) return Promise.resolve();
    const steps = [...this.#fromOutside(), ...this.#route(stationFloor(name)),
      { t: "walk", at: STATIONS[name].at }, { t: "face", name }];
    return this.#start(name, steps);
  }

  #start(name, steps) {
    if (this.pending) this.pending.resolve();
    return new Promise((resolve) => {
      this.pending = { name, resolve, steps, i: 0, started: false };
      this.#standUp();
    });
  }

  #standUp() {
    this.sleeping = false;
    if (this.eon.lieTarget) {
      this.eon.lieOn(null);
      this.standing = true;
    }
    if (this.eon.sitTarget) {
      this.eon.sitOn(null);
      this.standing = true;
    }
  }

  #fromOutside() {
    if (!this.outside) return [];
    return [{ t: "path", pts: [...OUTSIDE_SPOTS].reverse().slice(1).concat([[-6.3, 3.9]]) }, { t: "mark", outside: false }];
  }

  /** The steps that take EON from its floor to ``target``. */
  #route(target) {
    const from = this.floor;
    if (from === target) return [];
    if (Math.abs(from - target) === 1) {
      const index = Math.min(from, target);
      const flight = STAIRS.flights[index];
      return from < target
        ? [{ t: "walk", at: flight.entry }, { t: "climb", index, dir: 1 }]
        : [{ t: "walk", at: flight.exit }, { t: "climb", index, dir: -1 }];
    }
    const [fx, fz] = LIFT.front, [ix, iz] = LIFT.inside;
    return [
      { t: "walk", at: LIFT.front },
      { t: "callLift", floor: from },
      { t: "path", pts: [[ix - 0.6, iz], [ix, iz]] },
      { t: "ride", floor: target },
      { t: "path", pts: [[ix - 0.6, iz], [fx, fz]] },
    ];
  }

  /** Walks to the bed and lies down to sleep. Resolves when EON is lying there. */
  async sleep() {
    await this.goTo("bed");
    this.eon.lieOn(BED_POSE);
    this.sleeping = true;
  }

  /** Walks to the bed and lies down to read rather than sleep. */
  async recline() {
    await this.goTo("bed");
    this.eon.lieOn(BED_POSE);
  }

  /** Whether EON is asleep on the bed. */
  get asleep() {
    return this.sleeping && this.eon.lieTarget === 1;
  }

  /** Sits down where EON is standing, on one of ``SEATS``. */
  sit(seat) {
    this.eon.sitOn(SEATS[seat]);
  }

  /** Walks out through the front door and down the path to the gate. */
  async leave() {
    await this.goTo("door");
    await this.#start(null, [{ t: "path", pts: OUTSIDE_SPOTS }, { t: "mark", outside: true }]);
  }

  /**
   * Advances the task by one frame.
   *
   * @param {number} dt Seconds since the last frame.
   * @param {{x: number, z: number}} camera Where the camera is, so EON can face a little towards it.
   */
  update(dt, camera) {
    this.eon.level = this.level;
    if (this.standing && this.eon.lie < 0.15 && this.eon.sit < 0.15) this.standing = false;
    const job = this.pending;
    if (!job || this.standing) {
      this.walker.step(dt);
      return;
    }
    job.started = true;
    const step = job.steps[job.i];
    if (!step) {
      this.#finish(job);
      return;
    }
    if (this.#run(step, job, dt, camera)) job.i += 1;
  }

  #finish(job) {
    if (job.name) this.station = job.name;
    this.pending = null;
    job.resolve();
  }

  /** Runs one frame of a step. Returns true when the step is done. */
  #run(step, job, dt, camera) {
    const { walker } = this;
    switch (step.t) {
      case "walk":
        if (!step.planned) {
          walker.goTo(...step.at);
          step.planned = true;
        }
        walker.step(dt);
        return walker.arrived;
      case "path":
        if (!step.planned) {
          walker.path = step.pts.map((p) => [...p]);
          step.planned = true;
        }
        walker.step(dt);
        return walker.arrived;
      case "mark":
        this.outside = step.outside;
        return true;
      case "face": {
        walker.step(dt);
        const station = STATIONS[step.name];
        const [ax, az] = station.at;
        const look = Math.atan2(station.look[0] - ax, station.look[1] - az);
        const toCamera = Math.atan2(camera.x - ax, camera.z - az);
        return walker.turnTo(look + wrapAngle(toCamera - look) * 0.4, dt);
      }
      case "climb":
        return this.#climb(step, dt);
      case "callLift":
        this.lift.request(step.floor);
        walker.step(dt);
        return this.lift.ready(step.floor);
      case "ride": {
        this.lift.request(step.floor);
        this.level = this.lift.y;
        if (!this.lift.ready(step.floor)) return false;
        this.floor = step.floor;
        this.level = floorY(step.floor);
        walker.useFloor(step.floor);
        return true;
      }
      default:
        return true;
    }
  }

  #climb(step, dt) {
    const flight = STAIRS.flights[step.index];
    const [from, to] = step.dir > 0 ? [flight.bottom, flight.top] : [flight.top, flight.bottom];
    step.p = Math.min(1, (step.p || 0) + dt / CLIMB_SECONDS);
    const { walker } = this;
    walker.x = from[0] + (to[0] - from[0]) * step.p;
    walker.z = from[1] + (to[1] - from[1]) * step.p;
    const want = Math.atan2(to[0] - from[0], to[1] - from[1]);
    walker.heading += wrapAngle(want - walker.heading) * Math.min(1, dt * 8);
    walker.moving = true;
    walker.phase += dt * 7;
    const base = floorY(step.dir > 0 ? flight.from : flight.to);
    this.level = base + (step.dir > 0 ? step.p : 1 - step.p) * FLOOR_H;
    if (step.p < 1) return false;
    const target = step.dir > 0 ? flight.to : flight.from;
    this.floor = target;
    this.level = floorY(target);
    walker.useFloor(target);
    const landing = step.dir > 0 ? flight.exit : flight.entry;
    walker.place(landing[0], landing[1]);
    walker.moving = false;
    return true;
  }
}
