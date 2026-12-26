// Everything beyond the window: a sky that follows the real hour, the sun
// and moon, stars, drifting clouds, fields and trees, and the real weather
// (rain, snow, fog, storms) from EON's weather feed.

import * as THREE from "three";
import { cloudTexture, glowTexture, horizonTexture, seeded } from "./textures.js";

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/**
 * Turns EON's weather reading into the few things a sky can show.
 *
 * @param {object|null} weather The ``weather`` block of ``/state``.
 * @returns {{cloud: number, rain: number, snow: number, fog: number, storm: number}} Each 0 to 1.
 */
export function skyKind(weather) {
  const none = { cloud: 0.15, rain: 0, snow: 0, fog: 0, storm: 0 };
  if (!weather) return none;
  const text = String(weather.description || "").toLowerCase();
  const code = Number.isFinite(weather.code) ? weather.code : null;
  const wet = Boolean(weather.wet) || /rain|drizzle|shower|storm/.test(text);
  if (code === 0) return { ...none, cloud: 0 };
  if (code === 1) return { ...none, cloud: 0.2 };
  if (code === 2) return { ...none, cloud: 0.55 };
  if (code === 3) return { ...none, cloud: 0.9 };
  if (code === 45 || code === 48 || /fog|mist|haze|smoke|dust/.test(text)) return { ...none, cloud: 0.8, fog: 1 };
  if (code !== null && code >= 71 && code <= 77) return { ...none, cloud: 0.9, snow: 1 };
  if (code !== null && code >= 85 && code <= 86) return { ...none, cloud: 0.9, snow: 1 };
  if (code !== null && code >= 95) return { ...none, cloud: 1, rain: 1, storm: 1 };
  if (wet) return { ...none, cloud: 0.95, rain: code !== null && code <= 55 ? 0.5 : 1 };
  if (/overcast/.test(text)) return { ...none, cloud: 0.9 };
  if (/partly/.test(text)) return { ...none, cloud: 0.55 };
  if (/cloud/.test(text)) return { ...none, cloud: 0.8 };
  if (/clear|sun/.test(text)) return { ...none, cloud: 0.05 };
  return none;
}

const SKY = {
  nightTop: new THREE.Color("#050a22"), nightHorizon: new THREE.Color("#141f44"),
  dawnTop: new THREE.Color("#3a4f8f"), dawnHorizon: new THREE.Color("#f2915f"),
  dayTop: new THREE.Color("#3b82c4"), dayHorizon: new THREE.Color("#bfe2f6"),
  overcastDay: new THREE.Color("#a7b1bd"), overcastNight: new THREE.Color("#1c2233"),
};

export class Outside {
  /**
   * @param {THREE.Scene} scene The scene to add the world to.
   */
  constructor(scene, { landscape = true } = {}) {
    this.scene = scene;
    this.landscape = landscape;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.random = seeded(77);
    this.flash = 0;
    this.nextFlash = 4;
    this.snapshot = null;

    this.#buildSky();
    if (landscape) this.#buildGround();
    else this.#stubGround();
    this.#buildClouds();
    this.#buildPrecipitation();
    this.fogScale = landscape ? 1 : 3;
    if (!landscape) this.group.scale.setScalar(3);
    scene.fog = new THREE.Fog(0x141f44, 45 * this.fogScale, 150 * this.fogScale);
  }

  /** The grounds are drawn by ``buildSite``; keep the colours the weather code tints. */
  #stubGround() {
    this.groundMaterial = new THREE.MeshBasicMaterial();
    this.horizonMaterial = new THREE.MeshBasicMaterial();
    this.leafMaterial = new THREE.MeshBasicMaterial();
  }

  #buildSky() {
    this.skyUniforms = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() } };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(140, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyUniforms,
        vertexShader: "varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
        fragmentShader: "uniform vec3 top; uniform vec3 horizon; varying float h; void main(){ float k = pow(clamp(h,0.,1.),0.55); gl_FragColor = vec4(mix(horizon, top, k), 1.); }",
      }));
    dome.renderOrder = -10;
    this.group.add(dome);

    const glowMap = glowTexture();
    const sprite = (color, scale) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowMap, color, transparent: true, depthWrite: false, fog: false, toneMapped: false,
      }));
      s.scale.setScalar(scale);
      this.group.add(s);
      return s;
    };
    this.sun = sprite(0xfff1b8, 34);
    this.sunHalo = sprite(0xffd28a, 90);
    this.moon = sprite(0xe4ecff, 15);
    this.moonHalo = sprite(0x9fb4ff, 40);

    const starPositions = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      const a = this.random() * Math.PI * 2, e = Math.acos(this.random() * 0.95);
      starPositions.set([Math.sin(e) * Math.cos(a) * 130, Math.cos(e) * 130, -Math.abs(Math.sin(e) * Math.sin(a)) * 130], i * 3);
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    this.stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({
      color: 0xffffff, size: 0.9, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false,
    }));
    this.group.add(this.stars);
  }

  #buildGround() {
    this.groundMaterial = new THREE.MeshStandardMaterial({ color: 0x50703c, roughness: 1 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(160, 48), this.groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.42;
    ground.receiveShadow = true;
    this.group.add(ground);

    this.horizonMaterial = new THREE.MeshBasicMaterial({ map: horizonTexture(), transparent: true, depthWrite: false });
    const band = new THREE.Mesh(new THREE.PlaneGeometry(320, 34), this.horizonMaterial);
    band.position.set(0, 12, -95);
    this.group.add(band);

    const trunk = new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 1 });
    this.leafMaterial = new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.9, flatShading: true });
    for (let i = 0; i < 26; i++) {
      const tree = new THREE.Group();
      const height = 2.5 + this.random() * 3;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, height, 7), trunk);
      stem.position.y = height / 2;
      tree.add(stem);
      for (let c = 0; c < 3; c++) {
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2 + this.random() * 0.8, 1), this.leafMaterial);
        crown.position.set((this.random() - 0.5) * 1.2, height + c * 0.5, (this.random() - 0.5) * 1.2);
        crown.castShadow = true;
        tree.add(crown);
      }
      tree.position.set(-45 + this.random() * 90, -0.4, -9 - this.random() * 45);
      tree.castShadow = true;
      this.group.add(tree);
    }
  }

  #buildClouds() {
    const map = cloudTexture();
    this.clouds = [];
    for (let i = 0; i < 16; i++) {
      const material = new THREE.SpriteMaterial({
        map, transparent: true, depthWrite: false, fog: false, opacity: 0, color: 0xffffff,
      });
      const cloud = new THREE.Sprite(material);
      const scale = 28 + this.random() * 30;
      cloud.scale.set(scale * 2, scale, 1);
      cloud.position.set(-110 + this.random() * 220, 22 + this.random() * 30, -55 - this.random() * 55);
      cloud.userData.speed = 0.4 + this.random() * 0.8;
      this.group.add(cloud);
      this.clouds.push(cloud);
    }
  }

  #buildPrecipitation() {
    const rainCount = 1100;
    const positions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const x = -45 + this.random() * 90, y = this.random() * 24, z = -5.6 - this.random() * 55;
      positions.set([x, y, z, x - 0.12, y - 0.8, z], i * 6);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.rain = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0xc4def2, transparent: true, opacity: 0.5, fog: false }));
    this.rain.visible = false;
    this.rainCount = rainCount;
    this.group.add(this.rain);

    const snowCount = 900;
    const flakes = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      flakes.set([-40 + this.random() * 80, this.random() * 20, -5.6 - this.random() * 40], i * 3);
    }
    const snowGeometry = new THREE.BufferGeometry();
    snowGeometry.setAttribute("position", new THREE.BufferAttribute(flakes, 3));
    this.snow = new THREE.Points(snowGeometry, new THREE.PointsMaterial({ color: 0xffffff, size: 0.14, transparent: true, opacity: 0.85, fog: false }));
    this.snow.visible = false;
    this.snowCount = snowCount;
    this.group.add(this.snow);
  }

  /**
   * Moves the sky to the given hour and weather.
   *
   * @param {number} dt Seconds since the last frame.
   * @param {number} hour Local hour as a fraction, 0 to 24.
   * @param {object|null} weather The ``weather`` block of ``/state``.
   * @returns {object} What the lighting needs: ``daylight``, ``cloud``, ``wet``, ``sunDirection``,
   *   ``flash``, ``skyTop`` and ``horizon``.
   */
  update(dt, hour, weather) {
    const kind = skyKind(weather);
    const sunAngle = ((hour - 6) / 12) * Math.PI;
    const elevation = Math.sin(sunAngle);
    const daylight = clamp((elevation + 0.12) / 0.4);
    const twilight = clamp(1 - Math.abs(elevation) / 0.28) * (1 - kind.cloud * 0.6);
    const night = 1 - daylight;

    const sunVector = new THREE.Vector3(Math.cos(sunAngle) * 1.1, elevation * 0.9 + 0.08, -0.62).normalize();
    const moonAngle = sunAngle + Math.PI;
    const moonVector = new THREE.Vector3(Math.cos(moonAngle) * 1.1, Math.sin(moonAngle) * 0.9 + 0.08, -0.62).normalize();
    this.sun.position.copy(sunVector).multiplyScalar(120);
    this.sunHalo.position.copy(this.sun.position);
    this.moon.position.copy(moonVector).multiplyScalar(120);
    this.moonHalo.position.copy(this.moon.position);
    const haze = 1 - kind.cloud * 0.85;
    this.sun.material.opacity = clamp(elevation * 4 + 0.4) * haze;
    this.sunHalo.material.opacity = clamp(elevation * 3 + 0.3) * haze * 0.55;
    this.sunHalo.material.color.set(twilight > 0.3 ? 0xff9a5a : 0xffd28a);
    this.moon.material.opacity = clamp(-elevation * 4 + 0.3) * haze;
    this.moonHalo.material.opacity = clamp(-elevation * 3) * haze * 0.4;
    this.stars.material.opacity = clamp(night * 1.3 - 0.2) * (1 - kind.cloud);

    const top = SKY.nightTop.clone().lerp(SKY.dayTop, daylight).lerp(SKY.dawnTop, twilight * 0.6);
    const horizon = SKY.nightHorizon.clone().lerp(SKY.dayHorizon, daylight).lerp(SKY.dawnHorizon, twilight * 0.85);
    const grey = SKY.overcastNight.clone().lerp(SKY.overcastDay, daylight);
    top.lerp(grey, kind.cloud * 0.75);
    horizon.lerp(grey, kind.cloud * 0.6);

    this.#lightning(dt, kind);
    if (this.flash > 0.01) {
      top.lerp(new THREE.Color(0xdfe6ff), this.flash * 0.6);
      horizon.lerp(new THREE.Color(0xffffff), this.flash * 0.7);
    }
    this.skyUniforms.top.value.copy(top);
    this.skyUniforms.horizon.value.copy(horizon);
    this.scene.fog.color.copy(horizon);
    this.scene.fog.near = (kind.fog ? 6 : 45) * this.fogScale;
    this.scene.fog.far = (kind.fog ? 55 : 150) * this.fogScale;

    const light = 0.1 + daylight * 0.9 * (1 - kind.cloud * 0.45);
    this.groundMaterial.color.set(kind.snow ? 0xdfe6ee : 0x50703c);
    this.horizonMaterial.color.setScalar(light * (kind.fog ? 0.6 : 0.85));
    this.leafMaterial.color.set(0x2f6b3a).multiplyScalar(0.5 + daylight * 0.5);
    for (const cloud of this.clouds) {
      cloud.position.x += dt * cloud.userData.speed * (1 + kind.rain);
      if (cloud.position.x > 130) cloud.position.x = -130;
      cloud.material.opacity = clamp(kind.cloud * 1.1 - 0.1) * 0.85;
      cloud.material.color.setScalar(0.25 + 0.75 * clamp(daylight + 0.15) * (1 - kind.rain * 0.35));
    }

    this.#precipitation(dt, kind);

    this.snapshot = {
      daylight, night, cloud: kind.cloud, wet: kind.rain > 0, snowing: kind.snow > 0,
      sunDirection: sunVector, moonDirection: moonVector, elevation,
      flash: this.flash, skyTop: top, horizon, twilight,
    };
    return this.snapshot;
  }

  #lightning(dt, kind) {
    if (!kind.storm) {
      this.flash = 0;
      return;
    }
    this.nextFlash -= dt;
    if (this.nextFlash <= 0) {
      this.flash = 1;
      this.nextFlash = 3 + Math.random() * 8;
    }
    this.flash *= Math.pow(0.002, dt);
  }

  #precipitation(dt, kind) {
    this.rain.visible = kind.rain > 0;
    this.snow.visible = kind.snow > 0;
    if (this.rain.visible) {
      this.rain.material.opacity = 0.25 + kind.rain * 0.3;
      const a = this.rain.geometry.attributes.position;
      const fall = dt * (16 + kind.rain * 8);
      for (let i = 0; i < this.rainCount; i++) {
        let y = a.getY(i * 2) - fall;
        if (y < -0.4) y += 24;
        a.setY(i * 2, y);
        a.setY(i * 2 + 1, y - 0.8);
      }
      a.needsUpdate = true;
    }
    if (this.snow.visible) {
      const a = this.snow.geometry.attributes.position;
      for (let i = 0; i < this.snowCount; i++) {
        let y = a.getY(i) - dt * 1.4;
        if (y < -0.4) y += 20;
        a.setY(i, y);
        a.setX(i, a.getX(i) + Math.sin(performance.now() * 0.001 + i) * dt * 0.3);
      }
      a.needsUpdate = true;
    }
  }
}
