import * as THREE from 'three';
import { toon } from '@presentation/world/materials';

/** A ribbon along a smooth curve through `pts` (x, z): a flat strip `width` wide at height `y`; `skip(x, z)` leaves out the stretches where it is true (water). */
export const ribbon = (pts: readonly (readonly [number, number])[], width: number, y: number | ((x: number, z: number) => number), color: number | THREE.Material, steps = 220, skip?: (x: number, z: number) => boolean): THREE.Mesh => {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const p = curve.getSpacedPoints(steps);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let run = 0;
  for (let i = 0; i < p.length; i++) {
    if (i > 0) run += (p[i] as THREE.Vector3).distanceTo(p[i - 1] as THREE.Vector3);
    uv.push(0, run / width, 1, run / width);
    const a = p[Math.max(0, i - 1)] as THREE.Vector3;
    const b = p[Math.min(p.length - 1, i + 1)] as THREE.Vector3;
    const side = new THREE.Vector3(-(b.z - a.z), 0, b.x - a.x).normalize().multiplyScalar(width / 2);
    const c = p[i] as THREE.Vector3;
    const h = typeof y === 'number' ? y : y(c.x, c.z);
    pos.push(c.x + side.x, h, c.z + side.z, c.x - side.x, h, c.z - side.z);
    if (i > 0 && skip?.(c.x, c.z) !== true) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Faces are wound for an upward normal whichever way the curve runs. Judged over all vertices: a
  // path that starts on the street skips its first segment, so vertex 0 has no face and a zero
  // normal — judged on it alone, every path running south faced down and was culled (2026-12-10).
  const n = g.getAttribute('normal');
  let up = 0;
  for (let k = 0; k < n.count; k++) up += n.getY(k);
  if (up < 0) g.setIndex(idx.map((_, k) => idx[k - (k % 3) + (2 - (k % 3))] as number));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, typeof color === 'number' ? toon(color) : color);
  m.receiveShadow = true;
  return m;
};
