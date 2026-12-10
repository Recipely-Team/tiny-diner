import { DAYS, type DayConfig } from './rules';

/**
 * The town's restaurants: the burger place everyone starts with, and the pizza place bought with coins.
 *
 * @remarks
 * - **Day numbers:** a pizza day is stored as `PIZZA_DAY_BASE + n`, so the save's `best` stars, the
 *   server's day cap (≤ 200) and co-op's `start` message work unchanged for both places.
 * - **Buying:** the pizza place is an `owned` id in the farm like an upgrade; the wallet only goes down.
 * - **Pace:** tuned with `tests/e2e/pizza-balance.mjs` (2026-12-10): a bot making one pizza at a time
 *   should land on one or two stars; three need both ovens busy. Pizzas pay more than burgers.
 */
export type Place = 'burger' | 'pizza';

export const PIZZA_DAY_BASE = 100;

export const PIZZA_PLACE = { id: 'pizza-place', cost: 350 } as const;

export const PIZZA_DAYS: readonly DayConfig[] = [
  { day: 101, title: 'Grand opening', story: 'Fresh dough, red sauce, warm cheese. Build a pizza on a plate, slide it into the oven, and serve it hot!', menu: ['cheesybread', 'marinara', 'margherita'], seconds: 110, every: 9, patience: 40, goals: [120, 220, 330] },
  { day: 102, title: 'Mushroom season', story: 'Baskets of mushrooms from the forest. Chop them on the board before they go on.', menu: ['margherita', 'funghi', 'forest', 'cheesybread'], seconds: 120, every: 8, patience: 38, goals: [160, 300, 420] },
  { day: 103, title: 'Sweet peppers', story: 'The market has the reddest peppers of the year. Chop, top, bake!', menu: ['margherita', 'funghi', 'pepperpie', 'marinara'], seconds: 125, every: 7.5, patience: 36, goals: [180, 330, 460] },
  { day: 104, title: 'Supreme night', story: 'Everything on one pizza: the Veggie Supreme joins the menu. Keep both ovens busy!', menu: ['funghi', 'pepperpie', 'supreme', 'margherita'], seconds: 130, every: 7, patience: 36, goals: [220, 400, 560], vip: 0.15 },
  { day: 105, title: 'Pizza party', story: 'The whole town wants pizza tonight. Every recipe, every oven, every chef!', menu: ['cheesybread', 'marinara', 'margherita', 'funghi', 'forest', 'pepperpie', 'supreme'], seconds: 140, every: 6.5, patience: 34, goals: [260, 460, 640], vip: 0.2 },
  { day: 106, title: 'Date night', story: 'The café tables are open tonight. Two seats more, candles on, pizzas for two.', menu: ['margherita', 'funghi', 'forest', 'pepperpie'], seconds: 135, every: 6.5, patience: 36, seats: 5, goals: [240, 430, 600], vip: 0.15 },
  { day: 107, title: 'Rainy Sunday', story: 'Rain on the windows and everyone comes in to warm up. Breads and margheritas fly out of the ovens!', menu: ['cheesybread', 'marinara', 'margherita', 'supreme'], seconds: 135, every: 6, patience: 34, goals: [250, 450, 620], vip: 0.15 },
  { day: 108, title: "The critic's table", story: 'Gold crowns everywhere: the food critics are back, hungry and in a hurry.', menu: ['supreme', 'funghi', 'pepperpie', 'forest'], seconds: 140, every: 6.5, patience: 34, goals: [290, 520, 720], vip: 0.35 },
  { day: 109, title: 'Family feast', story: 'Big families, every table full, every recipe on the menu.', menu: ['cheesybread', 'marinara', 'margherita', 'funghi', 'forest', 'pepperpie', 'supreme'], seconds: 145, every: 5.8, patience: 34, seats: 5, goals: [300, 540, 760], vip: 0.2 },
  { day: 110, title: 'Best in town', story: 'The whole menu, the café tables, VIPs and a line out the door. This is the best pizza in town.', menu: ['cheesybread', 'marinara', 'margherita', 'funghi', 'forest', 'pepperpie', 'supreme'], seconds: 150, every: 5.5, patience: 32, seats: 5, goals: [330, 600, 840], vip: 0.25 },
];

/** Which restaurant a day belongs to. */
export const placeOf = (day: number): Place => (day > PIZZA_DAY_BASE ? 'pizza' : 'burger');

/** The days of one restaurant, in order. */
export const daysOf = (place: Place): readonly DayConfig[] => (place === 'pizza' ? PIZZA_DAYS : DAYS);

/** A day by its stored number (either restaurant), or undefined for an unknown number. */
export const dayFor = (day: number): DayConfig | undefined => daysOf(placeOf(day)).find((d) => d.day === day);

/**
 * The highest day of `place` a player may start: one past their best finished day there (at least the first).
 *
 * @remarks Reads only that restaurant's keys, so pizza stars never unlock burger days or the other way round.
 */
export const unlockedDay = (place: Place, best: Readonly<Record<string, number>>): number => {
  const days = daysOf(place);
  const first = days[0]?.day ?? 1;
  const last = days[days.length - 1]?.day ?? first;
  const done = Object.keys(best).map(Number).filter((d) => placeOf(d) === place && d >= first && d <= last);
  return Math.min(last, Math.max(first, ...done.map((d) => d + 1)));
};

/** The number a player sees: pizza day 101 is that restaurant's "Day 1". */
export const shownDay = (day: number): number => (day > PIZZA_DAY_BASE ? day - PIZZA_DAY_BASE : day);

/** The first day of a restaurant's tutorial arrow (each place teaches its own first day). */
export const isTutorialDay = (day: number): boolean => day === 1 || day === PIZZA_DAY_BASE + 1;
