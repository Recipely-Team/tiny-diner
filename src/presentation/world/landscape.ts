import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';
import { FOOTBRIDGE, POOL, ROAD_LINE, STREAM_LINE } from '@presentation/world/town-layout';
import { insideLake } from '@presentation/world/lake-shape';
import { nearChalet } from '@presentation/world/chalet-spots';
import { streamLift, streamMouth } from '@presentation/world/stream-level';
import { painted } from '@presentation/world/textures';
import { RIVER_LINE } from '@presentation/world/valley';
import { buildForest } from '@presentation/world/forest';
import { ROAD_CROSSINGS, ROAD_WET, riverDist } from '@presentation/world/curves';
import { buildMountains } from '@presentation/world/mountains';
import { buildLandmarks } from '@presentation/world/landmarks';
import { buildAlpine } from '@presentation/world/alpine';
import { buildFalls } from '@presentation/world/waterfall';
import { buildRailway } from '@presentation/world/railway';
import { buildStation } from '@presentation/world/station';
import { STATION_PATH } from '@presentation/world/town-layout';
import { t as tx } from '@presentation/i18n';
import { buildGroundDetail } from '@presentation/world/ground-detail';
import { buildNatureProps } from '@presentation/world/nature-props';

/**
 * The land around the town (2026-11-27, owner: "the map is like on nothing — make mountains and
 * rivers around it so it seems endless"; the ChatGPT concept map): a valley floor that runs to
 * every edge of the screen, snowy mountains behind the town, a river with a waterfall winding
 * between them and round over the west side, and forest framing everything else.
 *
 * @remarks
 * - **Where tall things may stand:** the camera looks from the south-east, so mountains rise only
 *   to the north and west (behind the town on screen); to the south and east only trees, which
 *   never cover the town when the view is pushed to its edge.
 * - **Cheap:** the forest is instanced (crowns, their ink shells, trunks, pines: a handful of draw
 *   calls for hundreds of trees); mountains and water merge with the rest of the town.
 * - A seeded random keeps the forest the same on every device and every visit.
 */
const C = { grass: 0x8fdc6a, meadow: 0x7ed05c, rock: 0xaab6cf, rockDark: 0x98a5c0, slope: 0x6fae6a, snow: 0xfbfdff, water: 0x5fd8d0, waterDeep: 0x2fb8bf, bank: 0xd9c9a6, foam: 0xeaf7ff, road: 0xd9ccb9, roadEdge: 0xbfae98, plank: 0xb57a45, plankLight: 0xd09560 } as const;

export { RIVER_LINE } from '@presentation/world/valley';

/** A ribbon along a smooth curve through `pts` (x, z): a flat strip `width` wide at height `y`. */
/** A ribbon along the curve through `pts`; `skip(x, z)` leaves out the stretches where it is true (water). */
export const ribbon = (pts: readonly (readonly [number, number])[], width: number, y: number | ((x: number, z: number) => number), color: number | THREE.Material, steps = 220, skip?: (x: number, z: number) => boolean): THREE.Mesh => {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const p = curve.getSpacedPoints(steps);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let run = 0;
  for (let i = 0; i < p.length; i++) {
    if (i > 0) run += (p[i] as THREE.Vector3).distanceTo(p[i - 1] as THREE.Vector3);
    uv.push(0, run / width, 1, run / width);
    const a = p[Math.max(0, i - 1)] as THREE.Vector3;
    const b = p[Math.min(p.length - 1, i + 1)] as THREE.Vector3;
    const side = new THREE.Vector3(-(b.z - a.z), 0, b.x - a.x).normalize().multiplyScalar(width / 2);
    const c = p[i] as THREE.Vector3;
    const h = typeof y === 'number' ? y : y(c.x, c.z);
    pos.push(c.x + side.x, h, c.z + side.z, c.x - side.x, h, c.z - side.z);
    if (i > 0 && skip?.(c.x, c.z) !== true) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Faces are wound for an upward normal whichever way the curve runs. Judged over all vertices: a
  // path that starts on the street skips its first segment, so vertex 0 has no face and a zero
  // normal — judged on it alone, every path running south faced down and was culled (2026-12-10).
  const n = g.getAttribute('normal');
  let up = 0;
  for (let k = 0; k < n.count; k++) up += n.getY(k);
  if (up < 0) g.setIndex(idx.map((_, k) => idx[k - (k % 3) + (2 - (k % 3))] as number));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, typeof color === 'number' ? toon(color) : color);
  m.receiveShadow = true;
  return m;
};

/** Mulberry32: a small seeded random, the same forest everywhere. */
const seeded = (seed: number): (() => number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};




/**
 * An arched wooden bridge (like the ChatGPT concept art): planks laid along a gentle arch, posts and
 * rails following it, a lantern post at each end. The deck runs along its local z.
 */
export const archBridge = (x: number, z: number, angle: number, len = 4.6, rise = 0.55): THREE.Group => {
  const g = new THREE.Group();
  const n = 12;
  const yAt = (u: number): number => Math.sin(Math.PI * u) * rise;
  for (let i = 0; i < n; i++) {
    const u0 = i / n;
    const u1 = (i + 1) / n;
    const plank = mesh(new THREE.BoxGeometry(2.0, 0.12, len / n + 0.03), i % 2 === 0 ? C.plank : C.plankLight, { outline: 0.012 });
    plank.position.set(0, (yAt(u0) + yAt(u1)) / 2 + 0.06, -len / 2 + ((u0 + u1) / 2) * len);
    plank.rotation.x = -Math.atan2(yAt(u1) - yAt(u0), len / n);
    g.add(plank);
  }
  const segs = 8;
  for (const sx of [-1, 1]) {
    for (let i = 0; i < segs; i++) {
      const u = i / segs;
      const u1 = (i + 1) / segs;
      const seg = Math.hypot(len / segs, yAt(u1) - yAt(u));
      const tilt = -Math.atan2(yAt(u1) - yAt(u), len / segs);
      const zMid = -len / 2 + ((u + u1) / 2) * len;
      const yMid = (yAt(u) + yAt(u1)) / 2;
      // The stringer under the deck edge and the hand rail on top, both following the arch.
      const stringer = mesh(new THREE.BoxGeometry(0.16, 0.22, seg + 0.02), C.plank, { outline: 0.012 });
      stringer.position.set(sx * 1.02, yMid - 0.02, zMid);
      stringer.rotation.x = tilt;
      const rail = mesh(new THREE.BoxGeometry(0.11, 0.1, seg + 0.02), C.plankLight, { outline: 0.01 });
      rail.position.set(sx * 0.98, yMid + 0.78, zMid);
      rail.rotation.x = tilt;
      g.add(stringer, rail);
      // Two balusters per segment.
      for (const k of [0.25, 0.75]) {
        const uu = u + (u1 - u) * k;
        const bal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 0.06), toon(C.plank));
        bal.position.set(sx * 0.98, yAt(uu) + 0.44, -len / 2 + uu * len);
        g.add(bal);
      }
    }
    // Sturdy end posts with little lanterns.
    for (const u of [0, 1]) {
      const post = mesh(new THREE.BoxGeometry(0.2, 1.05, 0.2), C.plank, { outline: 0.014 });
      post.position.set(sx * 1.0, yAt(u) + 0.5, -len / 2 + u * len);
      const lamp = mesh(new THREE.BoxGeometry(0.18, 0.2, 0.18), 0xffe08a, { outline: 0.012 });
      lamp.position.set(sx * 1.0, yAt(u) + 1.13, -len / 2 + u * len);
      const cap = mesh(new THREE.ConeGeometry(0.17, 0.14, 4), 0x3d3a44, { outline: 0.01 });
      cap.rotation.y = Math.PI / 4;
      cap.position.set(sx * 1.0, yAt(u) + 1.3, -len / 2 + u * len);
      g.add(post, lamp, cap);
    }
  }
  g.position.set(x, -0.05, z);
  g.rotation.y = angle;
  return g;
};

/** Everything outside the town: ground, water, mountains, forest, the road running away. */
export const buildLandscape = (): THREE.Group => {
  const root = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), painted('grass', 120, 120, C.grass, 0xc8ecb0));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.15;
  ground.receiveShadow = true;
  root.add(ground);
  // Soft meadow patches so the valley floor is not one flat colour.
  const rnd = seeded(7);
  for (let i = 0; i < 26; i++) {
    const patch = new THREE.Mesh(new THREE.CircleGeometry(2 + rnd() * 4, 28), toon(C.meadow));
    patch.rotation.x = -Math.PI / 2;
    const a = rnd() * Math.PI * 2;
    const d = 22 + rnd() * 26;
    patch.position.set(-4 + Math.cos(a) * d, -0.145, 5 + Math.sin(a) * d);
    patch.scale.set(1, 0.6 + rnd() * 0.6, 1);
    patch.receiveShadow = true;
    root.add(patch);
  }
  // The river: sandy banks, deep and light water, a waterfall down the mountain behind the town.
  // Drawn over the road: where the road meets the river it stops at the banks and the bridge carries it.
  root.add(ribbon(RIVER_LINE, 4.0, -0.112, C.bank, 500), ribbon(RIVER_LINE, 3.0, -0.108, C.waterDeep, 500), ribbon(RIVER_LINE, 1.6, -0.104, C.water, 500));
  // The waterfall's plunge pool and the stream down the foothills into the alpine lake (2026-12-10).
  // Above y 0: the foothills are carved down to 0 along it (`mountainAt`), the valley floor sits lower.
  // In the valley it lies at the lake's own levels and runs into it: its banks stop at the lake's
  // sand, its deep water at the sand's inner edge, its light water a little into the shallows, and a
  // sand fan widens the shore where it enters (owner 2026-12-10: "river should connect the lake naturally").
  const at = (base: number) => (x: number, z: number): number => base + streamLift(x, z);
  root.add(
    ribbon(STREAM_LINE, 3.0, at(-0.117), C.bank, 260, (x, z) => insideLake(x, z, 1.4)),
    ribbon(STREAM_LINE, 2.2, at(-0.11), C.waterDeep, 260, (x, z) => insideLake(x, z, 0.5)),
    ribbon(STREAM_LINE, 1.3, at(-0.106), C.water, 260, (x, z) => insideLake(x, z, -0.6)),
  );
  const mouth = streamMouth();
  const fan = new THREE.Mesh(new THREE.CircleGeometry(1, 32), toon(0xe3d6b4));
  fan.rotation.x = -Math.PI / 2;
  fan.scale.set(3.4, 2.6, 1);
  fan.position.set(mouth.x, -0.119, mouth.z);
  root.add(fan);
  for (const [grow, y, color] of [[1.25, 0.048, C.bank], [1.0, 0.055, C.waterDeep], [0.7, 0.059, C.water]] as const) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 40), toon(color));
    disc.rotation.x = -Math.PI / 2;
    disc.scale.set(POOL.rx * grow, POOL.rz * grow, 1);
    disc.position.set(POOL.x, y, POOL.z);
    disc.receiveShadow = true;
    root.add(disc);
  }
  // The road runs on out of town both ways (the town's own stretch is drawn by town.ts).
  // No road in the water: the bridges carry it over (`curves.ts` finds where, on the drawn curves).
  const wet = (x: number, z: number): boolean => riverDist(x, z) < ROAD_WET;
  root.add(ribbon(ROAD_LINE, 2.0, -0.125, C.roadEdge, 1400, wet), ribbon(ROAD_LINE, 1.6, -0.12, painted('cobble', 1, 1, C.road), 1400, wet));
  for (const c of ROAD_CROSSINGS) root.add(archBridge(c.x, c.z, c.heading, c.len, 0.5));
  // The footbridge north of town (the path up to it starts at the main street, town.ts), and the
  // path on the far bank winding off toward the mountains.
  root.add(archBridge(FOOTBRIDGE.x, FOOTBRIDGE.z, 0));
  root.add(ribbon([[FOOTBRIDGE.x, FOOTBRIDGE.z - 2.3], [FOOTBRIDGE.x + 0.6, -11.5], [FOOTBRIDGE.x - 0.4, -15], [FOOTBRIDGE.x + 1.5, -19]], 1.0, -0.11, C.bank, 40));
  // The horizon: real 3D mountain ranges round the valley (the stretched panorama looked "ugly and
  // too close"; owner 2026-11-28).
  // The slope forest keeps off the foothill chalets (trees grew through their roofs).
  root.add(buildMountains((x, z) => nearChalet(x, z, 4.5)));
  // A windmill on the south meadow and a cave north of the river (owner 2026-11-28).
  root.add(buildLandmarks());
  // Switzerland: chalets and a church on the green foothills, wildflowers everywhere (`alpine.ts`).
  root.add(buildAlpine());
  // The waterfall pouring off a rocky cliff into a pool and a stream to the lake (`waterfall.ts`).
  root.add(buildFalls());
  // The railway the steam train runs on (owner 2026-11-28).
  root.add(buildRailway());
  // The station where the train stops, and the path down to it from the square.
  root.add(buildStation(tx('place.station')), ribbon(STATION_PATH, 1.3, -0.1, C.bank, 60));
  root.add(buildForest(), buildNatureProps(RIVER_LINE), buildGroundDetail());
  return root;
};
