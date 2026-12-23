// Small helpers for building meshes, shared by every part of the Sanctuary.

import * as THREE from "three";
import { RoundedBoxGeometry } from "/sanctuary/vendor/RoundedBoxGeometry.js";

export const CYAN = 0x4dd0e1;

/** A lit material. */
export function lit(color, roughness = 0.6, metalness = 0, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

/** A material that glows and ignores lights. */
export function glow(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
}

/** Places an object and lets it cast and receive shadows. */
export function put(object, x = 0, y = 0, z = 0, shadows = true) {
  object.position.set(x, y, z);
  object.castShadow = object.receiveShadow = shadows;
  return object;
}

export const box = (w, h, d, material, x, y, z) =>
  put(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material), x, y, z);

export const rbox = (w, h, d, material, x, y, z, radius = 0.04) =>
  put(new THREE.Mesh(
    new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)),
    material), x, y, z);

export const cylinder = (rTop, rBottom, h, material, x, y, z, sides = 24) =>
  put(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, sides), material), x, y, z);

export const sphere = (r, material, x, y, z, w = 24, h = 16) =>
  put(new THREE.Mesh(new THREE.SphereGeometry(r, w, h), material), x, y, z);

/** Adds every child to the parent and returns the parent. */
export function add(parent, ...children) {
  children.forEach((child) => parent.add(child));
  return parent;
}

/**
 * A flat screen that draws itself on a canvas.
 *
 * @param {number} width Width in metres.
 * @param {number} height Height in metres.
 * @param {number} pixelsPerMetre Canvas resolution.
 * @param {Function} draw Called as ``draw(ctx, w, h, ...args)``.
 * @returns {{mesh: THREE.Mesh, draw: Function}} The mesh and a redraw function.
 */
export function screen(width, height, pixelsPerMetre, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * pixelsPerMetre);
  canvas.height = Math.round(height * pixelsPerMetre);
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  const api = {
    mesh,
    draw: (...args) => {
      draw(ctx, canvas.width, canvas.height, ...args);
      texture.needsUpdate = true;
    },
  };
  api.draw();
  return api;
}

/** An invisible box that can be clicked, tagged with a station name. */
export function hotspot(station, w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
  mesh.position.set(x, y, z);
  mesh.userData.station = station;
  return mesh;
}

/** Wraps text into a canvas, returning how many lines were drawn. */
export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(/\s+/);
  let line = "";
  let row = 0;
  for (let i = 0; i < words.length; i++) {
    const trial = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(trial).width > maxWidth && line) {
      if (row + 1 >= maxLines) {
        ctx.fillText(`${line}\u2026`, x, y + row * lineHeight);
        return row + 1;
      }
      ctx.fillText(line, x, y + row * lineHeight);
      row++;
      line = words[i];
    } else {
      line = trial;
    }
  }
  ctx.fillText(line, x, y + row * lineHeight);
  return row + 1;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
