/**
 * Village cottages (ChatGPT review 2026-12-10: "add more houses … too much empty green"): small
 * Swedish houses along the village lane, each facing it (`rot`: 0 faces +z, π faces −z). The
 * footprint (`w` × `d`, before turning) is what the chef walks round and the camera keeps out of.
 */
export const COTTAGES: readonly { readonly x: number; readonly z: number; readonly rot: number; readonly w: number; readonly d: number; readonly wall: number }[] = [
  { x: -19.5, z: 25.2, rot: Math.PI, w: 4.2, d: 3.0, wall: 0xb8432f },
  { x: -10.5, z: 25.0, rot: Math.PI, w: 3.8, d: 3.0, wall: 0xe9c25a },
  { x: -3.2, z: 23.6, rot: Math.PI, w: 4.0, d: 3.0, wall: 0x9fbf8e },
  { x: 18.6, z: 11.6, rot: -Math.PI / 2, w: 3.8, d: 3.0, wall: 0xb8432f },
  { x: 8.6, z: 25.6, rot: Math.PI, w: 3.6, d: 2.8, wall: 0xf1e6d2 },
  { x: -24.5, z: 28.4, rot: Math.PI, w: 3.8, d: 3.0, wall: 0x9fbf8e },
  { x: -5.4, z: 28.0, rot: Math.PI, w: 3.6, d: 3.0, wall: 0xb8432f },
  { x: 18.8, z: 17.0, rot: -Math.PI / 2, w: 3.6, d: 2.8, wall: 0xe9c25a },
];

/** A cottage's ground box (axis-aligned; cottages turn by quarter turns). */
export const cottageBox = (c: (typeof COTTAGES)[number]): { x0: number; x1: number; z0: number; z1: number } => {
  const side = Math.abs(Math.sin(c.rot)) > 0.5;
  const hw = (side ? c.d : c.w) / 2;
  const hd = (side ? c.w : c.d) / 2;
  return { x0: c.x - hw, x1: c.x + hw, z0: c.z - hd, z1: c.z + hd };
};

/** Whether (x, z) is on a cottage's plot (its box grown by `margin`). */
export const onCottage = (x: number, z: number, margin = 0): boolean =>
  COTTAGES.some((c) => {
    const b = cottageBox(c);
    return x > b.x0 - margin && x < b.x1 + margin && z > b.z0 - margin && z < b.z1 + margin;
  });

/** The village lane: from the farm's south side past the orchard and the cottages to the square. */
export const LANE: readonly (readonly [number, number])[] = [[-21.5, 21.6], [-15, 22.0], [-10.5, 22.4], [-6.6, 20.8], [-3.2, 21.0], [0.6, 19.2], [3.4, 16.6]];
