// Sends EON to the stations in the room, one task at a time: plans a route
// around the furniture, walks it, turns to face the screen (a little towards
// the viewer so its face stays visible), and reports when it has arrived.

import { BED_TOP, STATIONS } from "./layout.js";

const wrapAngle = (a) => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

const BED_POSE = { x: BED_TOP.x, y: BED_TOP.y, z: BED_TOP.z, heading: -Math.PI / 2 };

export class Director {
  /**
   * @param {import("./eon.js").Eon} eon The character.
   * @param {import("./walker.js").Walker} walker Where EON is and how it walks.
   */
  constructor(eon, walker) {
    this.eon = eon;
    this.walker = walker;
    this.pending = null;
    this.station = "home";
    this.standing = false;
    walker.place(...STATIONS.home.at);
  }

  /**
   * Walks EON to a station.
   *
   * @param {string} name A key of ``STATIONS``.
   * @returns {Promise<void>} Resolves once EON is there and facing the right way.
   */
  goTo(name) {
    if (!STATIONS[name]) return Promise.resolve();
    if (this.pending) this.pending.resolve();
    return new Promise((resolve) => {
      this.pending = { name, resolve, planned: false };
      if (this.eon.lieTarget) {
        this.eon.lieOn(null);
        this.standing = true;
      }
    });
  }

  /** Walks to the bed and lies down. Resolves when EON is lying there. */
  async sleep() {
    await this.goTo("bed");
    this.eon.lieOn(BED_POSE);
    this.eon.setMood("asleep");
  }

  /** Whether EON is lying on the bed. */
  get asleep() {
    return this.eon.lieTarget === 1;
  }

  /**
   * Advances the walk by one frame.
   *
   * @param {number} dt Seconds since the last frame.
   * @param {{x: number, z: number}} camera Where the camera is, so EON can face a little towards it.
   */
  update(dt, camera) {
    if (this.standing && this.eon.lie < 0.15) this.standing = false;
    const job = this.pending;
    if (job && !job.planned && !this.standing) {
      this.walker.goTo(...STATIONS[job.name].at);
      job.planned = true;
    }
    this.walker.step(dt);
    if (job && job.planned && this.walker.arrived) {
      const station = STATIONS[job.name];
      const [ax, az] = station.at;
      const look = Math.atan2(station.look[0] - ax, station.look[1] - az);
      const toCamera = Math.atan2(camera.x - ax, camera.z - az);
      const heading = look + wrapAngle(toCamera - look) * 0.4;
      if (this.walker.turnTo(heading, dt)) {
        this.station = job.name;
        this.pending = null;
        job.resolve();
      }
    }
  }
}
