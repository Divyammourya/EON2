// Where everything is. One place, so furniture, EON's walking and the
// click targets always agree. Metres; x to the right, z towards the viewer,
// y up. The back wall is at z = -5 and the left wall at x = -7.

export const ROOM = { width: 14, depth: 10, height: 3.7 };

export const WINDOW = { x0: -6.2, x1: -3.0, y0: 0.95, y1: 2.95 };

/** Rectangles EON must walk around: [x0, x1, z0, z1]. */
export const OBSTACLES = [
  [0.45, 3.35, -5.0, -3.95],     // computer desk
  [1.5, 2.3, -3.9, -3.1],        // desk chair
  [4.1, 6.7, -5.0, -4.4],        // TV console
  [-7.0, -6.4, -4.1, -1.15],     // bookshelf
  [-7.0, -5.4, 0.55, 2.75],      // sofa
  [-4.3, -3.1, 1.1, 2.1],        // coffee table
  [-4.1, -2.7, 2.7, 3.9],        // armchair
  [4.1, 7.0, 1.4, 3.8],          // bed and bedside tables
  [-6.7, -6.0, -0.65, -0.05],    // floor lamp
  [-6.6, -5.8, -4.8, -4.0],      // plant by the window
  [5.9, 6.7, -4.7, -3.9],        // plant by the TV
  [-2.7, -1.7, 3.8, 4.8],        // plant by the front
  [5.9, 6.7, -0.4, 0.4],         // plant by the bed
];

/** Where EON stands for each task, and what it looks at there. */
export const STATIONS = {
  home: { at: [0, 0], look: [0, 5] },
  weather: { at: [-1.55, -3.4], look: [-1.55, -5] },
  window: { at: [-4.6, -3.5], look: [-4.6, -5] },
  board: { at: [-0.05, -3.4], look: [-0.05, -5] },
  computer: { at: [1.0, -3.4], look: [1.9, -4.6] },
  clock: { at: [3.85, -3.4], look: [3.85, -5] },
  tv: { at: [5.4, -3.2], look: [5.4, -5] },
  books: { at: [-5.8, -2.6], look: [-7, -2.6] },
  taj: { at: [-5.0, 0.62], look: [-7, 0.62] },
  krishna: { at: [-5.0, 2.7], look: [-7, 2.7] },
  bed: { at: [3.6, 2.6], look: [7, 2.6] },
  plant: { at: [4.9, -0.2], look: [6.3, 0] },
  door: { at: [-5.3, 3.9], look: [-7, 3.9] },
  switches: { at: [-5.6, 4.4], look: [-7, 4.7] },
  sofa: { at: [-4.85, 1.6], look: [-7, 1.6] },
  armchair: { at: [-2.3, 2.4], look: [-3.4, 3.3] },
};

/** Where EON sits. ``heading`` is the way it faces: atan2(dx, dz). */
export const SEATS = {
  sofa: { x: -6.32, y: 0.59, z: 1.6, heading: Math.PI / 2 },
  armchair: { x: -3.36, y: 0.54, z: 3.27, heading: 2.34 },
  desk: { x: 1.9, y: 0.55, z: -3.45, heading: Math.PI + 0.28 },
};

/** The doorway in the left wall, and the porch and path outside it. */
export const DOOR = { z: 3.9, width: 1.0, height: 2.15 };
export const OUTSIDE_SPOTS = [[-7.0, 3.9], [-8.6, 3.9], [-10.6, 3.9], [-13.2, 3.9]];

/** How far EON may walk from the walls. */
export const WALK_BOUNDS = { x0: -6.6, x1: 6.6, z0: -4.6, z1: 4.5 };

/** The mattress, where EON lies down to sleep. */
export const BED_TOP = { x: 5.45, y: 0.82, z: 2.6 };
