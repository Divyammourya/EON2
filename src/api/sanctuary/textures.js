// Procedural textures for the Sanctuary. Everything is drawn with the 2D
// canvas, so the room needs no image files and works offline.

import * as THREE from "three";

/** Makes a canvas of the given size. */
export function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Wraps a canvas as a texture.
 *
 * @param {HTMLCanvasElement} canvas The drawing.
 * @param {object} options ``repeat`` [x, y], ``color`` false for data maps.
 */
export function toTexture(canvas, options = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = options.color === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (options.repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(options.repeat[0], options.repeat[1]);
  }
  return texture;
}

// A small deterministic random generator so the room looks the same each time.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Oak planks: returns the colour map and a matching bump map. */
export function floorTextures(repeatX, repeatY) {
  const size = 1024;
  const color = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const c = color.getContext("2d");
  const b = bump.getContext("2d");
  const rand = seeded(7);
  const plankW = 74;
  const plankL = 620;

  b.fillStyle = "#c8c8c8";
  b.fillRect(0, 0, size, size);
  for (let row = 0; row * plankW < size + plankW; row++) {
    let x = -rand() * plankL;
    while (x < size) {
      const y = row * plankW;
      const tone = 0.82 + rand() * 0.3;
      const r = Math.round(126 * tone), g = Math.round(92 * tone), bl = Math.round(58 * tone);
      c.fillStyle = `rgb(${r},${g},${bl})`;
      c.fillRect(x, y, plankL, plankW);
      // grain
      for (let i = 0; i < 26; i++) {
        const gy = y + rand() * plankW;
        const alpha = 0.04 + rand() * 0.1;
        c.strokeStyle = rand() > 0.5 ? `rgba(40,22,8,${alpha})` : `rgba(210,160,100,${alpha})`;
        c.lineWidth = 0.6 + rand() * 1.4;
        c.beginPath();
        c.moveTo(x, gy);
        c.bezierCurveTo(x + plankL * 0.3, gy + (rand() - 0.5) * 9, x + plankL * 0.7, gy + (rand() - 0.5) * 9, x + plankL, gy + (rand() - 0.5) * 5);
        c.stroke();
        b.strokeStyle = `rgba(90,90,90,${alpha * 1.4})`;
        b.lineWidth = c.lineWidth;
        b.beginPath();
        b.moveTo(x, gy);
        b.lineTo(x + plankL, gy);
        b.stroke();
      }
      // a knot now and then
      if (rand() > 0.82) {
        const kx = x + 60 + rand() * (plankL - 120), ky = y + plankW * (0.3 + rand() * 0.4);
        const knot = c.createRadialGradient(kx, ky, 1, kx, ky, 11);
        knot.addColorStop(0, "rgba(50,28,10,0.55)");
        knot.addColorStop(1, "rgba(50,28,10,0)");
        c.fillStyle = knot;
        c.fillRect(kx - 12, ky - 12, 24, 24);
      }
      // seams
      c.fillStyle = "rgba(20,10,4,0.65)";
      c.fillRect(x, y, plankL, 1.6);
      c.fillRect(x, y, 1.6, plankW);
      b.fillStyle = "#222";
      b.fillRect(x, y, plankL, 2);
      b.fillRect(x, y, 2, plankW);
      x += plankL;
    }
  }
  return {
    map: toTexture(color, { repeat: [repeatX, repeatY] }),
    bump: toTexture(bump, { repeat: [repeatX, repeatY], color: false }),
  };
}

/** Soft plaster: a fine noise used as a colour tint and a bump map. */
export function plasterTextures(base, repeatX, repeatY) {
  const size = 512;
  const color = makeCanvas(size, size);
  const c = color.getContext("2d");
  c.fillStyle = base;
  c.fillRect(0, 0, size, size);
  const rand = seeded(11);
  for (let i = 0; i < 9000; i++) {
    const v = rand() > 0.5 ? 255 : 0;
    c.fillStyle = `rgba(${v},${v},${v},${0.012 + rand() * 0.02})`;
    const s = 1 + rand() * 3;
    c.fillRect(rand() * size, rand() * size, s, s);
  }
  return {
    map: toTexture(color, { repeat: [repeatX, repeatY] }),
    bump: toTexture(color, { repeat: [repeatX, repeatY], color: false }),
  };
}

/** Woven cloth for the bed, armchair and rug. */
export function fabricBump(repeat = 6) {
  const size = 128;
  const canvas = makeCanvas(size, size);
  const g = canvas.getContext("2d");
  g.fillStyle = "#888";
  g.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      g.fillStyle = (x / 4 + y / 4) % 2 ? "#aaa" : "#666";
      g.fillRect(x, y, 4, 4);
    }
  }
  return toTexture(canvas, { repeat: [repeat, repeat], color: false });
}

/** A soft dark blob that fakes ambient occlusion under furniture. */
export function contactShadowTexture() {
  const canvas = makeCanvas(128, 128);
  const g = canvas.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,0.75)");
  grad.addColorStop(0.55, "rgba(0,0,0,0.35)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return toTexture(canvas);
}

/** A round glow used for lamps, the sun and halos. */
export function glowTexture() {
  const canvas = makeCanvas(128, 128);
  const g = canvas.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return toTexture(canvas);
}

/** A fluffy cloud puff. */
export function cloudTexture() {
  const canvas = makeCanvas(256, 128);
  const g = canvas.getContext("2d");
  const rand = seeded(5);
  for (let i = 0; i < 34; i++) {
    const x = 40 + rand() * 176, y = 50 + rand() * 40 - Math.abs(x - 128) * 0.2;
    const r = 22 + rand() * 26;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return toTexture(canvas);
}

/** Raindrops sliding down the window glass. */
export function glassDropsTexture() {
  const canvas = makeCanvas(256, 256);
  const g = canvas.getContext("2d");
  const rand = seeded(21);
  for (let i = 0; i < 90; i++) {
    const x = rand() * 256, y = rand() * 256, r = 1.2 + rand() * 2.6;
    g.fillStyle = "rgba(255,255,255,0.55)";
    g.beginPath();
    g.ellipse(x, y, r * 0.8, r * 1.2, 0, 0, Math.PI * 2);
    g.fill();
    if (rand() > 0.55) {
      g.strokeStyle = "rgba(255,255,255,0.22)";
      g.lineWidth = r * 0.7;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rand() - 0.5) * 3, y - 10 - rand() * 36);
      g.stroke();
    }
  }
  return toTexture(canvas);
}

/** The edge of a field, trees and hills, as a flat backdrop for the window. */
export function horizonTexture() {
  const W = 2048, H = 256;
  const canvas = makeCanvas(W, H);
  const g = canvas.getContext("2d");
  const rand = seeded(33);
  const layer = (base, amp, color, step) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += step) {
      const y = H - base - Math.sin(x * 0.006 + amp) * amp * 0.5 - rand() * amp;
      g.lineTo(x, y);
    }
    g.lineTo(W, H);
    g.fill();
  };
  layer(70, 22, "rgb(120,140,150)", 18);
  layer(50, 18, "rgb(92,118,104)", 14);
  // a tree line of rounded crowns
  g.fillStyle = "rgb(48,82,56)";
  for (let x = 0; x < W; x += 20 + rand() * 30) {
    const r = 18 + rand() * 24;
    g.beginPath();
    g.ellipse(x, H - 22 - r * 0.5, r, r * 0.9, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "rgb(60,96,58)";
  g.fillRect(0, H - 22, W, 22);
  return toTexture(canvas);
}
