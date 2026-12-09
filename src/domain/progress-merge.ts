import type { Difficulty } from './rules';
/** The player's own progress, as the games API stores it (worker: recipely-chefs-diner/worker/src/tiny-diner.ts). */
export interface Progress {
  best: Record<string, number>;
  wallet: number;
  owned: string[];
  decor: string[];
  mode: Difficulty;
  name: string;
  /** Dishes served, per recipe id. */
  cookbook: Record<string, number>;
}

/**
 * Two saves of the same player made on different devices, joined so neither loses progress:
 * best stars per day and bought items from both; wallet, mode and name from the device that
 * saved last (`mine`).
 */
export const mergeProgress = (mine: Progress, theirs: Progress): Progress => {
  const best: Record<string, number> = { ...theirs.best };
  for (const [d, s] of Object.entries(mine.best)) best[d] = Math.max(best[d] ?? 0, s);
  const cookbook: Record<string, number> = { ...theirs.cookbook };
  for (const [r, n] of Object.entries(mine.cookbook)) cookbook[r] = Math.max(cookbook[r] ?? 0, n);
  return { ...mine, best, cookbook, owned: [...new Set([...theirs.owned, ...mine.owned])], decor: [...new Set([...theirs.decor, ...mine.decor])] };
};
