// Lights for the room: sun and moon through the window, a soft sky fill,
// and the lamps, which come on as the day darkens or the weather turns.

import * as THREE from "three";
import { CEILINGS, floorY } from "./layout.js";

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export class Lighting {
  /**
   * @param {THREE.Scene} scene The scene to light.
   * @param {object} shell ``downlights``, ``cove`` and ``drops`` from the house.
   * @param {object[]} lamps Lamps from the furniture: ``{floor, position, base, color, materials}``.
   */
  constructor(scene, shell, lamps) {
    this.shell = shell;
    this.lamps = lamps;
    this.hemisphere = new THREE.HemisphereLight(0x9fbcff, 0x3a2a20, 0.6);
    this.ambient = new THREE.AmbientLight(0x22314f, 0.35);
    this.sun = new THREE.DirectionalLight(0xfff0d0, 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(3072, 3072);
    Object.assign(this.sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 140 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.sun.target.position.set(0, 5, 0);
    this.moon = new THREE.DirectionalLight(0x8fa8ff, 0.3);
    this.moon.target.position.copy(this.sun.target.position);
    this.centre = new THREE.PointLight(0xffe8cc, 8, 12, 2);
    this.centre.position.set(0, 3.3, 0);
    this.pool = Array.from({ length: 4 }, () => new THREE.PointLight(0xffc27a, 0, 7, 2));
    this.floor = -1;
    scene.add(...this.pool, this.hemisphere, this.ambient, this.sun, this.sun.target, this.moon, this.moon.target, this.centre);
    this.scene = scene;
  }

  /** Moves the shared room lights to the floor being looked at. */
  setFloor(floor) {
    if (floor === this.floor) return;
    this.floor = floor;
    this.centre.position.y = floorY(floor) + CEILINGS[floor] - 0.4;
    const here = this.lamps.filter((lamp) => lamp.floor === floor).slice(0, this.pool.length);
    this.pool.forEach((light, i) => {
      light.userData.lamp = here[i] || null;
      if (here[i]) {
        light.position.copy(here[i].position);
        light.color.set(here[i].color);
      }
    });
  }

  /**
   * Sets every light for the current sky.
   *
   * @param {object} env What ``Outside.update`` returned.
   * @param {number} alarm 0 to 1: how strongly the room should flash for an alarm.
   * @param {number} t Seconds since the page started.
   * @param {{main: boolean, lamps: boolean}} switches The wall switches.
   */
  update(env, alarm, t, switches = { main: true, lamps: true }) {
    const { daylight, cloud, sunDirection, moonDirection, twilight, flash, wet } = env;
    const sunPower = daylight * (1 - cloud * 0.75);

    this.sun.position.copy(sunDirection).multiplyScalar(70).add(this.sun.target.position);
    this.sun.intensity = sunPower * 3.2;
    this.sun.color.set(0xfff0d0).lerp(new THREE.Color(0xff9a5a), clamp(twilight * 1.2));
    this.sun.castShadow = this.sun.intensity > 0.15;
    this.moon.position.copy(moonDirection).multiplyScalar(70).add(this.moon.target.position);
    this.moon.intensity = (1 - daylight) * 0.45 * (1 - cloud * 0.5);

    this.hemisphere.intensity = 0.18 + daylight * 0.75 * (1 - cloud * 0.35);
    this.hemisphere.color.copy(env.skyTop).lerp(new THREE.Color(0xffffff), 0.35);
    this.ambient.intensity = 0.3 + flash * 3;
    this.scene.environmentIntensity = 0.12 + daylight * 0.4 * (1 - cloud * 0.4);

    // lamps come on as the room darkens, and a little in grey weather
    const dark = clamp(1 - daylight * 0.9 + cloud * 0.25 + (wet ? 0.15 : 0));
    const pulse = alarm ? 0.6 + 0.4 * Math.sin(t * 9) : 0;
    const main = switches.main ? 1 : 0, lampsOn = switches.lamps ? 1 : 0;
    this.centre.intensity = (3 + dark * 9) * main + alarm * 6;
    this.centre.color.set(0xffe8cc).lerp(new THREE.Color(0xff5a5a), alarm * (0.5 + 0.5 * Math.sin(t * 9)));
    for (const light of this.pool) {
      const lamp = light.userData.lamp;
      light.intensity = lamp ? lamp.base * (0.15 + dark * 1.2) * lampsOn : 0;
    }
    for (const lamp of this.lamps) {
      for (const material of lamp.materials) material.emissiveIntensity = lampsOn ? 0.15 + dark * 1.5 : 0.03;
    }
    for (const disc of this.shell.downlights) disc.material.emissiveIntensity = main ? 0.3 + dark * 2.2 : 0.02;
    for (const strip of this.shell.cove) {
      strip.material.emissiveIntensity = (main ? 0.3 + dark * 1.2 : 0.02) + pulse * 1.5;
      strip.material.emissive.set(0xbfdcff).lerp(new THREE.Color(0xff4040), pulse);
    }
    this.shell.drops.material.opacity = wet ? 0.55 : 0;
  }
}
