import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toonVertex } from '@presentation/world/materials';

/**
 * Merges the room's static meshes into one mesh per look (material + shadow flags).
 *
 * - **Why:** every mesh — and every outline shell — was its own draw call (~200 a frame); a
 *   phone pays per draw call. The room never moves, so its parts can be baked together: all
 *   static outlines become one draw call, and each colour one more.
 * - **Kept apart:** instanced meshes, invisible tap targets, transparent parts (the grill glow),
 *   and anything under an object marked `userData.dynamic` (station slots that show items).
 * - **One draw for every plain colour** (2026-11-27, the bigger town had ~230 draws): plain toon
 *   parts write their colour into a per-vertex colour and share one vertex-coloured toon material,
 *   so a whole district is one mesh plus its outlines. Textured and glowing parts keep their own.
 * - **One draw per texture** (2026-12-10, owner: "no performance issues, this must work on
 *   phones"): a textured part's tint goes into the vertex colour too, so a texture used in five
 *   tints (the cottages' walls, the roofs) is one draw, not five.
 * - Geometry is baked in `root`'s space; the originals are removed (or emptied when an unmerged
 *   child must stay, so the child keeps rendering).
 */
const tintedCache = new Map<string, THREE.Material>();
/** A white, vertex-coloured copy of a textured toon material: one per texture, every tint in one draw. */
const tintedByVertex = (m: THREE.Material): THREE.Material => {
  if (!(m instanceof THREE.MeshToonMaterial) || m.map === null) return m;
  const key = `${m.map.uuid}:${m.side}`;
  const hit = tintedCache.get(key);
  if (hit !== undefined) return hit;
  const c = m.clone();
  c.color.set(0xffffff);
  c.vertexColors = true;
  tintedCache.set(key, c);
  return c;
};

export const mergeStatic = (root: THREE.Object3D): { before: number; after: number } => {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map<string, { material: THREE.Material; cast: boolean; receive: boolean; geos: THREE.BufferGeometry[] }>();
  const merged = new Set<THREE.Mesh>();
  let before = 0;

  const isDynamic = (o: THREE.Object3D): boolean => {
    for (let p: THREE.Object3D | null = o; p !== null && p !== root; p = p.parent) if (p.userData['dynamic'] === true) return true;
    return false;
  };
  const keyOf = (m: THREE.Material): string | null => {
    if (m instanceof THREE.MeshToonMaterial) {
      if (m.emissive.getHex() !== 0 || m.vertexColors) return `toon:${m.uuid}`;
      // Every tint of one texture shares a draw: the tint goes into the vertex colour (2026-12-10).
      return m.map === null ? 'toon:vc' : `toonmap:${m.map.uuid}:${m.side}`;
    }
    // A painted picture (a window's view) keeps its own material; plain colours share one per colour.
    if (m instanceof THREE.MeshBasicMaterial) return m.map !== null ? `basic:${m.uuid}` : `basic:${m.color.getHex()}:${m.side}`;
    return null;
  };

  /** three's `instanceof Mesh` narrows to Mesh<any>; every room mesh is a plain BufferGeometry mesh. */
  const asMesh = (o: THREE.Object3D): THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]> | null =>
    o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) ? (o as THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>) : null;
  root.traverse((obj) => {
    const o = asMesh(obj);
    if (o === null) return;
    before += 1;
    const m = o.material;
    if (Array.isArray(m) || !m.visible || m.transparent || isDynamic(o)) return;
    const key = keyOf(m);
    // Non-indexed shapes merge only when they are our own extruded roofs and gables or three's own
    // solids (rocks are dodecahedra: ~340 of them stayed separate, ~300 draws — 2026-12-10); imported
    // model parts without an index merged into giant stray triangles (owner's screenshot, 2026-11-28).
    const ownShape = o.geometry instanceof THREE.ExtrudeGeometry || o.geometry instanceof THREE.PolyhedronGeometry;
    if (key === null || (o.geometry.index === null && !ownShape)) return;
    const full = `${key}:${o.castShadow}:${o.receiveShadow}`;
    let g = groups.get(full);
    if (g === undefined) {
      g = { material: key === 'toon:vc' ? toonVertex : key.startsWith('toonmap:') ? tintedByVertex(m) : m, cast: o.castShadow, receive: o.receiveShadow, geos: [] };
      groups.set(full, g);
    }
    const geo = new THREE.BufferGeometry();
    // Textured looks keep their UVs (every mesh in such a group has them).
    const names: string[] = ['position', 'normal'];
    if ((m instanceof THREE.MeshToonMaterial || m instanceof THREE.MeshBasicMaterial) && m.map !== null) names.push('uv');
    if (m instanceof THREE.MeshToonMaterial && m.vertexColors) names.push('color');
    for (const name of names) {
      const a = o.geometry.getAttribute(name);
      if (a !== undefined) geo.setAttribute(name, a.clone());
    }
    // Extruded roofs and gables (non-indexed) get a plain running index so they merge too.
    const index = o.geometry.index;
    if (index !== null) geo.setIndex(index.clone());
    else {
      const n = o.geometry.getAttribute('position').count;
      const seq = new Uint32Array(n);
      for (let i = 0; i < n; i++) seq[i] = i;
      geo.setIndex(new THREE.BufferAttribute(seq, 1));
    }
    if ((key === 'toon:vc' || key.startsWith('toonmap:')) && m instanceof THREE.MeshToonMaterial) {
      const n = geo.getAttribute('position').count;
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.set([m.color.r, m.color.g, m.color.b], i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, o.matrixWorld));
    g.geos.push(geo);
    merged.add(o);
  });

  const EMPTY = new THREE.BufferGeometry();
  for (const o of merged) {
    let keepsChild = false;
    o.traverse((c) => {
      if (c !== o && c instanceof THREE.Mesh && !merged.has(c as THREE.Mesh)) keepsChild = true;
    });
    if (keepsChild) o.geometry = EMPTY;
    else o.parent?.remove(o);
  }
  let after = 0;
  for (const g of groups.values()) {
    const geometry = mergeGeometries(g.geos, false);
    if (geometry === null) continue;
    const mesh = new THREE.Mesh(geometry, g.material);
    mesh.castShadow = g.cast;
    mesh.receiveShadow = g.receive;
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
    after += 1;
  }
  return { before, after };
};
