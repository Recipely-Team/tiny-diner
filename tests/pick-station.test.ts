import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

const { pickStation } = await import('@presentation/app/pick-station');

/** Owner 2026-12-11: "in the pizza place I click the first plate but it puts it in the second". */
describe('tapping a plate on the pizza counter', () => {
  // The three plates on the island, as `kitchen.ts` places them, and their tall tap boxes.
  const plates = [-0.85, 0, 0.85].map((x, i) => ({ id: `plate-${i + 1}`, spot: new THREE.Vector3(x, 0.95, 0.45), box: new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, 0.75, 0.45), new THREE.Vector3(0.85, 1.6, 1.3)) }));
  // The slanted kitchen camera: above, in front and to the right of the island.
  const eye = new THREE.Vector3(5, 7, 8);

  it('puts it on the plate tapped, though the ray crosses the next plate box first', () => {
    for (const target of plates) {
      const ray = new THREE.Ray(eye.clone(), target.spot.clone().sub(eye).normalize());
      const crossed = plates.flatMap((p) => (ray.intersectsBox(p.box) ? [p] : []));
      const first = crossed.map((p) => ({ p, d: ray.intersectBox(p.box, new THREE.Vector3())?.distanceTo(eye) ?? Infinity })).sort((a, b) => a.d - b.d)[0];
      if (target.id === 'plate-1') expect(first?.p.id).not.toBe('plate-1');
      expect(pickStation(ray, crossed)).toBe(target.id);
    }
  });
});
