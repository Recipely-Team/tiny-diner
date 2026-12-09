import { describe, expect, it } from 'vitest';

const { buildYard } = await import('@presentation/world/yard');
const { FARM, ROAD, SQUARE, DINER, bedSpot } = await import('@presentation/world/town-layout');
const { NAV, FOREST, edgeOf } = await import('@presentation/world/valley');
const { NavGrid, rect, circle } = await import('@domain/town/nav');

/** The chef's start on the street in front of the burger place (app/chefs.ts). */
const START = { x: 3.4, z: 6.35 };

/** The town (2026-11-27): separate districts, and a chef who can walk anywhere round obstacles. */
describe('town', () => {
  const yard = buildYard();

  it('has the burger place, the market, the mailbox, the farm, the pizza place and the station, each with a tap target', () => {
    const ids = yard.places.map((p) => p.id).sort();
    expect(ids).toEqual(['diner', 'farm', 'mail', 'pizza', 'shop', 'station']);
    expect(yard.hits.children.flatMap((h) => (h.userData['place'] === undefined ? [] : [h.userData['place'] as string])).sort()).toEqual(ids);
  });

  it('reaches every place and every bed from the street, never through anything', () => {
    const targets = [...yard.places.map((p) => p.spot), ...Array.from({ length: 9 }, (_, i) => bedSpot(i))];
    for (const t of targets) {
      expect(NAV.isFree(t.x, t.z)).toBe(true);
      const path = NAV.path(START, t);
      expect(path).not.toBeNull();
      let from = START;
      for (const p of path ?? []) {
        expect(NAV.clear(from, p)).toBe(true);
        from = p;
      }
    }
  });

  it('walks from bed to bed inside the farm, not out to the street and back in', () => {
    for (const [a, b] of [[0, 1], [1, 2], [0, 4], [3, 8]] as const) {
      const path = NAV.path(bedSpot(a), bedSpot(b)) ?? [];
      expect(path.length).toBeGreaterThan(0);
      for (const p of path) expect(p.z).toBeGreaterThan(FARM.z0);
    }
  });

  it('keeps the farm and the market square apart, both across the street from the burger place', () => {
    expect(FARM.x1).toBeLessThan(SQUARE.x0);
    expect(FARM.z0).toBeGreaterThan(ROAD.z + ROAD.width / 2);
    expect(SQUARE.z0).toBeGreaterThan(ROAD.z + ROAD.width / 2);
    expect(DINER.terraceZ1).toBeLessThan(ROAD.z - ROAD.width / 2);
  });
});

describe('walking grid', () => {
  const grid = new NavGrid({ x0: 0, x1: 10, z0: 0, z1: 10 }, 0.25, [rect(4, 6, 0, 8), circle(8, 8, 0.5)], 0.25);

  it('goes round a wall instead of through it, in a few straight legs', () => {
    const path = grid.path({ x: 1, z: 2 }, { x: 9, z: 2 }) ?? [];
    expect(path.length).toBeGreaterThan(1);
    expect(path.length).toBeLessThan(5);
    expect(path.some((p) => p.z > 8)).toBe(true);
    expect(path.at(-1)).toEqual({ x: 9, z: 2 });
  });

  it('walks straight when nothing is in the way', () => {
    expect(grid.path({ x: 1, z: 1 }, { x: 2, z: 9 })).toEqual([{ x: 2, z: 9 }]);
  });

  it('stops beside an obstacle tapped on, and finds no way into a closed box', () => {
    const end = grid.path({ x: 1, z: 2 }, { x: 5, z: 4 })?.at(-1);
    expect(end).toBeDefined();
    expect(grid.isFree(end?.x ?? 5, end?.z ?? 4)).toBe(true);
    const boxed = new NavGrid({ x0: 0, x1: 10, z0: 0, z1: 10 }, 0.25, [rect(3, 7, 3, 3.2), rect(3, 7, 6.8, 7), rect(3, 3.2, 3, 7), rect(6.8, 7, 3, 7)], 0.1);
    expect(boxed.path({ x: 1, z: 1 }, { x: 5, z: 5 })).toBeNull();
  });
});

describe('kitchen walking', async () => {
  const THREE = await import('three');
  const { kitchenPath } = await import('@presentation/world/kitchen-nav');
  const inIsland = (x: number, z: number): boolean => x > -1.34 && x < 1.34 && z > -0.04 && z < 0.94;

  it('goes round the centre island from the cutting board to a guest, not through it', () => {
    const path = kitchenPath(new THREE.Vector3(-3.45, 0, -1.4), new THREE.Vector3(3.15, 0, 2.6));
    let from = { x: -3.45, z: -1.4 };
    for (const p of path) {
      for (let t = 0; t <= 1; t += 0.02) expect(inIsland(from.x + (p.x - from.x) * t, from.z + (p.z - from.z) * t)).toBe(false);
      from = p;
    }
    expect(path.at(-1)?.x).toBe(3.15);
  });
});

/** Owner 2026-11-27: "the chef should walk much bigger spaces; limits shouldn't be too close and straight". */
describe('the valley', () => {
  it('lets the chef walk far beyond the old town box, over the footbridge to the far bank', () => {
    const far = NAV.path(START, { x: 9.2, z: -12 });
    expect(far).not.toBeNull();
    expect(far?.at(-1)?.z ?? 0).toBeLessThan(-10);
    expect(NAV.path(START, { x: -24, z: 12 })).not.toBeNull();
  });

  it('keeps the river wet: no way across except the bridge', () => {
    expect(NAV.isFree(0, -7.6)).toBe(false);
    expect(NAV.isFree(9.0, -7.4)).toBe(true);
  });

  it('has a wavy edge, not a straight fence', () => {
    // Along a straight line east, the edge is met at different distances in different directions.
    const reach = (dx: number, dz: number): number => {
      let r = 0;
      while (edgeOf(-3 + dx * r, 3 + dz * r) < 1) r += 0.25;
      return r;
    };
    const rays = [0, 0.7, 1.4, 2.1, 2.8, 3.5, 4.2, 4.9, 5.6].map((a) => reach(Math.cos(a), Math.sin(a)) / Math.hypot(25 * Math.cos(a), 20 * Math.sin(a)) * Math.hypot(Math.cos(a), Math.sin(a)));
    expect(Math.max(...rays) - Math.min(...rays)).toBeGreaterThan(0.08);
  });

  it('never lets the chef walk into a tree', () => {
    for (const t of FOREST.filter((x) => x.near)) expect(NAV.isFree(t.x, t.z)).toBe(false);
  });
});

describe('benches', async () => {
  const { BENCHES } = await import('@presentation/world/town-layout');
  it('can be reached: the spot in front of each bench is free and on a path from the street', () => {
    expect(BENCHES.length).toBeGreaterThan(0);
    for (const b of BENCHES) {
      expect(NAV.isFree(b.spot.x, b.spot.z)).toBe(true);
      expect(NAV.path(START, b.spot)).not.toBeNull();
    }
  });
});
