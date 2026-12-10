import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';
import { RAIL_LINE } from '@presentation/world/town-layout';
import { riverDist } from '@presentation/world/curves';
import { ribbon } from '@presentation/world/ribbon';
import { skinBox } from '@presentation/world/swedish-parts';

/**
 * The railway (owner 2026-11-28: "a train rail and a train that passes sometimes, like the Hogwarts
 * train"): one line sweeping round the south of the valley, out through passes in the mountains at
 * both ends, over the river on a riveted plate-girder bridge on stone piers.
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

/**
 * The railway bridge over the river (owner 2026-12-10: "the bridge is too fake" — a plank box with
 * red boards): a riveted plate-girder span in oxide red — a deep web with top and bottom flanges and
 * stiffeners every metre — on stone abutments at both banks and a stone pier with a cutwater in the
 * river, a timber deck for the sleepers, and an iron handrail each side.
 */
const trestle = (x: number, z: number, heading: number): THREE.Group => {
  const g = new THREE.Group();
  const len = 8.5;
  const RED = 0x8e3b2e;
  const RED_DARK = 0x74302a;
  const IRON = 0x3e4448;
  const deck = mesh(new THREE.BoxGeometry(2.0, 0.14, len), 0x7a4a2c, { outline: 0.015 });
  deck.position.y = 0.1;
  g.add(deck);
  for (const side of [-1, 1]) {
    const web = mesh(new THREE.BoxGeometry(0.07, 0.7, len), RED, { outline: 0.015 });
    web.position.set(side * 1.05, 0.2, 0);
    const top = mesh(new THREE.BoxGeometry(0.28, 0.06, len), RED_DARK, { outline: 0.01 });
    top.position.set(side * 1.05, 0.56, 0);
    const bottom = mesh(new THREE.BoxGeometry(0.28, 0.06, len), RED_DARK, { outline: 0.01 });
    bottom.position.set(side * 1.05, -0.16, 0);
    g.add(web, top, bottom);
    for (let k = -4; k <= 4; k++) {
      const stiff = mesh(new THREE.BoxGeometry(0.05, 0.66, 0.07), RED_DARK, { outline: false });
      stiff.position.set(side * 1.1, 0.2, k * (len / 9));
      g.add(stiff);
    }
    const hand = mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 6).rotateX(Math.PI / 2), IRON, { outline: false });
    hand.position.set(side * 1.05, 1.05, 0);
    g.add(hand);
    for (let k = -4; k <= 4; k += 2) {
      const post = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6), IRON, { outline: false });
      post.position.set(side * 1.05, 0.82, k * (len / 9));
      g.add(post);
    }
  }
  // Stone abutments on the banks and a pier mid-river, its cutwater pointing upstream.
  const stone = skinBox(2.8, 1.3, 1.1, 'stone', 0xffffff, 0xa9a49a, 0.02).part;
  for (const s of [-1, 1]) {
    const a = stone.clone();
    a.position.set(0, -0.55, s * (len / 2 - 0.35));
    g.add(a);
  }
  const pier = skinBox(2.4, 1.2, 0.7, 'stone', 0xffffff, 0xa9a49a, 0.02).part;
  pier.position.set(0, -0.6, 0);
  g.add(pier);
  for (const s of [-1, 1]) {
    const cut = mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.2, 4).rotateY(Math.PI / 4), 0xa9a49a, { outline: 0.015 });
    cut.scale.set(0.9, 1, 1);
    cut.position.set(s * 1.2, -0.6, 0);
    g.add(cut);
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
