import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Merges the room's static meshes into one mesh per look (material + shadow flags).
 *
 * - **Why:** every mesh — and every outline shell — was its own draw call (~200 a frame); a
 *   phone pays per draw call. The room never moves, so its parts can be baked together: all
 *   static outlines become one draw call, and each colour one more.
 * - **Kept apart:** instanced meshes, invisible tap targets, transparent parts (the grill glow),
 *   and anything under an object marked `userData.dynamic` (station slots that show items).
 * - Geometry is baked in `root`'s space; the originals are removed (or emptied when an unmerged
 *   child must stay, so the child keeps rendering).
 */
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
    if (m instanceof THREE.MeshToonMaterial) return `toon:${m.color.getHex()}:${m.emissive.getHex()}`;
    if (m instanceof THREE.MeshBasicMaterial) return `basic:${m.color.getHex()}:${m.side}`;
    return null;
  };

  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
    before += 1;
    const m = o.material;
    if (Array.isArray(m) || !m.visible || m.transparent || isDynamic(o)) return;
    const key = keyOf(m);
    if (key === null || o.geometry.index === null) return;
    const full = `${key}:${o.castShadow}:${o.receiveShadow}`;
    let g = groups.get(full);
    if (g === undefined) {
      g = { material: m, cast: o.castShadow, receive: o.receiveShadow, geos: [] };
      groups.set(full, g);
    }
    const geo = new THREE.BufferGeometry();
    for (const name of ['position', 'normal'] as const) {
      const a = o.geometry.getAttribute(name);
      if (a !== undefined) geo.setAttribute(name, a.clone());
    }
    geo.setIndex(o.geometry.index.clone());
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, o.matrixWorld));
    g.geos.push(geo);
    merged.add(o);
  });

  const EMPTY = new THREE.BufferGeometry();
  for (const o of merged) {
    let keepsChild = false;
    o.traverse((c) => {
      if (c !== o && c instanceof THREE.Mesh && !merged.has(c)) keepsChild = true;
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
