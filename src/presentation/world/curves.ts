import * as THREE from 'three';
import { ROAD_LINE } from '@presentation/world/town-layout';
import { RIVER_LINE } from '@presentation/world/valley';

/**
 * The road and the river as they are drawn (owner 2026-11-28: the bridges sat beside the
 * crossing): both are smooth curves through their points (`ribbon` in `landscape.ts`), which bend
 * away from the straight point-to-point lines near every corner. Bridges and "no road in the water"
 * use these samples, never the straight lines.
 */
export const curvePoints = (pts: readonly (readonly [number, number])[], steps: number): THREE.Vector3[] =>
  new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal').getSpacedPoints(steps);

const ROAD = curvePoints(ROAD_LINE, 1400);
const RIVER = curvePoints(RIVER_LINE, 1000);

/** Distance from (x, z) to the drawn river's centre. */
export const riverDist = (x: number, z: number): number => {
  let best = Infinity;
  for (const p of RIVER) best = Math.min(best, (p.x - x) ** 2 + (p.z - z) ** 2);
  return Math.sqrt(best);
};

/** Within this distance of the river the road is not drawn (`landscape.ts`): its bridge spans exactly that gap. */
export const ROAD_WET = 2.15;

/**
 * Where the drawn road crosses the drawn river (owner 2026-11-28: "the bridge is not sitting
 * right"): each crossing spans the road's own gap, from the last dry sample before the water to
 * the first one after it, so the bridge meets both road ends and runs the way the road runs.
 */
export const ROAD_CROSSINGS: readonly { x: number; z: number; heading: number; len: number }[] = (() => {
  const out: { x: number; z: number; heading: number; len: number }[] = [];
  let first = -1;
  ROAD.forEach((p, i) => {
    const wet = riverDist(p.x, p.z) < ROAD_WET;
    if (wet && first < 0) first = i;
    if (wet || first < 0) return;
    const a = ROAD[Math.max(0, first - 1)] as THREE.Vector3;
    const b = ROAD[i] as THREE.Vector3;
    out.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, heading: Math.atan2(b.x - a.x, b.z - a.z), len: a.distanceTo(b) + 0.9 });
    first = -1;
  });
  return out;
})();
