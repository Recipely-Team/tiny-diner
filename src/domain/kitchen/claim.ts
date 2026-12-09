/** A point on the kitchen floor (x/z; height does not matter). */
export interface FloorPoint {
  readonly x: number;
  readonly z: number;
}

/** How close a cook must stand to a station's spot to take it: standing there, not walking past next door (stations are 1.1 apart). */
export const CLAIM_REACH = 0.75;
/** The cook holding a station keeps it until a bit further away, so the glow does not flicker as cooks pass. */
export const CLAIM_KEEP = 1;

const dist = (a: FloorPoint, b: FloorPoint): number => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Soft roles (ROADMAP §7.2 R5): which cook a station belongs to right now, by who stands nearest.
 *
 * @remarks
 * - **Nobody picks a role.** Whoever works the grill owns the grill while they are there; the
 *   kitchen shows it in their colour so the others go elsewhere.
 * - **Sticky:** the current owner keeps the station within `CLAIM_KEEP`; a new owner needs `CLAIM_REACH`.
 * - **Ties** go to the lower cook index (the host first), the same answer on every screen.
 * - Returns the cook's index, or `null` when nobody is near.
 */
export const claimOf = (spot: FloorPoint, cooks: readonly FloorPoint[], current: number | null): number | null => {
  const held = current === null ? undefined : cooks[current];
  if (current !== null && held !== undefined && dist(held, spot) <= CLAIM_KEEP) return current;
  let best: number | null = null;
  let bestD = CLAIM_REACH;
  for (const [i, c] of cooks.entries()) {
    const d = dist(c, spot);
    if (d <= bestD && (best === null || d < bestD)) {
      best = i;
      bestD = d;
    }
  }
  return best;
};
