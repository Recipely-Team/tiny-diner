import { RECIPES, matches, needsChop, needsGrill, type Bake, type DayConfig, type Ing, type Recipe } from '@domain/rules';

/**
 * The team special order (ROADMAP §7.2 R5, Phase 3): a party guest in co-op wants a grill dish
 * and a board dish together, so two cooks work two stations at once.
 *
 * @remarks
 * - **Co-op only**, and only on days whose menu has both kinds of dish; otherwise a normal guest comes.
 * - **One patience for the pair**, longer than a single dish (`patience`).
 * - **Each dish pays as usual** when it lands; the `bonus` comes with the second one.
 */
export const TEAM = { chance: 0.18, patience: 1.6, bonus: 12 } as const;

const usesGrill = (r: Recipe): boolean => r.needs.some(needsGrill);
/** The "hot" half of a pair: a grill dish, or at the pizza place an oven dish with nothing to chop. */
const isHot = (r: Recipe): boolean => usesGrill(r) || (r.oven === true && !r.needs.some(needsChop));
const usesBoardOnly = (r: Recipe): boolean => r.needs.some(needsChop) && !usesGrill(r);

/** Whether this guest comes as a team order: co-op (two or more cooks) and a lucky draw. */
export const isTeamGuest = (cooks: number, rand: () => number = Math.random): boolean => cooks > 1 && rand() < TEAM.chance;

/** A grill dish and a board dish from the day's menu (pizza: a plain one and a chopped one), or null when the menu lacks one kind. */
export const pickTeamPair = (day: DayConfig, rand: () => number = Math.random): readonly [Recipe, Recipe] | null => {
  const menu = day.menu.map((id) => RECIPES[id]).filter((r): r is Recipe => r !== undefined);
  const grill = menu.filter(isHot);
  const board = menu.filter(usesBoardOnly);
  const pick = (list: readonly Recipe[]): Recipe | undefined => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
  const a = pick(grill);
  const b = pick(board);
  return a === undefined || b === undefined ? null : [a, b];
};

/** Bit `i` set = dish `i` already served. */
const has = (got: number, i: number): boolean => (got & (1 << i)) !== 0;

/** Which of the still-wanted dishes this plate is (its index), or -1 when it is none of them. */
export const dishFor = (dishes: readonly Recipe[], got: number, plate: readonly Ing[], bake?: Bake): number => dishes.findIndex((r, i) => !has(got, i) && matches(plate, r, bake));

/** The next dish still wanted (what the order bubble and the tutorial point at). */
export const nextDish = (dishes: readonly Recipe[], got: number): Recipe | undefined => dishes.find((_, i) => !has(got, i));

/** Whether every dish has been served. */
export const allServed = (dishes: readonly Recipe[], got: number): boolean => dishes.every((_, i) => has(got, i));
