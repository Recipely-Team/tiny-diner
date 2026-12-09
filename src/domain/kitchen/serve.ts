import { FRESH_BONUS, payFor, streakBonus, takeFresh, type Pantry, type Recipe } from '@domain/rules';

/** What serving one guest pays (pure): price + streak bonus, the tip, and fresh produce used. */
export interface ServeResult {
  readonly price: number;
  readonly tip: number;
  readonly bonus: number;
  readonly streak: number;
  /** Farm produce this dish used (taken from `fresh`, which changes in place). */
  readonly used: Pantry;
  readonly freshCoins: number;
}

export const settleServe = (order: Recipe, patienceLeft: number, vip: boolean, tipMod: number, streakBefore: number, fresh: Pantry): ServeResult => {
  const base = payFor(order, patienceLeft, vip);
  const streak = streakBefore + 1;
  const bonus = streakBonus(streak);
  const used = takeFresh(order, fresh);
  const n = Object.values(used).reduce((a, b) => a + (b ?? 0), 0);
  return { price: base.price + bonus, tip: Math.round(base.tip * tipMod), bonus, streak, used, freshCoins: n * FRESH_BONUS };
};
