import * as THREE from 'three';
import { ribbon } from '@presentation/world/ribbon';
import { archBridge } from '@presentation/world/arch-bridge';
import { dirtPath } from '@presentation/world/dirt-path';
import { toon } from '@presentation/world/materials';
import { FOOTBRIDGE, POOL, ROAD_LINE, STREAM_LINE } from '@presentation/world/town-layout';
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
/** River and stream heights, all under the lake's sand (-0.118) but the bank. */
const WATER_Y = { bank: -0.1195, deep: -0.117, light: -0.1155 } as const;
const C = { grass: 0x8fdc6a, meadow: 0x7ed05c, rock: 0xaab6cf, rockDark: 0x98a5c0, slope: 0x6fae6a, snow: 0xfbfdff, water: 0x5fd8d0, waterDeep: 0x2fb8bf, bank: 0xd9c9a6, foam: 0xeaf7ff, road: 0xd9ccb9, roadEdge: 0xbfae98, plank: 0xb57a45, plankLight: 0xd09560 } as const;

export { RIVER_LINE } from '@presentation/world/valley';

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
  // River and stream lie just under the lake's sand (-0.118) and water (-0.113): where they meet
  // the lake its wavy shore covers their ends (owner 2026-12-10: their strips ended in square cuts
  // on top of the lake). Their water still lies over the lake's sand, a channel through the beach.
  root.add(ribbon(RIVER_LINE, 4.0, WATER_Y.bank, C.bank, 500), ribbon(RIVER_LINE, 3.0, WATER_Y.deep, C.waterDeep, 500), ribbon(RIVER_LINE, 1.6, WATER_Y.light, C.water, 500));
  // The waterfall's plunge pool and the stream down the foothills into the alpine lake (2026-12-10).
  // Above y 0: the foothills are carved down to 0 along it (`mountainAt`), the valley floor sits lower.
  // In the valley it lies at the lake's own levels and runs into it: its banks stop at the lake's
  // sand, its deep water at the sand's inner edge, its light water a little into the shallows, and a
  // sand fan widens the shore where it enters (owner 2026-12-10: "river should connect the lake naturally").
  const at = (base: number) => (x: number, z: number): number => base + streamLift(x, z);
  root.add(
    ribbon(STREAM_LINE, 3.0, at(WATER_Y.bank), C.bank, 260),
    ribbon(STREAM_LINE, 2.2, at(WATER_Y.deep), C.waterDeep, 260),
    ribbon(STREAM_LINE, 1.3, at(WATER_Y.light), C.water, 260),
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
  root.add(dirtPath([[FOOTBRIDGE.x, FOOTBRIDGE.z - 2.3], [FOOTBRIDGE.x + 0.6, -11.5], [FOOTBRIDGE.x - 0.4, -15], [FOOTBRIDGE.x + 1.5, -19]], 1.0, -0.11, C.bank, 40));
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
  root.add(buildStation(tx('place.station')), dirtPath(STATION_PATH, 1.3, -0.1, C.bank, 60));
  root.add(buildForest(), buildNatureProps(RIVER_LINE), buildGroundDetail());
  return root;
};
