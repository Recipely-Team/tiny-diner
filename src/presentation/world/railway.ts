import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';
import { RAIL_LINE } from '@presentation/world/town-layout';
import { riverDist } from '@presentation/world/curves';
import { ribbon } from '@presentation/world/landscape';

/**
 * The railway (owner 2026-11-28: "a train rail and a train that passes sometimes, like the Hogwarts
 * train"): one line sweeping round the south of the valley, out through passes in the mountains at
 * both ends, over the river on a timber trestle with red iron girders.
 *
 * @remarks
 * - **The curve** is `RAIL_CURVE` (centripetal Catmull-Rom through `RAIL_LINE`); the train
 *   (`train.ts`) runs along the same curve, so it always sits on the rails.
 * - **Cheap to draw:** ballast is one ribbon, the 700 sleepers one instanced mesh, each rail one tube.
 * - The track sits above the ground (rails top at `RAIL_TOP`); over the water the ballast stops and
 *   the bridge deck carries the sleepers.
 */
export const RAIL_CURVE = new THREE.CatmullRomCurve3(RAIL_LINE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
export const RAIL_LENGTH = RAIL_CURVE.getLength();
export const RAIL_TOP = 0.24;
const GAUGE = 0.62;

/** Where the line crosses the river (on the drawn curves) and its heading there. */
const crossing = (): { x: number; z: number; heading: number; u: number } | null => {
  const n = 1200;
  let best: { u: number; d: number } | null = null;
  for (let i = 0; i <= n; i++) {
    const p = RAIL_CURVE.getPointAt(i / n);
    const d = riverDist(p.x, p.z);
    if (best === null || d < best.d) best = { u: i / n, d };
  }
  if (best === null || best.d > 2) return null;
  const c = RAIL_CURVE.getPointAt(best.u);
  const t = RAIL_CURVE.getTangentAt(best.u);
  return { x: c.x, z: c.z, heading: Math.atan2(t.x, t.z), u: best.u };
};
export const RAIL_CROSSING = crossing();

const wet = (x: number, z: number): boolean => riverDist(x, z) < 2.4;

/** A rail: a thin steel tube along the curve, offset sideways by `side`. */
const rail = (side: number, steps: number): THREE.Mesh => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const p = RAIL_CURVE.getPointAt(u);
    const t = RAIL_CURVE.getTangentAt(u);
    pts.push(new THREE.Vector3(p.x + t.z * side, RAIL_TOP - 0.04, p.z - t.x * side));
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, 0.045, 4, false);
  const m = new THREE.Mesh(geo, toon(0x8d8fa3));
  m.castShadow = false;
  return m;
};

/** The trestle bridge over the river: a plank deck, red iron girders each side, timber piers. */
const trestle = (x: number, z: number, heading: number): THREE.Group => {
  const g = new THREE.Group();
  const len = 8.5;
  const deck = mesh(new THREE.BoxGeometry(1.9, 0.16, len), 0x9c5b2c, { outline: 0.02 });
  deck.position.y = 0.1;
  g.add(deck);
  for (const side of [-1, 1]) {
    const girder = mesh(new THREE.BoxGeometry(0.14, 0.5, len), 0xc0392b, { outline: 0.02 });
    girder.position.set(side * 1.0, 0.42, 0);
    g.add(girder);
    for (let k = -3; k <= 3; k++) {
      const brace = mesh(new THREE.BoxGeometry(0.08, 0.62, 0.08), 0xa83226, { outline: false });
      brace.position.set(side * 1.0, 0.42, k * 1.15);
      brace.rotation.x = k % 2 === 0 ? 0.6 : -0.6;
      g.add(brace);
    }
  }
  for (const zz of [-2.6, 0, 2.6]) {
    for (const side of [-0.65, 0.65]) {
      const pier = mesh(new THREE.CylinderGeometry(0.13, 0.16, 1.0, 10), 0x7a4524, { outline: 0.015 });
      pier.position.set(side, -0.4, zz);
      g.add(pier);
    }
  }
  g.position.set(x, 0, z);
  g.rotation.y = heading;
  return g;
};

/** The whole line: ballast, sleepers, rails and the river bridge. */
export const buildRailway = (): THREE.Group => {
  const root = new THREE.Group();
  root.userData['dynamic'] = true;
  const pts = RAIL_LINE.map(([x, z]) => [x, z] as const);
  root.add(ribbon(pts, 1.9, 0.02, 0xc4ad8d, 900, wet), ribbon(pts, 1.5, 0.05, 0xb39a7a, 900, wet));
  // Sleepers: one instanced mesh along the whole curve.
  const gap = 0.62;
  const count = Math.floor(RAIL_LENGTH / gap);
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(1.25, 0.1, 0.26), toon(0x8a5a36), count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const p = RAIL_CURVE.getPointAt(u);
    const t = RAIL_CURVE.getTangentAt(u);
    q.setFromAxisAngle(up, Math.atan2(t.x, t.z));
    sleepers.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, wet(p.x, p.z) ? 0.2 : 0.1, p.z), q, one));
  }
  sleepers.instanceMatrix.needsUpdate = true;
  sleepers.frustumCulled = false;
  root.add(sleepers);
  const steps = Math.round(RAIL_LENGTH / 0.8);
  root.add(rail(GAUGE / 2, steps), rail(-GAUGE / 2, steps));
  if (RAIL_CROSSING !== null) root.add(trestle(RAIL_CROSSING.x, RAIL_CROSSING.z, RAIL_CROSSING.heading));
  return root;
};
