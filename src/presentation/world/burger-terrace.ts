import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { skinBox } from '@presentation/world/swedish-parts';

/**
 * The burger bar's front terrace furniture after its concept (`docs/concepts/burger.jpg`; owner
 * 2026-12-10: "objects are too bad, they are just colourful shapes"): 1950s café sets — a round
 * cream table with a red rim on a chrome stem, two red vinyl chairs on chrome legs — and oak
 * planters of white hydrangeas in place of the green hedge.
 */
const C = { chrome: 0xc9ced3, red: 0xd9433a, redDark: 0xb33a32, cream: 0xfff3e0, leaf: 0x4f9a4a, leafLight: 0x6fb85e, bloom: 0xfdfaf2, bloomShade: 0xe6ecf5, oak: 0xc98a4a } as const;

/** A red vinyl chair facing +z: round seat, rounded back, four chrome legs. */
const chair = (): THREE.Group => {
  const g = new THREE.Group();
  const seat = mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.08, 18), C.red, { outline: 0.012 });
  seat.position.y = 0.44;
  const back = mesh(new THREE.BoxGeometry(0.36, 0.32, 0.07), C.red, { outline: 0.012 });
  back.position.set(0, 0.66, -0.17);
  const band = mesh(new THREE.BoxGeometry(0.38, 0.05, 0.08), C.chrome, { outline: false });
  band.position.set(0, 0.52, -0.17);
  g.add(seat, back, band);
  for (const [x, z] of [[-0.13, -0.12], [0.13, -0.12], [-0.13, 0.12], [0.13, 0.12]] as const) {
    const leg = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), C.chrome, { outline: false });
    leg.position.set(x, 0.21, z);
    g.add(leg);
  }
  return g;
};

/** A café table with a chair at each side (along x), ketchup and mustard on top. */
export const cafeSet = (): THREE.Group => {
  const g = new THREE.Group();
  const top = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 24), C.cream, { outline: 0.014 });
  top.position.y = 0.7;
  const rim = mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.03, 24, 1, true), C.redDark, { outline: false });
  rim.position.y = 0.7;
  const stem = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.66, 8), C.chrome, { outline: false });
  stem.position.y = 0.35;
  const foot = mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.04, 18), C.chrome, { outline: 0.01 });
  foot.position.y = 0.02;
  g.add(top, rim, stem, foot);
  for (const [dx, color] of [[-0.06, C.red], [0.06, 0xf2c335]] as const) {
    const bottle = mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.16, 10), color, { outline: 0.006 });
    bottle.position.set(dx, 0.81, 0);
    g.add(bottle);
  }
  for (const s of [-1, 1]) {
    const c = chair();
    c.rotation.y = s * Math.PI / 2;
    c.position.x = -s * 0.52;
    g.add(c);
  }
  return g;
};

/** An oak planter `w` long full of leafy puffs and white hydrangea heads. */
export const hydrangeaBox = (w: number): THREE.Group => {
  const g = new THREE.Group();
  const { part } = skinBox(w, 0.36, 0.38, 'oak', 0xffffff, C.oak, 0.016);
  part.position.y = 0.18;
  g.add(part);
  const n = Math.max(2, Math.round(w / 0.36));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    const leaf = mesh(new THREE.SphereGeometry(0.2, 12, 9), i % 2 === 0 ? C.leaf : C.leafLight, { outline: 0.012 });
    leaf.scale.set(1, 0.75, 0.9);
    leaf.position.set(x, 0.46, 0);
    g.add(leaf);
    // A hydrangea head: a cluster of small florets, every other puff.
    if (i % 2 === 1) continue;
    for (const [dx, dy, dz] of [[0, 0.1, 0.02], [0.07, 0.05, 0.06], [-0.07, 0.05, 0.05], [0.02, 0.03, -0.06]] as const) {
      const bloom = mesh(new THREE.SphereGeometry(0.085, 10, 8), dx > 0 ? C.bloomShade : C.bloom, { outline: false, shadow: false });
      bloom.position.set(x + dx, 0.6 + dy, dz + 0.04);
      g.add(bloom);
    }
  }
  return g;
};
