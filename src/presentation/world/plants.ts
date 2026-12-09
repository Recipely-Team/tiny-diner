import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';

/**
 * House plants and pots, shaped rather than blobbed (2026-11-27, owner: the old leaf balls "don't
 * seem good"): a turned clay pot with a rim and soil, and real leaves (a pointed, heart-based blade
 * with a midrib fold) on thin stems, arching out of the pot.
 *
 * @remarks
 * - **Leaf blade:** a 2D outline extruded a hair thick with a soft bevel, so the toon light catches
 *   its edge and the ink outline reads as a leaf, not a pebble.
 * - Geometry is shared between leaves (one blade, many transforms), so the static merge stays cheap.
 */
const LEAF = 0x5fb46a;
const LEAF_DARK = 0x3f8f52;
const STEM = 0x4c8a3f;
const SOIL = 0x6b4630;

const blade = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.16, 0.02, 0.2, 0.2, 0.1, 0.34);
  s.bezierCurveTo(0.06, 0.4, 0.02, 0.44, 0, 0.48);
  s.bezierCurveTo(-0.02, 0.44, -0.06, 0.4, -0.1, 0.34);
  s.bezierCurveTo(-0.2, 0.2, -0.16, 0.02, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 10 });
  g.deleteAttribute('uv');
  g.rotateX(-Math.PI / 2);
  return g;
})();

/** A clay pot turned on a lathe: a flared body, a rolled rim, soil inside. */
export const pot = (r: number, h: number, color: number): THREE.Group => {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(r * 0.72, 0),
    new THREE.Vector2(r * 0.78, h * 0.08),
    new THREE.Vector2(r * 0.92, h * 0.82),
    new THREE.Vector2(r * 1.05, h * 0.84),
    new THREE.Vector2(r * 1.06, h),
    new THREE.Vector2(r * 0.9, h),
    new THREE.Vector2(r * 0.86, h * 0.9),
  ];
  const body = mesh(new THREE.LatheGeometry(pts, 28), color, { outline: 0.018 });
  const soil = mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.02, 24), SOIL, { outline: false });
  soil.position.y = h * 0.9;
  g.add(body, soil);
  return g;
};

/**
 * A leafy plant in a pot: `n` leaves on arching stems, alternating light and dark greens.
 * `size` scales the whole plant (1 = the big monstera's leaves).
 */
export const pottedPlant = (size: number, potColor: number, n = 7): THREE.Group => {
  const g = new THREE.Group();
  const ph = 0.5 * size;
  g.add(pot(0.3 * size, ph, potColor));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.35;
    const tall = 0.35 + ((i * 37) % 10) / 30;
    const stem = mesh(new THREE.CylinderGeometry(0.012, 0.018, tall, 6), STEM, { outline: false });
    stem.geometry.translate(0, tall / 2, 0);
    stem.position.y = 0.45;
    stem.rotation.set(0, 0, 0.45);
    const holder = new THREE.Group();
    holder.rotation.y = a;
    holder.scale.setScalar(size);
    holder.add(stem);
    const leaf = mesh(blade, i % 2 === 0 ? LEAF : LEAF_DARK, { outline: 0.012 });
    const tip = new THREE.Vector3(-Math.sin(0.45) * tall, 0.45 + Math.cos(0.45) * tall, 0);
    leaf.position.copy(tip);
    leaf.rotation.set(0, Math.PI / 2, 0);
    leaf.rotateX(0.3 - (i % 3) * 0.18);
    leaf.scale.setScalar(1.1);
    holder.add(leaf);
    g.add(holder);
  }
  return g;
};
