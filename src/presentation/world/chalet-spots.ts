import { mountainAt } from '@presentation/world/mountains';
import { DINER, FARM, MILL, ORCHARD, PIZZA, SHOPS, RAIL_LINE, ROAD_LINE, SQUARE, STATION, STREAM_LINE, inLake, nearFalls } from '@presentation/world/town-layout';
import { LANE, onCottage } from '@presentation/world/village-plan';
import { RIVER_LINE, distTo } from '@presentation/world/valley';

const hash = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Clear of the roads, the river, the railway and the town's built places. */
export const open = (x: number, z: number, margin: number): boolean => {
  if (distTo(ROAD_LINE, x, z) < 2.2 + margin || distTo(RIVER_LINE, x, z) < 3 + margin || distTo(RAIL_LINE, x, z) < 2.4 + margin || distTo(STREAM_LINE, x, z) < 2.4 + margin) return false;
  const inBox = (x0: number, x1: number, z0: number, z1: number): boolean => x > x0 - margin && x < x1 + margin && z > z0 - margin && z < z1 + margin;
  if (onCottage(x, z, margin + 1) || distTo(LANE, x, z) < 1.2 + margin) return false;
  if (inBox(DINER.x0, DINER.x1, DINER.z0, DINER.terraceZ1) || inBox(PIZZA.x0, PIZZA.x1, PIZZA.z0, PIZZA.z1) || inBox(FARM.x0, FARM.x1, FARM.z0, FARM.z1)) return false;
  if (Math.hypot(x - SQUARE.fountain.x, z - SQUARE.fountain.z) < 4.6 + margin) return false;
  if (inLake(x, z, margin + 1) || nearFalls(x, z, margin)) return false;
  // No wildflowers or houses on the orchard, the shops' plots or round the windmill.
  if (inBox(ORCHARD.x0, ORCHARD.x1, ORCHARD.z0, ORCHARD.z1) || inBox(SHOPS.x0, SHOPS.x1, SHOPS.z0, SHOPS.z1) || Math.hypot(x - MILL.x, z - MILL.z) < 2.6 + margin) return false;
  return Math.hypot(x - STATION.x, z - STATION.z) > 8 + margin;
};

/** Where a chalet (or the church) stands on the foothills; `s` its scale, `rot` its turn. */
interface ChaletSpot {
  readonly x: number;
  readonly z: number;
  readonly h: number;
  readonly s: number;
  readonly rot: number;
  readonly church: boolean;
}

let spots: readonly ChaletSpot[] | null = null;
/**
 * The foothill chalets' spots, worked out once: open, gentle ground 44–90 m out, 9 m apart, facing
 * the valley's middle. Shared so the forests keep off them (owner 2026-12-10: trees grew through
 * a chalet's roof — "the houses too ugly").
 */
export const chaletSpots = (): readonly ChaletSpot[] => {
  if (spots !== null) return spots;
  const out: ChaletSpot[] = [];
  for (let n = 0; n < 4000 && out.length < 14; n++) {
    const a = hash(n, 7) * Math.PI * 2;
    const r = 44 + hash(n, 8) * 46;
    const x = -3 + Math.cos(a) * r;
    const z = 3 + Math.sin(a) * r * 0.85;
    if (!open(x, z, 4) || out.some((p) => Math.hypot(p.x - x, p.z - z) < 9)) continue;
    const h = mountainAt(x, z);
    const slope = Math.abs(mountainAt(x + 2, z) - h) + Math.abs(mountainAt(x, z + 2) - h);
    if (h > 9 || slope > 1.4) continue;
    out.push({ x, z, h, s: 1.15 + hash(n, 9) * 0.3, rot: Math.atan2(-3 - x, 3 - z), church: out.length === 5 });
  }
  return (spots = out);
};

/** Whether (x, z) is within `m` metres of a chalet's middle (trees keep off). */
export const nearChalet = (x: number, z: number, m: number): boolean => chaletSpots().some((p) => Math.hypot(p.x - x, p.z - z) < m);
