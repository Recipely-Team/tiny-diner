import { NavGrid, circle } from '@domain/town/nav';
import { CAVE, DINER, ORCHARD, SHOPS, inLake, nearFalls, FARM, FOOTBRIDGE, MILL, PIZZA, RAIL_LINE, ROAD_LINE, SQUARE, STATION, STATION_PATH, stationLocal, stationWorld } from '@presentation/world/town-layout';
import { LANE, onCottage } from '@presentation/world/village-plan';
import { OBSTACLES } from '@presentation/world/town-obstacles';

/**
 * The valley the chef may roam (owner 2026-11-27: "the chef should walk much bigger spaces; the
 * limits shouldn't be too close and straight"): a wide, softly wavy area round the town, over the
 * footbridge and up the far bank, edged by forest. Pure numbers: the walking grid, the forest and
 * the river all read it.
 *
 * @remarks
 * - **Edge:** `edgeOf(x, z)` is under 1 inside; the edge wobbles (a few sine waves round the
 *   centre), so it reads as a meadow's rim, not a fence line.
 * - **River:** its centre line; within 2 of it is water (walkable only on a bridge).
 * - **Forest:** seeded spots just past the edge (the rim) and a few groves in open meadows, all
 *   away from the town, the road and the river. Every spot is also an obstacle.
 */
export const RIVER_LINE: readonly (readonly [number, number])[] = [
  [190, -45], [110, -26], [75, -17], [44, -11.5], [24, -8.2], [10, -7.4], [0, -7.6], [-10, -7.2], [-18, -7.9], [-25, -7.8], [-30.5, -3], [-33, 6], [-34.5, 16], [-37, 32], [-41, 60], [-48, 110], [-62, 190],
];

// Wide enough west for the pizza place and its yard, and south for the re-spaced farm, square and
// windmill (2026-12-10, map.jpg).
const CENTER = { x: -6, z: 5 } as const;
const RADIUS = { x: 29, z: 26 } as const;

/** How far out (x, z) is: under 1 inside the valley's walkable area, 1 on its wavy edge. */
export const edgeOf = (x: number, z: number): number => {
  const dx = (x - CENTER.x) / RADIUS.x;
  const dz = (z - CENTER.z) / RADIUS.z;
  const a = Math.atan2(dz, dx);
  const wobble = 1 + 0.1 * Math.sin(3 * a + 0.7) + 0.06 * Math.sin(5 * a + 2.1) + 0.04 * Math.sin(9 * a);
  return Math.hypot(dx, dz) / wobble;
};

/** Distance from (x, z) to a polyline. */
export const distTo = (line: readonly (readonly [number, number])[], x: number, z: number): number => {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1] as readonly [number, number];
    const [bx, bz] = line[i] as readonly [number, number];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return best;
};

/** The footbridge's arch (`landscape.ts` archBridge: 4.6 long, rising 0.55 in the middle). */
const BRIDGE = { len: 4.6, rise: 0.55, deck: 0.13 } as const;

/**
 * How high the walkable ground is at (x, z): 0 on the land, the deck's height on the footbridge
 * (owner 2026-11-27: "we should walk on the bridge, not inside it").
 */
export const groundAt = (x: number, z: number): number => {
  // Up the station's ramp and along its platform.
  const l = stationLocal(x, z);
  if (Math.abs(l.x) < STATION.len / 2 && Math.abs(l.z) < STATION.depth / 2) {
    const fromEnd = l.x + STATION.len / 2;
    return fromEnd < STATION.ramp ? (STATION.top * fromEnd) / STATION.ramp : STATION.top;
  }
  if (Math.abs(x - FOOTBRIDGE.x) > 1.0) return 0;
  const u = (z - (FOOTBRIDGE.z - BRIDGE.len / 2)) / BRIDGE.len;
  if (u <= 0 || u >= 1) return 0;
  return Math.sin(Math.PI * u) * BRIDGE.rise + BRIDGE.deck;
};

/** Whether (x, z) is on the footbridge's deck (the one dry way over the river in the valley). */
const onBridge = (x: number, z: number): boolean => Math.abs(x - FOOTBRIDGE.x) < 0.75 && Math.abs(z - FOOTBRIDGE.z) < 2.6;

/** Whether the chef may stand at (x, z) as far as the land goes (obstacles aside). */
/** On the station's platform (kept back from its rail-side edge) or the path down to it. */
const toStation = (x: number, z: number): boolean => {
  const l = stationLocal(x, z);
  if (Math.abs(l.x) < STATION.len / 2 - 0.15 && l.z > -STATION.depth / 2 && l.z < STATION.depth / 2 - 0.15) return true;
  return distTo(STATION_PATH, x, z) < 0.95;
};

export const walkableLand = (x: number, z: number): boolean => toStation(x, z) || (edgeOf(x, z) < 1 && !inLake(x, z, 0.3) && (distTo(RIVER_LINE, x, z) > 2.0 || onBridge(x, z)));

const seeded = (seed: number): (() => number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Nothing grows here: the built town (with a margin), the road, the river. */
const clearOfTown = (x: number, z: number): boolean => {
  const inBox = (x0: number, x1: number, z0: number, z1: number, m: number): boolean => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
  if (inBox(FARM.x0, FARM.x1, FARM.z0, FARM.z1, 1.2) || inBox(DINER.x0, DINER.x1, DINER.z0, DINER.terraceZ1, 1.5) || inBox(PIZZA.x0, PIZZA.x1, PIZZA.z0, PIZZA.z1, 1.2)) return false;
  if (Math.hypot(x - SQUARE.fountain.x, z - SQUARE.fountain.z) < 4.5) return false;
  if (onCottage(x, z, 1.6) || distTo(LANE, x, z) < 1.4) return false;
  if (inBox(ORCHARD.x0, ORCHARD.x1, ORCHARD.z0, ORCHARD.z1, 1.0) || inBox(SHOPS.x0, SHOPS.x1, SHOPS.z0, SHOPS.z1, 1.5)) return false;
  if (Math.hypot(x - MILL.x, z - MILL.z) < MILL.r + 3 || Math.hypot(x - CAVE.x, z - CAVE.z) < CAVE.r + 2.5) return false;
  if (inLake(x, z, 1.5) || nearFalls(x, z, 1)) return false;
  if (Math.hypot(x - STATION.x, z - STATION.z) < 9.5 || distTo(STATION_PATH, x, z) < 2.2) return false;
  if (Math.abs(x - FOOTBRIDGE.x) < 1.6 && z < 7 && z > -16) return false;
  return distTo(ROAD_LINE, x, z) > 2.0 && distTo(RIVER_LINE, x, z) > 2.6 && distTo(RAIL_LINE, x, z) > 2.6;
};

export interface TreeSpot {
  readonly x: number;
  readonly z: number;
  readonly s: number;
  /** 0–4: which of the pack's common trees, 5–9: which pine. */
  readonly kind: number;
  /** On the walkable side (or its rim), so drawn as a detailed model and walked round. */
  readonly near: boolean;
}

/** The forest: a rim just past the edge, groves in the meadows, and a far band (cheap shapes). */
export const FOREST: readonly TreeSpot[] = (() => {
  const rnd = seeded(20261127);
  const out: TreeSpot[] = [];
  for (let n = 0; n < 6000 && out.length < 230; n++) {
    const x = -70 + rnd() * 140;
    const z = -30 + rnd() * 90;
    const e = edgeOf(x, z);
    if (!clearOfTown(x, z)) continue;
    const rim = e > 0.97 && e < 1.25;
    const grove = e > 0.55 && e < 0.97 && rnd() < 0.12;
    const far = e >= 1.25 && e < 2.4 && rnd() < 0.5;
    if (!rim && !grove && !far) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.z - z) < (far ? 2.2 : 1.9))) continue;
    // Detailed models only where the chef walks close by (groves and the rim's inner side).
    out.push({ x, z, s: 0.85 + rnd() * 0.45, kind: Math.floor(rnd() * 10), near: grove || (rim && e < 1.1) });
  }
  return out;
})();

/** The station's house, benches, lamps and canopy posts (platform frame → world circles). */
const STATION_SHAPES = (() => {
  const h = STATION.house;
  const out = [];
  for (let x = h.x - h.w / 2 + 0.5; x <= h.x + h.w / 2 - 0.4; x += 0.9) {
    for (const z of [h.z - h.d / 2 + 0.55, h.z + h.d / 2 - 0.55]) {
      const p = stationWorld(x, z);
      out.push(circle(p.x, p.z, 0.75));
    }
  }
  for (const [x, z, r] of [[-0.8, -0.62, 0.42], [2.6, -0.62, 0.42], [-3.9, -0.7, 0.15], [5.3, -0.85, 0.15], [-1.6, -0.75, 0.1], [-1.6, 0.92, 0.1], [3.4, -0.75, 0.1], [3.4, 0.92, 0.1], [-3.0, -0.75, 0.3], [1.0, -0.75, 0.3], [STATION.bridgeX, 0, 0.75], [-1.85, -0.62, 0.42]] as const) {
    const p = stationWorld(x, z);
    out.push(circle(p.x, p.z, r));
  }
  return out;
})();

/**
 * The walking grid over the whole valley (cells of 0.25): the land (`walkableLand`), the town's
 * obstacles and every tree on the walkable side, each padded by the chef's radius.
 */
export const NAV = new NavGrid(
  { x0: -38, x1: 26, z0: -22, z1: 36 },
  0.25,
  [...OBSTACLES, circle(MILL.x, MILL.z, MILL.r), circle(CAVE.x, CAVE.z, CAVE.r), ...STATION_SHAPES, ...FOREST.filter((t) => t.near).map((t) => circle(t.x, t.z, 0.45 * t.s))],
  0.28,
  walkableLand,
);
