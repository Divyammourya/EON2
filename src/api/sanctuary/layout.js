// The plan of EON's Sanctuary: a white geometric mansion, 30 x 22 m, in the
// middle of a 160 x 130 m property. Coordinates are metres: x runs east, z
// runs south, y is up, and the mansion's centre is the origin. The main
// entrance faces south (+z), the garden and pool lie north (-z).
//
// Plan numbers come from the "Dimensioned Design Plan" (rev 1.1): a plan point
// (px, py), measured from the mansion's south-west corner, becomes
// x = px - 15, z = 11 - py.

export const SITE = { width: 160, depth: 130, mansionSouthEdge: 53 };
export const MANSION = { x0: -15, x1: 15, z0: -11, z1: 11 };
export const WALL = 0.3;
export const PARTITION = 0.15;

export const FLOORS = 3;
export const FLOOR_H = [4.2, 3.6, 3.2];
export const SLAB = 0.3;
export const CEILINGS = FLOOR_H.map((h) => h - SLAB);
const LEVELS = [0, 4.2, 7.8];
export const floorY = (k) => LEVELS[k];
export const FLOOR_NAMES = ["Ground floor", "First floor", "Attic"];

/** The ground floor's rooms: [x0, x1, z0, z1] clear of the wall faces. */
export const ROOMS = {
  reading: { rect: [-14.7, -6.7, -10.7, -4.3], label: "Reading room" },
  conservatory: { rect: [-6.7, 3.3, -10.7, -4.3], label: "Conservatory" },
  vestibule: { rect: [3.3, 7.8, -10.7, -6.3], label: "Garden vestibule" },
  pantry: { rect: [4.3, 7.8, -6.3, -3.3], label: "Pantry" },
  breakfast: { rect: [7.8, 14.7, -10.7, -3.3], label: "Breakfast room" },
  living: { rect: [-14.7, -1.7, -4.3, 3.7], label: "Living room" },
  lounge: { rect: [-1.7, 4.3, -4.3, 3.7], label: "Central lounge" },
  dining: { rect: [4.3, 9.3, -3.3, 3.7], label: "Dining room" },
  kitchen: { rect: [9.3, 14.7, -3.3, 3.7], label: "Kitchen" },
  cinema: { rect: [-14.7, -5.0, 3.7, 10.7], label: "Cinema" },
  utility: { rect: [-5.0, 0.2, 6.7, 10.7], label: "Utility" },
  foyer: { rect: [0.2, 7.2, 3.7, 10.7], label: "Entry foyer" },
  wc: { rect: [7.2, 10.2, 7.7, 10.7], label: "Guest WC" },
  mud: { rect: [10.2, 14.7, 6.7, 10.7], label: "Mud room" },
};

/**
 * Interior partitions of the ground floor. ``axis: "z"`` runs along x at the
 * constant ``at`` (z); ``axis: "x"`` runs along z at the constant ``at`` (x).
 * ``doors`` openings are centred on ``c`` with width ``w``, floor to ``h``.
 */
export const PARTITIONS = [
  { axis: "z", at: -4.3, from: -14.7, to: 4.3, doors: [{ c: -9.5, w: 1.4 }, { c: -4.2, w: 2.0 }, { c: 0.9, w: 3.0 }] },
  { axis: "z", at: 3.7, from: -14.7, to: -1.7, doors: [{ c: -3.3, w: 1.8 }] },
  { axis: "z", at: 3.7, from: 4.3, to: 14.7, doors: [{ c: 5.8, w: 1.6 }, { c: 12.0, w: 1.2 }] },
  { axis: "z", at: 6.7, from: -5.0, to: 0.2, doors: [{ c: -2.5, w: 1.2 }] },
  { axis: "z", at: 6.7, from: 10.2, to: 14.7, doors: [{ c: 12.0, w: 1.1 }] },
  { axis: "z", at: 7.7, from: 7.2, to: 10.2, doors: [{ c: 8.7, w: 0.9 }] },
  { axis: "z", at: -3.3, from: 4.3, to: 14.7, doors: [{ c: 6.0, w: 1.0 }, { c: 12.5, w: 1.8 }] },
  { axis: "z", at: -6.3, from: 4.3, to: 7.8, doors: [] },
  { axis: "x", at: -5.0, from: 3.7, to: 10.7, doors: [{ c: 5.2, w: 1.4 }] },
  { axis: "x", at: 0.2, from: 6.7, to: 10.7, doors: [] },
  { axis: "x", at: 7.2, from: 7.7, to: 10.7, doors: [] },
  { axis: "x", at: 10.2, from: 6.7, to: 10.7, doors: [] },
  { axis: "x", at: -1.7, from: -4.3, to: 3.7, doors: [{ c: -0.3, w: 5.0 }] },
  { axis: "x", at: 4.3, from: -6.3, to: 3.7, doors: [{ c: 0.5, w: 1.6 }] },
  { axis: "x", at: 9.3, from: -3.3, to: 3.7, doors: [{ c: 0.2, w: 3.0 }] },
  { axis: "x", at: -6.7, from: -10.7, to: -4.3, doors: [{ c: -7.5, w: 1.6 }] },
  { axis: "x", at: 3.3, from: -10.7, to: -4.3, doors: [{ c: -7.5, w: 2.0 }] },
  { axis: "x", at: 7.8, from: -10.7, to: -3.3, doors: [{ c: -8.4, w: 2.0 }] },
];

/**
 * Openings in the exterior walls. ``wall`` is the side, ``c`` the centre along
 * it (x for south/north, z for west/east), ``w`` the width, ``y0``/``y1`` the
 * sill and head, ``door`` marks a door and ``frosted`` a privacy pane.
 */
export const OPENINGS = [
  [
    { wall: "south", c: 3.7, w: 2.4, y0: 0, y1: 3.1, door: true, main: true },
    { wall: "south", c: 1.9, w: 0.8, y0: 0, y1: 3.1 },
    { wall: "south", c: 5.5, w: 0.8, y0: 0, y1: 3.1 },
    { wall: "south", c: -2.4, w: 1.4, y0: 2.2, y1: 3.4 },
    { wall: "south", c: 8.7, w: 0.7, y0: 1.5, y1: 2.7, frosted: true },
    { wall: "south", c: 12.4, w: 1.1, y0: 1.2, y1: 2.5 },
    { wall: "west", c: -7.5, w: 3.8, y0: 0, y1: 3.4 },
    { wall: "west", c: -0.3, w: 7.2, y0: 0, y1: 3.6 },
    { wall: "north", c: -10.7, w: 3.8, y0: 0, y1: 3.4 },
    { wall: "north", c: -1.7, w: 7.6, y0: 0, y1: 3.7 },
    { wall: "north", c: 5.5, w: 1.2, y0: 0, y1: 2.6, door: true },
    { wall: "north", c: 11.2, w: 4.2, y0: 0, y1: 3.4 },
    { wall: "east", c: -7.0, w: 4.2, y0: 0, y1: 3.4 },
    { wall: "east", c: -1.0, w: 2.0, y0: 0.9, y1: 2.7 },
    { wall: "east", c: 2.3, w: 1.1, y0: 0, y1: 2.5, door: true },
    { wall: "east", c: 8.7, w: 1.1, y0: 0, y1: 2.5, door: true },
  ],
  [
    { wall: "south", c: -10, w: 4.0, y0: 0, y1: 3.0 },
    { wall: "south", c: -4, w: 4.0, y0: 0, y1: 3.0 },
    { wall: "south", c: 3.7, w: 5.0, y0: 0, y1: 3.0 },
    { wall: "south", c: 11, w: 4.0, y0: 0, y1: 3.0 },
    { wall: "west", c: -6.5, w: 4.0, y0: 0, y1: 3.0 },
    { wall: "west", c: 4.5, w: 4.0, y0: 0, y1: 3.0 },
    { wall: "north", c: -8, w: 5.0, y0: 0, y1: 3.0 },
    { wall: "north", c: 1, w: 4.0, y0: 0, y1: 3.0 },
    { wall: "north", c: 10, w: 5.0, y0: 0, y1: 3.0 },
    { wall: "east", c: -6.5, w: 4.0, y0: 0, y1: 3.0 },
    { wall: "east", c: 4.5, w: 4.0, y0: 0, y1: 3.0 },
  ],
  [
    { wall: "south", c: -6, w: 5.0, y0: 0.6, y1: 2.6 },
    { wall: "south", c: 6, w: 5.0, y0: 0.6, y1: 2.6 },
    { wall: "north", c: -5, w: 5.0, y0: 0.6, y1: 2.6 },
    { wall: "north", c: 5, w: 5.0, y0: 0.6, y1: 2.6 },
  ],
];

/** The stair: one straight flight in the lounge, rising north to the first-floor landing. */
export const STAIRS = {
  x0: -0.4, x1: 1.1,
  zBottom: 3.0, zTop: -2.2,
  steps: 21,                // risers; the top step is the first floor
  hole: [-0.5, 1.2, -2.3, 3.2],
  entry: [0.35, 3.7],       // ground floor, just before the first step
  exit: [0.35, -2.9],       // first floor, just past the last step
  flights: [{
    from: 0, to: 1, entry: [0.35, 3.7], exit: [0.35, -2.9], bottom: [0.35, 3.0], top: [0.35, -2.2],
  }],
};

/** The main entrance: a recessed white door in the south wall. */
export const DOOR = { x: 3.7, z: 11, width: 2.4, height: 3.1 };

/** Where EON walks when it steps out: the porch, the entrance court and the lawn. */
export const OUTSIDE_SPOTS = [[3.7, 10.2], [3.7, 12.4], [3.7, 16.0], [5.4, 21.0]];

/** Bounds of the walkable floor inside the mansion. */
export const WALK_BOUNDS = { x0: -14.7, x1: 14.7, z0: -10.7, z1: 10.7 };

/** The first floor's landing, the only furnished part of the upper level in this phase. */
export const LANDING = { rect: [-5.7, 1.3, -3.8, 2.7], label: "Landing lounge" };

/** Furniture footprints [x0, x1, z0, z1], the single source for walker and builders. */
export const F = {
  // living room
  sofa: [-10.7, -5.7, 1.6, 2.6],
  coffeeTable: [-9.4, -7.0, -1.0, 0.0],
  armchairWest: [-12.9, -11.7, -2.0, -0.6],
  armchairEast: [-4.9, -3.7, -1.4, 0.0],
  fireplace: [-9.9, -6.5, -4.3, -3.7],
  livingLamp: [-4.2, -3.6, 1.6, 2.2],
  livingPlantA: [-14.4, -13.6, -3.9, -3.1],
  livingPlantB: [-14.4, -13.6, 2.9, 3.6],
  // foyer
  console: [0.2, 0.8, 7.5, 9.5],
  bench: [6.3, 7.0, 8.4, 10.4],
  foyerPlantA: [6.3, 7.0, 3.9, 4.6],
  foyerPlantB: [0.3, 1.0, 10.0, 10.6],
  // lounge
  loungePouf: [-1.5, -0.9, -3.6, -3.0],
  loungePlant: [3.5, 4.2, -4.2, -3.5],
  // dining
  diningTable: [5.3, 8.3, -0.9, 1.3],
  sideboard: [7.0, 9.1, -3.3, -2.7],
  // kitchen
  island: [10.8, 13.6, -0.8, 0.8],
  kitchenNorth: [9.5, 14.4, -3.3, -2.6],
  kitchenWest: [9.3, 9.8, 1.6, 3.6],
  kitchenSouth: [9.4, 11.2, 3.1, 3.7],
  // breakfast
  breakfastTable: [9.8, 12.2, -8.2, -5.8],
  windowSeat: [13.9, 14.7, -10.0, -4.0],
  // pantry
  pantryShelves: [4.4, 7.7, -6.3, -5.8],
  // cinema
  cinemaBack: [-12.2, -7.5, 4.6, 5.6],
  cinemaFront: [-12.2, -7.5, 7.4, 8.4],
  // utility
  utilityTank: [-4.9, -3.4, 9.7, 10.7],
  utilityRack: [-1.8, 0.1, 9.8, 10.7],
  // reading room
  bookcaseA: [-14.6, -10.6, -5.0, -4.3],
  bookcaseB: [-8.4, -6.8, -5.0, -4.3],
  readingDesk: [-12.4, -9.0, -10.6, -9.7],
  readingChair: [-11.5, -10.3, -9.6, -8.6],
  readingTable: [-10.0, -8.0, -7.6, -6.4],
  readingArmchair: [-14.5, -13.2, -7.9, -6.5],
  // conservatory
  conservatoryCluster: [-3.6, -0.4, -8.6, -6.4],
  conservatoryPlantA: [-6.5, -5.5, -10.6, -9.6],
  conservatoryPlantB: [2.2, 3.1, -10.6, -9.7],
  // first-floor landing
  landingSofa: [-4.8, -2.2, 0.4, 1.4],
  landingPlant: [-5.5, -4.7, -3.6, -2.8],
};

const pad = (r, p) => [r[0] - p, r[1] + p, r[2] - p, r[3] + p];

/** A thin rectangle for a wall, minus its doors, as walker obstacles. */
function wallRects(part, thickness = PARTITION) {
  const half = thickness / 2;
  const doors = [...part.doors].sort((a, b) => a.c - b.c);
  const rects = [];
  let cursor = part.from;
  const push = (a, b) => {
    if (b - a < 0.05) return;
    rects.push(part.axis === "z" ? [a, b, part.at - half, part.at + half] : [part.at - half, part.at + half, a, b]);
  };
  for (const d of doors) { push(cursor, d.c - d.w / 2); cursor = d.c + d.w / 2; }
  push(cursor, part.to);
  return rects;
}

/** The exterior wall segments, as walker obstacles (doors and windows are walls to the walker, except doors). */
function exteriorRects() {
  const { x0, x1, z0, z1 } = MANSION;
  const sides = {
    south: { axis: "z", at: z1, from: x0, to: x1 },
    north: { axis: "z", at: z0, from: x0, to: x1 },
    west: { axis: "x", at: x0, from: z0, to: z1 },
    east: { axis: "x", at: x1, from: z0, to: z1 },
  };
  return Object.entries(sides).flatMap(([wall, side]) => {
    const doors = OPENINGS[0].filter((o) => o.wall === wall && o.door).map((o) => ({ c: o.c, w: o.w }));
    return wallRects({ ...side, doors }, WALL);
  });
}

const GROUND_FURNITURE = [
  F.coffeeTable, F.armchairWest, F.armchairEast, F.fireplace, F.livingLamp, F.livingPlantA, F.livingPlantB,
  F.console, F.bench, F.foyerPlantA, F.foyerPlantB, F.loungePouf, F.loungePlant,
  F.diningTable, F.sideboard, F.island, F.kitchenNorth, F.kitchenWest, F.kitchenSouth,
  F.breakfastTable, F.windowSeat, F.pantryShelves, F.cinemaBack, F.cinemaFront,
  F.utilityTank, F.utilityRack, F.bookcaseA, F.bookcaseB, F.readingDesk, F.readingChair,
  F.readingTable, F.readingArmchair, F.conservatoryCluster, F.conservatoryPlantA, F.conservatoryPlantB,
  F.sofa,
];

const STAIR_BLOCK = [STAIRS.x0 - 0.05, STAIRS.x1 + 0.05, STAIRS.zTop - 0.1, STAIRS.zBottom + 0.1];

/** Rectangles EON must walk around, per floor: [x0, x1, z0, z1]. */
export const OBSTACLES_BY_FLOOR = [
  [
    ...GROUND_FURNITURE,
    STAIR_BLOCK,
    ...PARTITIONS.flatMap((p) => wallRects(p)),
    ...exteriorRects(),
  ],
  [
    F.landingSofa, F.landingPlant,
    [STAIRS.hole[0], STAIRS.hole[1], STAIRS.hole[2], STAIRS.hole[3]],
    [MANSION.x0, MANSION.x1, MANSION.z0 - 0.0, MANSION.z0 + WALL],
    [MANSION.x0, MANSION.x1, MANSION.z1 - WALL, MANSION.z1],
    [MANSION.x0, MANSION.x0 + WALL, MANSION.z0, MANSION.z1],
    [MANSION.x1 - WALL, MANSION.x1, MANSION.z0, MANSION.z1],
  ],
  [],
];

/** The ground floor's rectangles, kept for callers that only know one floor. */
export const OBSTACLES = OBSTACLES_BY_FLOOR[0];

/** Where EON stands for each task, and what it looks at there. ``floor`` defaults to 0. */
export const STATIONS = {
  home: { at: [3.7, 6.6], look: [3.7, 10] },
  bed: { at: [-8.2, 0.7], look: [-8.2, 2.1] },
  library: { at: [-12.6, -5.8], look: [-12.6, -4.3] },
  telescope: { at: [-12.8, 0.7], look: [-15, 0.7] },
  records: { at: [-9.85, 6.5], look: [-9.85, 10.7] },
  fireplace: { at: [-8.2, -2.4], look: [-8.2, -4.2] },
  door: { at: [3.7, 9.5], look: [3.7, 11] },
  switches: { at: [1.6, 10.1], look: [1.6, 11] },
  clock: { at: [1.6, 8.6], look: [0.2, 8.6] },
  phone: { at: [1.6, 7.4], look: [0.5, 7.4] },
  weather: { at: [3.2, -2.2], look: [4.3, -2.2] },
  board: { at: [3.2, 2.4], look: [4.3, 2.4] },
  window: { at: [-12.8, 0.7], look: [-15, 0.7] },
  sofa: { at: [-8.2, 0.7], look: [-8.2, 2.1] },
  armchair: { at: [-4.1, 0.9], look: [-4.3, -0.7] },
  taj: { at: [-12.6, 3.0], look: [-12.6, 3.7] },
  krishna: { at: [-5.8, -3.1], look: [-5.8, -4.3] },
  plant: { at: [-12.8, -2.9], look: [-14.4, -3.5] },
  tv: { at: [-9.85, 6.5], look: [-9.85, 10.7] },
  cinema: { at: [-9.85, 6.5], look: [-9.85, 10.7] },
  computer: { at: [-8.2, -8.6], look: [-10.7, -10.0] },
  books: { at: [-12.6, -5.8], look: [-12.6, -4.3] },
  reading: { at: [-12.2, -8.6], look: [-14, -7.2] },
  kitchen: { at: [12.2, 1.8], look: [12.2, 0] },
  dining: { at: [6.8, 2.5], look: [6.8, 0.2] },
  tea: { at: [11.0, -4.6], look: [11.0, -7] },
  conservatory: { at: [-2.0, -5.5], look: [-2.0, -8.5] },
  utility: { at: [-2.5, 8.0], look: [-2.5, 10.7] },
  landing: { floor: 1, at: [-1.2, -2.5], look: [-1.2, -0.5] },
  landingsofa: { floor: 1, at: [-3.5, -0.6], look: [-3.5, 0.9] },
};

/** Where EON sits. ``heading`` is the way it faces: atan2(dx, dz). ``y`` is above that floor. */
export const SEATS = {
  sofa: { floor: 0, x: -8.2, y: 0.52, z: 2.1, heading: Math.PI },
  armchair: { floor: 0, x: -4.3, y: 0.5, z: -0.7, heading: -Math.PI / 2 },
  desk: { floor: 0, x: -10.9, y: 0.52, z: -9.1, heading: Math.PI },
  cinema: { floor: 0, x: -9.85, y: 0.52, z: 7.9, heading: 0 },
  reading: { floor: 0, x: -13.9, y: 0.5, z: -7.2, heading: Math.PI / 2 },
  landingsofa: { floor: 1, x: -3.5, y: 0.5, z: 0.9, heading: 0 },
};

/** Which station EON walks to before sitting on each seat. */
export const SEAT_STATIONS = {
  sofa: "sofa", armchair: "armchair", desk: "computer", cinema: "tv",
  reading: "reading", landingsofa: "landingsofa",
};

/** The soft white couch where EON lies down to rest: the living-room sofa. */
export const BED_TOP = { floor: 0, x: -8.2, y: 0.62, z: 2.1, heading: Math.PI };

/** The floor a station is on. */
export const stationFloor = (name) => (STATIONS[name] && STATIONS[name].floor) || 0;

export { pad as padRect };
