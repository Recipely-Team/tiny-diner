import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { SW, skinBox, cornerBoard, detail, sbox, type WallColors } from '@presentation/world/swedish-parts';
import { gableRoof } from '@presentation/world/swedish-roof';

/**
 * The farm's Swedish pieces (owner 2026-12-10: "Swedish historical … cute"; concept
 * `docs/concepts/farm.jpg`): a roundpole fence (gärdesgård) of grey poles leaning between paired
 * posts tied with bands, a Falu-red barn with white corner boards, white X-braced doors, a green
 * roof and a little cupola with a rooster vane, and a hay-drying rack (hässja) with straw bundles.
 */
const F = { pole: 0xa39d92, poleDark: 0x8c8679, band: 0x7d6a4c, barn: 0xb8473a, batten: 0xa13e33, roof: 0x4f5b4c, seam: 0x404a3e, straw: 0xf2c75c, wood: 0x9c6a3e, rooster: 0x5a4636 } as const;
const BARN: WallColors = { wall: F.barn, batten: F.batten, roof: F.roof, seam: F.seam, skin: 'boards' };

/**
 * A farm post-and-rail fence from `a` to `b` (owner 2026-12-10: the diagonal gärdesgård poles were
 * "too ugly and not realistic"): round weathered posts about every 1.7 m with a sloped top, and two
 * split rails between them in oak, each with a slight sag and its own shade, as on real pasture fences.
 *
 * @remarks
 * - Cheap: two rails a bay and one post, about a tenth of the old fence's pieces; all static boxes
 *   and cylinders that the town's static merge folds into a few draw calls.
 */
export const poleFence = (a: THREE.Vector3, b: THREE.Vector3): THREE.Group => {
  const g = new THREE.Group();
  const len = a.distanceTo(b);
  const n = Math.max(1, Math.round(len / 1.7));
  const bay = len / n;
  for (let k = 0; k <= n; k++) {
    const post = mesh(new THREE.CylinderGeometry(0.065, 0.075, 1.0, 8), k % 2 === 0 ? 0x7d5f44 : 0x8a6b4d, { outline: 0.012 });
    post.position.set(k * bay, 0.5, 0);
    const cap = mesh(new THREE.CylinderGeometry(0.02, 0.07, 0.08, 8), 0x6b513a, { outline: false, shadow: false });
    cap.position.set(k * bay, 1.04, 0);
    g.add(post, cap);
  }
  for (let k = 0; k < n; k++) {
    for (const [y, dz, sag] of [[0.42, 0.07, 0.015], [0.8, 0.07, 0.025]] as const) {
      const { part: rail } = skinBox(bay + 0.12, 0.1, 0.06, 'oak', (k + (y > 0.5 ? 1 : 0)) % 2 === 0 ? 0xc9b8a2 : 0xb8a690, F.pole, 0.01);
      rail.position.set((k + 0.5) * bay, y - sag, dz);
      rail.rotation.z = ((k * 7 + (y > 0.5 ? 3 : 0)) % 5 - 2) * 0.006;
      g.add(rail);
    }
  }
  g.position.copy(a);
  g.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
  return g;
};

/** The little cupola on the barn's ridge: white louvred box, red sides, a pyramid cap and a rooster. */
const cupola = (): THREE.Group => {
  const g = new THREE.Group();
  const body = sbox(0.5, 0.45, 0.5, SW.trim, 0.012);
  body.position.y = 0.22;
  const vent = sbox(0.36, 0.28, 0.52, F.barn, false);
  vent.position.y = 0.24;
  const cap = mesh(new THREE.ConeGeometry(0.44, 0.38, 4), F.roof, { outline: 0.012 });
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 0.64;
  const rod = sbox(0.03, 0.3, 0.03, SW.iron, false);
  rod.position.y = 0.95;
  const bird = mesh(new THREE.SphereGeometry(0.1, 8, 6), F.rooster, { outline: 0.006 });
  bird.scale.set(1.4, 1, 0.5);
  bird.position.y = 1.12;
  const tail = mesh(new THREE.ConeGeometry(0.08, 0.18, 6), F.rooster, { outline: false });
  tail.rotation.z = 0.9;
  tail.position.set(-0.14, 1.2, 0);
  const comb = sbox(0.06, 0.06, 0.03, 0xd9433a, false);
  comb.position.set(0.12, 1.22, 0);
  g.add(body, vent, cap, rod, bird, tail, comb);
  return g;
};

/** The barn: red plank walls, white corner boards, X-braced white doors facing +x, a cupola on top. */
export const barn = (): THREE.Group => {
  const g = new THREE.Group();
  const W = 2.2;
  const D = 2.6;
  const H = 1.9;
  const body = sbox(W, H, D, F.barn, 0.03);
  body.position.y = H / 2;
  g.add(body);
  for (let i = 1; i < 8; i++) {
    for (const s of [-1, 1]) {
      const b = detail(0.03, H - 0.1, 0.05, F.batten);
      b.position.set(s * (W / 2 + 0.015), H / 2, -D / 2 + (i * D) / 8);
      const f = detail(0.05, H - 0.1, 0.03, F.batten);
      f.position.set(-W / 2 + (i * W) / 8, H / 2, s * (D / 2 + 0.015));
      g.add(b, f);
    }
  }
  for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]] as const) {
    const c = cornerBoard(H);
    c.scale.set(0.55, 1, 0.55);
    c.position.set(x, 0, z);
    g.add(c);
  }
  // The ridge runs along x, so the gables face ±x: the doors sit under the +x gable.
  const roof = gableRoof(D, W, 1.15, BARN, 0.22);
  roof.position.y = H;
  roof.rotation.y = Math.PI / 2;
  g.add(roof);
  const doors = new THREE.Group();
  const frame = sbox(0.06, 1.4, 1.3, SW.trim, 0.014);
  frame.position.y = 0.7;
  doors.add(frame);
  for (const s of [-1, 1]) {
    for (const r of [0.82, -0.82]) {
      const brace = sbox(0.04, 0.78, 0.07, SW.trim, false);
      brace.position.set(0.04, 0.7, s * 0.32);
      brace.rotation.x = r;
      const leaf = sbox(0.03, 1.3, 0.6, F.barn, false);
      leaf.position.set(0.03, 0.7, s * 0.32);
      doors.add(leaf, brace);
    }
  }
  doors.position.x = W / 2 + 0.01;
  const loft = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.36), new THREE.MeshBasicMaterial({ color: SW.glass }));
  loft.rotation.y = Math.PI / 2;
  loft.position.set(W / 2 + 0.03, H + 0.35, 0);
  const loftFrame = sbox(0.04, 0.48, 0.54, SW.trim, 0.01);
  loftFrame.position.set(W / 2 + 0.01, H + 0.35, 0);
  const top = cupola();
  top.position.y = H + 1.05;
  g.add(doors, loftFrame, loft, top);
  return g;
};

/** A hay-drying rack: two posts, a beam, and bundles of straw hanging from it. */
export const hayRack = (): THREE.Group => {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const post = sbox(0.12, 1.7, 0.12, F.wood, 0.012);
    post.position.set(s * 0.95, 0.85, 0);
    const foot = sbox(0.12, 0.12, 0.6, F.wood, 0.01);
    foot.position.set(s * 0.95, 0.06, 0);
    g.add(post, foot);
  }
  const beam = sbox(2.2, 0.12, 0.12, F.wood, 0.012);
  beam.position.y = 1.62;
  g.add(beam);
  for (let i = 0; i < 4; i++) {
    const bundle = mesh(new THREE.ConeGeometry(0.2, 0.75, 8), F.straw, { outline: 0.01 });
    bundle.rotation.x = Math.PI;
    bundle.position.set(-0.6 + i * 0.4, 1.2, 0);
    g.add(bundle);
  }
  return g;
};
