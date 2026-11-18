import { describe, expect, it } from 'vitest';
import { DAYS, GRILL, RECIPES, addToPlate, canAddToPlate, grillState, isReady, matches, payFor, pickOrder, starsFor } from '../src/game/rules';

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
    expect(starsFor(85, DAYS[0]!.goals)).toBe(2);
    expect(pickOrder(DAYS[0]!, () => 0.99).id).toBe('burger');
  });
});
