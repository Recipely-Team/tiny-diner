import * as THREE from 'three';
import { interiorMapped } from '@presentation/world/window-interior';
import { homeWindowTexture } from '@presentation/world/home-window';
import { dinerWindowTexture } from '@presentation/world/diner-window';
import { toonMap } from '@presentation/world/materials';

/**
 * Painted ground textures (2026-11-27, owner: "we don't have to create everything from zero — use
 * ChatGPT for images"): seamless cobblestones, grass and the like, painted by ChatGPT image
 * generation for this game and kept in `public/textures/` (small JPEGs).
 *
 * @remarks
 * - **Loaded before the scene is built** (top-level await), so no surface ever shows untextured.
 * - A missing or broken file falls back to the plain toon colour: the game never waits on art.
 * - Each use gets its own clone (its own repeat); the image is shared.
 */
const loader = new THREE.TextureLoader();
const load = (name: string): Promise<THREE.Texture | null> =>
  typeof document === 'undefined' ? Promise.resolve(null) : new Promise((done) => {
    loader.load(
      `${import.meta.env.BASE_URL}textures/${name}`,
      (t) => {
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        done(t);
      },
      undefined,
      () => done(null),
    );
  });

const [cobble, grass, planks, rock, siding, boards, tiles, metal, stone, brick, dinerGlass, innGlass] = await Promise.all([
  load('cobble.jpg'), load('grass.jpg'), load('planks.jpg'), load('rock.jpg'),
  load('siding.jpg'), load('boards.jpg'), load('tiles.jpg'), load('metal.jpg'), load('stone.jpg'), load('brick.jpg'),
  load('diner-window.jpg'), load('inn-window.jpg'),
]);
const [detail, whitebrick, floor, oak] = await Promise.all([load('detail.jpg'), load('whitebrick.jpg'), load('floor.jpg'), load('oak.jpg')]);

/** The grey brush-and-grain map every toon part is painted with (`painted-detail.ts`), or null. */
export const detailTexture = (): THREE.Texture | null => detail;
const TEX = { cobble, grass, planks, rock } as const;

/**
 * Building surfaces (owner 2026-12-10: "I didn't like the new burger place — their texture quality
 * too bad", "I dont think these look like chatgpt images"): painted by ChatGPT for this game, each
 * tiling every `metres` along a surface (`faceUv` gives meshes real-size UVs, so a long wall shows
 * more boards, not wider ones). Light ones (siding, boards, metal) are painted pale and tinted per
 * building; tiles, stone and brick carry their own colour.
 */
const SKINS = {
  siding: { tex: siding, metres: 1.6 },
  boards: { tex: boards, metres: 1.8 },
  tiles: { tex: tiles, metres: 1.15 },
  metal: { tex: metal, metres: 2.2 },
  stone: { tex: stone, metres: 1.2 },
  brick: { tex: brick, metres: 0.9 },
  whitebrick: { tex: whitebrick, metres: 1.4 },
  floor: { tex: floor, metres: 2.0 },
  oak: { tex: oak, metres: 1.2 },
} as const;
export type SkinName = keyof typeof SKINS;

/** Painted window views (not tiled): a lit diner with red booths, a candle-lit inn. */
const GLASS = { diner: dinerGlass, inn: innGlass } as const;

const skinCache = new Map<string, THREE.MeshToonMaterial>();
/** One shared material per skin and tint (the static merge then draws a whole building's walls at once). */
export const skin = (name: SkinName, tint = 0xffffff): THREE.MeshToonMaterial | null => {
  const key = `${name}:${tint}`;
  const hit = skinCache.get(key);
  if (hit !== undefined) return hit;
  const tex = SKINS[name].tex;
  if (tex === null) return null;
  const m = toonMap(tint, tex);
  skinCache.set(key, m);
  return m;
};

/** How far one repeat of skin `name` reaches, in metres. */
export const skinMetres = (name: SkinName): number => SKINS[name].metres;

const glassCache = new Map<string, THREE.MeshBasicMaterial>();
/** A lit window's painted view (plain warm glass without it). */
export const windowView = (kind: keyof typeof GLASS | 'home', fallback: number, curvedMetres: number | null = null): THREE.MeshBasicMaterial => {
  const key = `${kind}:${curvedMetres ?? 'flat'}`;
  const hit = glassCache.get(key);
  if (hit !== undefined) return hit;
  // A house's window shows a home (lace curtains, lamplight), never a restaurant's booths.
  const tex = kind === 'home' ? homeWindowTexture() : kind === 'diner' ? dinerWindowTexture() : GLASS[kind];
  const room = kind === 'home' ? 'home' : kind === 'diner' ? 'diner' : 'shop';
  // Curved glass (`curvedMetres`: metres per UV unit along it) gets rooms that follow the curve.
  const m = tex === null ? new THREE.MeshBasicMaterial({ color: fallback }) : interiorMapped(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), room, curvedMetres);
  glassCache.set(key, m);
  return m;
};

/** The painted mountain rock (ChatGPT, 2026-11-28), or null before it loads / without a browser. */
export const rockTexture = (): THREE.Texture | null => TEX.rock;

/** A toon material painted with texture `name`, repeated `rx` × `ry` times and tinted (plain `fallback` colour without it). */
export const painted = (name: keyof typeof TEX, rx: number, ry: number, fallback: number, tint = 0xffffff): THREE.MeshToonMaterial => {
  const base = TEX[name];
  if (base === null) return toonMap(fallback, null);
  const t = base.clone();
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return toonMap(tint, t);
};
