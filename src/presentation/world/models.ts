import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { outline, toon, toonMap } from '@presentation/world/materials';

/**
 * Ready-made 3D models (2026-11-27, owner: "we don't have to create everything from zero"): free
 * CC0 packs — KayKit Restaurant Bits (Kay Lousberg) for the kitchen's food, crates and appliances,
 * Kenney Nature Kit for rocks, flowers, mushrooms, stumps, bushes and logs, Kenney Train Kit for the
 * steam train. Licences sit beside
 * the files in `public/models/`.
 *
 * @remarks
 * - **Loaded before the scene is built** (top-level await): a few hundred KB, one shared texture.
 * - **Made to match:** every material becomes the game's toon material (same colour, same texture)
 *   and every part gets the ink outline, so the packs sit in the hand-made world without a seam.
 * - **Sized by height:** `model(name, height)` scales a copy so its tallest side is `height`
 *   (packs use their own units); the copy shares geometry and materials with the original.
 * - A missing file is an empty group: the game never stops for art.
 */
const KAYKIT = [
  'crate_buns', 'crate_steak', 'crate_cheese', 'crate_lettuce', 'crate_tomatoes',
  'food_ingredient_bun_bottom', 'food_ingredient_bun_top', 'food_ingredient_burger_uncooked', 'food_ingredient_burger_cooked', 'food_ingredient_burger_trash',
  'food_ingredient_cheese_slice', 'food_ingredient_lettuce_slice', 'food_ingredient_tomato_slices', 'food_ingredient_lettuce', 'food_ingredient_tomato',
  'food_ingredient_bun', 'food_ingredient_cheese', 'plate', 'jar_A_medium', 'jar_B_medium', 'jar_C_medium', 'jar_D_medium', 'ketchup', 'mustard',
] as const;
const NATURE = ['rock_largeA', 'stump_round', 'log', 'log_stack'] as const;
/** Quaternius plants, flowers, mushrooms and rocks (CC0): the meadows' details (softer than the Kenney ones). */
export const PLANT_MODELS = ['Bush_Common', 'Bush_Common_Flowers', 'Flower_3_Group', 'Flower_4_Group', 'Fern_1', 'Plant_1', 'Plant_7', 'Clover_1', 'Mushroom_Common', 'Rock_Medium_1', 'Rock_Medium_2', 'Pebble_Round_1'] as const;
/** Kenney Train Kit (CC0): the red steam locomotive and its passenger car (`train-model.ts`). */
const TRAINS = ['train-locomotive-b', 'train-locomotive-passenger-a'] as const;
export type ModelName = (typeof KAYKIT)[number] | (typeof NATURE)[number] | (typeof PLANT_MODELS)[number] | (typeof TRAINS)[number];

const loader = new GLTFLoader();
const base = `${import.meta.env.BASE_URL}models/`;

/**
 * The Kenney kit's own palette (teal grass, orange dirt) repainted in this game's colours by
 * material name, so its rocks and plants match the hand-made valley.
 */
const REPAINT: Readonly<Record<string, number>> = {
  grass: 0x6fbf73, dirt: 0xc9c1b4, _defaultMat: 0xc9c1b4, woodBark: 0x9c5b2c, woodInner: 0xe8c48f,
  colorRed: 0xff7a85, colorYellow: 0xffd86e, colorPurple: 0xc9a7ff, colorTan: 0xe8cfa8,
};

/** Turns a pack's materials into the game's toon look and outlines each part (leaf cards: cut-out, no ink). */
const toToon = (root: THREE.Object3D, ink: number, repaint = false): void => {
  // Collect first: the outline adds a mesh, which a live traverse would visit (and outline) again.
  const parts: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) parts.push(obj as THREE.Mesh);
  });
  for (const o of parts) {
    const src = o.material as THREE.MeshStandardMaterial;
    const color = (repaint ? REPAINT[src.name] : undefined) ?? src.color.getHex(THREE.SRGBColorSpace);
    if (src.map !== null) src.map.colorSpace = THREE.SRGBColorSpace;
    // Models that paint their parts per vertex (the Quaternius leaves: a white card tinted by
    // vertex colour) keep those colours.
    const painted = o.geometry.getAttribute('color') !== undefined;
    const mat = src.map === null && !painted ? toon(color) : toonMap(color, src.map ?? null, painted);
    // Leaves are cards with see-through edges (glTF alpha MASK): cut them out, show both sides.
    if (src.alphaTest > 0 || src.transparent) {
      mat.alphaTest = Math.max(0.4, src.alphaTest);
      mat.side = THREE.DoubleSide;
      o.material = mat;
      o.castShadow = false;
      o.receiveShadow = true;
      continue;
    }
    o.material = mat;
    o.castShadow = true;
    o.receiveShadow = true;
    if (ink > 0) outline(o, ink);
  }
};

/** No browser (unit tests): no files to fetch, every caller uses its own shapes. */
const load = (url: string): Promise<THREE.Object3D | null> =>
  typeof document === 'undefined'
    ? Promise.resolve(null)
    : new Promise((done) => {
        loader.load(url, (g) => done(g.scene), undefined, () => done(null));
      });

const cache = new Map<string, THREE.Object3D>();
await Promise.all([
  ...KAYKIT.map(async (n) => {
    const o = await load(`${base}kaykit/${n}.gltf`);
    if (o !== null) {
      toToon(o, 0.012);
      cache.set(n, o);
    }
  }),
  ...PLANT_MODELS.map(async (n) => {
    const o = await load(`${base}quaternius/${n}.gltf`);
    if (o !== null) {
      toToon(o, 0);
      cache.set(n, o);
    }
  }),
  ...TRAINS.map(async (n) => {
    const o = await load(`${base}trains/${n}.glb`);
    if (o !== null) {
      toToon(o, 0.012);
      cache.set(n, o);
    }
  }),
  ...NATURE.map(async (n) => {
    const o = await load(`${base}nature/${n}.glb`);
    if (o !== null) {
      toToon(o, 0.01, true);
      cache.set(n, o);
    }
  }),
]);

/**
 * A copy of model `name` standing on y = 0, scaled so its height is `size` — or, with `by: 'width'`,
 * its widest side on the ground (flat food: a patty is sized across, not up).
 */
export const model = (name: ModelName, size: number, by: 'height' | 'width' = 'height'): THREE.Group => {
  const g = new THREE.Group();
  const src = cache.get(name);
  if (src === undefined) return g;
  const o = src.clone(true);
  const box = new THREE.Box3().setFromObject(o);
  const dims = box.getSize(new THREE.Vector3());
  const s = size / Math.max(1e-6, by === 'height' ? dims.y : Math.max(dims.x, dims.z));
  o.scale.setScalar(s);
  o.position.set(-((box.min.x + box.max.x) / 2) * s, -box.min.y * s, -((box.min.z + box.max.z) / 2) * s);
  g.add(o);
  return g;
};

/** Whether model `name` loaded (callers fall back to their own shapes without it). */
export const hasModel = (name: ModelName): boolean => cache.has(name);

/** The height a model stands (after `model` scaled it). */
export const heightOf = (o: THREE.Object3D): number => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).y;
