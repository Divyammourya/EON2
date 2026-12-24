// What every room builder needs: a group to put furniture in, contact
// shadows, click targets, lamps (registered with the lighting) and plants.

import * as THREE from "three";
import { add, box, cylinder, hotspot, lit, put } from "./builders.js";
import { floorY } from "./layout.js";
import { contactShadowTexture, fabricBump } from "./textures.js";

/**
 * Starts a room on one floor.
 *
 * @param {number} floor Which floor the room is on.
 * @returns {object} ``group`` plus helpers ``contact``, ``addLamp``, ``tag``, ``plant``.
 */
export function roomKit(floor) {
  const group = new THREE.Group();
  const lamps = [];
  const plants = [];
  const hotspots = [];
  const shadow = contactShadowTexture();
  const cloth = fabricBump(8);

  const contact = (x, z, w, d, opacity = 0.7) => {
    const patch = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: shadow, transparent: true, opacity, depthWrite: false }));
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(x, 0.016, z);
    group.add(patch);
  };

  /** Registers a lamp: where its light sits (floor-local) and which shade materials glow. */
  const addLamp = ({ x, y, z, base, color = 0xffc27a, materials = [] }) => {
    lamps.push({ floor, position: new THREE.Vector3(x, floorY(floor) + y, z), base, color, materials });
  };

  const tag = (station, w, h, d, x, y, z) => {
    const spot = hotspot(station, w, h, d, x, y, z);
    spot.userData.floor = floor;
    group.add(spot);
    hotspots.push(spot);
  };

  const leafGeometry = new THREE.SphereGeometry(0.16, 10, 8);
  const leafMaterials = [0x1f7a4f, 0x2b8a4a, 0x186a45].map((c) => lit(c, 0.6));
  const plant = (x, z, scale, potColor) => {
    const p = new THREE.Group();
    p.position.set(x, 0, z);
    p.scale.setScalar(scale);
    add(p,
      cylinder(0.22, 0.17, 0.4, lit(potColor, 0.45, 0.1), 0, 0.2, 0),
      cylinder(0.2, 0.2, 0.02, lit(0x3a2a1e, 1), 0, 0.4, 0));
    p.userData.leaves = [];
    for (let i = 0; i < 16; i++) {
      const leaf = put(new THREE.Mesh(leafGeometry, leafMaterials[i % 3]), 0, 0, 0);
      leaf.scale.set(0.55, 1.7, 0.16);
      const a = (i / 16) * Math.PI * 2 + (i % 2) * 0.3;
      leaf.position.set(Math.cos(a) * 0.17, 0.7 + (i % 4) * 0.1, Math.sin(a) * 0.17);
      leaf.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      leaf.userData.base = leaf.rotation.clone();
      leaf.userData.phase = i * 0.8;
      p.add(leaf);
      p.userData.leaves.push(leaf);
    }
    group.add(p);
    plants.push(p);
    contact(x, z, 0.8 * scale, 0.8 * scale, 0.5);
  };

  /** A table lamp with a pleated shade that glows. */
  const tableLamp = (x, y, z, { shade = 0xfff0d0, glow = 0xffd9a0, base = 4, height = 0.34, color = 0xffc27a, stand = 0xb8923f } = {}) => {
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: glow, emissiveIntensity: 1.2, side: THREE.DoubleSide });
    material.color.set(shade);
    add(group,
      cylinder(0.09, 0.11, 0.03, lit(stand, 0.35, 0.8), x, y + 0.015, z),
      cylinder(0.02, 0.03, height * 0.7, lit(stand, 0.35, 0.8), x, y + height * 0.38, z, 10),
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.24, 20, 1, true), material), x, y + height * 0.7 + 0.12, z, false));
    addLamp({ x, y: y + height + 0.1, z, base, color, materials: [material] });
  };

  return { group, lamps, plants, hotspots, cloth, contact, addLamp, tag, plant, tableLamp };
}

export { box };
