import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

const { buildTown } = await import('@presentation/world/town');
const { buildYard } = await import('@presentation/world/yard');
const { buildPizzaPlace } = await import('@presentation/world/pizza-place');
const { buildBurgerPlace } = await import('@presentation/world/burger-place');
const { GardenView } = await import('@presentation/world/garden');
const { bedAt } = await import('@presentation/world/town-layout');
const { DECOR } = await import('@presentation/world/decor');

/**
 * Owner 2026-11-27: "objects are inside of each other — this should never happen; can we make a
 * test for that?" Every street-level prop is tagged `userData.prop` where it is built; no two
 * tagged props' boxes may overlap (each box shrunk by a hair first, so props may touch, e.g. a
 * gate post at the end of its fence). A new prop dropped onto another fails here.
 */
const SHRINK = 0.06;
/**
 * Props built to join: a fence's end post meets the next fence and the gate posts; the burger
 * place's awning, roof sign and glass porch stand against its walls.
 */
const JOINS = new Set(['fence|fence', 'fence|gate post', 'gate post|fence', 'burger place|awning', 'burger place|roof sign', 'burger place|porch', 'burger place|bay', 'bay|roof sign', 'awning|bay', 'burger place|roof', 'roof|roof sign', 'roof sign|roof', 'bay|roof', 'roof|bay', 'awning|roof', 'roof|awning', 'porch|roof', 'roof|porch', 'pizza place|pizza terrace']);

const props = (root: THREE.Object3D): { name: string; box: THREE.Box3 }[] => {
  root.updateMatrixWorld(true);
  const out: { name: string; box: THREE.Box3 }[] = [];
  const walk = (o: THREE.Object3D): void => {
    const name = o.userData['prop'] as string | undefined;
    if (name !== undefined) {
      const box = new THREE.Box3().setFromObject(o);
      box.expandByScalar(-SHRINK);
      if (!box.isEmpty()) out.push({ name, box });
      return;
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
  return out;
};

describe('town props never sit inside each other', () => {
  const world = new THREE.Group();
  const burger = buildBurgerPlace();
  const garden = new GardenView(9);
  world.add(buildTown(), buildYard().root, buildPizzaPlace().root, burger.outside, burger.extras, garden.root);
  // Bought decor that stands outside (the market's yard items).
  for (const id of ['pots', 'lamps', 'bench']) {
    const d = DECOR.find((x) => x.id === id)?.build();
    if (d === undefined) continue;
    // A decor set of several pieces (two pots) is checked piece by piece, not as one wide box.
    if (id === 'pots') for (const c of d.children) c.userData['prop'] = `decor ${id}`;
    else d.userData['prop'] = `decor ${id}`;
    world.add(d);
  }
  const all = props(world);
  // The beds: their boxes, so nothing stands in a bed either.
  for (let i = 0; i < 9; i++) {
    const b = bedAt(i);
    all.push({ name: `bed ${i}`, box: new THREE.Box3(new THREE.Vector3(b.x - 0.9, 0, b.z - 0.55), new THREE.Vector3(b.x + 0.9, 0.55, b.z + 0.55)) });
  }

  it('finds the props (the test is looking at something)', () => {
    expect(all.length).toBeGreaterThan(40);
    for (const n of ['burger place', 'awning', 'burger pole', 'planter', 'menu board', 'door plant', 'fountain', 'market stall', 'mailbox', 'barn', 'tree', 'lamp', 'fence']) {
      expect(all.some((p) => p.name === n)).toBe(true);
    }
  });

  it('stands every prop on the ground (nothing floats)', () => {
    const floating = all.filter((p) => !p.name.startsWith('bed') && p.name !== 'awning' && p.name !== 'roof' && p.name !== 'roof sign' && p.name !== 'porch' && p.box.min.y > 0.12).map((p) => `${p.name} (bottom at ${p.box.min.y.toFixed(2)})`);
    expect(floating).toEqual([]);
  });

  it('has no two props overlapping', () => {
    const clashes: string[] = [];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        if (a === undefined || b === undefined) continue;
        if (JOINS.has(`${a.name}|${b.name}`)) continue;
        if (a.box.intersectsBox(b.box)) clashes.push(`${a.name} ↔ ${b.name} at (${a.box.getCenter(new THREE.Vector3()).x.toFixed(1)}, ${a.box.getCenter(new THREE.Vector3()).z.toFixed(1)})`);
      }
    }
    expect(clashes).toEqual([]);
  });
});
