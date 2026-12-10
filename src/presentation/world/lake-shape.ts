import { LAKE } from '@presentation/world/town-layout';

/** The lake's wavy outline (radius factor at angle `a`), shared by its shore, shallows and depths. */
export const shore = (a: number): number => 1 + 0.12 * Math.sin(3 * a + 1) + 0.07 * Math.sin(5 * a + 2.4) + 0.04 * Math.sin(9 * a);

/**
 * Whether (x, z) lies inside the lake's outline grown by `grow` metres (negative shrinks it): the
 * sand ring is `grow` 1.4, the shallows' edge 0. The stream stops its banks and water on these lines
 * so it runs into the lake instead of lying on top of it (owner 2026-12-10: "should connect naturally").
 */
export const insideLake = (x: number, z: number, grow: number): boolean => {
  const dx = x - LAKE.x;
  const dz = z - LAKE.z;
  // The outline's points are (cos a · rx·k, sin a · rz·k) in world x, z: the ellipse's own angle.
  const a = Math.atan2(dz / LAKE.rz, dx / LAKE.rx);
  const k = shore(a);
  return Math.hypot(dx / (LAKE.rx * k + grow), dz / (LAKE.rz * k + grow)) < 1;
};
