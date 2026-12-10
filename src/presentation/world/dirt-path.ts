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
 * - `skip` trims the path's ends where it is true (the street): the curve is sampled every few
 *   centimetres and cut exactly where it leaves the street, so the path butts squarely onto the kerb
 *   (owner 2026-12-10: "roads endings are bad" — cut per coarse segment, they stopped short of the
 *   kerb in a ragged step with a strip of grass between). A trimmed end gets no cap.
 */
const darker = (c: number, k: number): number => new THREE.Color(c).lerp(new THREE.Color(0x8fae5a), 0.35).multiplyScalar(k).getHex();

/** The curve through `pts`, finely sampled, with the stretches at either end where `skip` holds cut off. */
const trimmed = (pts: readonly (readonly [number, number])[], skip: (x: number, z: number) => boolean): { pts: [number, number][]; cutStart: boolean; cutEnd: boolean } => {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const fine = curve.getSpacedPoints(Math.max(8, Math.ceil(curve.getLength() / 0.04))).map((v) => [v.x, v.z] as [number, number]);
  let a = 0;
  let b = fine.length - 1;
  while (a < b && skip(...(fine[a] as [number, number]))) a++;
  while (b > a && skip(...(fine[b] as [number, number]))) b--;
  const keep = fine.slice(a, b + 1);
  // Thinned to about one point every 0.3 m for the ribbon, always keeping both cut ends exactly.
  const every = Math.max(1, Math.round(0.3 / 0.04));
  const out = keep.filter((_, i) => i % every === 0);
  const last = keep[keep.length - 1];
  if (last !== undefined && out[out.length - 1] !== last) out.push(last);
  return { pts: out, cutStart: a > 0, cutEnd: b < fine.length - 1 };
};

export const dirtPath = (pts: readonly (readonly [number, number])[], width: number, y: number, color: number, steps = 40, skip?: (x: number, z: number) => boolean): THREE.Group => {
  const g = new THREE.Group();
  const verge = darker(color, 0.92);
  const cut = skip === undefined ? { pts: pts.map(([x, z]) => [x, z] as [number, number]), cutStart: false, cutEnd: false } : trimmed(pts, skip);
  if (cut.pts.length < 2) return g;
  const n = Math.max(steps, cut.pts.length * 2);
  g.add(ribbon(cut.pts, width + 0.42, y - 0.0015, verge, n), ribbon(cut.pts, width, y, color, n));
  const ends = [cut.cutStart ? undefined : cut.pts[0], cut.cutEnd ? undefined : cut.pts[cut.pts.length - 1]];
  for (const end of ends) {
    if (end === undefined) continue;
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
