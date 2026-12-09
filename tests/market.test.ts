import { describe, expect, it } from 'vitest';
import { BASE_CROPS, GROW, SEED_COST, SELL_PRICE, canPlant, sellValue } from '@domain/garden';
import { FRESH_BONUS } from '@domain/rules';

/** The farm market as the game shows it (the games API decides; these mirror its numbers). */
describe('farm market', () => {
  it('lets the cooking crops grow for free and keeps the others behind a seed pack', () => {
    for (const c of BASE_CROPS) expect(canPlant(c, [])).toBe(true);
    expect(canPlant('strawberry', [])).toBe(false);
    expect(canPlant('strawberry', ['strawberry'])).toBe(true);
    expect(Object.keys(SEED_COST).sort()).toEqual(['pumpkin', 'strawberry']);
  });

  it('pays for the whole pantry of a crop at the stall price', () => {
    expect(sellValue('pumpkin', { pumpkin: 2 })).toBe(2 * SELL_PRICE.pumpkin);
    expect(sellValue('lettuce', {})).toBe(0);
  });

  it('pays less for a cooking crop at the stall than cooking with it fresh, so the diner stays its best use', () => {
    for (const c of BASE_CROPS) expect(SELL_PRICE[c]).toBeLessThanOrEqual(FRESH_BONUS);
  });

  it('has a grow time and a harvest for every crop it sells', () => {
    for (const c of Object.keys(SELL_PRICE) as (keyof typeof GROW)[]) expect(GROW[c].yield).toBeGreaterThan(0);
  });
});
