import * as THREE from 'three';
import { dirtPath } from '@presentation/world/dirt-path';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from '@presentation/world/materials';
import { ORCHARD, ORCHARD_TREES, roadZ } from '@presentation/world/town-layout';
import { fluffyTree } from '@presentation/world/trees';
import { poleFence } from '@presentation/world/farm-parts';

/**
 * The orchard between the farm and the market square (owner 2026-12-10: "buildings are too close";
 * `docs/concepts/map.jpg` puts an orchard in the middle of the town): apple and pear trees in rows
 * on a soft meadow, a grass aisle down the middle from the street, a low roundpole fence and a
 * couple of fruit crates.
 *
 * @remarks
 * - Each tree's fruit is one merged mesh per colour for the whole orchard (two draw calls).
 * - The trees are town obstacles (`ORCHARD_TREES` in `OBSTACLES`); the chef walks the aisles.
 */
const COL = { meadow: 0x8fd468, aisle: 0xb9d98a, apple: 0xe0463a, pear: 0xd9c94a, crate: 0xb57a45 } as const;

const hash = (a: number, b: number): number => {
  const s = Math.sin(a * 91.7 + b * 47.3) * 43758.5453;
  return s - Math.floor(s);
};

/** Whether (x, z) is on the street (the aisle stops at its kerb). */
const onStreet = (x: number, z: number): boolean => Math.abs(z - roadZ(x)) < 0.85;

export const buildOrchard = (): THREE.Group => {
  const g = new THREE.Group();
  const o = ORCHARD;
  const cx = (o.x0 + o.x1) / 2;
  const meadow = new THREE.Mesh(new THREE.PlaneGeometry(o.x1 - o.x0, o.z1 - o.z0), toon(COL.meadow));
  meadow.rotation.x = -Math.PI / 2;
  meadow.position.set(cx, -0.125, (o.z0 + o.z1) / 2);
  meadow.receiveShadow = true;
  g.add(meadow);
  g.add(dirtPath([[cx, roadZ(cx)], [cx, o.z0 + 0.4], [cx, o.z1 - 0.4]], 1.2, -0.115, COL.aisle, 30, onStreet));
  // The fence round three sides; the street side stays open at the aisle.
  const at = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, 0, z);
  for (const [a, b] of [[at(o.x0, o.z0), at(cx - 0.9, o.z0)], [at(cx + 0.9, o.z0), at(o.x1, o.z0)], [at(o.x1, o.z0), at(o.x1, o.z1)], [at(o.x1, o.z1), at(o.x0, o.z1)], [at(o.x0, o.z1), at(o.x0, o.z0)]] as const) {
    const f = poleFence(a, b);
    f.userData['prop'] = 'fence';
    g.add(f);
  }
  const fruit: Record<'apple' | 'pear', THREE.BufferGeometry[]> = { apple: [], pear: [] };
  ORCHARD_TREES.forEach(([x, z], i) => {
    const s = 0.62 + hash(i, 1) * 0.1;
    const t = fluffyTree(s, 0xf4ffe8);
    t.position.set(x, 0, z);
    t.rotation.y = hash(i, 2) * Math.PI * 2;
    t.userData['prop'] = 'fruit tree';
    g.add(t);
    const kind = i % 4 === 3 ? 'pear' : 'apple';
    for (let k = 0; k < 9; k++) {
      const a = hash(i, k + 3) * Math.PI * 2;
      const up = 0.15 + hash(k, i + 7) * 0.7;
      const r = 0.95 * s * Math.sqrt(1 - up * up * 0.6);
      fruit[kind].push(new THREE.SphereGeometry(0.09, 8, 6).translate(x + Math.cos(a) * r, (1.55 + up * 0.55) * s, z + Math.sin(a) * r));
    }
  });
  for (const kind of ['apple', 'pear'] as const) {
    const geo = mergeGeometries(fruit[kind]);
    if (geo !== null) g.add(new THREE.Mesh(geo, toon(COL[kind])));
  }
  // Two crates of picked fruit outside the gate, by the street.
  for (const dx of [-1.1, 1.1]) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.4), toon(COL.crate));
    crate.position.set(cx + dx * 1.3, 0.16, o.z0 - 0.5);
    crate.castShadow = true;
    crate.userData['prop'] = 'crate';
    g.add(crate);
  }
  return g;
};
