import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import type { Bake, Ing, Item } from '@domain/rules';

/**
 * The pizza place's food, built from primitives in the game's toon look (the CC0 pack has no pizza).
 *
 * @remarks
 * - **Loose items:** a dough ball, a pot of red sauce, a whole mushroom (slices when chopped) and a
 *   red pepper (rings when chopped).
 * - **A whole pizza** (`pizzaModel`): a dough disc with a crust ring, then sauce, cheese and toppings
 *   at fixed spots. Raw it is pale with shredded cheese; baked it turns golden with melted cheese;
 *   burnt it goes charcoal — so the oven's result reads at a glance.
 * - **Shared geometries:** food is redrawn on every pick-up, so shapes are cached by key.
 */
const cache = new Map<string, THREE.BufferGeometry>();
const G = <T extends THREE.BufferGeometry>(key: string, make: () => T): T => {
  const hit = cache.get(key);
  if (hit !== undefined) return hit as T;
  const g = make();
  cache.set(key, g);
  return g;
};

const COL = {
  dough: { raw: 0xf3ddb0, baked: 0xeab56c, burnt: 0x5b4636 },
  crust: { raw: 0xf0d6a2, baked: 0xd68f45, burnt: 0x3f2f25 },
  sauce: { raw: 0xd9412b, baked: 0xbf3322, burnt: 0x4a2a22 },
  cheese: { raw: 0xfff3b0, baked: 0xffd35c, burnt: 0x6b5532 },
  mushroom: { raw: 0xd8bd97, baked: 0xae8358, burnt: 0x3d3027 },
  pepper: { raw: 0xe0402e, baked: 0xc93524, burnt: 0x3d2a25 },
  pepperGreen: 0x4f9a3a,
  cap: 0xc9956b,
  stem: 0xf3e6cf,
  pot: 0xe9e2d6,
} as const;

type Look = 'raw' | 'baked' | 'burnt';
const lookOf = (bake: Bake | undefined): Look => bake ?? 'raw';

/** Fixed topping spots on a pizza (radius, angle), so a pizza never reshuffles when it is redrawn. */
const SPOTS: readonly (readonly [number, number])[] = [[0.17, 0.3], [0.18, 1.6], [0.16, 2.9], [0.19, 4.2], [0.09, 5.3], [0.2, 5.6]];

const mushroomSlice = (color: number): THREE.Mesh => {
  const m = mesh(G('mslice', () => new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12, 1, false, 0, Math.PI)), color, { outline: false, shadow: false });
  return m;
};

const pepperRing = (color: number): THREE.Mesh => {
  const m = mesh(G('pring', () => new THREE.TorusGeometry(0.042, 0.015, 6, 14)), color, { outline: false, shadow: false });
  m.rotation.x = Math.PI / 2;
  return m;
};

/** One loose pizza ingredient as it looks in hands, on the board or in a crate. */
export const pizzaItem = (it: Item): THREE.Object3D => {
  const g = new THREE.Group();
  switch (it.ing) {
    case 'dough': {
      const ball = mesh(G('dough', () => new THREE.SphereGeometry(0.2, 18, 12)), COL.dough.raw, { outline: 0.02 });
      ball.scale.y = 0.6;
      g.add(ball);
      break;
    }
    case 'sauce': {
      const pot = mesh(G('spot', () => new THREE.CylinderGeometry(0.17, 0.14, 0.18, 18)), COL.pot, { outline: 0.02 });
      const top = mesh(G('stop', () => new THREE.CylinderGeometry(0.15, 0.15, 0.012, 18)), COL.sauce.raw, { outline: false, shadow: false });
      top.position.y = 0.085;
      g.add(pot, top);
      break;
    }
    case 'mushroom':
      if (it.state === 'chopped') {
        for (const [i, a] of [0, 2.1, 4.2].entries()) {
          const s = mushroomSlice(COL.mushroom.raw);
          s.position.set(Math.cos(a) * 0.08, 0.01 + i * 0.012, Math.sin(a) * 0.08);
          s.rotation.y = a;
          g.add(s);
        }
      } else {
        const cap = mesh(G('mcap', () => new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)), COL.cap, { outline: 0.02 });
        cap.position.y = 0.04;
        const stem = mesh(G('mstem', () => new THREE.CylinderGeometry(0.06, 0.07, 0.14, 12)), COL.stem, { outline: 0.015 });
        stem.position.y = -0.02;
        g.add(stem, cap);
      }
      break;
    case 'pepper':
      if (it.state === 'chopped') {
        for (const [i, a] of [0, 1.3, 2.6, 3.9, 5.2].entries()) {
          const r = pepperRing(i % 2 === 0 ? COL.pepper.raw : COL.pepperGreen);
          r.position.set(Math.cos(a) * 0.09, 0.01 + (i % 2) * 0.015, Math.sin(a) * 0.09);
          g.add(r);
        }
      } else {
        const body = mesh(G('pbody', () => new THREE.SphereGeometry(0.15, 16, 12)), COL.pepper.raw, { outline: 0.02 });
        body.scale.set(1, 1.1, 1);
        const stem = mesh(G('pstem', () => new THREE.CylinderGeometry(0.025, 0.03, 0.08, 8)), COL.pepperGreen, { outline: 0.01 });
        stem.position.y = 0.19;
        g.add(body, stem);
      }
      break;
    default:
      break;
  }
  return g;
};

/** A whole pizza (no plate) as it looks raw, baked or burnt; `y = 0` is its underside. */
export const pizzaModel = (contents: readonly Ing[], bake?: Bake): THREE.Group => {
  const look = lookOf(bake);
  const g = new THREE.Group();
  const base = mesh(G('pbase', () => new THREE.CylinderGeometry(0.34, 0.33, 0.05, 28)), COL.dough[look], { outline: 0.02 });
  base.position.y = 0.025;
  const crust = mesh(G('pcrust', () => new THREE.TorusGeometry(0.315, 0.045, 8, 28)), COL.crust[look], { outline: false, shadow: false });
  crust.rotation.x = Math.PI / 2;
  crust.position.y = 0.05;
  g.add(base, crust);
  if (contents.includes('sauce')) {
    const sauce = mesh(G('psauce', () => new THREE.CylinderGeometry(0.28, 0.28, 0.012, 24)), COL.sauce[look], { outline: false, shadow: false });
    sauce.position.y = 0.056;
    g.add(sauce);
  }
  if (contents.includes('cheese')) {
    if (look === 'raw') {
      for (let i = 0; i < 12; i++) {
        const shred = mesh(G('shred', () => new THREE.BoxGeometry(0.08, 0.016, 0.026)), COL.cheese.raw, { outline: false, shadow: false });
        const a = i * 2.4;
        const r = 0.06 + (i % 4) * 0.05;
        shred.position.set(Math.cos(a) * r, 0.068, Math.sin(a) * r);
        shred.rotation.y = a * 1.7;
        g.add(shred);
      }
    } else {
      const melt = mesh(G('pmelt', () => new THREE.CylinderGeometry(0.26, 0.26, 0.014, 24)), COL.cheese[look], { outline: false, shadow: false });
      melt.position.y = 0.066;
      g.add(melt);
    }
  }
  const top = contents.includes('cheese') ? 0.08 : 0.068;
  if (contents.includes('mushroom')) {
    for (const [r, a] of SPOTS.slice(0, 5)) {
      const s = mushroomSlice(COL.mushroom[look]);
      s.position.set(Math.cos(a) * r, top, Math.sin(a) * r);
      s.rotation.y = a;
      g.add(s);
    }
  }
  if (contents.includes('pepper')) {
    for (const [i, [r, a]] of SPOTS.entries()) {
      const ring = pepperRing(look === 'raw' && i % 2 === 1 ? COL.pepperGreen : COL.pepper[look]);
      ring.position.set(Math.cos(a + 0.6) * r, top + 0.004, Math.sin(a + 0.6) * r);
      g.add(ring);
    }
  }
  return g;
};
