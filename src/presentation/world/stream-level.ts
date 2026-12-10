import * as THREE from 'three';
import { STREAM_LINE } from '@presentation/world/town-layout';
import { insideLake } from '@presentation/world/lake-shape';

/** The valley's centre for the mountains' rise (`mountains.ts` CENTER). */
const VALLEY = { x: -3, z: 3 } as const;

/**
 * How far the stream lies above the lake's levels at (x, z): 0 on the flat valley floor, rising to
 * 0.16 where the foothills begin (radius 58–66 from the valley's centre). Up there the terrain mesh's
 * coarse triangles would poke through water lying at valley level; down here it lies with the lake.
 */
export const streamLift = (x: number, z: number): number => {
  const t = Math.min(1, Math.max(0, (Math.hypot(x - VALLEY.x, z - VALLEY.z) - 58) / 8));
  return 0.16 * t * t * (3 - 2 * t);
};

/** Where the stream's curve first reaches the lake's sand: its mouth. */
export const streamMouth = (): THREE.Vector3 => {
  const curve = new THREE.CatmullRomCurve3(STREAM_LINE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const pts = curve.getSpacedPoints(260);
  return pts.find((p) => insideLake(p.x, p.z, 1.4)) ?? (pts[pts.length - 1] as THREE.Vector3);
};
