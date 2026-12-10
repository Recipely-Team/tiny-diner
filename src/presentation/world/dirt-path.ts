import * as THREE from 'three';
import { toon } from '@presentation/world/materials';
import { ribbon } from '@presentation/world/ribbon';

/**
 * A village footpath (owner 2026-12-10: "roads can be a lot better" — the paths were flat strips
 * with square ends crossing in odd wedges): packed dirt over a soft, darker verge where it wears into
 * the grass, with round ends, so where one path meets another they melt together instead of
 * overlapping as rectangles.
 *
 * @remarks
 * - Three static pieces a path (verge, dirt, two caps each) that the town's merge bakes into the
 *   draws it already has (same toon colours).
 * - `skip` leaves out segments (paths stop at the street's kerb); a skipped end gets no cap.
 */
const darker = (c: number, k: number): number => new THREE.Color(c).lerp(new THREE.Color(0x8fae5a), 0.35).multiplyScalar(k).getHex();

export const dirtPath = (pts: readonly (readonly [number, number])[], width: number, y: number, color: number, steps = 40, skip?: (x: number, z: number) => boolean): THREE.Group => {
  const g = new THREE.Group();
  const verge = darker(color, 0.92);
  g.add(ribbon(pts, width + 0.42, y - 0.0015, verge, steps, skip), ribbon(pts, width, y, color, steps, skip));
  const ends = [pts[0], pts[pts.length - 1]];
  for (const end of ends) {
    if (end === undefined || skip?.(end[0], end[1]) === true) continue;
    for (const [r, h, c] of [[(width + 0.42) / 2, y - 0.0015, verge], [width / 2, y, color]] as const) {
      const cap = new THREE.Mesh(new THREE.CircleGeometry(r, 16), toon(c));
      cap.rotation.x = -Math.PI / 2;
      cap.position.set(end[0], h, end[1]);
      cap.receiveShadow = true;
      g.add(cap);
    }
  }
  return g;
};
