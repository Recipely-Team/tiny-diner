/**
 * Tiny Diner rules — pure functions, no Three.js, unit-tested.
 *
 * - **Items:** an ingredient in a state. Patties are grilled (raw → cooked → burnt), lettuce and tomato
 *   are chopped; buns and cheese are ready as they come.
 * - **Plates:** hold each ingredient at most once; only ready items go on a plate.
 * - **Orders:** a plate matches a recipe when it holds exactly the recipe's ingredients.
 */
export type Ing = 'bun' | 'patty' | 'cheese' | 'lettuce' | 'tomato';
export type ItemState = 'raw' | 'chopped' | 'cooked' | 'burnt';

export interface Item {
  readonly ing: Ing;
  readonly state: ItemState;
}

export interface Recipe {
  readonly id: string;
  readonly name: string;
  readonly needs: readonly Ing[];
  readonly price: number;
}

export const RECIPES: Readonly<Record<string, Recipe>> = {
  burger: { id: 'burger', name: 'Burger', needs: ['bun', 'patty'], price: 10 },
  cheeseburger: { id: 'cheeseburger', name: 'Cheeseburger', needs: ['bun', 'patty', 'cheese'], price: 14 },
  salad: { id: 'salad', name: 'Garden Salad', needs: ['lettuce', 'tomato'], price: 12 },
  veggie: { id: 'veggie', name: 'Veggie Bun', needs: ['bun', 'lettuce', 'tomato'], price: 14 },
  deluxe: { id: 'deluxe', name: 'Deluxe Burger', needs: ['bun', 'patty', 'cheese', 'lettuce', 'tomato'], price: 22 },
};

/** Order in which a plate's contents are stacked (bottom bun first, top bun last). */
export const STACK_ORDER: readonly Ing[] = ['bun', 'patty', 'cheese', 'lettuce', 'tomato'];

export const GRILL = { cookSec: 4, burnSec: 11 } as const;
export const CHOP_SEC = 0.9;

/** What a raw ingredient becomes at a station, or null if it does not belong there. */
export const needsChop = (ing: Ing): boolean => ing === 'lettuce' || ing === 'tomato';
export const needsGrill = (ing: Ing): boolean => ing === 'patty';

/** Ready to go on a plate. */
export const isReady = (it: Item): boolean => {
  if (it.state === 'burnt') return false;
  if (needsGrill(it.ing)) return it.state === 'cooked';
  if (needsChop(it.ing)) return it.state === 'chopped';
  return true;
};

/** The state of a patty after `t` seconds on the grill. */
export const grillState = (t: number): ItemState => (t >= GRILL.burnSec ? 'burnt' : t >= GRILL.cookSec ? 'cooked' : 'raw');

export const canAddToPlate = (plate: readonly Ing[], it: Item): boolean => isReady(it) && !plate.includes(it.ing) && plate.length < STACK_ORDER.length;

export const addToPlate = (plate: readonly Ing[], ing: Ing): Ing[] =>
  [...plate, ing].sort((a, b) => STACK_ORDER.indexOf(a) - STACK_ORDER.indexOf(b));

export const matches = (plate: readonly Ing[], r: Recipe): boolean =>
  plate.length === r.needs.length && r.needs.every((n) => plate.includes(n));

/** Coins for a served order: the price plus a tip of up to 60 % for a short wait. */
export const payFor = (r: Recipe, patienceLeft: number): { price: number; tip: number } => {
  const p = Math.max(0, Math.min(1, patienceLeft));
  return { price: r.price, tip: Math.round(r.price * 0.6 * p) };
};

export interface DayConfig {
  readonly day: number;
  readonly title: string;
  readonly story: string;
  readonly menu: readonly string[];
  readonly seconds: number;
  /** Seconds between new guests (first guest comes at once). */
  readonly every: number;
  /** Seconds a guest waits before leaving. */
  readonly patience: number;
  /** Coins for one, two and three stars. */
  readonly goals: readonly [number, number, number];
}

export const DAYS: readonly DayConfig[] = [
  { day: 1, title: 'Opening day', story: 'The little diner opens its doors. Grill a patty, put it in a bun, and serve your first guests!', menu: ['burger'], seconds: 90, every: 11, patience: 34, goals: [50, 100, 130] },
  { day: 2, title: 'Say cheese', story: 'Word gets around. Today the regulars want their burgers with a slice of cheese.', menu: ['burger', 'cheeseburger'], seconds: 100, every: 10, patience: 32, goals: [70, 130, 180] },
  { day: 3, title: 'Garden fresh', story: 'The market delivered crisp lettuce and ripe tomatoes. Chop them on the board for a salad.', menu: ['cheeseburger', 'salad', 'veggie'], seconds: 110, every: 9.5, patience: 32, goals: [90, 170, 230] },
  { day: 4, title: 'The Deluxe', story: 'A food critic is in town. Everything on one bun: the Deluxe Burger joins the menu.', menu: ['burger', 'cheeseburger', 'salad', 'deluxe'], seconds: 120, every: 9, patience: 34, goals: [110, 200, 280] },
  { day: 5, title: 'Full house', story: 'The whole town is here. Keep the grill busy and the plates moving!', menu: ['burger', 'cheeseburger', 'salad', 'veggie', 'deluxe'], seconds: 120, every: 7.5, patience: 30, goals: [130, 240, 330] },
];

export const starsFor = (coins: number, goals: readonly [number, number, number]): number => goals.filter((g) => coins >= g).length;

/** Picks the next order; later days lean towards bigger recipes. */
export const pickOrder = (day: DayConfig, rand: () => number = Math.random): Recipe => {
  const ids = day.menu;
  const id = ids[Math.min(ids.length - 1, Math.floor(rand() * ids.length))] ?? 'burger';
  return RECIPES[id] ?? (RECIPES['burger'] as Recipe);
};

/** Diner upgrades bought with saved coins between days (the light meta the research recommends). */
export interface Upgrade {
  readonly id: 'shoes' | 'grill' | 'tipjar' | 'music';
  readonly name: string;
  readonly desc: string;
  readonly cost: number;
}

export const UPGRADES: readonly Upgrade[] = [
  { id: 'shoes', name: 'Comfy shoes', desc: 'The chef walks 20 % faster.', cost: 60 },
  { id: 'grill', name: 'Hot grill', desc: 'Patties cook 25 % faster.', cost: 90 },
  { id: 'music', name: 'Cozy music', desc: 'Guests wait 20 % longer.', cost: 120 },
  { id: 'tipjar', name: 'Tip jar', desc: 'Tips are 50 % bigger.', cost: 150 },
];

export interface Mods {
  readonly speed: number;
  readonly grill: number;
  readonly patience: number;
  readonly tip: number;
}

export const modsFor = (owned: readonly string[]): Mods => ({
  speed: owned.includes('shoes') ? 1.2 : 1,
  grill: owned.includes('grill') ? 1.25 : 1,
  patience: owned.includes('music') ? 1.2 : 1,
  tip: owned.includes('tipjar') ? 1.5 : 1,
});

/** Bonus for serving in a row without anyone leaving: 0, 0, 3, 6, 9, 12 (capped). */
export const streakBonus = (streak: number): number => Math.min(4, Math.max(0, streak - 1)) * 3;
