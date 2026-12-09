/**
 * Star gifts (ROADMAP Phase 2 "one visible upgrade reward"): every `STARS_PER_GIFT` stars earned
 * across all days unlocks the next decor piece the player does not own yet, for free.
 */
export const STARS_PER_GIFT = 6;

export const totalStars = (best: Readonly<Record<string, number>>): number => Object.values(best).reduce((a, b) => a + b, 0);

/** The decor to give when the star total goes from `before` to `after` (one per milestone crossed). */
export const giftsFor = (before: number, after: number, decorOrder: readonly string[], owned: readonly string[]): string[] => {
  const crossed = Math.max(0, Math.floor(after / STARS_PER_GIFT) - Math.floor(before / STARS_PER_GIFT));
  return decorOrder.filter((d) => !owned.includes(d)).slice(0, crossed);
};
