import * as THREE from 'three';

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

export const INK = 0x4a2e22;
const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

/** Adds an inverted-hull outline to a mesh (as a child, so it follows every transform). */
export const outline = (mesh: THREE.Mesh, thickness = 0.04): THREE.Mesh => {
  const shell = new THREE.Mesh(mesh.geometry, inkMat);
  const g = mesh.geometry;
  g.computeBoundingSphere();
  const r = g.boundingSphere?.radius ?? 1;
  shell.scale.setScalar(1 + thickness / Math.max(0.05, r));
  shell.castShadow = false;
  shell.receiveShadow = false;
  mesh.add(shell);
  return mesh;
};

/** A mesh with the toon material, casting and receiving shadows. */
export const mesh = (geo: THREE.BufferGeometry, color: number | string, opts: { outline?: number | false; shadow?: boolean } = {}): THREE.Mesh => {
  const m = new THREE.Mesh(geo, toon(color));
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
