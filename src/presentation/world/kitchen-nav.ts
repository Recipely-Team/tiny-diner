import * as THREE from 'three';
import { NavGrid, circle, rect } from '@domain/town/nav';

/**
 * Walking in the kitchen round its counters (2026-11-27, owner: "chef goes inside objects — there
 * should be collision"): the back counter, the left counter, the centre island, the service counter
 * and the bin are obstacles; a cook's walk to a station or a guest goes round them.
 *
 * Numbers mirror `kitchen.ts` (the counters' footprints, top overhang included).
 */
const KITCHEN_NAV = new NavGrid(
  { x0: -5.0, x1: 4.5, z0: -4.0, z1: 4.0 },
  0.15,
  [rect(-4.54, 3.94, -3.99, -2.91), rect(-4.99, -3.91, -2.74, 0.54), rect(-1.34, 1.34, -0.04, 0.94), rect(3.56, 4.44, -3.34, 3.14), circle(-4.4, 2.2, 0.36)],
  0.25,
);

/** The waypoints from `from` to `to` round the counters (just `to` when no way is found). */
export const kitchenPath = (from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] => {
  const path = KITCHEN_NAV.path({ x: from.x, z: from.z }, { x: to.x, z: to.z });
  if (path === null) return [to];
  const out = path.map((p) => new THREE.Vector3(p.x, 0, p.z));
  // The last step goes exactly where it was sent (a station's spot), even if it hugs a counter.
  out[out.length - 1] = to.clone();
  return out;
};
