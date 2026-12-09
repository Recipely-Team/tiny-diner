import * as THREE from 'three';
import { C, mesh, outline, toon } from '@presentation/world/materials';
import type { Bake, Ing, Item } from '@domain/rules';
import { pizzaItem, pizzaModel } from '@presentation/world/pizza-food';
import { hasModel, heightOf, model, type ModelName } from '@presentation/world/models';

/**
 * Food models: KayKit Restaurant Bits (CC0, `world/models.ts`) when they loaded, else built from
 * primitives (the original shapes, kept as the fallback).
 *
 * - **Loose items** (in the chef's hands, on a station) show their state: a raw patty is pink, a burnt
 *   one charcoal; whole lettuce and tomato become slices when chopped.
 * - **Plates** stack their contents in burger order with real heights, so a Deluxe looks like one.
 */
const SEG = 20;

/** Geometries are shared: food is redrawn often (every pick-up and drop), so new ones would pile up on the GPU. */
const geoCache = new Map<string, THREE.BufferGeometry>();
const G = <T extends THREE.BufferGeometry>(key: string, make: () => T): T => {
  const hit = geoCache.get(key);
  if (hit !== undefined) return hit as T;
  const g = make();
  geoCache.set(key, g);
  return g;
};

const bunBottom = (): THREE.Mesh => mesh(G('bunB', () => new THREE.CylinderGeometry(0.3, 0.27, 0.11, SEG)), C.bun, { outline: 0.025 });

const bunTop = (): THREE.Object3D => {
  const g = G('bunT', () => new THREE.SphereGeometry(0.31, SEG, 12, 0, Math.PI * 2, 0, Math.PI / 2));
  const top = mesh(g, C.bunTop, { outline: 0.025 });
  top.scale.y = 0.62;
  const seed = G('seed', () => new THREE.SphereGeometry(0.022, 6, 4));
  const seedMat = toon(0xfff6e0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + i;
    const r = 0.1 + (i % 3) * 0.06;
    const s = new THREE.Mesh(seed, seedMat);
    s.position.set(Math.cos(a) * r, 0.3 - r * 0.55, Math.sin(a) * r);
    s.scale.set(1, 0.6 / 0.62, 1.6);
    top.add(s);
  }
  return top;
};

const patty = (state: Item['state']): THREE.Mesh =>
  mesh(G('patty', () => new THREE.CylinderGeometry(0.29, 0.29, 0.1, SEG)), state === 'burnt' ? C.pattyBurnt : state === 'cooked' ? C.pattyCooked : C.pattyRaw, { outline: 0.025 });

const cheese = (): THREE.Mesh => {
  const m = mesh(G('cheese', () => new THREE.BoxGeometry(0.52, 0.035, 0.52)), C.yellow, { outline: 0.02 });
  m.rotation.y = Math.PI / 4;
  return m;
};

const lettuceLeaf = (): THREE.Mesh => {
  const g = G('leaf', () => {
    const g = new THREE.CylinderGeometry(0.36, 0.36, 0.04, 14, 1);
    const pos = g.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.3) pos.setY(i, pos.getY(i) + Math.sin(Math.atan2(z, x) * 7) * 0.025);
  }
    g.computeVertexNormals();
    return g;
  });
  return mesh(g, C.green, { outline: 0.02 });
};

const tomatoSlices = (): THREE.Object3D => {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const s = mesh(G('tslice', () => new THREE.CylinderGeometry(0.13, 0.13, 0.05, 14)), C.red, { outline: 0.018 });
    s.position.set(Math.cos(i * 2.1) * 0.13, 0, Math.sin(i * 2.1) * 0.13);
    g.add(s);
  }
  return g;
};

const wholeLettuce = (): THREE.Object3D => {
  const g = new THREE.Group();
  const head = mesh(G('lhead', () => new THREE.IcosahedronGeometry(0.26, 1)), C.green, { outline: 0.025 });
  head.scale.y = 0.85;
  g.add(head);
  const inner = new THREE.Mesh(G('linner', () => new THREE.IcosahedronGeometry(0.2, 1)), toon(0xb8ea8e));
  inner.position.y = 0.06;
  g.add(inner);
  return g;
};

const wholeTomato = (): THREE.Object3D => {
  const g = new THREE.Group();
  const t = mesh(G('tomato', () => new THREE.SphereGeometry(0.22, SEG, 14)), C.red, { outline: 0.025 });
  t.scale.y = 0.85;
  g.add(t);
  const leaf = new THREE.Mesh(G('tleaf', () => new THREE.ConeGeometry(0.09, 0.08, 5)), toon(0x3e9b3a));
  leaf.position.y = 0.2;
  g.add(leaf);
  return g;
};

/** Which pack model shows an item (and how wide it is), when the pack loaded. */
const PACK: Readonly<Partial<Record<Ing, (state: Item['state']) => readonly [ModelName, number]>>> = {
  bun: () => ['food_ingredient_bun', 0.6],
  patty: (st) => [st === 'burnt' ? 'food_ingredient_burger_trash' : st === 'cooked' ? 'food_ingredient_burger_cooked' : 'food_ingredient_burger_uncooked', 0.58],
  cheese: () => ['food_ingredient_cheese_slice', 0.56],
  lettuce: (st) => [st === 'chopped' ? 'food_ingredient_lettuce_slice' : 'food_ingredient_lettuce', st === 'chopped' ? 0.62 : 0.5],
  tomato: (st) => [st === 'chopped' ? 'food_ingredient_tomato_slices' : 'food_ingredient_tomato', st === 'chopped' ? 0.56 : 0.42],
};

/** The pack's model for an item, centred on y = 0 like the shapes it replaces (null without the pack). */
const packItem = (it: Item): THREE.Object3D | null => {
  const pick = PACK[it.ing];
  if (pick === undefined) return null;
  const [name, w] = pick(it.state);
  if (!hasModel(name)) return null;
  const m = model(name, w, 'width');
  m.position.y = -heightOf(m) / 2;
  const g = new THREE.Group();
  g.add(m);
  return g;
};

/** One loose item as it looks in hands or on a station. */
export const itemModel = (it: Item): THREE.Object3D => {
  const packed = packItem(it);
  if (packed !== null) return packed;
  switch (it.ing) {
    case 'bun': {
      const g = new THREE.Group();
      const b = bunBottom();
      const t = bunTop();
      t.position.y = 0.08;
      g.add(b, t);
      return g;
    }
    case 'patty':
      return patty(it.state);
    case 'cheese':
      return cheese();
    case 'lettuce':
      return it.state === 'chopped' ? lettuceLeaf() : wholeLettuce();
    case 'tomato':
      return it.state === 'chopped' ? tomatoSlices() : wholeTomato();
    case 'dough':
    case 'sauce':
    case 'mushroom':
    case 'pepper':
      return pizzaItem(it);
  }
};

const LAYER_H: Record<Ing, number> = { bun: 0.11, patty: 0.1, cheese: 0.035, lettuce: 0.05, tomato: 0.055, dough: 0.07, sauce: 0.05, mushroom: 0.05, pepper: 0.05 };

/** A plate with its contents stacked (salad heaped, no bun); a plate with dough carries a whole pizza. */
export const plateModel = (contents: readonly Ing[], bake?: Bake): THREE.Group => {
  if (contents.includes('dough')) return pizzaPlate(contents, bake);
  if (hasModel('plate') && hasModel('food_ingredient_bun_bottom') && hasModel('food_ingredient_bun_top')) return packPlate(contents);
  const g = new THREE.Group();
  const plate = mesh(G('plate', () => new THREE.CylinderGeometry(0.44, 0.36, 0.06, 28)), C.plate, { outline: 0.025 });
  g.add(plate);
  const rim = new THREE.Mesh(G('rim', () => new THREE.TorusGeometry(0.4, 0.025, 6, 28)), toon(0xe8eef3));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.03;
  g.add(rim);
  let y = 0.06;
  const hasBun = contents.includes('bun');
  for (const ing of contents) {
    const part = ing === 'bun' ? bunBottom() : itemModel({ ing, state: ing === 'patty' ? 'cooked' : ing === 'lettuce' || ing === 'tomato' ? 'chopped' : 'raw' });
    part.position.y = y + LAYER_H[ing] / 2;
    if (!hasBun && ing === 'tomato') part.position.y += 0.01;
    g.add(part);
    y += LAYER_H[ing] * (hasBun || ing !== 'tomato' ? 1 : 0.5);
  }
  if (hasBun) {
    const top = bunTop();
    top.position.y = y + 0.01;
    g.add(top);
  }
  return g;
};

/** The plate from the pack, its layers stacked by their real heights (salad heaped, no bun). */
const packPlate = (contents: readonly Ing[]): THREE.Group => {
  const g = new THREE.Group();
  const plate = model('plate', 0.88, 'width');
  g.add(plate);
  let y = heightOf(plate) * 0.6;
  const put = (o: THREE.Object3D): void => {
    o.position.y = y;
    y += heightOf(o) * 0.85;
    g.add(o);
  };
  const hasBun = contents.includes('bun');
  for (const ing of contents) {
    if (ing === 'bun') put(model('food_ingredient_bun_bottom', 0.6, 'width'));
    else {
      const pick = PACK[ing];
      if (pick === undefined) continue;
      const [name, w] = pick(ing === 'patty' ? 'cooked' : ing === 'lettuce' || ing === 'tomato' ? 'chopped' : 'raw');
      put(model(name, w, 'width'));
    }
  }
  if (hasBun) put(model('food_ingredient_bun_top', 0.62, 'width'));
  return g;
};

/** An empty plate with the pizza on it (raw, baked or burnt). */
const pizzaPlate = (contents: readonly Ing[], bake?: Bake): THREE.Group => {
  const g = plateModel([]);
  const pizza = pizzaModel(contents, bake);
  pizza.position.y = hasModel('plate') ? heightOf(g) * 0.6 : 0.06;
  g.add(pizza);
  return g;
};

/** Removes and disposes nothing (geometries are tiny and short-lived); just detaches children. */
export const clear = (o: THREE.Object3D): void => {
  while (o.children.length > 0) o.remove(o.children[0] as THREE.Object3D);
};

export { outline };
