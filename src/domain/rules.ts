/**
 * Tiny Diner rules — pure functions, no Three.js, unit-tested.
 *
 * - **Items:** an ingredient in a state. Patties are grilled (raw → cooked → burnt), lettuce and tomato
 *   are chopped; buns and cheese are ready as they come.
 * - **Plates:** hold each ingredient at most once; only ready items go on a plate.
 * - **Orders:** a plate matches a recipe when it holds exactly the recipe's ingredients.
 * - **Pizza place:** a pizza is built raw on a plate (dough, sauce, cheese, chopped mushroom and
 *   pepper) and the oven bakes the WHOLE pizza (`Bake`); an oven recipe matches only a baked pizza.
 */
export type Ing = 'bun' | 'patty' | 'cheese' | 'lettuce' | 'tomato' | 'dough' | 'sauce' | 'mushroom' | 'pepper';
/** How far the oven took a whole pizza: absent while raw. */
export type Bake = 'baked' | 'burnt';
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
  /** Baked whole in the pizza oven before it is served. */
  readonly oven?: boolean;
}

export const RECIPES: Readonly<Record<string, Recipe>> = {
  burger: { id: 'burger', name: 'Burger', needs: ['bun', 'patty'], price: 10 },
  cheeseburger: { id: 'cheeseburger', name: 'Cheeseburger', needs: ['bun', 'patty', 'cheese'], price: 14 },
  salad: { id: 'salad', name: 'Garden Salad', needs: ['lettuce', 'tomato'], price: 12 },
  veggie: { id: 'veggie', name: 'Veggie Bun', needs: ['bun', 'lettuce', 'tomato'], price: 14 },
  deluxe: { id: 'deluxe', name: 'Deluxe Burger', needs: ['bun', 'patty', 'cheese', 'lettuce', 'tomato'], price: 22 },
  tomatobun: { id: 'tomatobun', name: 'Tomato Bun', needs: ['bun', 'tomato'], price: 9 },
  cheesesalad: { id: 'cheesesalad', name: 'Cheese Salad', needs: ['cheese', 'lettuce', 'tomato'], price: 16 },
  garden: { id: 'garden', name: 'Garden Melt', needs: ['bun', 'cheese', 'lettuce', 'tomato'], price: 18 },
  classic: { id: 'classic', name: 'Classic Burger', needs: ['bun', 'patty', 'lettuce', 'tomato'], price: 19 },
  cheesybread: { id: 'cheesybread', name: 'Cheesy Bread', needs: ['dough', 'cheese'], price: 13, oven: true },
  marinara: { id: 'marinara', name: 'Marinara', needs: ['dough', 'sauce'], price: 13, oven: true },
  margherita: { id: 'margherita', name: 'Margherita', needs: ['dough', 'sauce', 'cheese'], price: 18, oven: true },
  funghi: { id: 'funghi', name: 'Mushroom Pizza', needs: ['dough', 'sauce', 'cheese', 'mushroom'], price: 23, oven: true },
  pepperpie: { id: 'pepperpie', name: 'Pepper Pizza', needs: ['dough', 'sauce', 'cheese', 'pepper'], price: 23, oven: true },
  supreme: { id: 'supreme', name: 'Veggie Supreme', needs: ['dough', 'sauce', 'cheese', 'mushroom', 'pepper'], price: 30, oven: true },
  forest: { id: 'forest', name: 'Forest Bianca', needs: ['dough', 'cheese', 'mushroom'], price: 18, oven: true },
};

/** A VIP guest pays double but waits only this share of the day's patience. */
export const VIP_PATIENCE = 0.7;

/** Order in which a plate's contents are stacked (bottom bun first, top bun last). */
export const STACK_ORDER: readonly Ing[] = ['dough', 'bun', 'patty', 'sauce', 'cheese', 'lettuce', 'tomato', 'mushroom', 'pepper'];
/** Most ingredients on one plate (a Deluxe, a Veggie Supreme). */
export const PLATE_MAX = 5;

export const GRILL = { cookSec: 4, burnSec: 11 } as const;
export const CHOP_SEC = 0.9;
/** The pizza oven: a whole pizza bakes, then burns if it is left in. */
export const OVEN = { bakeSec: 6, burnSec: 15 } as const;

/** What a raw ingredient becomes at a station, or null if it does not belong there. */
export const needsChop = (ing: Ing): boolean => ing === 'lettuce' || ing === 'tomato' || ing === 'mushroom' || ing === 'pepper';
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

export const canAddToPlate = (plate: readonly Ing[], it: Item): boolean => isReady(it) && !plate.includes(it.ing) && plate.length < PLATE_MAX;

export const addToPlate = (plate: readonly Ing[], ing: Ing): Ing[] =>
  [...plate, ing].sort((a, b) => STACK_ORDER.indexOf(a) - STACK_ORDER.indexOf(b));

export const matches = (plate: readonly Ing[], r: Recipe, bake?: Bake): boolean =>
  plate.length === r.needs.length && r.needs.every((n) => plate.includes(n)) && (r.oven === true ? bake === 'baked' : bake === undefined);

/** The state of a whole pizza after `t` seconds in the oven (undefined: still raw). */
export const bakeState = (t: number, burnMod = 1): Bake | undefined => (t >= OVEN.burnSec * burnMod ? 'burnt' : t >= OVEN.bakeSec ? 'baked' : undefined);

/** A plate the oven takes: raw, with dough on it. */
export const canBake = (plate: readonly Ing[], bake?: Bake): boolean => bake === undefined && plate.includes('dough');

/** Coins for a served order: the price plus a tip of up to 60 % for a short wait; a VIP pays double. */
export const payFor = (r: Recipe, patienceLeft: number, vip = false): { price: number; tip: number } => {
  const p = Math.max(0, Math.min(1, patienceLeft));
  const k = vip ? 2 : 1;
  return { price: r.price * k, tip: Math.round(r.price * 0.6 * p) * k };
};

export interface DayConfig {
  readonly day: number;
  readonly title: string;
  readonly story: string;
  readonly menu: readonly string[];
  readonly seconds: number;
  /** Seconds between new guests (first guest comes at once). */
  readonly every: number;
  /** How many of the kitchen's seats take guests (3 at the counter; 5 with the café tables). Default 3. */
  readonly seats?: number;
  /** Seconds a guest waits before leaving. */
  readonly patience: number;
  /** Coins for one, two and three stars. */
  readonly goals: readonly [number, number, number];
  /** Chance that a new guest is a VIP (pays double, less patient). */
  readonly vip?: number;
}

export const DAYS: readonly DayConfig[] = [
  { day: 1, title: 'Opening day', story: 'The little diner opens its doors. Grill a patty, put it in a bun, and serve your first guests!', menu: ['burger'], seconds: 90, every: 11, patience: 34, goals: [50, 100, 130] },
  { day: 2, title: 'Say cheese', story: 'Word gets around. Today the regulars want their burgers with a slice of cheese.', menu: ['burger', 'cheeseburger'], seconds: 100, every: 10, patience: 32, goals: [70, 130, 180] },
  { day: 3, title: 'Garden fresh', story: 'The market delivered crisp lettuce and ripe tomatoes. Chop them on the board for a salad.', menu: ['cheeseburger', 'salad', 'veggie'], seconds: 110, every: 9.5, patience: 32, goals: [90, 170, 230] },
  { day: 4, title: 'The Deluxe', story: 'A food critic is in town. Everything on one bun: the Deluxe Burger joins the menu.', menu: ['burger', 'cheeseburger', 'salad', 'deluxe'], seconds: 120, every: 9, patience: 34, goals: [110, 200, 280] },
  { day: 5, title: 'Full house', story: 'The whole town is here. Keep the grill busy and the plates moving!', menu: ['burger', 'cheeseburger', 'salad', 'veggie', 'deluxe'], seconds: 120, every: 7.5, patience: 30, goals: [130, 240, 330] },
  { day: 6, title: 'Food critic', story: 'Guests with a gold crown are VIPs: they pay double, but they will not wait long.', menu: ['burger', 'cheeseburger', 'salad', 'deluxe', 'tomatobun'], seconds: 120, every: 7.5, patience: 30, goals: [150, 270, 370], vip: 0.2 },
  { day: 7, title: 'Picnic season', story: 'Sunny days, light lunches: a cheese salad and the new Classic Burger with lettuce and tomato.', menu: ['cheeseburger', 'salad', 'cheesesalad', 'classic', 'tomatobun'], seconds: 125, every: 7.2, patience: 30, goals: [170, 300, 410], vip: 0.15 },
  { day: 8, title: 'Veggie week', story: 'The town loves greens. Keep the board busy for Garden Melts and salads.', menu: ['salad', 'veggie', 'cheesesalad', 'garden', 'classic'], seconds: 130, every: 7, patience: 30, goals: [190, 330, 450], vip: 0.2 },
  { day: 9, title: 'Lunch rush', story: 'Every office in town takes lunch at once. Quick taps, full grills!', menu: ['burger', 'cheeseburger', 'classic', 'deluxe', 'tomatobun', 'salad'], seconds: 135, every: 6.3, patience: 28, goals: [210, 360, 490], vip: 0.2 },
  { day: 10, title: 'Grand reopening', story: 'The whole menu, a line out the door and VIPs everywhere. This is your diner now.', menu: ['burger', 'cheeseburger', 'salad', 'veggie', 'deluxe', 'tomatobun', 'cheesesalad', 'garden', 'classic'], seconds: 140, every: 6, patience: 28, goals: [240, 400, 540], vip: 0.3 },
];

/** Difficulty modes so everyone can play: patience, guest pace and coin goals scale together. Relaxed is the accessibility mode (Game Accessibility Guidelines: game speed). */
export type Difficulty = 'relaxed' | 'easy' | 'normal' | 'hard';
export const DIFFICULTY: Readonly<Record<Difficulty, { readonly patience: number; readonly every: number; readonly goals: number }>> = {
  relaxed: { patience: 2.4, every: 1.6, goals: 0.5 },
  easy: { patience: 1.6, every: 1.35, goals: 0.7 },
  normal: { patience: 1, every: 1, goals: 1 },
  hard: { patience: 0.8, every: 0.85, goals: 1.2 },
};

/** A day as played on a difficulty (goals rounded to tens). */
export const withDifficulty = (d: DayConfig, mode: Difficulty): DayConfig => {
  const k = DIFFICULTY[mode];
  const g = (n: number): number => Math.round((n * k.goals) / 10) * 10;
  return { ...d, patience: d.patience * k.patience, every: d.every * k.every, goals: [g(d.goals[0]), g(d.goals[1]), g(d.goals[2])] };
};

/**
 * A day scaled for the number of cooks in co-op, so four friends stay as busy as one cook alone.
 * @remarks
 * - **Guests come faster** (pace divided by 1 + 0.45 per extra cook) and **goals rise** (+60 % per
 *   extra cook), as co-op cooking games scale orders with the player count.
 * - **Three or more cooks open the café tables:** 5 seats instead of 3, so there is work for everyone.
 */
export const withPlayers = (d: DayConfig, players: number): DayConfig => {
  const n = Math.max(1, Math.min(4, Math.floor(players)));
  if (n === 1) return d;
  const g = (v: number): number => Math.round((v * (1 + 0.6 * (n - 1))) / 10) * 10;
  return { ...d, every: d.every / (1 + 0.45 * (n - 1)), seats: n >= 3 ? 5 : 3, goals: [g(d.goals[0]), g(d.goals[1]), g(d.goals[2])] };
};

export const starsFor = (coins: number, goals: readonly [number, number, number]): number => goals.filter((g) => coins >= g).length;

/** Picks the next order; later days lean towards bigger recipes. */
export const pickOrder = (day: DayConfig, rand: () => number = Math.random): Recipe => {
  const ids = day.menu;
  const id = ids[Math.min(ids.length - 1, Math.floor(rand() * ids.length))] ?? 'burger';
  return RECIPES[id] ?? (RECIPES['burger'] as Recipe);
};

/** Diner upgrades bought with saved coins between days (the light meta the research recommends). */
export interface Upgrade {
  readonly id: 'shoes' | 'grill' | 'tipjar' | 'music' | 'stone';
  readonly name: string;
  readonly desc: string;
  readonly cost: number;
}

export const UPGRADES: readonly Upgrade[] = [
  { id: 'shoes', name: 'Comfy shoes', desc: 'The chef walks 20 % faster.', cost: 60 },
  { id: 'grill', name: 'Hot grill', desc: 'Patties cook 25 % faster.', cost: 90 },
  { id: 'music', name: 'Cozy music', desc: 'Guests wait 20 % longer.', cost: 120 },
  { id: 'stone', name: 'Stone oven floor', desc: 'Pizzas take 50 % longer to burn.', cost: 140 },
  { id: 'tipjar', name: 'Tip jar', desc: 'Tips are 50 % bigger.', cost: 150 },
];

export interface Mods {
  readonly speed: number;
  readonly grill: number;
  readonly patience: number;
  readonly tip: number;
  /** The pizza oven's time before a baked pizza burns (stone oven floor). */
  readonly burn: number;
}

export const modsFor = (owned: readonly string[]): Mods => ({
  speed: owned.includes('shoes') ? 1.2 : 1,
  grill: owned.includes('grill') ? 1.25 : 1,
  patience: owned.includes('music') ? 1.2 : 1,
  tip: owned.includes('tipjar') ? 1.5 : 1,
  burn: owned.includes('stone') ? 1.5 : 1,
});

/** Bonus for serving in a row without anyone leaving: 0, 0, 3, 6, 9, 12 (capped). */
export const streakBonus = (streak: number): number => Math.min(4, Math.max(0, streak - 1)) * 3;

// --- Garden produce (ROADMAP Phase 2; the server's garden.ts decides what is really in the pantry) ---
export type Crop = 'lettuce' | 'tomato' | 'wheat' | 'strawberry' | 'pumpkin';
export type Pantry = Partial<Record<Crop, number>>;
/** Which crop a dish ingredient can come from (buns are baked from the farm's wheat). */
/** Which farm crop an ingredient can come from: the pizza place's dough is wheat, its sauce tomatoes. */
export const CROP_FOR: Readonly<Partial<Record<Ing, Crop>>> = { lettuce: 'lettuce', tomato: 'tomato', bun: 'wheat', dough: 'wheat', sauce: 'tomato' };
/** Extra coins per fresh ingredient served — the same number the server pays (garden.ts FRESH_BONUS). */
export const FRESH_BONUS = 4;

/**
 * The farm's produce a served dish uses, taken from `stock` (changed in place): one of each crop the
 * dish needs while the stock lasts. Returns what was used (empty when nothing was fresh).
 */
export const takeFresh = (r: Recipe, stock: Pantry): Pantry => {
  const used: Pantry = {};
  for (const ing of r.needs) {
    const crop = CROP_FOR[ing];
    if (crop === undefined || (stock[crop] ?? 0) <= 0) continue;
    stock[crop] = (stock[crop] ?? 0) - 1;
    used[crop] = (used[crop] ?? 0) + 1;
  }
  return used;
};

/** True when a dish could use at least one thing from the pantry (shows the 'Fresh' badge). */
export const canUseFresh = (r: Recipe, stock: Pantry): boolean => r.needs.some((ing) => {
  const crop = CROP_FOR[ing];
  return crop !== undefined && (stock[crop] ?? 0) > 0;
});
