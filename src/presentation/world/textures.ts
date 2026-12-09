import * as THREE from 'three';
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

const [cobble, grass, planks, rock] = await Promise.all([load('cobble.jpg'), load('grass.jpg'), load('planks.jpg'), load('rock.jpg')]);
const TEX = { cobble, grass, planks, rock } as const;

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
