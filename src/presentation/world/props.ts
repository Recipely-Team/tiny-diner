import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { SQUARE } from '@presentation/world/town-layout';

/**
 * Small town props (2026-11-27, after the ChatGPT concept map): the fountain, the silo, benches,
 * street lamps, signposts and flower patches. Primitives with rounded edges and toon outlines.
 */
const C = { barn: 0xd9534f, roof: 0x8a4b3a, stone: 0xd7d0c4, stoneDark: 0xbfb6a8, water: 0x7fc8e8, waterLight: 0xbfe8f7, trunk: 0x9c5b2c, leaf: 0x6fbf73, bench: 0xc98854, iron: 0x3e4a52, lampGlow: 0xffe7a3 } as const;

/**
 * The square's fountain: a wide stone basin with water a step below its rim (never level with it:
 * coplanar faces flickered as the camera moved), a pedestal, an upper bowl spilling a ring of water,
 * and a spout on top.
 */
export const fountain = (): THREE.Group => {
  const g = new THREE.Group();
  const R = SQUARE.fountainR;
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(R + 0.1, 0), new THREE.Vector2(R + 0.12, 0.38), new THREE.Vector2(R + 0.02, 0.46), new THREE.Vector2(R - 0.12, 0.46), new THREE.Vector2(R - 0.14, 0.12), new THREE.Vector2(0, 0.12)];
  const basin = mesh(new THREE.LatheGeometry(pts, 40), C.stone, { outline: 0.025 });
  const water = mesh(new THREE.CylinderGeometry(R - 0.15, R - 0.15, 0.04, 40), C.water, { outline: false, shadow: false });
  water.position.y = 0.32;
  const pedestal = mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.85, 20), C.stoneDark, { outline: 0.015 });
  pedestal.position.y = 0.72;
  const bowlPts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.18, 0), new THREE.Vector2(0.5, 0.16), new THREE.Vector2(0.52, 0.22), new THREE.Vector2(0.44, 0.22), new THREE.Vector2(0.2, 0.08), new THREE.Vector2(0, 0.08)];
  const bowl = mesh(new THREE.LatheGeometry(bowlPts, 32), C.stone, { outline: 0.018 });
  bowl.position.y = 1.12;
  const bowlWater = mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.05, 28), C.water, { outline: false, shadow: false });
  bowlWater.position.y = 1.27;
  // The water spilling over the bowl's lip into the basin: an open, faintly lighter skirt.
  const spill = mesh(new THREE.CylinderGeometry(0.53, 0.7, 0.85, 32, 1, true), C.waterLight, { outline: false, shadow: false });
  spill.position.y = 0.92;
  const spout = mesh(new THREE.SphereGeometry(0.11, 18, 12), C.waterLight, { outline: 0.012 });
  spout.scale.y = 1.6;
  spout.position.y = 1.42;
  g.add(basin, water, pedestal, bowl, bowlWater, spill, spout);
  return g;
};

/** A round grain silo with a domed cap, beside the barn. */
export const silo = (): THREE.Group => {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.6, 24), C.stone, { outline: 0.03 });
  body.position.y = 1.3;
  const cap = mesh(new THREE.SphereGeometry(0.74, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), C.barn, { outline: 0.03 });
  cap.position.y = 2.6;
  g.add(body, cap);
  for (const y of [0.8, 1.7]) {
    const band = mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.08, 24), C.roof, { outline: false });
    band.position.y = y;
    g.add(band);
  }
  return g;
};

/** A park bench: slatted seat and back on dark iron legs. */
export const benchModel = (): THREE.Group => {
  const g = new THREE.Group();
  for (const [y, z, h] of [[0.42, 0, 0.07], [0.72, -0.2, 0.36]] as const) {
    const slat = mesh(new THREE.BoxGeometry(1.2, h, 0.38), C.bench, { outline: 0.018 });
    slat.position.set(0, y, z);
    g.add(slat);
  }
  for (const x of [-0.5, 0.5]) {
    const leg = mesh(new THREE.BoxGeometry(0.08, 0.42, 0.4), C.iron, { outline: 0.012 });
    leg.position.set(x, 0.21, 0);
    g.add(leg);
  }
  return g;
};

/** A street lamp: dark post, warm glass head, a little cap. */
export const lamp = (): THREE.Group => {
  const g = new THREE.Group();
  const base = mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.2, 16), C.iron, { outline: 0.015 });
  base.position.y = 0.1;
  const post = mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.9, 10), C.iron, { outline: 0.012 });
  post.position.y = 1.05;
  const head = mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.34, 16), C.lampGlow, { outline: 0.015 });
  head.position.y = 2.15;
  const cap = mesh(new THREE.ConeGeometry(0.24, 0.18, 16), C.iron, { outline: 0.015 });
  cap.position.y = 2.4;
  g.add(base, post, head, cap);
  return g;
};

/** A wooden signpost with an arrow pointing along the road out of town. */
export const signpost = (dir: 1 | -1): THREE.Group => {
  const g = new THREE.Group();
  const post = mesh(new THREE.BoxGeometry(0.12, 1.3, 0.12), C.trunk, { outline: 0.015 });
  post.position.y = 0.65;
  const board = mesh(new THREE.BoxGeometry(0.8, 0.32, 0.07), C.bench, { outline: 0.018 });
  board.position.set(dir * 0.12, 1.1, 0.07);
  const tip = mesh(new THREE.ConeGeometry(0.2, 0.22, 3), C.bench, { outline: 0.015 });
  tip.rotation.set(0, 0, -dir * Math.PI / 2);
  tip.position.set(dir * 0.62, 1.1, 0.07);
  g.add(post, board, tip);
  return g;
};

/** A little patch of flowers in mixed colours. */
export const flowers = (x: number, z: number): THREE.Group => {
  const g = new THREE.Group();
  const cols = [0xff8fab, 0xffd86e, 0xffffff, 0xc9a7ff, 0xff9f6e];
  // A low mound of leaves; every bloom sits on its surface (owner 2026-11-27: "flying objects" —
  // blooms set past the mound's edge hung in the air).
  const R = 0.34;
  const H = 0.18;
  const bush = mesh(new THREE.SphereGeometry(R, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), C.leaf, { outline: 0.015, shadow: false });
  bush.scale.y = H / R;
  bush.position.set(x, 0, z);
  g.add(bush);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const r = 0.06 + (i % 3) * 0.085;
    const top = H * Math.sqrt(Math.max(0, 1 - (r / R) ** 2));
    const f = mesh(new THREE.SphereGeometry(0.07, 10, 8), cols[i % cols.length] ?? 0xff8fab, { outline: 0.012, shadow: false });
    f.position.set(x + Math.cos(a) * r, top + 0.02, z + Math.sin(a) * r);
    g.add(f);
  }
  return g;
};

