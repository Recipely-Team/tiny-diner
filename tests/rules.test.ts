import { describe, expect, it } from 'vitest';
import { DAYS, GRILL, RECIPES, UPGRADES, addToPlate, canAddToPlate, grillState, isReady, matches, modsFor, payFor, pickOrder, starsFor, streakBonus } from '../src/game/rules';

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
});
