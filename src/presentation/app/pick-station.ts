import type * as THREE from 'three';

/**
 * Which station a tap means (owner 2026-12-11: "in the pizza place I click the first plate but it
 * puts it in the second"): the stations' tap boxes stand tall over the counter, so a ray aimed at
 * one plate from the slanted camera crosses the NEXT plate's box first and the first box hit was
 * the wrong one. Of every box the ray crosses, the station whose working spot (its plate, board or
 * pan) lies closest to the ray is the one meant.
 */
export const pickStation = (ray: THREE.Ray, hits: readonly { id: string; spot: THREE.Vector3 }[]): string | null => {
  let best: string | null = null;
  let bestD = Infinity;
  for (const h of hits) {
    const d = ray.distanceSqToPoint(h.spot);
    if (d < bestD) {
      bestD = d;
      best = h.id;
    }
  }
  return best;
};
