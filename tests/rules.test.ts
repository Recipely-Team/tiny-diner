import { describe, expect, it } from 'vitest';
import { DAYS, DIFFICULTY, GRILL, RECIPES, UPGRADES, VIP_PATIENCE, withDifficulty, addToPlate, canAddToPlate, grillState, isReady, matches, modsFor, payFor, pickOrder, starsFor, streakBonus } from '../src/game/rules';
import { withPlayers, type DayConfig } from '../src/game/rules';

describe('Tiny Diner rules', () => {
  it('grills a patty from raw to cooked to burnt', () => {
    expect(grillState(0)).toBe('raw');
    expect(grillState(GRILL.cookSec)).toBe('cooked');
    expect(grillState(GRILL.burnSec)).toBe('burnt');
  });

  it('only ready items go on a plate, each once', () => {
    expect(isReady({ ing: 'patty', state: 'raw' })).toBe(false);
    expect(isReady({ ing: 'patty', state: 'cooked' })).toBe(true);
    expect(isReady({ ing: 'patty', state: 'burnt' })).toBe(false);
    expect(isReady({ ing: 'lettuce', state: 'raw' })).toBe(false);
    expect(isReady({ ing: 'lettuce', state: 'chopped' })).toBe(true);
    expect(isReady({ ing: 'bun', state: 'raw' })).toBe(true);
    expect(canAddToPlate(['bun'], { ing: 'bun', state: 'raw' })).toBe(false);
    expect(canAddToPlate(['bun'], { ing: 'cheese', state: 'raw' })).toBe(true);
  });

  it('stacks in burger order and matches recipes exactly', () => {
    let plate = addToPlate([], 'cheese');
    plate = addToPlate(plate, 'patty');
    plate = addToPlate(plate, 'bun');
    expect(plate).toEqual(['bun', 'patty', 'cheese']);
    expect(matches(plate, RECIPES['cheeseburger']!)).toBe(true);
    expect(matches(plate, RECIPES['burger']!)).toBe(false);
  });

  it('pays more for a short wait', () => {
    const r = RECIPES['burger']!;
    expect(payFor(r, 1)).toEqual({ price: 10, tip: 6 });
    expect(payFor(r, 0)).toEqual({ price: 10, tip: 0 });
  });

  it('every day is winnable: its menu exists and its goals rise', () => {
    for (const d of DAYS) {
      for (const id of d.menu) expect(RECIPES[id]).toBeDefined();
      expect(d.goals[0]).toBeLessThan(d.goals[1]);
      expect(d.goals[1]).toBeLessThan(d.goals[2]);
      // Three-star goal must be reachable: at most one guest per `every` seconds, best tip.
      const guests = Math.floor(d.seconds / d.every) + 1;
      const best = Math.max(...d.menu.map((id) => RECIPES[id]!.price * 1.6));
      expect(guests * best).toBeGreaterThan(d.goals[2]);
    }
    expect(starsFor(105, DAYS[0]!.goals)).toBe(2);
    expect(pickOrder(DAYS[0]!, () => 0.99).id).toBe('burger');
  });
});

describe('Tiny Diner meta', () => {
  it('upgrades change the right knobs only when owned', () => {
    expect(modsFor([])).toEqual({ speed: 1, grill: 1, patience: 1, tip: 1 });
    expect(modsFor(['shoes', 'tipjar'])).toEqual({ speed: 1.2, grill: 1, patience: 1, tip: 1.5 });
    expect(UPGRADES.every((u, i, a) => i === 0 || u.cost >= (a[i - 1] as typeof u).cost)).toBe(true);
  });

  it('a streak pays from the second serve and caps', () => {
    expect([1, 2, 3, 5, 9].map(streakBonus)).toEqual([0, 3, 6, 12, 12]);
  });

  it('has ten days whose menus only use real recipes, with goals rising', () => {
    expect(DAYS).toHaveLength(10);
    for (const d of DAYS) {
      for (const id of d.menu) expect(RECIPES[id], `${d.day}: ${id}`).toBeDefined();
      expect(d.goals[0] < d.goals[1] && d.goals[1] < d.goals[2]).toBe(true);
    }
    for (let i = 1; i < DAYS.length; i++) expect(DAYS[i]!.goals[0]).toBeGreaterThanOrEqual(DAYS[i - 1]!.goals[0]);
  });

  it('every recipe can be plated (no ingredient twice, fits the stack)', () => {
    for (const r of Object.values(RECIPES)) {
      let plate: string[] = [];
      for (const ing of r.needs) {
        const it = { ing, state: ing === 'patty' ? 'cooked' : ing === 'lettuce' || ing === 'tomato' ? 'chopped' : 'raw' } as const;
        expect(canAddToPlate(plate as never, it as never), `${r.id}: ${ing}`).toBe(true);
        plate = addToPlate(plate as never, ing);
      }
      expect(matches(plate as never, r)).toBe(true);
    }
  });

  it('a VIP pays double and waits less', () => {
    const r = RECIPES['burger']!;
    expect(payFor(r, 1, true).price).toBe(payFor(r, 1).price * 2);
    expect(payFor(r, 1, true).tip).toBe(payFor(r, 1).tip * 2);
    expect(VIP_PATIENCE).toBeLessThan(1);
  });

  it('easy gives more patience, slower guests and lower goals; hard the opposite; normal is unchanged', () => {
    const d = DAYS[3]!;
    const easy = withDifficulty(d, 'easy');
    const hard = withDifficulty(d, 'hard');
    expect(withDifficulty(d, 'normal')).toEqual(d);
    expect(easy.patience).toBeGreaterThan(d.patience);
    expect(easy.every).toBeGreaterThan(d.every);
    expect(easy.goals[2]).toBeLessThan(d.goals[2]);
    expect(hard.patience).toBeLessThan(d.patience);
    expect(hard.goals[0]).toBeGreaterThan(d.goals[0]);
    for (const mode of Object.keys(DIFFICULTY) as ('easy' | 'normal' | 'hard')[]) {
      const g = withDifficulty(d, mode).goals;
      expect(g[0] < g[1] && g[1] < g[2]).toBe(true);
    }
  });
});

describe('withPlayers', () => {
  const day = DAYS[4] as DayConfig;
  it('leaves a solo day unchanged', () => {
    expect(withPlayers(day, 1)).toEqual(day);
  });
  it('keeps four cooks busy: faster guests, higher goals and the café tables open', () => {
    const four = withPlayers(day, 4);
    expect(four.every).toBeLessThan(day.every / 2);
    expect(four.goals[0]).toBeGreaterThan(day.goals[0] * 2.5);
    expect(four.seats).toBe(5);
    expect(withPlayers(day, 2).seats).toBe(3);
  });
});
