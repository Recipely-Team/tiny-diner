import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Meadow flowers that read as flowers (owner 2026-12-10: "why are there a lot of these purple
 * shapes, there shouldn't be anything meaningless" — they were bare cones and octahedra): a lupin
 * spike of purple florets on a green stem over a leaf, a yellow buttercup cup, and a white daisy
 * with a yellow eye. Each is one small geometry with its colours per vertex (one instanced draw a
 * kind), 20–40 triangles — no heavier than the shapes they replace in total.
 */
const STEM = 0x5f9e45;

const painted = (geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry => {
  const g = geo.index === null ? geo : geo.toNonIndexed();
  g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const n = g.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
};

const stem = (h: number): THREE.BufferGeometry => painted(new THREE.CylinderGeometry(0.012, 0.014, h, 3, 1, true).translate(0, h / 2, 0), STEM);

const join = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts, false) ?? new THREE.BufferGeometry();

/** A lupin: a leaf at its foot, a stem, a tapering spike of three purple florets. */
export const lupinGeo = (): THREE.BufferGeometry => {
  const leaf = painted(new THREE.OctahedronGeometry(0.07, 0).scale(1.4, 0.35, 1.4).translate(0, 0.03, 0), STEM);
  const florets = [0.05, 0.04, 0.028].map((r, i) => painted(new THREE.OctahedronGeometry(r, 0).scale(1, 1.3, 1).translate(0, 0.26 + i * 0.085, 0), i === 2 ? 0xc4a8f4 : 0x9b7be8));
  return join([leaf, stem(0.3), ...florets]);
};

/** A buttercup: a stem and a shallow yellow cup facing up. */
export const buttercupGeo = (): THREE.BufferGeometry =>
  join([stem(0.16), painted(new THREE.CylinderGeometry(0.05, 0.025, 0.035, 6, 1, true).translate(0, 0.17, 0), 0xffd23c), painted(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 5).translate(0, 0.16, 0), 0xe8a92a)]);

/** A daisy: a stem, a flat white flower of petals and a yellow eye. */
export const daisyGeo = (): THREE.BufferGeometry =>
  join([stem(0.13), painted(new THREE.CylinderGeometry(0.062, 0.062, 0.012, 8).translate(0, 0.14, 0), 0xffffff), painted(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 6).translate(0, 0.148, 0), 0xf2c335)]);
