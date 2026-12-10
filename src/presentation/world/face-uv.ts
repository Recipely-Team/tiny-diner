import * as THREE from 'three';

/**
 * Real-size texture coordinates for a building part (2026-12-10, the painted building skins): every
 * face is mapped flat onto its own plane — across its horizontal edge and up its slope — in
 * `metres` per repeat, so walls, slopes and hip ends all show boards and tiles at the same size,
 * the right way up, whatever the part's size.
 *
 * @remarks
 * - Works from each vertex's normal, so faces must not share vertices (boxes and the roofs'
 *   triangle lists don't); a curved part (a cylinder) keeps its own wrap, scaled to its size.
 */
const UP = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);

export const faceUv = (geo: THREE.BufferGeometry, metres: number): THREE.BufferGeometry => {
  if (geo instanceof THREE.CylinderGeometry) {
    const p = geo.parameters;
    const uv = geo.getAttribute('uv');
    const around = (Math.max(p.radiusTop, p.radiusBottom) * p.thetaLength) / metres;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * (p.height / metres));
    uv.needsUpdate = true;
    return geo;
  }
  if (geo.getAttribute('normal') === undefined) geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const out = new Float32Array(pos.count * 2);
  const n = new THREE.Vector3();
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(nor, i);
    p.fromBufferAttribute(pos, i);
    t.crossVectors(UP, n);
    if (t.lengthSq() < 1e-4) t.copy(X);
    t.normalize();
    b.crossVectors(n, t).normalize();
    out[i * 2] = p.dot(t) / metres;
    out[i * 2 + 1] = p.dot(b) / metres;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(out, 2));
  return geo;
};
