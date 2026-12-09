import { describe, expect, it } from 'vitest';
import { DAYS, RECIPES, type DayConfig, type Recipe } from '@domain/rules';
import { TEAM, allServed, dishFor, isTeamGuest, nextDish, pickTeamPair } from '@domain/kitchen/team-order';

const r = (id: string): Recipe => RECIPES[id] as Recipe;
const day = (menu: string[]): DayConfig => ({ ...(DAYS[0] as DayConfig), menu });

describe('team special order', () => {
  it('only comes in co-op', () => {
    expect(isTeamGuest(1, () => 0)).toBe(false);
    expect(isTeamGuest(2, () => 0)).toBe(true);
    expect(isTeamGuest(2, () => TEAM.chance)).toBe(false);
  });

  it('pairs a grill dish with a board dish, so two stations work at once', () => {
    const pair = pickTeamPair(day(['burger', 'salad', 'deluxe']), () => 0);
    expect(pair?.map((d) => d.id)).toEqual(['burger', 'salad']);
  });

  it('never pairs a board dish that also needs the grill', () => {
    const pair = pickTeamPair(day(['classic', 'veggie']), () => 0.99);
    expect(pair?.map((d) => d.id)).toEqual(['classic', 'veggie']);
  });

  it('does not come when the menu lacks one kind of dish', () => {
    expect(pickTeamPair(day(['burger', 'cheeseburger']))).toBeNull();
    expect(pickTeamPair(day(['salad', 'veggie']))).toBeNull();
  });

  it('takes the dishes in any order, each once', () => {
    const dishes = [r('burger'), r('salad')];
    expect(dishFor(dishes, 0, ['lettuce', 'tomato'])).toBe(1);
    expect(dishFor(dishes, 0b10, ['lettuce', 'tomato'])).toBe(-1);
    expect(dishFor(dishes, 0b10, ['bun', 'patty'])).toBe(0);
    expect(dishFor(dishes, 0, ['bun'])).toBe(-1);
  });

  it('points at the next wanted dish and knows when the pair is done', () => {
    const dishes = [r('burger'), r('salad')];
    expect(nextDish(dishes, 0)?.id).toBe('burger');
    expect(nextDish(dishes, 0b01)?.id).toBe('salad');
    expect(allServed(dishes, 0b01)).toBe(false);
    expect(allServed(dishes, 0b11)).toBe(true);
  });
});
