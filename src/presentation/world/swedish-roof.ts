import * as THREE from 'three';
import { mesh, outline } from '@presentation/world/materials';
import { SW, detail, sbox, skinBox, type WallColors } from '@presentation/world/swedish-parts';
import { faceUv } from '@presentation/world/face-uv';
import { skin, skinMetres } from '@presentation/world/textures';

/**
 * Roofs for the Swedish village buildings (concepts in `docs/concepts/`): a gabled roof of
 * standing-seam metal with white bargeboards and wall-coloured gable ends (the pizza inn, the
 * station), and a hipped roof of clay tiles (the burger bar).
 *
 * @remarks
 * - The ridge runs along x; `w` is the length, `d` the depth it covers, `rise` its height. The
 *   group's origin is the centre of the eaves line, so callers stand it on the wall tops.
 */

const flatGeo = (tris: readonly number[]): THREE.BufferGeometry => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  geo.setIndex(Array.from({ length: tris.length / 3 }, (_, i) => i));
  geo.computeVertexNormals();
  return geo;
};

/** A gable roof: two metal slopes with seams, a ridge cap, gable triangles and white bargeboards. */
export const gableRoof = (w: number, d: number, rise: number, c: WallColors, overhang = 0.35): THREE.Group => {
  const g = new THREE.Group();
  const half = d / 2 + overhang;
  const slope = Math.atan2(rise, d / 2);
  const len = Math.hypot(half, rise * (half / (d / 2)));
  const span = w + overhang * 2;
  for (const s of [-1, 1]) {
    const { part: slab, painted } = skinBox(span, 0.14, len, 'metal', c.roof, c.roof, 0.025);
    slab.rotation.x = s * slope;
    const mid = len / 2;
    slab.position.set(0, rise - Math.sin(slope) * mid + 0.07, s * Math.cos(slope) * mid);
    g.add(slab);
    if (painted) continue;
    for (let x = -span / 2 + 0.3; x < span / 2 - 0.1; x += 0.42) {
      const seam = detail(0.04, 0.05, len, c.seam);
      seam.rotation.x = s * slope;
      seam.position.set(x, rise - Math.sin(slope) * mid + 0.16, s * Math.cos(slope) * mid);
      g.add(seam);
    }
  }
  const ridge = sbox(span + 0.04, 0.12, 0.3, c.seam, 0.015);
  ridge.position.y = rise + 0.13;
  g.add(ridge);
  for (const e of [-1, 1]) {
    const x = e * (w / 2 - 0.11);
    const tri = mesh(flatGeo(e < 0
      ? [x, 0, d / 2, x, rise, 0, x, 0, -d / 2]
      : [x, 0, -d / 2, x, rise, 0, x, 0, d / 2]), c.wall, { outline: false });
    g.add(tri);
    for (const s of [-1, 1]) {
      const barge = sbox(0.1, 0.18, len + 0.05, SW.trim, 0.012);
      barge.rotation.x = s * slope;
      barge.position.set(e * (span / 2 + 0.02), rise - Math.sin(slope) * (len / 2), s * Math.cos(slope) * (len / 2));
      g.add(barge);
    }
  }
  return g;
};

/** A hipped roof of clay tiles: four slopes up to a short ridge, rows of tiles and a rolled ridge. */
export const hippedRoof = (w: number, d: number, rise: number, tile: number, tileDark: number, overhang = 0.35): THREE.Group => {
  const g = new THREE.Group();
  const hw = w / 2 + overhang;
  const hd = d / 2 + overhang;
  const r = Math.max(0.2, hw - hd);
  const y = rise;
  const geo = flatGeo([
    -hw, 0, hd, hw, 0, hd, r, y, 0, -hw, 0, hd, r, y, 0, -r, y, 0,
    hw, 0, -hd, -hw, 0, -hd, -r, y, 0, hw, 0, -hd, -r, y, 0, r, y, 0,
    hw, 0, hd, hw, 0, -hd, r, y, 0,
    -hw, 0, -hd, -hw, 0, hd, -r, y, 0,
  ]);
  const tiles = skin('tiles');
  const shell = tiles === null ? mesh(geo, tile, { outline: 0.03 }) : outline(new THREE.Mesh(faceUv(geo, skinMetres('tiles')), tiles), 0.03);
  shell.castShadow = true;
  shell.receiveShadow = true;
  g.add(shell);
  const slope = Math.atan2(rise, hd);
  for (let k = 0.12; tiles === null && k < 0.95; k += 0.15) {
    const along = k * hd;
    const wAt = hw - (hw - r) * (along / hd) - 0.45;
    const yy = (along / hd) * rise;
    for (const s of [-1, 1]) {
      const row = mesh(new THREE.CylinderGeometry(0.05, 0.05, Math.max(0.3, wAt * 2), 8), tileDark, { outline: false });
      row.castShadow = false;
      row.rotation.z = Math.PI / 2;
      row.position.set(0, yy + 0.04, s * (hd - along));
      row.rotation.x = s * slope;
      g.add(row);
    }
  }
  const ridge = mesh(new THREE.CylinderGeometry(0.13, 0.13, r * 2 + 0.3, 12), tileDark, { outline: 0.012 });
  ridge.rotation.z = Math.PI / 2;
  ridge.position.y = rise + 0.03;
  g.add(ridge);
  // Rounded hip caps down the four hips, as on a real tiled hip roof (owner 2026-12-10: "roof is
  // too weird" — the tile rows met at the hips in a saw-tooth seam with nothing over it).
  const up = new THREE.Vector3(0, 1, 0);
  for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) {
    const a = new THREE.Vector3(sx * hw, 0.05, sz * hd);
    const b = new THREE.Vector3(sx * r, rise + 0.05, 0);
    const len = a.distanceTo(b);
    const hip = mesh(new THREE.CylinderGeometry(0.085, 0.085, len, 10), tileDark, { outline: 0.01 });
    hip.position.copy(a).add(b).multiplyScalar(0.5);
    hip.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    g.add(hip);
  }
  // The eave: a thin soffit under the overhang, a white fascia board all round and a rounded gutter
  // along the front and back (the concept's crisp white eave line; the old full-depth slab poked
  // through the bay's and porch's caps).
  const soffit = sbox(hw * 2 - 0.02, 0.03, hd * 2 - 0.02, SW.trim, false);
  soffit.position.y = -0.015;
  g.add(soffit);
  for (const [len, x, z, ry] of [[hw * 2 + 0.06, 0, hd, 0], [hw * 2 + 0.06, 0, -hd, 0], [hd * 2, hw, 0, Math.PI / 2], [hd * 2, -hw, 0, Math.PI / 2]] as const) {
    const board = sbox(len, 0.16, 0.05, SW.trim, 0.01);
    board.position.set(x, -0.02, z);
    board.rotation.y = ry;
    g.add(board);
  }
  for (const s of [-1, 1]) {
    const gutter = mesh(new THREE.CylinderGeometry(0.065, 0.065, hw * 2 + 0.1, 10).rotateZ(Math.PI / 2), 0xd9d5cc, { outline: 0.008 });
    gutter.position.set(0, -0.02, s * (hd + 0.08));
    g.add(gutter);
  }
  return g;
};
