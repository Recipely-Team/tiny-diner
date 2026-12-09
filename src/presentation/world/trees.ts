import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mesh, toonMap } from '@presentation/world/materials';

/**
 * Trees painted like the panorama (owner 2026-11-27: "trees should look like the ones in the
 * panorama"; "dark trees — everything should look cute"): round, fluffy crowns of soft puffs, light
 * on top and a deeper green underneath, on short warm-brown trunks; pines as three layered tiers
 * shaded the same way. No ink outline — the painted backdrop has none.
 *
 * @remarks
 * - **Shading is painted in:** each shape carries a top-to-bottom colour gradient per vertex; an
 *   instance (or a mesh) tints it a little, so a forest is not one green.
 * - Shared shapes: `CROWN` and `PINE` are built once; the town's trees are meshes of them, the forest
 *   instances them (`forest.ts`).
 */
const puff = (r: number, x: number, y: number, z: number, detail: readonly [number, number] = [12, 9]): THREE.BufferGeometry => {
  const g = new THREE.SphereGeometry(r, detail[0], detail[1]);
  g.deleteAttribute('uv');
  g.translate(x, y, z);
  return g;
};

/** Paints a top-to-bottom gradient into a shape's vertex colours. */
const gradient = (g: THREE.BufferGeometry, bottom: number, top: number): THREE.BufferGeometry => {
  g.computeBoundingBox();
  const b = g.boundingBox ?? new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  const pos = g.getAttribute('position');
  const lo = new THREE.Color(bottom);
  const hi = new THREE.Color(top);
  const c = new THREE.Color();
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - b.min.y) / Math.max(1e-6, b.max.y - b.min.y);
    c.copy(lo).lerp(hi, t * t * (3 - 2 * t));
    cols.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
};

const merged = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts, false) ?? new THREE.SphereGeometry(0.8);

/** A fluffy round crown, centred near y = 0 (about 1.9 wide): a big puff, a ring, a cap of small ones. */
export const CROWN = gradient(
  merged([
    puff(0.66, 0, 0, 0),
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      return puff(0.44, Math.cos(a) * 0.55, -0.1 + (i % 2) * 0.14, Math.sin(a) * 0.55);
    }),
    puff(0.4, 0.05, 0.5, 0.05),
    puff(0.3, -0.32, 0.38, -0.12),
    puff(0.28, 0.3, 0.36, -0.22),
  ]),
  0x4f9d4e,
  0xb5e38a,
);

/** The same crown with light puffs (7×5 spheres, a third of the triangles) for the far forest. Centred near y = 0 (about 1.9 wide): a big puff, a ring, a cap of small ones. */
export const CROWN_FAR = gradient(
  merged([
    puff(0.66, 0, 0, 0, [7, 5]),
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      return puff(0.44, Math.cos(a) * 0.55, -0.1 + (i % 2) * 0.14, Math.sin(a) * 0.55, [7, 5]);
    }),
    puff(0.4, 0.05, 0.5, 0.05, [7, 5]),
    puff(0.3, -0.32, 0.38, -0.12, [7, 5]),
    puff(0.28, 0.3, 0.36, -0.22, [7, 5]),
  ]),
  0x4f9d4e,
  0xb5e38a,
);

/** A pine: three stacked tiers, deep green below to fresh green at the tip (2.3 tall, base at y = 0). */
export const PINE = gradient(
  merged(
    [0, 1, 2].map((i) => {
      const g = new THREE.ConeGeometry(0.82 - i * 0.2, 1.0, 12);
      g.deleteAttribute('uv');
      g.translate(0, 0.6 + i * 0.58, 0);
      return g;
    }),
  ),
  0x3f8a50,
  0x9fd88a,
);

export const TRUNK = new THREE.CylinderGeometry(0.12, 0.18, 0.95, 8);
TRUNK.deleteAttribute('uv');

/** The painted leaves' material (vertex gradient, tinted per instance or mesh). */
export const leafMaterial = (tint = 0xffffff): THREE.MeshToonMaterial => toonMap(tint, null, true);

/** One fluffy tree of size `s` (1 = about 2.5 tall). */
export const fluffyTree = (s: number, tint = 0xffffff): THREE.Group => {
  const g = new THREE.Group();
  const trunk = mesh(TRUNK, 0xa86a3c, { outline: false });
  trunk.position.y = 0.47;
  const crown = new THREE.Mesh(CROWN, leafMaterial(tint));
  crown.position.y = 1.55;
  crown.castShadow = true;
  crown.receiveShadow = true;
  g.add(trunk, crown);
  g.scale.setScalar(s);
  return g;
};

/** A far pine for the mountain forests: two low tiers, few faces (thousands are drawn at once). */
export const FAR_PINE = gradient(
  merged(
    [0, 1].map((i) => {
      const g = new THREE.ConeGeometry(0.85 - i * 0.28, 1.25, 7);
      g.deleteAttribute('uv');
      g.translate(0, 0.62 + i * 0.75, 0);
      return g;
    }),
  ),
  0x3c8550,
  0x9ad486,
);

/** A far round tree for the foothills: one soft lump with the crown's gradient. */
export const FAR_ROUND = gradient(
  (() => {
    const g = new THREE.IcosahedronGeometry(0.9, 1);
    g.deleteAttribute('uv');
    g.scale(1, 0.9, 1);
    g.translate(0, 1.05, 0);
    return g;
  })(),
  0x4f9d4e,
  0xb5e38a,
);
