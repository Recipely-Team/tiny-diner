import * as THREE from 'three';
import { toon } from '@presentation/world/materials';
import { CROWN, CROWN_FAR, PINE, TRUNK, leafMaterial } from '@presentation/world/trees';
import { FOREST, type TreeSpot } from '@presentation/world/valley';
import { nearChalet } from '@presentation/world/chalet-spots';

/**
 * The forest (2026-11-27, owner: "trees should look like the ones in the panorama"): every tree is
 * one of the painted shapes in `trees.ts` — round fluffy crowns and layered pines.
 *
 * @remarks
 * - **Instanced:** every part of every tree model is drawn once for all its spots (a few dozen draw
 *   calls for the whole forest); shapes are scaled to a common height and turned at random.
 * - Spots come from `valley.ts`, where the near ones are obstacles on the walking grid too.
 */

/**
 * Cute, not gloomy (owner 2026-11-27: "dark trees — everything should look cute, that's our
 * concept"): the pack's leaves are lifted to fresh light greens and its bark warmed.
 */
const bright = new WeakMap<THREE.Material, THREE.Material>();
export const brighten = (m: THREE.Material): THREE.Material => {
  if (!(m instanceof THREE.MeshToonMaterial)) return m;
  const hit = bright.get(m);
  if (hit !== undefined) return hit;
  const c = m.clone();
  bright.set(m, c);
  const leafy = c.alphaTest > 0;
  c.color.setRGB(leafy ? 1.45 : 1.25, leafy ? 1.6 : 1.15, leafy ? 1.15 : 1.0);
  c.emissive.setHex(leafy ? 0x1e3a12 : 0x2a1608);
  return c;
};

const turn = (i: number): THREE.Quaternion => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i * 2.39) % (Math.PI * 2));

/** The painted shapes at `spots` (`trees.ts`): round crowns and pines, tinted a little per tree. */
const puffTrees = (g: THREE.Group, spots: readonly TreeSpot[]): void => {
  const round = spots.filter((s) => s.kind < 5);
  const pines = spots.filter((s) => s.kind >= 5);
  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  const tints = [0xffffff, 0xf2fbe8, 0xffffef, 0xe8f6e0, 0xfff6ea];
  const layer = (geo: THREE.BufferGeometry, list: readonly TreeSpot[], y: number, painted: boolean): void => {
    if (list.length === 0) return;
    const im = new THREE.InstancedMesh(geo, painted ? leafMaterial() : toon(0xa86a3c), list.length);
    list.forEach((p, i) => {
      const s = p.s * (p.near ? 1.45 : 1.3);
      im.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, y * s - 0.05, p.z), turn(i), new THREE.Vector3(s, s, s)));
      im.setColorAt(i, col.setHex(tints[i % tints.length] ?? 0xffffff));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor !== null) im.instanceColor.needsUpdate = true;
    im.castShadow = false;
    im.receiveShadow = true;
    im.frustumCulled = false;
    g.add(im);
  };
  layer(TRUNK, spots, 0.47, false);
  // Full puffs where the chef walks by; light ones further out (a third of the triangles).
  layer(CROWN, round.filter((s) => s.near), 1.55, true);
  layer(CROWN_FAR, round.filter((s) => !s.near), 1.55, true);
  layer(PINE, pines, 0, true);
};

export const buildForest = (): THREE.Group => {
  const g = new THREE.Group();
  g.userData['dynamic'] = true;
  // Every tree is painted like the panorama's (the pack's trees looked out of place beside it).
  // Never through a foothill chalet's roof.
  puffTrees(g, FOREST.filter((t) => !nearChalet(t.x, t.z, 4.5)));
  return g;
};
