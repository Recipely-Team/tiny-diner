import type { Bake, Ing, Item } from './rules';

/** What a cook holds: one item, a plate being built (from which plate station), or nothing. */
export type Hand = { kind: 'item'; item: Item } | { kind: 'plate'; contents: Ing[]; from: string; bake?: Bake } | null;

/**
 * One moment of a day as plain data — what the co-op host sends its guests (~5 times a second)
 * and what a guest's mirror applies. No Three.js: positions are numbers.
 */
export interface DinerSnap {
  readonly v: 1;
  readonly timeLeft: number;
  readonly coins: number;
  readonly served: number;
  readonly streak: number;
  readonly over: boolean;
  readonly cooks: readonly { readonly x: number; readonly z: number; readonly hand: Hand; readonly todo: readonly { readonly station?: string; readonly seat?: number }[] }[];
  readonly guests: readonly ({ readonly id: number; readonly order: string; readonly color: number; readonly waited: number; readonly patience: number; readonly leaving: boolean; readonly happy: boolean; readonly vip: boolean; readonly pair?: string; readonly got?: number } | null)[];
  readonly stations: Readonly<Record<string, { readonly item: Item | null; readonly plate: Ing[] | null; readonly chopT: number; readonly bake?: Bake; readonly grillT?: number }>>;
}
