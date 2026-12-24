// The camera: drag to look around, scroll or pinch to zoom, and three
// ready-made views (inside, outside, follow EON). Movement is eased, and a
// gentle sway starts when nobody touches it.

import * as THREE from "three";

const VIEWS = {
  inside: { look: new THREE.Vector3(0, 1.5, -1.8), yaw: 0, pitch: 0.08, r: 6.8 },
  outside: { look: new THREE.Vector3(0, 1.2, 0), yaw: 0.55, pitch: 0.55, r: 21 },
  desk: { look: new THREE.Vector3(1.6, 1.3, -3.6), yaw: 0.3, pitch: 0.1, r: 3.6 },
  house: { look: new THREE.Vector3(0, 7.5, 0), yaw: -1.0, pitch: 0.22, r: 40, fixed: true },
};

export class CameraRig {
  /**
   * @param {THREE.PerspectiveCamera} camera The camera to drive.
   * @param {HTMLElement} element The element that receives touches.
   */
  constructor(camera, element) {
    this.camera = camera;
    this.current = { look: VIEWS.inside.look.clone(), yaw: 0, pitch: 0.08, r: 6.8 };
    this.target = { look: VIEWS.inside.look.clone(), yaw: 0, pitch: 0.08, r: 6.8 };
    this.following = false;
    this.baseY = 0;
    this.viewName = "inside";
    this.idle = 0;
    this.pointers = new Map();
    this.dragged = 0;
    this.#listen(element);
  }

  /** Switches to ``inside``, ``outside``, ``desk`` or ``follow``. */
  setView(name) {
    this.following = name === "follow";
    this.viewName = name;
    if (this.following) {
      this.target.r = 4.4;
      this.target.pitch = 0.25;
    } else {
      const view = VIEWS[name];
      this.target.look.copy(view.look);
      if (!view.fixed) this.target.look.y += this.baseY;
      this.target.yaw = view.yaw;
      this.target.pitch = view.pitch;
      this.target.r = view.r;
    }
    this.idle = 0;
  }

  /** Moves the current view up or down to the floor being looked at (not for the whole-house view). */
  setFloor(y) {
    if (y === this.baseY) return;
    const delta = y - this.baseY;
    this.baseY = y;
    if (!this.following && !(VIEWS[this.viewName] || {}).fixed) {
      this.target.look.y += delta;
      this.current.look.y += delta;
    }
  }

  /** How far the pointer moved during the last gesture; used to tell a click from a drag. */
  get movedPixels() {
    return this.dragged;
  }

  #listen(element) {
    element.addEventListener("pointerdown", (e) => {
      this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
      this.dragged = 0;
      element.setPointerCapture(e.pointerId);
    });
    const release = (e) => this.pointers.delete(e.pointerId);
    element.addEventListener("pointerup", release);
    element.addEventListener("pointercancel", release);
    element.addEventListener("pointermove", (e) => {
      const last = this.pointers.get(e.pointerId);
      if (!last) return;
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const before = Math.hypot(a[0] - b[0], a[1] - b[1]);
        this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
        const [c, d] = [...this.pointers.values()];
        const after = Math.hypot(c[0] - d[0], c[1] - d[1]);
        if (after > 0) this.#zoom(before / after);
        this.dragged += 10;
        return;
      }
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      this.dragged += Math.abs(dx) + Math.abs(dy);
      this.target.yaw -= dx * 0.005;
      this.target.pitch = Math.max(-0.1, Math.min(1.45, this.target.pitch + dy * 0.004));
      this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
      this.idle = 0;
    });
    element.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.#zoom(Math.exp(e.deltaY * 0.001));
    }, { passive: false });
  }

  #zoom(factor) {
    this.target.r = Math.max(2.5, Math.min(60, this.target.r * factor));
    this.idle = 0;
  }

  /**
   * Eases the camera towards its target.
   *
   * @param {number} dt Seconds since the last frame.
   * @param {number} t Seconds since the page started.
   * @param {THREE.Vector3} eonPosition Where EON is, for the follow view.
   * @param {boolean} calm Whether to skip the idle sway.
   */
  update(dt, t, eonPosition, calm) {
    this.idle += dt;
    if (this.following) this.target.look.set(eonPosition.x, eonPosition.y + 1.2, eonPosition.z);
    const k = 1 - Math.pow(0.001, dt * 1.2);
    const c = this.current, g = this.target;
    c.look.lerp(g.look, k);
    c.yaw += (g.yaw - c.yaw) * k;
    c.pitch += (g.pitch - c.pitch) * k;
    c.r += (g.r - c.r) * k;
    const sway = this.idle > 8 && !calm && !this.following ? Math.sin(t * 0.25) * 0.05 : 0;
    const yaw = c.yaw + sway, pitch = c.pitch;
    this.camera.position.set(
      c.look.x + c.r * Math.sin(yaw) * Math.cos(pitch),
      c.look.y + c.r * Math.sin(pitch),
      c.look.z + c.r * Math.cos(yaw) * Math.cos(pitch));
    this.camera.lookAt(c.look);
  }
}
