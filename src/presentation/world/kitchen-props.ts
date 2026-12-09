import type * as THREE from 'three';
import type { Ing } from '@domain/rules';
import { hasModel, model, type ModelName } from '@presentation/world/models';

/**
 * The kitchen's ready-made props from KayKit Restaurant Bits (CC0, `world/models.ts`): the five
 * ingredient crates, jars on the shelf and the sauces on the service
 * counter. Each returns false when its model did not load, so `kitchen.ts` keeps its own shapes.
 */
const CRATE: Readonly<Partial<Record<Ing, ModelName>>> = { bun: 'crate_buns', patty: 'crate_steak', cheese: 'crate_cheese', lettuce: 'crate_lettuce', tomato: 'crate_tomatoes' };

/** An ingredient crate full of its food, on the back counter at x (top of the counter at `y`). */
export const packCrate = (root: THREE.Group, x: number, ing: Ing, y: number, z: number): boolean => {
  const name = CRATE[ing];
  if (name === undefined || !hasModel(name)) return false;
  const c = model(name, 0.9, 'width');
  c.position.set(x, y, z);
  root.add(c);
  return true;
};

/** Four jars along the shelf (shelf top at y, the first jar at x0). */
export const packJars = (root: THREE.Group, y: number, x0: number): boolean => {
  const jars: readonly ModelName[] = ['jar_A_medium', 'jar_B_medium', 'jar_C_medium', 'jar_D_medium'];
  if (!jars.every(hasModel)) return false;
  jars.forEach((n, i) => {
    const j = model(n, 0.4);
    j.position.set(x0 + i * 0.52, y, -3.85);
    root.add(j);
  });
  return true;
};

/** The ketchup and mustard on the service counter. */
export const packExtras = (root: THREE.Group, counterY: number): void => {
  for (const [n, z] of [['ketchup', 2.75], ['mustard', 2.98]] as const) {
    if (!hasModel(n)) continue;
    const b = model(n, 0.28);
    b.position.set(4.0, counterY, z);
    root.add(b);
  }
};
