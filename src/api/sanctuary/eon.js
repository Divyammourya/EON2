// EON in the room: the cyan hologram robot from the character sheet, with
// little feet for walking, and moods the room can set: thinking, speaking,
// typing, alarmed, happy and asleep (lying on the bed, with floating Zs).

import * as THREE from "three";
import { glow, CYAN } from "./builders.js";
import { makeCanvas, toTexture } from "./textures.js";

const PI = Math.PI;

function roundedShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -PI / 2, 0);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, PI / 2);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, PI / 2, PI);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, PI, PI * 1.5);
  return s;
}

const slab = (w, h, r, d) => {
  const geometry = new THREE.ExtrudeGeometry(roundedShape(w, h, r), {
    depth: d, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 12,
  });
  geometry.translate(0, 0, -d / 2);
  return geometry;
};

function zzzTexture() {
  const canvas = makeCanvas(64, 64);
  const g = canvas.getContext("2d");
  g.fillStyle = "#bfefff";
  g.font = "700 52px system-ui";
  g.textAlign = "center";
  g.fillText("Z", 32, 50);
  return toTexture(canvas);
}

const MOODS = {
  neutral: { eyeY: 1, eyeX: 1, lift: 0 },
  happy: { eyeY: 0.7, eyeX: 1.15, lift: 0 },
  surprised: { eyeY: 1.3, eyeX: 1.2, lift: 0.04 },
  sad: { eyeY: 0.8, eyeX: 0.95, lift: -0.06 },
  sleepy: { eyeY: 0.35, eyeX: 1, lift: -0.03 },
  love: { eyeY: 0.75, eyeX: 1.2, lift: 0 },
};

export class Eon {
  constructor() {
    this.rig = new THREE.Group();
    this.body = new THREE.Group();
    this.rig.add(this.body);
    this.body.scale.setScalar(0.55);
    this.body.position.y = 1.02;
    this.mood = "idle";
    this.expression = "neutral";
    this.expressionUntil = 0;
    this.lie = 0;
    this.lieTarget = 0;
    this.bedPose = null;
    this.sit = 0;
    this.level = 0;
    this.sitTarget = 0;
    this.seatPose = null;
    this.hop = 0;
    this.alert = 0;

    this.material = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, c: { value: new THREE.Color(CYAN) } },
      vertexShader: "varying vec3 n; varying vec3 w; void main(){ n = normalize(normalMatrix*normal); vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }",
      fragmentShader: "uniform float t; uniform vec3 c; varying vec3 n; varying vec3 w; void main(){ float f = pow(1.-abs(n.z),2.); float s = .65+.35*sin(w.y*60.-t*4.); float k = .95+.05*sin(t*23.); gl_FragColor = vec4(c*(.4+f*1.5)*s*k,(.3+f*.6)*s); }",
    });

    const part = (geometry, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(geometry, this.material);
      mesh.position.set(x, y, z);
      this.body.add(mesh);
      return mesh;
    };
    part(slab(1.5, 1.1, 0.22, 0.4));
    part(slab(1.05, 0.78, 0.2, 0.28), 0, -1.25, 0);
    const face = new THREE.Mesh(new THREE.ShapeGeometry(roundedShape(1.2, 0.8, 0.16)), glow(0x1de9b6, 0.16));
    face.position.z = 0.3;
    this.body.add(face);

    this.eyes = [];
    this.brows = [];
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(side * 0.3, 0, 0.31);
      this.body.add(eye);
      const white = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), glow(CYAN, 1));
      white.scale.set(0.85, 1.15, 1);
      eye.add(white);
      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.075, 16), new THREE.MeshBasicMaterial({ color: 0x06222b }));
      pupil.position.set(0, -0.02, 0.01);
      eye.add(pupil);
      const shine = new THREE.Mesh(new THREE.CircleGeometry(0.025, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      shine.position.set(0.025, 0.02, 0.02);
      eye.add(shine);
      this.eyes.push(eye);
      const brow = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.013, 6, 20, PI * 0.75), glow(CYAN, 0.9));
      brow.position.set(side * 0.3, 0.3, 0.31);
      brow.rotation.z = PI * 0.125;
      this.body.add(brow);
      this.brows.push(brow);
    }

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), glow(CYAN, 0.9));
    antenna.position.y = 0.8;
    this.body.add(antenna);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), glow(0xbfefff));
    this.ball.position.y = 1.07;
    this.body.add(this.ball);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), glow(CYAN));
    dot.position.set(0, -1.25, 0.22);
    this.body.add(dot);

    this.feet = [];
    for (const side of [-1, 1]) {
      const foot = part(new THREE.SphereGeometry(0.2, 14, 10), side * 0.28, -1.78, 0);
      foot.scale.set(1, 0.4, 1.5);
      this.feet.push(foot);
    }

    this.light = new THREE.PointLight(CYAN, 4, 5, 2);
    this.light.position.y = 1.4;
    this.rig.add(this.light);
    const halo = new THREE.Mesh(new THREE.CircleGeometry(0.6, 32), glow(CYAN, 0.28));
    halo.rotation.x = -PI / 2;
    halo.position.y = 0.015;
    this.halo = halo;
    this.rig.add(halo);

    // a book to carry and read
    this.bookClosed = new THREE.Group();
    this.bookOpen = new THREE.Group();
    this.bookMaterial = new THREE.MeshStandardMaterial({ color: 0x7a2e2e, roughness: 0.7 });
    const pageMaterial = new THREE.MeshStandardMaterial({ color: 0xf3ecd8, roughness: 0.9 });
    this.bookClosed.add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.1), this.bookMaterial));
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 0.09), pageMaterial);
    pages.position.x = 0.01;
    this.bookClosed.add(pages);
    for (const side of [-1, 1]) {
      const half = new THREE.Group();
      half.position.x = side * 0.0;
      half.rotation.y = -side * 0.55;
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.03), this.bookMaterial);
      cover.position.set(side * 0.17, 0, 0.03);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.45, 0.025), pageMaterial);
      leaf.position.set(side * 0.17, 0, 0.0);
      half.add(cover, leaf);
      this.bookOpen.add(half);
    }
    this.bookClosed.visible = this.bookOpen.visible = false;
    this.body.add(this.bookClosed, this.bookOpen);

    // thinking dots and sleeping Zs
    this.dots = [];
    for (let i = 0; i < 3; i++) {
      const dotMesh = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), glow(0xbfefff));
      dotMesh.visible = false;
      this.rig.add(dotMesh);
      this.dots.push(dotMesh);
    }
    const zzz = zzzTexture();
    this.zs = [];
    for (let i = 0; i < 3; i++) {
      const z = new THREE.Sprite(new THREE.SpriteMaterial({ map: zzz, transparent: true, depthWrite: false, opacity: 0 }));
      z.scale.setScalar(0.3);
      this.rig.add(z);
      this.zs.push(z);
    }
  }

  /** Sets what EON is doing: idle, thinking, speaking, typing, alert or asleep. */
  setMood(mood) {
    this.mood = mood;
  }

  /**
   * Shows a short expression, such as the ``reaction`` that ``/ask`` returns.
   *
   * @param {string} expression neutral, happy, surprised, sad, sleepy or love.
   * @param {number} seconds How long to hold it.
   */
  express(expression, seconds = 3) {
    if (!MOODS[expression]) return;
    this.expression = expression;
    this.expressionUntil = performance.now() + seconds * 1000;
  }

  /** A little jump, for good news. */
  jump() {
    this.hop = 1;
  }

  /** Lies down on the bed (pose = {x, y, z, heading}) or gets back up (null). */
  lieOn(pose) {
    this.lieTarget = pose ? 1 : 0;
    if (pose) this.bedPose = pose;
  }

  /** Sits on a seat (pose = {x, y, z, heading}) or stands up (null). */
  sitOn(pose) {
    this.sitTarget = pose ? 1 : 0;
    if (pose) this.seatPose = pose;
  }

  get sitting() {
    return this.sitTarget === 1;
  }

  /** Holds a book: ``carried`` closed at its side, or ``open`` in front for reading. */
  holdBook(color, mode) {
    this.bookMaterial.color.set(color);
    this.bookClosed.visible = mode === "carried";
    this.bookOpen.visible = mode === "open";
    this.bookClosed.position.set(0.95, -0.9, 0.45);
    this.bookClosed.rotation.set(0, 0.4, 0);
    this.bookOpen.position.set(0, -0.95, 0.72);
    this.bookOpen.rotation.set(-0.35, 0, 0);
  }

  putBookAway() {
    this.bookClosed.visible = this.bookOpen.visible = false;
  }

  get lying() {
    return this.lie > 0.5;
  }

  /**
   * Poses EON for this frame.
   *
   * @param {number} dt Seconds since the last frame.
   * @param {number} t Seconds since the page started.
   * @param {import("./walker.js").Walker} walker Where EON is and whether it is walking.
   */
  update(dt, t, walker) {
    this.material.uniforms.t.value = t;
    this.lie += (this.lieTarget - this.lie) * Math.min(1, dt * 2.6);
    if (Math.abs(this.lie - this.lieTarget) < 0.002) this.lie = this.lieTarget;
    const lie = this.lie;
    const moving = walker.moving && lie < 0.05;
    const s = Math.sin(walker.phase);

    // place the rig: on the floor, on a seat, or on the mattress
    const bed = this.bedPose, seat = this.seatPose;
    this.sit += (this.sitTarget - this.sit) * Math.min(1, dt * 3);
    if (Math.abs(this.sit - this.sitTarget) < 0.002) this.sit = this.sitTarget;
    const sit = this.sit;
    const mix = (from, to, k) => from + (to - from) * k;
    const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
    let px = walker.x, pz = walker.z, yaw = walker.heading;
    if (seat && sit > 0) {
      px = mix(px, seat.x, sit);
      pz = mix(pz, seat.z, sit);
      yaw = turn(yaw, seat.heading, sit);
    }
    if (bed && lie > 0) {
      px = mix(walker.x, bed.x, lie);
      pz = mix(walker.z, bed.z, lie);
      yaw = turn(walker.heading, bed.heading, lie);
    }
    const onPlatform = Math.hypot(walker.x, walker.z) < 1.3;
    this.rig.position.set(px, this.level + (onPlatform && this.level === 0 ? 0.1 : 0) * (1 - lie) * (1 - sit) + (bed ? bed.y * lie : 0), pz);
    this.rig.rotation.y = yaw;

    // feet and bob
    this.feet[0].position.z = s * 0.3 * moving + sit * 0.5;
    this.feet[1].position.z = -s * 0.3 * moving + sit * 0.5;
    this.feet[0].position.y = -1.78 + Math.max(0, Math.cos(walker.phase)) * 0.14 * moving + sit * 0.3;
    this.feet[1].position.y = -1.78 + Math.max(0, -Math.cos(walker.phase)) * 0.14 * moving + sit * 0.3;

    if (this.expressionUntil && performance.now() > this.expressionUntil) {
      this.expression = "neutral";
      this.expressionUntil = 0;
    }
    const pose = MOODS[this.mood === "asleep" ? "sleepy" : this.expression];
    this.hop = Math.max(0, this.hop - dt * 1.6);
    const hopHeight = Math.sin(this.hop * PI) * 0.35;
    const bob = moving ? Math.abs(Math.sin(walker.phase)) * 0.045 : Math.sin(t * 1.4) * 0.025;
    const typing = this.mood === "typing" ? Math.sin(t * 14) * 0.012 : 0;
    const standingY = 1.02 + bob + pose.lift + hopHeight + typing;
    const sittingY = (seat ? seat.y : 0.55) + 0.93 + typing;
    this.body.position.y = (standingY * (1 - sit) + sittingY * sit) * (1 - lie) + 0.22 * lie;
    this.body.rotation.x = (moving ? 0.07 : this.mood === "typing" ? 0.12 : 0) * (1 - lie) - (PI / 2) * lie;
    this.body.rotation.z = (moving ? s * 0.03 : 0) * (1 - lie);

    // eyes: blink, expression, thinking glance
    const asleep = this.mood === "asleep";
    const reading = this.mood === "reading";
    const blink = !asleep && t % 4.5 < 0.13 ? 0.12 : 1;
    const glance = this.mood === "thinking" ? 0.12 : reading ? -0.1 : 0;
    const alarm = this.mood === "alert" ? 1.25 : 1;
    this.eyes.forEach((eye) => {
      eye.scale.set(pose.eyeX * alarm, (asleep ? 0.08 : pose.eyeY * blink) * alarm, 1);
      eye.position.y = glance;
    });
    this.brows.forEach((brow) => {
      brow.position.y = 0.3 + (this.mood === "alert" ? 0.06 : 0) + glance * 0.5;
      brow.visible = !asleep;
    });

    // thinking dots, sleeping Zs, alert antenna
    const thinking = this.mood === "thinking";
    this.dots.forEach((dot, i) => {
      dot.visible = thinking;
      dot.position.set(-0.22 + i * 0.22, 1.72 + Math.sin(t * 5 + i * 0.9) * 0.06, 0);
    });
    this.zs.forEach((z, i) => {
      const phase = (t * 0.35 + i / 3) % 1;
      z.material.opacity = asleep && lie > 0.8 ? Math.sin(phase * PI) * 0.9 : 0;
      z.position.set(0.1 + phase * 0.3, 1.1 + phase * 0.7, 0.2);
      if (bed && lie > 0.5) z.position.set(0.0, 0.5 + phase * 0.8, 0.0);
      z.scale.setScalar(0.18 + phase * 0.25);
    });
    this.ball.material.color.set(this.mood === "alert" && Math.sin(t * 14) > 0 ? 0xff5a5a : 0xbfefff);
    this.light.intensity = 4 + (this.mood === "speaking" ? Math.sin(t * 12) * 1.2 : 0) + (this.mood === "alert" ? 3 : 0);
    this.halo.visible = lie < 0.3;
  }
}
