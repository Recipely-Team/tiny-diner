import * as THREE from 'three';
import { C, mesh } from '@presentation/world/materials';

/**
 * The chef's body (owner 2026-11-27: "the character's body is too ugly, we can make it better"): a
 * soft bell-shaped coat with a rolled collar and two buttons, an apron wrapped over its front,
 * sleeved arms that hang from the shoulders and swing, and short legs in little rounded shoes.
 *
 * @remarks
 * - **Shapes are shared** (a fresh chef is built for every day): made once, reused by every chef.
 * - Returns the parts the chef animates and the outfit tints: the coat's meshes (top colour), the
 *   apron, the two arm pivots, the two feet (leg and shoe, stepped from y = 0.08).
 */
const cache = new Map<string, THREE.BufferGeometry>();
const G = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => cache.get(key) ?? cache.set(key, make()).get(key) ?? make();

/** The coat's outline from the hem up to the collar (radius, height). */
const COAT: readonly (readonly [number, number])[] = [
  [0, 0.2], [0.3, 0.21], [0.37, 0.27], [0.385, 0.38], [0.37, 0.52], [0.33, 0.66], [0.27, 0.78], [0.19, 0.86], [0, 0.89],
];
const SKIN = 0xf6e3cf;
const PANTS = 0x5b6a86;
const SHOE = 0x7a4a2e;
const BUTTON = 0xe8c48f;

export interface ChefBody {
  readonly coat: THREE.Mesh[];
  readonly apron: THREE.Mesh;
  readonly armL: THREE.Object3D;
  readonly armR: THREE.Object3D;
  readonly feet: THREE.Object3D[];
}

export const buildChefBody = (body: THREE.Group, root: THREE.Group): ChefBody => {
  const coat: THREE.Mesh[] = [];
  const torso = mesh(G('b1', () => new THREE.LatheGeometry(COAT.map(([r, y]) => new THREE.Vector2(r, y)), 28)), C.hat);
  torso.scale.set(1, 1, 0.9);
  coat.push(torso);
  const collar = mesh(G('b2', () => new THREE.TorusGeometry(0.19, 0.055, 10, 24)), C.hat, { outline: 0.012 });
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.85;
  coat.push(collar);
  body.add(torso, collar);
  // The apron: the front half of the coat's shape, a hair larger, from the waist down.
  const apronShape = COAT.filter(([, y]) => y <= 0.66).map(([r, y]) => new THREE.Vector2(r * 1.035 + 0.004, y));
  const apron = mesh(G('b3', () => new THREE.LatheGeometry(apronShape, 20, -Math.PI / 2.6, Math.PI / 1.3)), C.apricot, { outline: false });
  apron.scale.set(1, 1, 0.9);
  (apron.material as THREE.Material).side = THREE.DoubleSide;
  body.add(apron);
  for (const y of [0.74, 0.6]) {
    const b = mesh(G('b4', () => new THREE.SphereGeometry(0.035, 10, 8)), BUTTON, { outline: false });
    b.position.set(0, y, Math.sqrt(Math.max(0, 0.33 ** 2 - (y - 0.66) ** 2)) * 0.9 + 0.012);
    body.add(b);
  }
  const arm = (side: number): THREE.Object3D => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.33, 0.76, 0.02);
    const sleeve = mesh(G('b5', () => new THREE.CapsuleGeometry(0.085, 0.2, 6, 12)), C.hat, { outline: 0.014 });
    sleeve.position.set(side * 0.04, -0.15, 0);
    sleeve.rotation.z = side * 0.22;
    coat.push(sleeve);
    const hand = mesh(G('b6', () => new THREE.SphereGeometry(0.085, 14, 10)), SKIN, { outline: 0.014 });
    hand.position.set(side * 0.08, -0.31, 0.02);
    pivot.add(sleeve, hand);
    body.add(pivot);
    return pivot;
  };
  const armL = arm(-1);
  const armR = arm(1);
  const feet: THREE.Object3D[] = [];
  for (const x of [-0.13, 0.13]) {
    const f = new THREE.Group();
    const leg = mesh(G('b7', () => new THREE.CapsuleGeometry(0.075, 0.08, 4, 10)), PANTS, { outline: 0.012 });
    leg.position.y = 0.06;
    const shoe = mesh(G('b8', () => new THREE.SphereGeometry(0.1, 14, 10)), SHOE, { outline: 0.014 });
    shoe.scale.set(1, 0.6, 1.4);
    shoe.position.set(0, -0.03, 0.03);
    f.add(leg, shoe);
    f.position.set(x, 0.08, 0.04);
    root.add(f);
    feet.push(f);
  }
  return { coat, apron, armL, armR, feet };
};
