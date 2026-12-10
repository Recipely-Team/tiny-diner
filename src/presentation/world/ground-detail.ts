import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from '@presentation/world/materials';
import { DINER, FARM, FOOTBRIDGE, PIZZA, ROAD_LINE, SQUARE, inLake, nearFalls } from '@presentation/world/town-layout';
import { LANE, onCottage } from '@presentation/world/village-plan';
import { RIVER_LINE, distTo, edgeOf } from '@presentation/world/valley';
import { riverDist } from '@presentation/world/curves';

/**
 * Depth on the ground (owner 2026-11-27: "the road and the grass look 2D and ugly"): raised stone
 * kerbs along both sides of the main street, and thousands of little grass tufts over the meadows.
 *
 * @remarks
 * - **Kerbs** are a solid strip (top and both sides) following the road's curve.
 * - **Tufts** are a few blades bent outward, merged into one shape and instanced (one draw call),
 *   tinted in four greens; never on a road, a path, the river, a building, the farm or the square.
 */
const seeded = (seed: number): (() => number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** A solid strip `w` wide and `h` tall along `pts`, offset sideways by `side` from the centre line. */
const kerb = (pts: readonly (readonly [number, number])[], side: number, w: number, h: number, color: number): THREE.Mesh => {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const p = curve.getSpacedPoints(900);
  const pos: number[] = [];
  const idx: number[] = [];
  const y0 = -0.13;
  for (let i = 0; i < p.length; i++) {
    const a = p[Math.max(0, i - 1)] as THREE.Vector3;
    const b = p[Math.min(p.length - 1, i + 1)] as THREE.Vector3;
    const n = new THREE.Vector3(-(b.z - a.z), 0, b.x - a.x).normalize();
    const c = (p[i] as THREE.Vector3).clone().addScaledVector(n, side);
    const inner = c.clone().addScaledVector(n, -w / 2);
    const outer = c.clone().addScaledVector(n, w / 2);
    // Four corners of the cross-section: inner-bottom, inner-top, outer-top, outer-bottom.
    pos.push(inner.x, y0, inner.z, inner.x, y0 + h, inner.z, outer.x, y0 + h, outer.z, outer.x, y0, outer.z);
    // No kerb over the river (the road's bridges carry it across).
    if (i > 0 && riverDist(c.x, c.z) > 2.3) {
      const k = (i - 1) * 4;
      for (const [q0, q1] of [[0, 1], [1, 2], [2, 3]] as const) idx.push(k + q0, k + 4 + q0, k + q1, k + q1, k + 4 + q0, k + 4 + q1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Both faces (the strip's winding flips with the side it runs on); kept out of the merge for that.
  const mat = toon(color).clone();
  mat.side = THREE.DoubleSide;
  const m = new THREE.Mesh(g, mat);
  m.userData['dynamic'] = true;
  m.receiveShadow = true;
  m.castShadow = false;
  return m;
};

/** One tuft: five slim blades leaning outward, merged (base at y = 0, about 0.32 tall). */
const TUFT = (() => {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.ConeGeometry(0.035, 0.3 - (i % 2) * 0.08, 3);
    b.deleteAttribute('uv');
    b.translate(0, 0.15, 0);
    const a = (i / 5) * Math.PI * 2;
    b.rotateX(Math.sin(a) * 0.35);
    b.rotateZ(Math.cos(a) * 0.35);
    b.translate(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05);
    blades.push(b);
  }
  return mergeGeometries(blades, false) ?? new THREE.ConeGeometry(0.05, 0.3, 4);
})();

/** Bare ground: roads, paths, water, buildings, the farm field, the square. */
export const bare = (x: number, z: number): boolean => {
  const inBox = (x0: number, x1: number, z0: number, z1: number): boolean => x > x0 && x < x1 && z > z0 && z < z1;
  return (
    onCottage(x, z, 0.2) ||
    distTo(LANE, x, z) < 0.7 ||
    inLake(x, z, 0.3) ||
    nearFalls(x, z) ||
    distTo(ROAD_LINE, x, z) < 1.25 ||
    distTo(RIVER_LINE, x, z) < 2.2 ||
    inBox(DINER.x0 - 0.3, DINER.x1 + 0.3, DINER.z0 - 0.3, DINER.terraceZ1 + 0.2) ||
    inBox(PIZZA.x0, PIZZA.x1, PIZZA.z0, PIZZA.z1 + 1.5) ||
    inBox(FARM.x0 - 0.2, FARM.x1 + 0.2, FARM.z0 - 0.2, FARM.z1 + 0.2) ||
    Math.hypot(x - SQUARE.fountain.x, z - SQUARE.fountain.z) < 3.2 ||
    (Math.abs(x - FOOTBRIDGE.x) < 1.2 && z > -19.5 && z < 6.5) ||
    (Math.abs(x - FARM.gateX) < 0.7 && z > 5 && z < FARM.z0) ||
    (Math.abs(x - PIZZA.spot.x) < 0.8 && z > PIZZA.z1 && z < 6)
  );
};

export const buildGroundDetail = (): THREE.Group => {
  const root = new THREE.Group();
  root.add(kerb(ROAD_LINE, 0.86, 0.16, 0.1, 0xe9e0d0), kerb(ROAD_LINE, -0.86, 0.16, 0.1, 0xe9e0d0));
  const rnd = seeded(77);
  const spots: [number, number, number][] = [];
  for (let n = 0; n < 9000 && spots.length < 1100; n++) {
    const x = -32 + rnd() * 58;
    const z = -20 + rnd() * 48;
    if (edgeOf(x, z) > 1.35 || bare(x, z)) continue;
    spots.push([x, z, 0.7 + rnd() * 0.7]);
  }
  const im = new THREE.InstancedMesh(TUFT, toon(0xffffff), spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  const greens = [0x7cc96a, 0x6fbf5f, 0x8fd477, 0x63b35a];
  spots.forEach(([x, z, s], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.7);
    im.setMatrixAt(i, m.compose(new THREE.Vector3(x, -0.15, z), q, new THREE.Vector3(s, s, s)));
    im.setColorAt(i, col.setHex(greens[i % greens.length] ?? 0x7cc96a));
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor !== null) im.instanceColor.needsUpdate = true;
  im.castShadow = false;
  im.receiveShadow = true;
  im.userData['dynamic'] = true;
  root.add(im);
  return root;
};
