import * as THREE from 'three';
import { hasModel, model, type ModelName } from '@presentation/world/models';
import { brighten } from '@presentation/world/forest';
import { FOOTBRIDGE, RAIL_LINE, ROAD_LINE, TOWN_BOX, inLake, inStream, nearFalls } from '@presentation/world/town-layout';
import { riverDist } from '@presentation/world/curves';

/**
 * Little nature details (CC0, `world/models.ts`; owner 2026-11-27: "plants too ugly, find better"):
 * Quaternius rocks along the river; mushrooms, ferns, leafy and flowering bushes, Kenney stumps
 * and logs where the forest begins; Quaternius flower clusters, clover and leafy plants in the
 * meadows. All outside the town's walking area (nothing to bump into), seeded so every device
 * shows the same valley. Merged with the land (static).
 */
const seeded = (seed: number): (() => number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const near = (line: readonly (readonly [number, number])[], x: number, z: number, d: number): boolean =>
  line.some(([lx, lz], i) => {
    const n = line[i + 1];
    if (n === undefined) return false;
    const dx = n[0] - lx;
    const dz = n[1] - lz;
    const t = Math.max(0, Math.min(1, ((x - lx) * dx + (z - lz) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(lx + dx * t - x, lz + dz * t - z) < d;
  });

/** Places `n` props drawn from `kinds` on spots `pick` offers (null = try again). */
const scatter = (root: THREE.Group, rnd: () => number, n: number, kinds: readonly (readonly [ModelName, number])[], pick: () => readonly [number, number] | null): void => {
  for (let k = 0, tries = 0; k < n && tries < n * 20; tries++) {
    const at = pick();
    if (at === null) continue;
    const [name, h] = kinds[Math.floor(rnd() * kinds.length)] ?? kinds[0] ?? ['rock_largeA', 0.4];
    if (!hasModel(name)) continue;
    // Rocks, logs and bushes are sized across (they are wide and low); flowers and mushrooms by height.
    const wide = /^(rock|Rock|Pebble|log|Bush|Clover)/.test(name);
    // Never on a bridge or the path over it (owner 2026-11-27: "they collide").
    if (Math.abs(at[0] - FOOTBRIDGE.x) < 2.0 && at[1] < 7 && at[1] > -16) continue;
    if (Math.hypot(at[0] + 27.3, at[1] - 9.4) < 3.5 || Math.hypot(at[0] - 43.6, at[1] + 10.9) < 3.5) continue;
    // Never in the lake (its shore keeps its own rocks and reeds).
    if (inLake(at[0], at[1], 1.2) || nearFalls(at[0], at[1], 1)) continue;
    // Never on the railway, the road or in the water (owner 2026-12-10: "on railway there shouldn't
    // be logs and flowers"). The rails are drawn on a curve that swings off the polyline at bends.
    if (near(RAIL_LINE, at[0], at[1], 3.0) || near(ROAD_LINE, at[0], at[1], 1.8) || riverDist(at[0], at[1]) < 2.1 || inStream(at[0], at[1], 0.6)) continue;
    const m = model(name, h * (0.8 + rnd() * 0.5), wide ? 'width' : 'height');
    if (/^[A-Z]/.test(name)) {
      m.traverse((o) => {
        if (o instanceof THREE.Mesh && !Array.isArray(o.material)) o.material = brighten(o.material as THREE.Material);
      });
    }
    m.position.set(at[0], -0.15, at[1]);
    m.rotation.y = rnd() * Math.PI * 2;
    root.add(m);
    k++;
  }
};

export const buildNatureProps = (river: readonly (readonly [number, number])[]): THREE.Group => {
  const root = new THREE.Group();
  const rnd = seeded(424242);
  const box = TOWN_BOX;
  const outside = (x: number, z: number, m: number): boolean => x < box.min.x - m || x > box.max.x + m || z < box.min.z - m || z > box.max.z + m;
  // Rocks along both banks of the river.
  scatter(root, rnd, 46, [['Rock_Medium_1', 0.8], ['Rock_Medium_2', 0.7], ['Pebble_Round_1', 0.4], ['rock_largeA', 1.1]], () => {
    const seg = Math.floor(rnd() * (river.length - 1));
    const a = river[seg];
    const b = river[seg + 1];
    if (a === undefined || b === undefined) return null;
    const t = rnd();
    const x = a[0] + (b[0] - a[0]) * t;
    const z = a[1] + (b[1] - a[1]) * t;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const side = rnd() < 0.5 ? -1 : 1;
    const off = 1.9 + rnd() * 0.6;
    const px = x + (-(b[1] - a[1]) / len) * off * side;
    const pz = z + ((b[0] - a[0]) / len) * off * side;
    // Off the drawn curve too, not just the polyline: at a bend the curve swings out (a rock stood
    // in the water, owner's screenshot 2026-12-10).
    return near(ROAD_LINE, px, pz, 2.2) || riverDist(px, pz) < 2.2 || inStream(px, pz, 0.6) ? null : [px, pz];
  });
  // The forest's edge: mushrooms, stumps, logs and bushes.
  scatter(root, rnd, 60, [['Mushroom_Common', 0.35], ['Fern_1', 0.6], ['stump_round', 0.4], ['log', 0.9], ['Bush_Common', 1.0], ['Bush_Common_Flowers', 1.0], ['log_stack', 1.0]], () => {
    const x = box.min.x - 10 + rnd() * (box.max.x - box.min.x + 20);
    const z = box.min.z - 8 + rnd() * (box.max.z - box.min.z + 16);
    if (!outside(x, z, 0.8) || near(river, x, z, 2.6) || near(ROAD_LINE, x, z, 1.8)) return null;
    return [x, z];
  });
  // Meadow flowers and grass tufts, a little further out.
  scatter(root, rnd, 90, [['Flower_3_Group', 0.4], ['Flower_4_Group', 0.4], ['Clover_1', 0.25], ['Plant_1', 0.35], ['Plant_7', 0.4]], () => {
    const x = box.min.x - 14 + rnd() * (box.max.x - box.min.x + 28);
    const z = box.min.z - 10 + rnd() * (box.max.z - box.min.z + 20);
    if (!outside(x, z, 0.4) || near(river, x, z, 2.4) || near(ROAD_LINE, x, z, 1.4)) return null;
    return [x, z];
  });
  return root;
};
