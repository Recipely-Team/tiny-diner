import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';
import { BENCHES, FARM, FOOTBRIDGE, PIZZA, SQUARE, TREES, roadZ } from '@presentation/world/town-layout';

/** On the main street's cobbles (with its kerb): a side path draws nothing there. */
const onStreet = (x: number, z: number): boolean => Math.abs(z - roadZ(x)) < 1.25;
import { ribbon } from '@presentation/world/landscape';
import { fluffyTree } from '@presentation/world/trees';
import { painted } from '@presentation/world/textures';
import { benchModel, flowers, fountain, lamp, signpost, silo } from '@presentation/world/props';

/**
 * The town around the burger place (2026-11-27 redesign, after the ChatGPT concept map): the farm
 * (field, fence, gate, barn, silo, hay, scarecrow), the round market square (cobbles, fountain,
 * benches), dirt paths off the main street, lamps and signposts along it, flowers and trees.
 * The ground, the road and everything outside the town are `landscape.ts`.
 *
 * - **Primitives only**, toon shading and outlines, like the room; the caller merges it into a few
 *   draws (it never moves).
 * - Positions come from `town-layout.ts`, which the routes and the garden read too.
 */
const C = {
  grass: 0x9fd77f,
  grassDark: 0x7fc067,
  road: 0xe9dccb,
  roadEdge: 0xd8c7b1,
  field: 0xb9dc8c,
  dirt: 0xd9b48a,
  fence: 0xf4e6cf,
  barn: 0xd9534f,
  barnTrim: 0xfff3dd,
  roof: 0x8a4b3a,
  plaza: 0xf1e4d0,
  plazaLine: 0xe2d2bb,
  stone: 0xd7d0c4,
  water: 0x7fc8e8,
  trunk: 0x9c5b2c,
  leaf: 0x6fbf73,
  leafDark: 0x4f9a3a,
  straw: 0xffd86e,
  shirt: 0x4f8fd1,
  bench: 0xc98854,
  iron: 0x3e4a52,
  lampGlow: 0xffe7a3,
} as const;

const box = (w: number, h: number, d: number, color: number, outline: number | false = 0.02): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), color, { outline });

const flat = (root: THREE.Group, x0: number, x1: number, z0: number, z1: number, y: number, color: number): void => {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, 0.06, z1 - z0), color, { outline: false });
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.castShadow = false;
  m.receiveShadow = true;
  root.add(m);
};

/** A white picket fence from a to b (posts every ~0.6, two rails). */
const fence = (parent: THREE.Group, a: THREE.Vector3, b: THREE.Vector3): void => {
  const root = new THREE.Group();
  root.userData['prop'] = 'fence';
  parent.add(root);
  const len = a.distanceTo(b);
  const n = Math.max(1, Math.round(len / 0.6));
  const ang = Math.atan2(b.x - a.x, b.z - a.z);
  for (let i = 0; i <= n; i++) {
    const p = a.clone().lerp(b, i / n);
    const post = box(0.1, 0.62, 0.1, C.fence, 0.012);
    post.position.set(p.x, 0.31, p.z);
    root.add(post);
  }
  for (const y of [0.22, 0.46]) {
    const rail = box(0.05, 0.07, len, C.fence, 0.01);
    rail.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2);
    rail.rotation.y = ang;
    root.add(rail);
  }
};

/** A red barn with a white-trimmed door and a dark gabled roof: the farm's landmark. */
const barn = (): THREE.Group => {
  const g = new THREE.Group();
  const body = box(2.2, 1.8, 2.6, C.barn, 0.03);
  body.position.y = 0.9;
  g.add(body);
  const roofShape = new THREE.Shape([new THREE.Vector2(-1.3, 0), new THREE.Vector2(1.3, 0), new THREE.Vector2(0, 1.1)]);
  const roof = mesh(new THREE.ExtrudeGeometry(roofShape, { depth: 2.8, bevelEnabled: false }), C.roof, { outline: 0.03 });
  roof.position.set(0, 1.8, -1.4);
  g.add(roof);
  const door = box(0.06, 1.2, 1.1, C.barnTrim, 0.015);
  door.position.set(1.12, 0.6, 0);
  const cross = box(0.04, 1.3, 0.08, C.barn, false);
  cross.position.set(1.16, 0.6, 0);
  cross.rotation.x = 0.75;
  const cross2 = cross.clone();
  cross2.rotation.x = -0.75;
  g.add(door, cross, cross2);
  const hay = box(0.06, 0.4, 0.4, C.barnTrim, 0.012);
  hay.position.set(1.12, 1.55, 0);
  g.add(hay);
  return g;
};

const scarecrow = (): THREE.Group => {
  const g = new THREE.Group();
  const pole = box(0.08, 1.5, 0.08, C.trunk, 0.012);
  pole.position.y = 0.75;
  const arms = box(0.08, 0.08, 1.0, C.trunk, 0.012);
  arms.position.y = 1.15;
  const shirt = box(0.32, 0.45, 0.5, C.shirt, 0.015);
  shirt.position.y = 1.1;
  const head = mesh(new THREE.SphereGeometry(0.2, 12, 10), C.straw, { outline: 0.015 });
  head.position.y = 1.5;
  const hat = mesh(new THREE.ConeGeometry(0.28, 0.28, 12), C.roof, { outline: 0.015 });
  hat.position.y = 1.75;
  g.add(pole, arms, shirt, head, hat);
  return g;
};


/** Marks a prop for the overlap test (`tests/overlap.test.ts`): it must never sit inside another. */
export const tag = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.userData['prop'] = name;
  return o;
};

export const buildTown = (): THREE.Group => {
  const root = new THREE.Group();
  // The farm: a lighter field inside a picket fence, a dirt path from the street to the gate.
  flat(root, FARM.x0 + 0.2, FARM.x1 - 0.2, FARM.z0 + 0.2, FARM.z1 - 0.2, -0.12, C.field);
  // Dirt paths off the main street: to the farm gate, the pizza place's door, into the square.
  root.add(ribbon([[FARM.gateX, roadZ(FARM.gateX)], [FARM.gateX + 0.1, FARM.z0 - 0.5], [FARM.gateX, FARM.z0 + 0.6]], 1.0, -0.105, C.dirt, 20, onStreet));
  root.add(ribbon([[PIZZA.spot.x, roadZ(PIZZA.spot.x)], [PIZZA.spot.x + 0.2, 3.6], [PIZZA.spot.x, PIZZA.body.z1 + 0.2]], 1.1, -0.105, C.dirt, 20, onStreet));
  root.add(ribbon([[FOOTBRIDGE.x, roadZ(FOOTBRIDGE.x)], [FOOTBRIDGE.x - 0.3, 1.5], [FOOTBRIDGE.x + 0.2, -3.0], [FOOTBRIDGE.x, FOOTBRIDGE.z + 2.2]], 1.1, -0.105, C.dirt, 30, onStreet));
  root.add(ribbon([[SQUARE.fountain.x, roadZ(SQUARE.fountain.x)], [SQUARE.fountain.x - 0.2, SQUARE.z0 + 0.3]], 1.6, -0.104, C.plazaLine, 12, onStreet));
  const gateGap = 0.55;
  fence(root, new THREE.Vector3(FARM.x0 + 0.1, 0, FARM.z0), new THREE.Vector3(FARM.gateX - gateGap, 0, FARM.z0));
  fence(root, new THREE.Vector3(FARM.gateX + gateGap, 0, FARM.z0), new THREE.Vector3(FARM.x1, 0, FARM.z0));
  fence(root, new THREE.Vector3(FARM.x1, 0, FARM.z0), new THREE.Vector3(FARM.x1, 0, FARM.z1));
  fence(root, new THREE.Vector3(FARM.x1, 0, FARM.z1), new THREE.Vector3(FARM.x0 + 0.1, 0, FARM.z1));
  fence(root, new THREE.Vector3(FARM.x0 + 0.1, 0, FARM.z1), new THREE.Vector3(FARM.x0 + 0.1, 0, FARM.z0));
  for (const s of [-1, 1]) {
    const gp = box(0.16, 0.95, 0.16, C.trunk, 0.015);
    gp.position.set(FARM.gateX + s * gateGap, 0.47, FARM.z0);
    root.add(tag(gp, 'gate post'));
  }
  const bn = barn();
  bn.position.copy(FARM.barn);
  const si = silo();
  si.position.set(FARM.barn.x - 0.2, 0, FARM.barn.z - 2.3);
  root.add(tag(si, 'silo'));
  for (const [dx, dz, ry] of [[1.75, 0.9, 0.2], [1.75, 1.85, -0.3]] as const) {
    const hay = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.55, 20), C.straw, { outline: 0.02 });
    hay.rotation.set(Math.PI / 2, ry, 0);
    hay.position.set(FARM.barn.x + dx, 0.32, FARM.barn.z + dz);
    root.add(tag(hay, 'hay bale'));
  }
  const sc = scarecrow();
  sc.position.copy(FARM.scarecrow);
  sc.rotation.y = 0.5;
  root.add(tag(bn, 'barn'), tag(sc, 'scarecrow'));
  // The market square: a round cobbled plaza with a border, the fountain in the middle, benches.
  const r = Math.min(SQUARE.x1 - SQUARE.x0, SQUARE.z1 - SQUARE.z0) / 2;
  for (const [rad, y, col] of [[r + 0.15, -0.11, toon(C.plazaLine)], [r, -0.1, painted('cobble', 3.5, 3.5, C.plaza)], [SQUARE.fountainR + 0.55, -0.095, toon(C.plazaLine)]] as const) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(rad, 48), col);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(SQUARE.fountain.x, y + 0.03, SQUARE.fountain.z);
    disc.receiveShadow = true;
    root.add(disc);
  }
  // On the square's south side, clear of the fountain, the mailbox and the stall.
  for (const b of BENCHES) {
    const bench = benchModel();
    bench.position.set(b.x, 0, b.z);
    bench.rotation.y = b.rot;
    root.add(tag(bench, 'bench'));
  }
  // Lamps and arrow signposts along the main street; flower patches by the paths.
  for (const x of [-12.5, -6.8, -1.9, 3.3, 7.6]) {
    const l = lamp();
    l.position.set(x, 0, roadZ(x) + 1.05);
    root.add(tag(l, 'lamp'));
  }
  for (const [x, dir] of [[-15.2, -1], [8.1, 1]] as const) {
    const sp = signpost(dir);
    sp.position.set(x, 0, roadZ(x) - 1.15);
    root.add(tag(sp, 'signpost'));
  }
  for (const [x, z] of [[-1.1, 7.6], [5.3, 7.7], [-0.4, 12.9], [6.0, 13.4], [-6.5, 3.9], [-12.9, 1.4], [8.5, 2.7]] as const) root.add(tag(flowers(x, z), 'flowers'));
  const f = fountain();
  f.position.copy(SQUARE.fountain);
  root.add(tag(f, 'fountain'));
  for (const [x, z, s] of TREES) {
    // Painted like the panorama's trees (`trees.ts`).
    const t = fluffyTree(s * 1.15, [0xffffff, 0xf2fbe8, 0xfff6ea][Math.round(Math.abs(x * 3 + z)) % 3]);
    t.position.set(x, 0, z);
    // Kept out of the merge: the town camera hides a tree standing between it and the chef.
    t.userData['occluder'] = true;
    t.userData['dynamic'] = true;
    root.add(tag(t, 'tree'));
  }
  return root;
};
