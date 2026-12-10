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

const LEAF = new THREE.IcosahedronGeometry(0.11, 0).scale(1.3, 0.5, 0.9);
/** A floret: four petals as a flattened, squared-off cluster. */
const FLORET = new THREE.OctahedronGeometry(0.045, 0).scale(1, 0.6, 1);

/** An oak planter `w` long full of hydrangea shrubs: leafy bushes under heads of white florets. */
export const hydrangeaBox = (w: number): THREE.Group => {
  const g = new THREE.Group();
  const { part } = skinBox(w, 0.36, 0.38, 'oak', 0xffffff, C.oak, 0.016);
  part.position.y = 0.18;
  g.add(part);
  // Each shrub: a bush of broad pointed leaves, and two or three round heads made of many small
  // four-petalled florets (owner 2026-12-10: "should seem like something real, not just shapes").
  const n = Math.max(2, Math.round(w / 0.36));
  const j = (i: number, k: number): number => Math.sin(i * 12.9898 + k * 78.233) * 0.5;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    for (let l = 0; l < 9; l++) {
      const a = (l / 9) * Math.PI * 2 + i;
      const r = l % 3 === 0 ? 0.06 : 0.14;
      const leaf = mesh(LEAF, l % 2 === 0 ? C.leaf : C.leafLight, { outline: false });
      leaf.position.set(x + Math.cos(a) * r, 0.44 + (l % 3) * 0.08, Math.sin(a) * r * 0.85);
      leaf.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5);
      g.add(leaf);
    }
    for (let h = 0; h < 2 + (i % 2); h++) {
      const hx = x + (h - 0.8) * 0.1 + j(i, h) * 0.04;
      const hy = 0.68 + j(i, h + 3) * 0.06;
      const hz = 0.04 + j(i, h + 5) * 0.08;
      for (let f = 0; f < 11; f++) {
        // Florets spread over a dome (golden-angle spiral).
        const u = (f + 0.5) / 11;
        const th = f * 2.39996;
        const rr = Math.sqrt(u) * 0.11;
        const flo = mesh(FLORET, f % 3 === 0 ? C.bloomShade : C.bloom, { outline: false, shadow: false });
        flo.position.set(hx + Math.cos(th) * rr, hy + (1 - u) * 0.08, hz + Math.sin(th) * rr);
        flo.rotation.set(th, th * 0.7, 0);
        g.add(flo);
      }
    }
  }
  return g;
};
