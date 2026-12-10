import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

const { faceUv } = await import('@presentation/world/face-uv');
const { inStream, inLake, POOL, STREAM_LINE, DINER, PIZZA, SQUARE } = await import('@presentation/world/town-layout');
const { mountainAt } = await import('@presentation/world/mountains');
const { townCamera, snap, turn, inside } = await import('@presentation/app/town-camera');

/**
 * 2026-12-10 round (owner: "texture quality too bad", "camera angle looks weird near a building",
 * "where all that water goes is unknown").
 */
describe('painted surfaces', () => {
  // A long wall must show more boards, not wider ones: UVs follow metres, not the part's size.
  it('maps a texture by real size on every face, the right way up', () => {
    const geo = faceUv(new THREE.BoxGeometry(4, 2, 0.2), 1);
    const uv = geo.getAttribute('uv');
    const span = (face: number): [number, number] => {
      const us: number[] = [];
      const vs: number[] = [];
      for (let i = face * 4; i < face * 4 + 4; i++) {
        us.push(uv.getX(i));
        vs.push(uv.getY(i));
      }
      return [Math.max(...us) - Math.min(...us), Math.max(...vs) - Math.min(...vs)];
    };
    // Box faces: +x, -x, +y, -y, +z, -z. The front (+z) is 4 m across and 2 m up.
    expect(span(4)).toEqual([4, 2]);
    expect(span(5)).toEqual([4, 2]);
    expect(span(0)[1]).toBeCloseTo(2);
  });
});

describe('the waterfall\'s water', () => {
  it('falls into a pool whose stream reaches the alpine lake', () => {
    expect(inStream(POOL.x, POOL.z)).toBe(true);
    const last = STREAM_LINE[STREAM_LINE.length - 1] as readonly [number, number];
    expect(inLake(last[0], last[1])).toBe(true);
    // The foothills are carved down along it, so the water runs on the ground, not under a hill.
    for (const [x, z] of STREAM_LINE) expect(mountainAt(x, z)).toBeLessThan(0.05);
  });
  it('keeps out of the town', () => {
    for (const p of [DINER.door, PIZZA.spot, SQUARE.fountain]) expect(inStream(p.x, p.z, 1)).toBe(false);
  });
});

describe('town camera near buildings', () => {
  // GTA-style spring arm: the lens never ends up inside a building, from any side of the chef.
  it('never stands inside a building while turning round the chef at its door', () => {
    for (const at of [DINER.door, PIZZA.spot]) {
      snap(at);
      for (let i = 0; i < 24; i++) {
        turn(40);
        const c = townCamera.position;
        expect(inside(c.x, c.y, c.z)).toBe(false);
      }
    }
  });
});

describe('paths off the street', () => {
  // The paths to the farm gate and the square were never drawn: they start on the street (their
  // first segment is skipped), and a path running south was wound facing down, so it was culled.
  it('face up whichever way they run, even when their first segment is skipped', async () => {
    const { ribbon } = await import('@presentation/world/ribbon');
    for (const pts of [[[0, 0], [0, 5], [0.2, 10]], [[0, 10], [0, 5], [0.2, 0]]] as const) {
      const m = ribbon(pts, 1, 0, 0x996633, 20, (_x, z) => z < 1 || z > 9);
      const pos = m.geometry.getAttribute('position');
      const idx = m.geometry.getIndex();
      expect(idx).not.toBeNull();
      if (idx === null) return;
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, idx.getX(k)));
      const normal = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(b as THREE.Vector3, a as THREE.Vector3), new THREE.Vector3().subVectors(c as THREE.Vector3, a as THREE.Vector3));
      expect(normal.y).toBeGreaterThan(0);
    }
  });
});

describe('village cottages', () => {
  // Cottages are placed by hand in village-plan.ts; none may stand on a road, rail, river, stream,
  // lake, another cottage or a district's plot (owner 2026-12-10: "buildings are too close").
  it('each stands on open land, clear of the others', async () => {
    const { COTTAGES, cottageBox } = await import('@presentation/world/village-plan');
    const { ROAD_LINE, RAIL_LINE, STREAM_LINE, inLake, DINER, PIZZA, FARM, ORCHARD, SQUARE, SHOPS, MILL } = await import('@presentation/world/town-layout');
    const { RIVER_LINE, distTo } = await import('@presentation/world/valley');
    const bad: string[] = [];
    const boxes = COTTAGES.map(cottageBox);
    const plots = [DINER, PIZZA, FARM, ORCHARD, SHOPS, { x0: SQUARE.x0, x1: SQUARE.x1, z0: SQUARE.z0, z1: SQUARE.z1 }, { x0: MILL.x - 2.5, x1: MILL.x + 2.5, z0: MILL.z - 2.5, z1: MILL.z + 2.5 }];
    boxes.forEach((b, i) => {
      for (let u = 0; u <= 4; u++) {
        for (let v = 0; v <= 4; v++) {
          const x = b.x0 + ((b.x1 - b.x0) * u) / 4;
          const z = b.z0 + ((b.z1 - b.z0) * v) / 4;
          if (distTo(ROAD_LINE, x, z) < 2.2 || distTo(RAIL_LINE, x, z) < 2.6 || distTo(RIVER_LINE, x, z) < 3.2 || distTo(STREAM_LINE, x, z) < 2.4 || inLake(x, z, 1)) bad.push(`cottage ${i} on a line or water at (${x.toFixed(1)}, ${z.toFixed(1)})`);
        }
      }
      for (const p of plots) if (b.x0 < p.x1 + 1 && b.x1 > p.x0 - 1 && b.z0 < p.z1 + 1 && b.z1 > p.z0 - 1) bad.push(`cottage ${i} on a district plot`);
      boxes.forEach((o, j) => {
        if (j > i && b.x0 < o.x1 + 2.5 && b.x1 > o.x0 - 2.5 && b.z0 < o.z1 + 2.5 && b.z1 > o.z0 - 2.5) bad.push(`cottages ${i} and ${j} closer than 2.5 m`);
      });
    });
    expect([...new Set(bad)]).toEqual([]);
  });
});

describe('the stream meets the lake', () => {
  // Owner 2026-12-10: the stream lay on the lake as a raised strip with its own sand banks.
  it('lies at the lake levels in the valley and ends its banks at the lake sand', async () => {
    const { streamLift, streamMouth } = await import('@presentation/world/stream-level');
    const { insideLake } = await import('@presentation/world/lake-shape');
    const { LAKE } = await import('@presentation/world/town-layout');
    const m = streamMouth();
    expect(streamLift(m.x, m.z)).toBe(0);
    expect(insideLake(m.x, m.z, 1.4)).toBe(true);
    expect(insideLake(m.x, m.z, 0)).toBe(false);
    expect(insideLake(LAKE.x, LAKE.z, 0)).toBe(true);
  });
});
