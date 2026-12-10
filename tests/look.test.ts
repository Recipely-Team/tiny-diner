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
    const { ribbon } = await import('@presentation/world/landscape');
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
