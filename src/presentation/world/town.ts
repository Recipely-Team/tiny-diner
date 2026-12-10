import * as THREE from 'three';
import { dirtPath } from '@presentation/world/dirt-path';
import { mesh, toon } from '@presentation/world/materials';
import { BENCHES, FARM, FOOTBRIDGE, PIZZA, SQUARE, TREES, roadZ } from '@presentation/world/town-layout';

/** On the main street's cobbles (with its kerb): a side path draws nothing there. */
const onStreet = (x: number, z: number): boolean => Math.abs(z - roadZ(x)) < 1.25;
import { fluffyTree } from '@presentation/world/trees';
import { painted } from '@presentation/world/textures';
import { benchModel, flowers, fountain, lamp, signpost } from '@presentation/world/props';
import { barn, hayRack, poleFence } from '@presentation/world/farm-parts';
import { buildShops } from '@presentation/world/market-shops';
import { buildOrchard } from '@presentation/world/orchard';
import { buildCottages } from '@presentation/world/cottage';

/**
 * The town around the burger place (2026-11-27 redesign, after the ChatGPT concept map): the farm
 * (field, roundpole fence, gate, barn, hay rack, hay, scarecrow — `farm-parts.ts`), the round market square (cobbles, fountain,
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
  root.add(dirtPath([[FARM.gateX, roadZ(FARM.gateX)], [FARM.gateX + 0.1, FARM.z0 - 0.5], [FARM.gateX, FARM.z0 + 0.6]], 1.0, -0.105, C.dirt, 20, onStreet));
  root.add(dirtPath([[PIZZA.spot.x, roadZ(PIZZA.spot.x)], [PIZZA.spot.x, PIZZA.terraceZ1 + 0.1]], 1.1, -0.105, C.dirt, 20, onStreet));
  root.add(dirtPath([[FOOTBRIDGE.x, roadZ(FOOTBRIDGE.x)], [FOOTBRIDGE.x - 0.3, 1.5], [FOOTBRIDGE.x + 0.2, -3.0], [FOOTBRIDGE.x, FOOTBRIDGE.z + 2.2]], 1.1, -0.105, C.dirt, 30, onStreet));
  root.add(dirtPath([[SQUARE.fountain.x, roadZ(SQUARE.fountain.x)], [SQUARE.fountain.x - 0.2, SQUARE.z0 + 0.3]], 1.6, -0.104, C.plazaLine, 12, onStreet));
  const gateGap = 0.55;
  const fence = (a: THREE.Vector3, b: THREE.Vector3): void => {
    root.add(tag(poleFence(a, b), 'fence'));
  };
  // The street side sits a hand inside the field: the roundpole fence is deeper than a picket.
  const front = FARM.z0 + 0.12;
  fence(new THREE.Vector3(FARM.x0 + 0.1, 0, front), new THREE.Vector3(FARM.gateX - gateGap, 0, front));
  fence(new THREE.Vector3(FARM.gateX + gateGap, 0, front), new THREE.Vector3(FARM.x1, 0, front));
  fence(new THREE.Vector3(FARM.x1, 0, front), new THREE.Vector3(FARM.x1, 0, FARM.z1));
  fence(new THREE.Vector3(FARM.x1, 0, FARM.z1), new THREE.Vector3(FARM.x0 + 0.1, 0, FARM.z1));
  fence(new THREE.Vector3(FARM.x0 + 0.1, 0, FARM.z1), new THREE.Vector3(FARM.x0 + 0.1, 0, front));
  for (const s of [-1, 1]) {
    const gp = box(0.16, 0.95, 0.16, C.trunk, 0.015);
    gp.position.set(FARM.gateX + s * gateGap, 0.47, FARM.z0);
    root.add(tag(gp, 'gate post'));
  }
  const bn = barn();
  bn.position.copy(FARM.barn);
  const rack = hayRack();
  rack.position.set(FARM.barn.x - 0.2, 0, FARM.barn.z - 2.3);
  root.add(tag(rack, 'hay rack'));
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
  // By the square's corners (they move with it) and the burger place's west side.
  const sq = (x: number, z: number): readonly [number, number] => [SQUARE.fountain.x + x, SQUARE.fountain.z + z];
  for (const [x, z] of [sq(-3.0, -2.85), sq(3.4, -2.75), sq(-2.3, 2.45), [-6.5, 3.9], [-9.0, 2.9], [8.5, 2.7]] as const) root.add(tag(flowers(x, z), 'flowers'));
  root.add(buildOrchard(), buildCottages());
  root.add(tag(buildShops(), 'shops'));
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
