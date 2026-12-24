// Procedural textures for the house: stone, roof tiles, 1980s wallpapers and
// rugs. All drawn on 2D canvases, so the page needs no image files.
// Wall textures repeat per metre of wall (``perMetre``), so they fit any wall.

import * as THREE from "three";
import { makeCanvas, seeded, toTexture } from "./textures.js";

function tiled(canvas, repeat) {
  return toTexture(canvas, { repeat });
}

/** Rough-cut stone blocks, 2 x 2 m per tile. */
export function stoneTexture() {
  const size = 512;
  const canvas = makeCanvas(size, size);
  const g = canvas.getContext("2d");
  const rand = seeded(31);
  g.fillStyle = "#6f675c";
  g.fillRect(0, 0, size, size);
  const courses = 6;
  const h = size / courses;
  for (let row = 0; row < courses; row++) {
    let x = -rand() * 80;
    while (x < size) {
      const w = 70 + rand() * 90;
      const tone = 150 + rand() * 60;
      g.fillStyle = `rgb(${tone + 12},${tone},${tone - 22})`;
      g.fillRect(x + 3, row * h + 3, w - 6, h - 6);
      for (let i = 0; i < 140; i++) {
        const v = rand() > 0.5 ? 255 : 0;
        g.fillStyle = `rgba(${v},${v},${v},${rand() * 0.07})`;
        g.fillRect(x + 3 + rand() * (w - 6), row * h + 3 + rand() * (h - 6), 2, 2);
      }
      x += w;
    }
  }
  return tiled(canvas, [0.5, 0.5]);
}

/** Terracotta roof tiles. */
export function roofTexture() {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const g = canvas.getContext("2d");
  const rand = seeded(5);
  g.fillStyle = "#6b2a1c";
  g.fillRect(0, 0, size, size);
  const rows = 8, columns = 8, h = size / rows, w = size / columns;
  for (let row = 0; row < rows; row++) {
    for (let col = -1; col < columns; col++) {
      const x = col * w + (row % 2 ? w / 2 : 0);
      const tone = 150 + rand() * 40;
      const gradient = g.createLinearGradient(0, row * h, 0, row * h + h);
      gradient.addColorStop(0, `rgb(${tone + 20},${tone - 85},${tone - 110})`);
      gradient.addColorStop(1, `rgb(${tone - 40},${tone - 120},${tone - 135})`);
      g.fillStyle = gradient;
      g.beginPath();
      g.moveTo(x + 1, row * h);
      g.lineTo(x + w - 1, row * h);
      g.lineTo(x + w - 1, row * h + h * 0.65);
      g.quadraticCurveTo(x + w / 2, row * h + h * 1.25, x + 1, row * h + h * 0.65);
      g.fill();
    }
  }
  return tiled(canvas, [0.35, 0.35]);
}

/**
 * Wallpaper for one room: ``stripes``, ``floral``, ``library`` or ``pine``.
 *
 * @returns {THREE.Texture} A texture whose UV is in metres (repeat already set).
 */
export function wallpaper(kind) {
  const w = 256, h = kind === "library" ? 512 : 256;
  const canvas = makeCanvas(w, h);
  const g = canvas.getContext("2d");
  const rand = seeded(kind.length * 17);
  if (kind === "stripes") {
    // peach and cream stripes with tiny teal diamonds
    for (let x = 0; x < w; x += 32) {
      g.fillStyle = (x / 32) % 2 ? "#f1d6b8" : "#f7e9d4";
      g.fillRect(x, 0, 32, h);
    }
    g.fillStyle = "#3f9b9b";
    for (let y = 16; y < h; y += 64) {
      for (let x = 32; x < w; x += 64) {
        g.beginPath();
        g.moveTo(x, y - 6); g.lineTo(x + 5, y); g.lineTo(x, y + 6); g.lineTo(x - 5, y);
        g.fill();
      }
    }
    return tiled(canvas, [1, 1]);
  }
  if (kind === "floral") {
    g.fillStyle = "#f2dde0";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = rand() * w, y = rand() * h;
      g.fillStyle = i % 3 ? "#d98fa3" : "#9ccdb8";
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        g.beginPath();
        g.arc(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 5, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "#f6e08a";
      g.beginPath();
      g.arc(x, y, 3.5, 0, Math.PI * 2);
      g.fill();
    }
    return tiled(canvas, [1, 1]);
  }
  if (kind === "library") {
    // dark green paper above, walnut panelling below one metre
    g.fillStyle = "#24473a";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(210,180,110,0.35)";
    g.lineWidth = 2;
    for (let y = 0; y < h * 0.7; y += 64) {
      for (let x = 0; x < w; x += 64) {
        g.beginPath();
        g.moveTo(x + 32, y + 6); g.lineTo(x + 58, y + 32); g.lineTo(x + 32, y + 58); g.lineTo(x + 6, y + 32);
        g.closePath();
        g.stroke();
      }
    }
    const rail = h * 0.72;
    g.fillStyle = "#4a2e1a";
    g.fillRect(0, rail, w, h - rail);
    g.fillStyle = "#6b4426";
    g.fillRect(0, rail - 6, w, 10);
    g.strokeStyle = "#2c1a0e";
    g.lineWidth = 3;
    for (let x = 8; x < w; x += 124) g.strokeRect(x, rail + 18, 108, h - rail - 30);
    return tiled(canvas, [0.5, 1 / 3.7 * 2]);
  }
  // pine boards
  for (let x = 0; x < w; x += 32) {
    const tone = 168 + rand() * 30;
    g.fillStyle = `rgb(${tone + 40},${tone},${tone - 70})`;
    g.fillRect(x, 0, 32, h);
    g.strokeStyle = "rgba(90,50,20,0.5)";
    g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, h); g.stroke();
    for (let i = 0; i < 6; i++) {
      g.strokeStyle = `rgba(110,65,25,${0.1 + rand() * 0.12})`;
      const gx = x + 3 + rand() * 26;
      g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx + (rand() - 0.5) * 6, h); g.stroke();
    }
  }
  return tiled(canvas, [1, 1]);
}

/** A 1980s Memphis-style rug: pastel zig-zags, dots and squiggles on teal. */
export function memphisRug() {
  const canvas = makeCanvas(768, 512);
  const g = canvas.getContext("2d");
  g.fillStyle = "#1f6f78";
  g.fillRect(0, 0, 768, 512);
  g.strokeStyle = "#f2ead0";
  g.lineWidth = 12;
  g.strokeRect(20, 20, 728, 472);
  const rand = seeded(8);
  const colors = ["#f06ca6", "#f7d84a", "#8a63d2", "#f2ead0", "#ff8a4a"];
  for (let i = 0; i < 34; i++) {
    const x = 50 + rand() * 668, y = 50 + rand() * 412;
    g.strokeStyle = g.fillStyle = colors[i % colors.length];
    g.lineWidth = 6;
    if (i % 3 === 0) {
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 1; k <= 5; k++) g.lineTo(x + k * 12, y + (k % 2 ? -10 : 10));
      g.stroke();
    } else if (i % 3 === 1) {
      g.beginPath(); g.arc(x, y, 8 + rand() * 6, 0, Math.PI * 2); g.fill();
    } else {
      g.strokeRect(x, y, 26, 26);
    }
  }
  return toTexture(canvas);
}

/** A deep red and navy Persian-style rug. */
export function persianRug() {
  const canvas = makeCanvas(768, 512);
  const g = canvas.getContext("2d");
  g.fillStyle = "#6a1f26";
  g.fillRect(0, 0, 768, 512);
  g.strokeStyle = "#d9b26a";
  g.lineWidth = 10;
  g.strokeRect(24, 24, 720, 464);
  g.strokeStyle = "#1f2a4f";
  g.lineWidth = 26;
  g.strokeRect(62, 62, 644, 388);
  g.strokeStyle = "#d9b26a";
  g.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(384, 100 + i * 4);
    g.lineTo(640 - i * 40, 256);
    g.lineTo(384, 412 - i * 4);
    g.lineTo(128 + i * 40, 256);
    g.closePath();
    g.stroke();
  }
  g.fillStyle = "#d9b26a";
  g.beginPath(); g.arc(384, 256, 26, 0, Math.PI * 2); g.fill();
  return toTexture(canvas);
}

/** A rainbow braided rug for the attic. */
export function rainbowRug() {
  const canvas = makeCanvas(512, 512);
  const g = canvas.getContext("2d");
  const colors = ["#e84a5f", "#ff9a3c", "#f7d84a", "#5cc27a", "#3da5d9", "#7a5cd6"];
  for (let i = 0; i < 18; i++) {
    g.fillStyle = colors[i % colors.length];
    g.beginPath();
    g.arc(256, 256, 256 - i * 14, 0, Math.PI * 2);
    g.fill();
  }
  return toTexture(canvas);
}

/** A pink and lilac checked rug for the bedroom. */
export function bedroomRug() {
  const canvas = makeCanvas(512, 512);
  const g = canvas.getContext("2d");
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      g.fillStyle = (x + y) % 2 ? "#d9a3c4" : "#f4e1ee";
      g.fillRect(x * 64, y * 64, 64, 64);
    }
  }
  g.strokeStyle = "#7c4a8a";
  g.lineWidth = 16;
  g.strokeRect(8, 8, 496, 496);
  return toTexture(canvas);
}
