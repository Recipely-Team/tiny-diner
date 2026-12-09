import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The diner's look: toon shading with a three-step ramp, warm palette, ink outlines.
 *
 * - **Toon ramp:** a 3-texel gradient (shadow, mid, lit) with nearest filtering gives the flat,
 *   hand-painted bands of cozy games without any post-processing.
 * - **Outlines:** an inverted-hull copy of a mesh (back faces, slightly larger) in warm ink.
 *   Cheap on phones: one extra draw per outlined mesh, no screen-space pass.
 */
const ramp = (() => {
  const data = new Uint8Array([150, 150, 150, 255, 210, 210, 210, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
})();

const cache = new Map<string, THREE.MeshToonMaterial>();

/** A shared toon material for a colour. */
export const toon = (color: number | string, opts: { emissive?: number; transparent?: boolean; opacity?: number } = {}): THREE.MeshToonMaterial => {
  const key = `${color}|${opts.emissive ?? 0}|${opts.opacity ?? 1}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const m = new THREE.MeshToonMaterial({ color, gradientMap: ramp });
  if (opts.emissive !== undefined) m.emissive = new THREE.Color(opts.emissive);
  if (opts.transparent === true) {
    m.transparent = true;
    m.opacity = opts.opacity ?? 1;
  }
  cache.set(key, m);
  return m;
};

/** A toon material carrying a texture and/or per-vertex colours (never cached), or plain without them. */
export const toonMap = (color: number, map: THREE.Texture | null, vertexColors = false): THREE.MeshToonMaterial => {
  if (map === null && !vertexColors) return toon(color);
  return new THREE.MeshToonMaterial({ color, map, gradientMap: ramp, vertexColors });
};

/** One toon material for merged static parts that carry their colour per vertex (merge-static.ts). */
export const toonVertex = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: ramp });

export const INK = 0x4a2e22;
const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

/**
 * Adds an inverted-hull outline to a mesh (as a child, so it follows every transform).
 *
 * @remarks
 * - **Even thickness:** the shell grows by `thickness` on each axis of the geometry's box (not by
 *   one factor of its bounding sphere, which drew fat ink on the ends of long boards and thin ink
 *   on their sides), and stays centred on the geometry.
 */
export const outline = (mesh: THREE.Mesh, thickness = 0.04): THREE.Mesh => {
  const shell = new THREE.Mesh(mesh.geometry, inkMat);
  const g = mesh.geometry;
  g.computeBoundingBox();
  const b = g.boundingBox ?? new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
  const size = b.getSize(new THREE.Vector3());
  const c = b.getCenter(new THREE.Vector3());
  const k = (half: number): number => 1 + thickness / Math.max(0.03, half);
  shell.scale.set(k(size.x / 2), k(size.y / 2), k(size.z / 2));
  shell.position.set(-c.x * (shell.scale.x - 1), -c.y * (shell.scale.y - 1), -c.z * (shell.scale.z - 1));
  shell.castShadow = false;
  shell.receiveShadow = false;
  mesh.add(shell);
  return mesh;
};

/**
 * Softens a box into a rounded one, and gives balls and drums enough sides (2026-11-27, owner: "too much like Minecraft, should seem more
 * realistic and cute"): every box in the world gets rounded edges, sized to its smallest side.
 * Indexed again afterwards, so the static merge still bakes it.
 */
export const soften = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
  // Round things get enough sides to look round (faceted balls read as low-poly blocks).
  if (geo instanceof THREE.SphereGeometry) {
    const p = geo.parameters;
    // Big balls get 20 × 14; small ones (flowers, seeds, fruit) 12 × 9 is already round at their size.
    const [ws, hs] = p.radius >= 0.4 ? [20, 14] : p.radius >= 0.2 ? [16, 11] : [12, 9];
    if (p.widthSegments >= ws) return geo;
    return new THREE.SphereGeometry(p.radius, ws, hs, p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
  }
  if (geo instanceof THREE.ConeGeometry) {
    const p = geo.parameters as unknown as { radius: number; height: number; radialSegments: number; thetaLength: number };
    // 3–6 sides are deliberate shapes (a pizza slice), a slice of a cone (an umbrella's stripe) stays a slice.
    if (p.radialSegments < 8 || p.radialSegments >= 20 || p.thetaLength < Math.PI * 2 - 1e-6) return geo;
    return new THREE.ConeGeometry(p.radius, p.height, 20);
  }
  if (geo instanceof THREE.CylinderGeometry) {
    const p = geo.parameters;
    if (p.radialSegments >= 20 || Math.max(p.radiusTop, p.radiusBottom) < 0.09 || p.thetaLength < Math.PI * 2 - 1e-6) return geo;
    return new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, 20, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength);
  }
  if (!(geo instanceof THREE.BoxGeometry) || geo instanceof RoundedBoxGeometry) return geo;
  const { width, height, depth } = geo.parameters;
  const r = Math.min(0.16, Math.min(width, height, depth) * 0.42);
  if (r < 0.006) return geo;
  // One rounding step for small parts (posts, planks): two cost ~300 triangles a box, mostly unseen.
  const rounded = new RoundedBoxGeometry(width, height, depth, Math.min(width, height, depth) < 0.3 ? 1 : 2, r);
  rounded.deleteAttribute('uv');
  return mergeVertices(rounded);
};

/** A mesh with the toon material, casting and receiving shadows (boxes come out rounded). */
export const mesh = (geo: THREE.BufferGeometry, color: number | string, opts: { outline?: number | false; shadow?: boolean } = {}): THREE.Mesh => {
  const m = new THREE.Mesh(soften(geo), toon(color));
  m.castShadow = opts.shadow !== false;
  m.receiveShadow = true;
  if (opts.outline !== false) outline(m, opts.outline ?? 0.035);
  return m;
};

/** Warm diner palette. */
export const C = {
  floorA: 0xf7cf9c,
  floorB: 0xe9b47c,
  wall: 0xffe6d2,
  wallTrim: 0xe58b5b,
  counter: 0xfff8ee,
  counterTop: 0xd98a52,
  wood: 0xc77b3e,
  woodDark: 0x9c5b2c,
  steel: 0xc9d3dc,
  steelDark: 0x7d8a96,
  red: 0xe85d4a,
  green: 0x7cc96a,
  yellow: 0xffc93c,
  bun: 0xe8a55a,
  bunTop: 0xdc8f45,
  pattyRaw: 0xe88a86,
  pattyCooked: 0x7a4a2a,
  pattyBurnt: 0x2e2522,
  plate: 0xffffff,
  sky: 0xbfe3f7,
  cream: 0xfff1dc,
  apricot: 0xf2a65a,
  blush: 0xff9cae,
  eye: 0x2b1d17,
  hat: 0xffffff,
} as const;
