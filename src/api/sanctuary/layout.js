// Where everything is. One place, so furniture, EON's walking and the
// click targets always agree. Metres; x to the right, z towards the viewer,
// y up. The house is 14 x 10 m on every floor: the back wall is at z = -5,
// the west (front door) wall at x = -7. Positions on an upper floor are
// relative to that floor, so a room is laid out the same way whichever
// storey it is on.

export const ROOM = { width: 14, depth: 10, height: 3.7 };

/** Four storeys: living room, bedroom, library, attic. */
export const FLOORS = 4;
export const FLOOR_H = 4.0;
export const CEILINGS = [3.7, 3.7, 3.7, 3.2];
export const floorY = (floor) => floor * FLOOR_H;
export const FLOOR_NAMES = ["Living room", "Bedroom", "Library", "Attic"];

export const WINDOW = { x0: -6.2, x1: -3.0, y0: 0.95, y1: 2.95 };

/** The front door in the west wall, and the path to the garden gate. */
export const DOOR = { z: 3.9, width: 1.0, height: 2.15 };
export const OUTSIDE_SPOTS = [[-7.0, 3.9], [-8.6, 3.9], [-10.6, 3.9], [-13.2, 3.9]];

/** The staircase: three flights, one above the other, turning at each landing. */
export const STAIRS = {
  x0: 5.6, x1: 6.8, z0: 0.2, z1: 3.9,
  hole: { x0: 5.5, x1: 6.9, z0: 0.1, z1: 4.1 },
  flights: [
    { from: 0, to: 1, bottom: [6.2, 0.2], top: [6.2, 3.9], entry: [6.2, -0.1], exit: [6.2, 4.4] },
    { from: 1, to: 2, bottom: [6.2, 3.9], top: [6.2, 0.2], entry: [6.2, 4.4], exit: [6.2, -0.1] },
    { from: 2, to: 3, bottom: [6.2, 0.2], top: [6.2, 3.9], entry: [6.2, -0.1], exit: [6.2, 4.4] },
  ],
};

/** The lift: a shaft against the east wall with its doors on the west face. */
export const LIFT = {
  x0: 5.3, x1: 6.9, z0: -2.4, z1: -0.8,
  doorZ: -1.6, doorWidth: 0.9, doorHeight: 2.1,
  front: [4.1, -1.6], inside: [6.1, -1.6],
};

/** Rooms that stick out of the west wall. */
export const BAYS = [
  { floors: [1, 2], c: -2.7, w: 2.4 },
  { floors: [1, 2], c: 2.7, w: 2.4 },
];

/** The round turret that bulges from the north-west corner of the attic. */
export const TURRET = { cx: -6.3, cz: -4.3, r: 1.6, floor: 3 };

/**
 * Windows by floor. ``wall`` is back, front, west or east; ``c`` is the
 * window's centre along the wall (x for back/front, z for west/east).
 */
export const WINDOWS = [
  [
    { wall: "back", c: -4.6, w: 3.2, y0: 0.95, y1: 2.95, tall: true },
    { wall: "front", c: -4.5, w: 1.5, y0: 0.9, y1: 2.9, arch: true },
    { wall: "front", c: 0, w: 1.5, y0: 0.9, y1: 2.9, arch: true },
    { wall: "front", c: 4.5, w: 1.5, y0: 0.9, y1: 2.9, arch: true },
    { wall: "east", c: -3.6, w: 1.2, y0: 0.9, y1: 2.9, arch: true },
    { wall: "east", c: 2.0, w: 1.2, y0: 0.9, y1: 2.9, arch: true },
  ],
  [
    { wall: "back", c: -5.2, w: 1.3, y0: 1.0, y1: 2.8 },
    { wall: "back", c: -1.0, w: 1.3, y0: 1.0, y1: 2.8 },
    { wall: "front", c: -4.4, w: 1.3, y0: 1.0, y1: 2.8 },
    { wall: "front", c: 0, w: 1.3, y0: 1.0, y1: 2.8 },
    { wall: "front", c: 4.4, w: 1.3, y0: 1.0, y1: 2.8 },
    { wall: "east", c: -3.6, w: 1.1, y0: 1.0, y1: 2.8 },
    { wall: "east", c: 2.0, w: 1.1, y0: 1.0, y1: 2.8 },
  ],
  [
    { wall: "back", c: 2.4, w: 1.3, y0: 1.0, y1: 2.8, arch: true },
    { wall: "front", c: -4.4, w: 1.3, y0: 1.0, y1: 2.8, arch: true },
    { wall: "front", c: 0, w: 1.3, y0: 1.0, y1: 2.8, arch: true },
    { wall: "front", c: 4.4, w: 1.3, y0: 1.0, y1: 2.8, arch: true },
    { wall: "east", c: -3.6, w: 1.1, y0: 1.0, y1: 2.8 },
    { wall: "east", c: 2.0, w: 1.1, y0: 1.0, y1: 2.8 },
  ],
  [
    { wall: "back", c: -1.0, w: 1.3, y0: 0.9, y1: 2.4 },
    { wall: "back", c: 2.9, w: 1.3, y0: 0.9, y1: 2.4 },
    { wall: "front", c: -4.4, w: 1.3, y0: 0.9, y1: 2.4 },
    { wall: "front", c: 0, w: 1.3, y0: 0.9, y1: 2.4 },
    { wall: "front", c: 4.4, w: 1.3, y0: 0.9, y1: 2.4 },
    { wall: "west", c: 0.4, w: 1.3, y0: 0.9, y1: 2.4 },
    { wall: "west", c: 3.0, w: 1.3, y0: 0.9, y1: 2.4 },
    { wall: "east", c: -3.6, w: 1.1, y0: 0.9, y1: 2.4 },
    { wall: "east", c: 2.0, w: 1.1, y0: 0.9, y1: 2.4 },
  ],
];

const STAIR_BLOCK = [STAIRS.x0 - 0.05, STAIRS.x1 + 0.05, 0.35, STAIRS.z1];
const LIFT_BLOCK = [LIFT.x0, LIFT.x1, LIFT.z0, LIFT.z1];

/** Rectangles EON must walk around, per floor: [x0, x1, z0, z1]. */
export const OBSTACLES_BY_FLOOR = [
  [
    [0.45, 3.35, -5.0, -3.95],     // computer desk
    [1.5, 2.3, -3.9, -3.1],        // desk chair
    [4.0, 6.8, -5.0, -4.15],       // TV cabinet
    [-7.0, -6.4, -4.1, -1.15],     // bookshelf
    [-7.0, -5.4, 0.55, 2.75],      // sofa
    [-4.3, -3.1, 1.1, 2.1],        // coffee table
    [-4.1, -2.7, 2.7, 3.9],        // armchair
    [-6.7, -6.0, -0.65, -0.05],    // floor lamp
    [-6.6, -5.8, -4.8, -4.0],      // plant by the window
    [5.9, 6.7, -4.7, -3.9],        // plant by the TV
    [-2.7, -1.7, 3.8, 4.8],        // plant by the front
    [-2.4, -1.5, -1.8, -1.0],      // telephone table
    STAIR_BLOCK, LIFT_BLOCK,
  ],
  [
    [-2.15, 0.15, -4.95, -2.65],   // bed
    [-2.85, -2.2, -4.95, -4.25],   // bedside table
    [0.2, 0.85, -4.95, -4.25],     // bedside table
    [2.0, 5.2, -4.95, -4.1],       // wardrobe
    [5.4, 6.9, -4.95, -3.8],       // television stand
    [-7.0, -6.3, -0.9, 0.9],       // dresser
    [-5.6, -4.2, 3.7, 4.9],        // armchair
    STAIR_BLOCK, LIFT_BLOCK,
  ],
  [
    [-6.9, -0.4, -5.0, -4.4],      // bookshelves
    [0.7, 4.0, -5.0, -4.1],        // study desk
    [1.6, 2.6, -4.1, -3.3],        // study chair
    [4.6, 6.2, -5.0, -4.4],        // fireplace
    [-3.4, -0.6, -1.5, -0.1],      // library table
    [-6.5, -5.3, 2.2, 3.4],        // reading chair
    [-6.9, -6.1, 1.2, 2.0],        // side table
    [6.3, 6.9, -5.0, -4.4],        // grandfather clock
    [-0.4, 0.5, 2.6, 3.5],         // globe
    STAIR_BLOCK, LIFT_BLOCK,
  ],
  [
    [4.5, 6.9, -5.0, -4.0],        // television crate
    [2.4, 3.5, -5.0, -4.0],        // arcade cabinet
    [3.9, 5.1, -2.9, -1.7],        // beanbag
    [-3.2, 0.2, -1.0, 0.6],        // old sofa
    [-7.0, -6.2, 0.0, 1.9],        // record player and crates
    [-6.8, -5.6, -4.9, -3.8],      // telescope
    [-5.2, -3.8, -3.1, -2.2],      // trunk
    STAIR_BLOCK, LIFT_BLOCK,
  ],
];

/** The ground floor's rectangles, kept for callers that only know one floor. */
export const OBSTACLES = OBSTACLES_BY_FLOOR[0];

/** Where EON stands for each task, and what it looks at there. ``floor`` defaults to 0. */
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
  plant: { at: [-1.3, 3.3], look: [-2.2, 4.3] },
  door: { at: [-5.3, 3.9], look: [-7, 3.9] },
  switches: { at: [-5.6, 4.4], look: [-7, 4.7] },
  sofa: { at: [-4.85, 1.6], look: [-7, 1.6] },
  armchair: { at: [-2.3, 2.4], look: [-3.4, 3.3] },
  phone: { at: [-2.0, -0.6], look: [-2.0, -1.4] },
  bed: { floor: 1, at: [1.2, -3.4], look: [-1, -3.7] },
  dresser: { floor: 1, at: [-5.4, 0], look: [-7, 0] },
  bedtv: { floor: 1, at: [4.9, -3.5], look: [6.1, -4.5] },
  library: { floor: 2, at: [-4.8, 2.8], look: [-6.3, 2.8] },
  study: { floor: 2, at: [2.4, -2.9], look: [2.4, -4.9] },
  shelves: { floor: 2, at: [-3.5, -3.6], look: [-3.5, -5] },
  fireplace: { floor: 2, at: [5.3, -3.4], look: [5.3, -5] },
  telescope: { floor: 3, at: [-5.4, -3.2], look: [-6.8, -4.6] },
  arcade: { floor: 3, at: [2.95, -3.3], look: [2.95, -5] },
  beanbag: { floor: 3, at: [3.3, -2.3], look: [5.5, -4.6] },
  records: { floor: 3, at: [-5.4, 1.0], look: [-7, 1.0] },
  atticsofa: { floor: 3, at: [-1.4, 1.5], look: [-1.4, -1] },
};

/** Where EON sits. ``heading`` is the way it faces: atan2(dx, dz). ``y`` is above that floor. */
export const SEATS = {
  sofa: { floor: 0, x: -6.32, y: 0.59, z: 1.6, heading: Math.PI / 2 },
  armchair: { floor: 0, x: -3.36, y: 0.54, z: 3.27, heading: 2.34 },
  desk: { floor: 0, x: 1.9, y: 0.55, z: -3.45, heading: Math.PI + 0.28 },
  study: { floor: 2, x: 2.1, y: 0.55, z: -3.65, heading: Math.PI },
  reading: { floor: 2, x: -5.8, y: 0.55, z: 2.8, heading: Math.PI / 2 },
  beanbag: { floor: 3, x: 4.5, y: 0.3, z: -2.3, heading: 2.5 },
  atticsofa: { floor: 3, x: -1.3, y: 0.55, z: 0.1, heading: 0 },
};

/** Which station EON walks to before sitting on each seat. */
export const SEAT_STATIONS = {
  sofa: "sofa", armchair: "armchair", desk: "computer", study: "study",
  reading: "library", beanbag: "beanbag", atticsofa: "atticsofa",
};

/** How far EON may walk from the walls. */
export const WALK_BOUNDS = { x0: -6.6, x1: 6.6, z0: -4.6, z1: 4.5 };

/** The mattress, where EON lies down to sleep, on the bedroom floor. */
export const BED_TOP = { floor: 1, x: -1.0, y: 0.82, z: -3.75, heading: 0 };

/** The floor a station is on. */
export const stationFloor = (name) => (STATIONS[name] && STATIONS[name].floor) || 0;
