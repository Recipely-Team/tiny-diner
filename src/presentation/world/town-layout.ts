import * as THREE from 'three';

/**
 * The town's map (2026-11-27 redesign, owner: "burger place should be separated from market,
 * plants should be on a farm"; then "the chef can walk anywhere", "the road is too straight", "make
 * mountains and rivers around the map"). One file of numbers that the scenery, the garden, the
 * yard's places and the walking grid all read, so nothing drifts apart.
 *
 * @remarks
 * - **Lynch's five elements** (ROADMAP D14): a winding main street (path), districts (the burger
 *   place, the farm, the market square, the restaurant row), fences and hedges (edges), the square
 *   (node), the fountain, the barn and the burger sign (landmarks).
 * - **Walking anywhere:** `NAV` is a grid over the town with every building, fence, bed, tree and
 *   prop as an obstacle; a tap anywhere walks the chef there around them (`domain/town/nav.ts`).
 * - The burger place's room keeps its own coordinates (x −5.2…4.45, z −4.2…3.95); its front
 *   terrace runs to the street.
 */
/**
 * Where each district stands (owner 2026-12-10: "buildings are too close … look what ChatGPT
 * generated as a map", `docs/concepts/map.jpg`): the restaurants along the north side of the main
 * street; across it, set back with room between them, the farm (south-west, under the pizza place),
 * the orchard (middle), the market square with its shops (south-east, under the burger place); the
 * station further south on the railway, the windmill in the south-east meadow. Each district is
 * drawn in its own frame and placed by one offset here, so moving a district is one line.
 */
export const DISTRICT = {
  farm: { x: -12, z: 5 },
  market: { x: 4, z: 5 },
  station: { x: 0, z: 6 },
} as const;
const F = DISTRICT.farm;
const M = DISTRICT.market;
const ST = DISTRICT.station;

/** The main street: where it runs through town (its centre line wobbles, `roadZ`) and its width. */
export const ROAD = { z: 6.35, width: 1.6, x0: -15.6, x1: 8.4 } as const;

/** The main street's centre line, far beyond the town both ways (it comes from and goes somewhere). */
export const ROAD_LINE: readonly (readonly [number, number])[] = [
  [-190, 58], [-110, 34], [-70, 22], [-44, 14], [-28, 9.6], [-19.5, 7.4], [-14, 6.6], [-9.5, 6.15], [-5, 6.5], [-0.5, 6.2], [4, 6.45], [7.6, 6.0], [11.5, 4.4], [17, 1.6], [26, -2.6], [46, -10], [70, -18], [110, -30], [190, -55],
];

/** The railway round the south of the valley, out through mountain passes at both ends (`railway.ts`). */
export const RAIL_LINE: readonly (readonly [number, number])[] = [
  [-200, 74], [-120, 56], [-62, 41], [-30, 36], [-5, 34.5], [20, 32.5], [42, 25], [70, 11], [120, -6], [200, -22],
];

/**
 * The railway station south of the town (`station.ts`): its platform's middle, turned to the line
 * (`yaw`), `len` along the rails and `depth` across, deck `top` high with a `ramp` at the west
 * (town) end; the house sits behind it (platform frame). The rails run `rail` in front of the middle.
 */
export const STATION = { x: 4 + ST.x, z: 25.75 + ST.z, yaw: 0.08, len: 11, depth: 2.3, top: 0.3, ramp: 1.2, rail: 2.05, bridgeX: 4.45, house: { x: 1.5, z: -2.3, w: 4.0, d: 2.3 } } as const;

/** (x, z) in the platform's own frame (x along the rails, +z toward them). */
export const stationLocal = (x: number, z: number): { x: number; z: number } => {
  const dx = x - STATION.x;
  const dz = z - STATION.z;
  const c = Math.cos(STATION.yaw);
  const s = Math.sin(STATION.yaw);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
};

/** A point of the platform's frame in the world. */
export const stationWorld = (lx: number, lz: number): { x: number; z: number } => {
  const c = Math.cos(STATION.yaw);
  const s = Math.sin(STATION.yaw);
  return { x: STATION.x + lx * c + lz * s, z: STATION.z - lx * s + lz * c };
};

/** The path from the fountain square down to the platform's ramp. */
export const STATION_PATH: readonly (readonly [number, number])[] = [[1.9 + M.x, 13.0 + M.z], [4.6, 22.6], [1.8, 26.8], [-2.2, 25.6 + ST.z], [-0.9, 26.1 + ST.z]];

/**
 * The waterfall's cliff band far off in the northern foothills (`waterfall.ts`): an arc round the
 * valley's middle (`cx`, `cz`) at radius `r`, centred on `angle` (0 = south, π = north) and `half`
 * radians either side; the middle slab is `h` tall and carries the fall.
 */
export const FALLS = { cx: -3, cz: 3, angle: Math.PI + 0.28, r: 84, half: 0.3, h: 16 } as const;

/** A point on the waterfall's arc: angle `a`, radius `r` round the valley's middle. */
export const fallsSpot = (a: number, r: number): { x: number; z: number } => ({ x: FALLS.cx + Math.sin(a) * r, z: FALLS.cz + Math.cos(a) * r });

/** In front of, on or just behind the cliff band (nothing else is placed there). */
export const nearFalls = (x: number, z: number, margin = 0): boolean => {
  const dx = x - FALLS.cx;
  const dz = z - FALLS.cz;
  const r = Math.hypot(dx, dz);
  const da = Math.atan2(Math.sin(Math.atan2(dx, dz) - FALLS.angle), Math.cos(Math.atan2(dx, dz) - FALLS.angle));
  return Math.abs(da) < FALLS.half + 0.06 && r > FALLS.r - 16 - margin && r < FALLS.r + 9 + margin;
};

/**
 * The waterfall's water (owner 2026-12-10: "waterfall should go in a lake and there can be river,
 * because where all that water goes is unknown"): a plunge pool at the foot of the fall, and a
 * stream that runs from it down the foothills into the alpine lake (which feeds the river).
 */
export const POOL = { x: -24.4, z: -69.5, rx: 6.5, rz: 4.2 } as const;
export const STREAM_LINE: readonly (readonly [number, number])[] = [
  [-24.4, -69.5], [-22.5, -61], [-24.5, -52], [-21.5, -43], [-23, -33], [-19.8, -25], [-19.2, -17.5], [-19, -14],
];

/** The alpine lake the river opens into, north-west of the town (`alpine.ts`): an ellipse. */
export const LAKE = { x: -19, z: -12.8, rx: 8, rz: 4.6 } as const;

/** Whether (x, z) is in the lake (or the waterfall's pool and stream), or within `margin` of its shore. */
export const inLake = (x: number, z: number, margin = 0): boolean =>
  Math.hypot((x - LAKE.x) / (LAKE.rx * 1.23 + margin), (z - LAKE.z) / (LAKE.rz * 1.23 + margin)) < 1 || inStream(x, z, margin);

/** Whether (x, z) is in the waterfall's pool or its stream, or within `margin` of their banks. */
export const inStream = (x: number, z: number, margin = 0): boolean => {
  if (Math.hypot((x - POOL.x) / (POOL.rx * 1.2 + margin), (z - POOL.z) / (POOL.rz * 1.2 + margin)) < 1) return true;
  for (let i = 1; i < STREAM_LINE.length; i++) {
    const [ax, az] = STREAM_LINE[i - 1] as readonly [number, number];
    const [bx, bz] = STREAM_LINE[i] as readonly [number, number];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    if (Math.hypot(x - (ax + (bx - ax) * t), z - (az + (bz - az) * t)) < 1.8 + margin) return true;
  }
  return false;
};

/** The windmill on the south meadow, its sails turned toward the town (`landmarks.ts`). */
export const MILL = { x: 14.5, z: 22.5, faces: -2.2, r: 1.75 } as const;
/** The cave where the path past the footbridge ends, its mouth toward the town. */
export const CAVE = { x: 11.5, z: -21.5, faces: -0.4, r: 4.2 } as const;

/** The street's centre z at `x` (piecewise linear along `ROAD_LINE`). */
export const roadZ = (x: number): number => {
  for (let i = 1; i < ROAD_LINE.length; i++) {
    const a = ROAD_LINE[i - 1] as readonly [number, number];
    const b = ROAD_LINE[i] as readonly [number, number];
    if (x <= b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  }
  return ROAD.z;
};

/**
 * The burger place: the kitchen and, past the service counter, the dining room with the guests'
 * tables (owner: "tables and customers should be inside"); its door opens into the dining room.
 */
export const DINER = {
  x0: -5.3,
  x1: 6.9,
  z0: -4.3,
  z1: 4.0,
  /** The front terrace between the building and the street (planters, a mat; no tables). */
  terraceZ1: 5.45,
  /** Where the chef stands outside the door, and the door itself (into the dining room). */
  door: new THREE.Vector3(5.6, 0, 4.85),
  doorX: 5.6,
  /** The burger on a pole at the terrace's street corner. */
  pole: new THREE.Vector3(-5.8, 0, 4.9),
  /** Café tables on the terrace, under the first two front windows (concept burger.jpg). */
  cafe: [new THREE.Vector3(-1.5, 0, 4.58), new THREE.Vector3(0.82, 0, 4.58)],
} as const;

/** The farm, across the street on the left: a fenced field with the beds in a grid and a barn. */
export const FARM = {
  x0: -15.0 + F.x,
  x1: -2.8 + F.x,
  z0: 7.75 + F.z,
  z1: 15.3 + F.z,
  /** The gate on the field's street side. */
  gateX: -3.45 + F.x,
  /** Bed 0's centre, then columns / rows apart (rows of three; up to nine beds). */
  bedX0: -9.6 + F.x,
  bedZ0: 9.35 + F.z,
  pitchX: 2.3,
  pitchZ: 2.25,
  cols: 3,
  barn: new THREE.Vector3(-13.2 + F.x, 0, 13.0 + F.z),
  scarecrow: new THREE.Vector3(-13.2 + F.x, 0, 9.4 + F.z),
} as const;

/** The orchard between the farm and the square (map.jpg's middle): fruit trees in rows on a meadow, a path through. */
export const ORCHARD = { x0: -12.0, x1: -1.6, z0: 9.6, z1: 17.0, rows: 3, cols: 4 } as const;

/** The market square, across the street on the right: a plaza around a fountain. */
export const SQUARE = {
  x0: -1.4 + M.x,
  x1: 5.4 + M.x,
  z0: 7.65 + M.z,
  z1: 13.25 + M.z,
  fountain: new THREE.Vector3(1.9 + M.x, 0, 10.45 + M.z),
  fountainR: 1.05,
  stall: new THREE.Vector3(4.6 + M.x, 0, 10.05 + M.z),
  mailbox: new THREE.Vector3(-0.3 + M.x, 0, 9.6 + M.z),
} as const;

/** The three old-town shop houses behind the market stall, their fronts toward the square (`market-shops.ts`). */
export const SHOPS = { x0: 6.7 + M.x, x1: 8.5 + M.x, z0: 8.4 + M.z, z1: 13.4 + M.z } as const;

/**
 * The pizza place (owner 2026-12-10: "why is the pizza place in the burger place"; "places are too
 * close, add yards between them"): a restaurant as big as the burger place, west of it past a
 * garden yard. Its room is the burger place's room moved by `PIZZA_SITE` — for a pizza day the
 * stage moves the world the other way, so the room's own coordinates never change (`stage.ts`).
 */
export const PIZZA_SITE = new THREE.Vector3(-19, 0, 0);
const pizzaDoor = new THREE.Vector3(DINER.doorX + PIZZA_SITE.x, 0, DINER.door.z);
export const PIZZA = {
  x0: DINER.x0 + PIZZA_SITE.x,
  x1: DINER.x1 + PIZZA_SITE.x,
  z0: DINER.z0,
  z1: DINER.z1,
  terraceZ1: DINER.terraceZ1,
  body: { x0: DINER.x0 + PIZZA_SITE.x, x1: DINER.x1 + PIZZA_SITE.x, z0: DINER.z0, z1: DINER.z1 },
  /** Where the chef stands outside its door (the door opens into the dining room, as the burger place's). */
  spot: pizzaDoor,
  /** The menu board on its terrace, left of the door. */
  board: new THREE.Vector3(pizzaDoor.x - 1.9, 0, DINER.z1 + 0.75),
} as const;

/** The garden yard between the two restaurants (grass, flowers, trees; owner: "add yards between them"). */
export const YARD_GAP = { x0: PIZZA.x1, x1: DINER.x0 } as const;

/**
 * The square's benches (owner 2026-11-27: "the user should be able to sit on benches"): on its south
 * side facing the fountain. `rot` turns a bench (its seat faces local +z); `spot` is where the chef
 * stands before sitting down.
 */
export const BENCHES = [0.3, 0.7].map((k) => {
  const a = Math.PI * k;
  const r = Math.min(SQUARE.x1 - SQUARE.x0, SQUARE.z1 - SQUARE.z0) / 2 - 0.55;
  const x = SQUARE.fountain.x + Math.cos(a) * r;
  const z = SQUARE.fountain.z + Math.sin(a) * r;
  return { x, z, rot: -a - Math.PI / 2, spot: new THREE.Vector3(x - Math.cos(a) * 0.66, 0, z - Math.sin(a) * 0.66) };
});

/** Trees inside the town (x, z, size): edges and corners, never on a path, a bed or the square. */
export const TREES: readonly (readonly [number, number, number])[] = [
  [-9.4, -3.0, 0.9], [-7.2, -3.5, 0.8], [-9.7, 0.5, 0.8], [-6.9, 0.2, 0.75], [-26.6, -2.6, 1.0], [-26.8, 3.4, 0.9], [10.4, -3.0, 1.0],
  // Round the square and its shops, and along the farm's road side (re-spaced 2026-12-10).
  [14.6, 12.0, 1.1], [15.2, 17.2, 0.9], [11.6, 20.8, 0.85], [1.6, 19.6, 1.0], [0.4, 13.2, 0.85], [-13.5, 10.4, 0.85],
];

/**
 * Village cottages (ChatGPT review 2026-12-10: "add more houses … too much empty green"): small
 * Swedish houses along the village lane, each facing it (`rot`: 0 faces +z, π faces −z). The
 * footprint (`w` × `d`, before turning) is what the chef walks round and the camera keeps out of.
 */
export const COTTAGES: readonly { readonly x: number; readonly z: number; readonly rot: number; readonly w: number; readonly d: number; readonly wall: number }[] = [
  { x: -19.5, z: 25.2, rot: Math.PI, w: 4.2, d: 3.0, wall: 0xb8432f },
  { x: -10.5, z: 25.0, rot: Math.PI, w: 3.8, d: 3.0, wall: 0xe9c25a },
  { x: -3.2, z: 23.6, rot: Math.PI, w: 4.0, d: 3.0, wall: 0x9fbf8e },
  { x: 18.6, z: 11.6, rot: -Math.PI / 2, w: 3.8, d: 3.0, wall: 0xb8432f },
  { x: 8.6, z: 25.6, rot: Math.PI, w: 3.6, d: 2.8, wall: 0xf1e6d2 },
];

/** A cottage's ground box (axis-aligned; cottages turn by quarter turns). */
export const cottageBox = (c: (typeof COTTAGES)[number]): { x0: number; x1: number; z0: number; z1: number } => {
  const side = Math.abs(Math.sin(c.rot)) > 0.5;
  const hw = (side ? c.d : c.w) / 2;
  const hd = (side ? c.w : c.d) / 2;
  return { x0: c.x - hw, x1: c.x + hw, z0: c.z - hd, z1: c.z + hd };
};

/** Whether (x, z) is on a cottage's plot (its box grown by `margin`). */
export const onCottage = (x: number, z: number, margin = 0): boolean =>
  COTTAGES.some((c) => {
    const b = cottageBox(c);
    return x > b.x0 - margin && x < b.x1 + margin && z > b.z0 - margin && z < b.z1 + margin;
  });

/** The village lane: from the farm's south side past the orchard and the cottages to the square. */
export const LANE: readonly (readonly [number, number])[] = [[-21.5, 21.6], [-15, 22.0], [-10.5, 22.4], [-6.6, 20.8], [-3.2, 21.0], [0.6, 19.2], [3.4, 16.6]];

/** The orchard's fruit trees (x, z), in rows with a grass aisle down the middle. */
export const ORCHARD_TREES: readonly (readonly [number, number])[] = (() => {
  const o = ORCHARD;
  const out: [number, number][] = [];
  for (let r = 0; r < o.rows; r++) {
    for (let c = 0; c < o.cols; c++) {
      // Two columns each side of the middle aisle, a crown's width off the fence.
      const cx = (o.x0 + o.x1) / 2;
      const x = [o.x0 + 1.4, cx - 1.7, cx + 1.7, o.x1 - 1.4][c] ?? cx;
      out.push([x, o.z0 + 1.5 + (r * (o.z1 - o.z0 - 3.0)) / (o.rows - 1)]);
    }
  }
  return out;
})();

/** The whole town the yard camera may show: from the river and the mountains' feet to the farm's back fence. */
export const TOWN_BOX = new THREE.Box3(new THREE.Vector3(-28.0, 0, -9.5), new THREE.Vector3(15.0, 3, 24.0));

/** The footbridge over the river north of the town (the path to it runs up from the main street). */
export const FOOTBRIDGE = { x: 9.0, z: -7.4 } as const;

/** Bed `i`'s centre on the farm (rows of `FARM.cols`). */
export const bedAt = (i: number): THREE.Vector3 =>
  new THREE.Vector3(FARM.bedX0 + (i % FARM.cols) * FARM.pitchX, 0, FARM.bedZ0 + Math.floor(i / FARM.cols) * FARM.pitchZ);

/** Where the chef stands to tend bed `i`: in the aisle on its far side from the street. */
export const bedSpot = (i: number): THREE.Vector3 => {
  const b = bedAt(i);
  return new THREE.Vector3(b.x, 0, b.z - 0.95);
};

