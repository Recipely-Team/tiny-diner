import type { Crop, Pantry } from './rules';
import type { TipsState } from './tips';

/**
 * The farm garden's rules as the game knows them (the games API's garden.ts decides; these
 * numbers are the same). docs/garden-spec.md.
 */
export const GROW: Readonly<Record<Crop, { readonly ms: number; readonly yield: number }>> = {
  lettuce: { ms: 10 * 60_000, yield: 3 },
  tomato: { ms: 30 * 60_000, yield: 3 },
  wheat: { ms: 2 * 60 * 60_000, yield: 2 },
  strawberry: { ms: 60 * 60_000, yield: 4 },
  pumpkin: { ms: 4 * 60 * 60_000, yield: 2 },
};

/**
 * The farm market (games API garden.ts decides; the same numbers): the cooking crops are free,
 * strawberry and pumpkin are seed packs bought once, and the stall buys produce.
 */
export const BASE_CROPS: readonly Crop[] = ['lettuce', 'tomato', 'wheat'];
export const SEED_COST: Readonly<Partial<Record<Crop, number>>> = { strawberry: 200, pumpkin: 500 };
export const SELL_PRICE: Readonly<Record<Crop, number>> = { lettuce: 2, tomato: 3, wheat: 4, strawberry: 6, pumpkin: 30 };

/** Whether the farm may plant this crop (free, or its seed pack was bought). */
export const canPlant = (crop: Crop, seeds: readonly Crop[]): boolean => BASE_CROPS.includes(crop) || seeds.includes(crop);

/** What selling the whole pantry of one crop pays. */
export const sellValue = (crop: Crop, pantry: Pantry): number => (pantry[crop] ?? 0) * SELL_PRICE[crop];

/** One garden plot as the server keeps it. */
export interface Plot {
  readonly crop: Crop;
  readonly plantedAt: number;
  readonly readyAt: number;
}

/** The user's farm garden and pantry. */
export interface FarmState {
  plots: (Plot | null)[];
  pantry: Pantry;
  /** Seed packs bought (crops beyond the free ones). */
  seeds: Crop[];
  /** The next garden bed's price (null when the garden is full). */
  nextPlotCost: number | null;
  /** The tips jar (null before the server answered). */
  tips: TipsState | null;
}

export type Stage = 'seeded' | 'sprouting' | 'ready';

/** Seeded below 25 %, sprouting below 100 %, then ready. */
export const stageOf = (p: Plot, now: number): Stage => {
  const f = (now - p.plantedAt) / Math.max(1, p.readyAt - p.plantedAt);
  return f >= 1 ? 'ready' : f >= 0.25 ? 'sprouting' : 'seeded';
};

/** "9:41" under an hour, "1h 20m" above. */
export const formatLeft = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
