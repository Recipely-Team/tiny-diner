import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { outline, toon } from '@presentation/world/materials';

/**
 * Clouds (2026-11-27, owner: "on the sky there can be clouds too"; then "a cloud covers the view"):
 * a few puffy toon clouds high in the sky over the far mountains, drifting slowly east and coming
 * round again. Seen only from the town's follow camera (hidden for a day), never over the town.
 *
 * @remarks
 * - **One mesh a cloud:** its puffs are merged into one geometry (plus one outline shell).
 * - `drift(dt)` runs per frame in the town; the clouds stand still while reduced motion is asked for.
 */
const LANES: readonly (readonly [number, number, number, number])[] = [
  // x start, height, z, size: high and far, over the mountains on the horizon.
  [-90, 58, -150, 7], [-30, 66, -190, 8.5], [40, 54, -140, 6.5], [110, 70, -170, 9], [-150, 60, -90, 7], [150, 52, -60, 6.5], [10, 76, -230, 10], [-70, 50, -210, 8],
];
const SPAN = { x0: -220, x1: 220 } as const;
const SPEED = 1.2;

const cloudGeo = (seed: number): THREE.BufferGeometry => {
  const parts: THREE.BufferGeometry[] = [];
  const n = 5 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const r = 0.9 + ((seed * 7 + i * 13) % 10) / 14;
    const g = new THREE.SphereGeometry(r, 14, 10);
    g.deleteAttribute('uv');
    g.scale(1, 0.7, 0.9);
    g.translate((i - (n - 1) / 2) * 1.05, i % 2 === 0 ? 0.25 : 0, ((i * 5) % 3) * 0.35 - 0.35);
    parts.push(g);
  }
  return mergeGeometries(parts, false) ?? new THREE.SphereGeometry(1);
};

export class Clouds {
  readonly root = new THREE.Group();

  constructor() {
    for (const [i, [x, y, z, s]] of LANES.entries()) {
      // Clouds are sky: no town haze on them (it tinted them green).
      const mat = toon(0xffffff).clone();
      mat.fog = false;
      const m = new THREE.Mesh(cloudGeo(i + 3), mat);
      outline(m, 0.05);
      const shell = m.children[0];
      if (shell instanceof THREE.Mesh) shell.material = new THREE.MeshBasicMaterial({ color: 0xc9d9e8, side: THREE.BackSide });
      m.castShadow = false;
      m.position.set(x, y, z);
      m.scale.setScalar(s);
      this.root.add(m);
    }
  }

  /** Moves every cloud east by its share of `dt`, wrapping round at the valley's far edge. */
  drift(dt: number): void {
    for (const c of this.root.children) {
      c.position.x += SPEED * dt;
      if (c.position.x > SPAN.x1) c.position.x = SPAN.x0;
    }
  }
}
