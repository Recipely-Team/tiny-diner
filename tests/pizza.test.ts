import { describe, expect, it } from 'vitest';
import type { Hand } from '@domain/diner-snap';
import { interact } from '@domain/kitchen/interact';
import { ringOf, tickStation } from '@domain/kitchen/tick';
import { nextStep } from '@domain/kitchen/guide';
import { dishFor, pickTeamPair } from '@domain/kitchen/team-order';
import { emptyStation, type StationInfo, type StationState } from '@domain/kitchen/station-state';
import { OVEN, PLATE_MAX, RECIPES, STACK_ORDER, matches, takeFresh, type Ing, type Pantry } from '@domain/rules';
import { PIZZA_DAYS, PIZZA_DAY_BASE, dayFor, placeOf, unlockedDay } from '@domain/places';

const oven: StationInfo = { id: 'oven-1', kind: 'oven' };
const plate: StationInfo = { id: 'plate-1', kind: 'plate' };
const trash: StationInfo = { id: 'trash', kind: 'trash' };
const crate = (ing: Ing): StationInfo => ({ id: `crate-${ing}`, kind: 'crate', ing });

/** Builds a raw pizza on plate-1 from crates, the way a cook carrying the plate does. */
const raw = (ings: readonly Ing[]): Hand => {
  let h: Hand = interact(plate, emptyStation('plate'), null).hand;
  for (const ing of ings) h = interact(crate(ing), emptyStation('crate'), h).hand;
  return h;
};

/** Puts a hand into an empty oven and bakes it for `sec` seconds. */
const bake = (h: Hand, sec: number): StationState => {
  let st = interact(oven, emptyStation('oven'), h).station;
  st = tickStation('oven', st, sec, 1).station;
  return st;
};

describe('pizza place (pure domain)', () => {
  it('a raw pizza goes in the oven, bakes whole, and comes out on its own plate', () => {
    const h = raw(['dough', 'sauce', 'cheese']);
    expect(h).toEqual({ kind: 'plate', contents: ['dough', 'sauce', 'cheese'], from: 'plate-1' });
    const put = interact(oven, emptyStation('oven'), h);
    expect(put.hand).toBeNull();
    expect(put.effect).toBe('sizzle');
    const early = interact(oven, tickStation('oven', put.station, OVEN.bakeSec - 0.5, 1).station, null);
    expect(early.effect).toBe('nope');
    const baked = tickStation('oven', put.station, OVEN.bakeSec + 0.1, 1);
    expect(baked.event).toBe('cooked');
    const out = interact(oven, baked.station, null);
    expect(out.hand).toEqual({ kind: 'plate', contents: ['dough', 'sauce', 'cheese'], from: 'plate-1', bake: 'baked' });
    expect(out.station.plate).toBeNull();
    expect(out.station.bake).toBeUndefined();
  });

  it('left in, a pizza burns, and the bin throws it away whole but keeps the plate', () => {
    const st = bake(raw(['dough', 'cheese']), OVEN.burnSec + 0.1);
    expect(st.bake).toBe('burnt');
    const out = interact(oven, st, null);
    expect(out.hand).toMatchObject({ bake: 'burnt' });
    const binned = interact(trash, emptyStation('trash'), out.hand);
    expect(binned.hand).toEqual({ kind: 'plate', contents: [], from: 'plate-1' });
  });

  it('the stone oven floor keeps a baked pizza from burning for longer', () => {
    const put = interact(oven, emptyStation('oven'), raw(['dough'])).station;
    expect(tickStation('oven', put, OVEN.burnSec + 0.1, 1, 1.5).station.bake).toBe('baked');
    expect(tickStation('oven', put, OVEN.burnSec * 1.5 + 0.1, 1, 1.5).station.bake).toBe('burnt');
  });

  it('the oven refuses a plate without dough, a second pizza, and an already baked one', () => {
    expect(interact(oven, emptyStation('oven'), raw(['sauce', 'cheese'])).effect).toBe('nope');
    const busy = interact(oven, emptyStation('oven'), raw(['dough'])).station;
    expect(interact(oven, busy, raw(['dough', 'sauce'])).effect).toBe('nope');
    const baked: Hand = { kind: 'plate', contents: ['dough'], from: 'plate-1', bake: 'baked' };
    expect(interact(oven, emptyStation('oven'), baked).effect).toBe('nope');
  });

  it('a baked pizza takes no more toppings, and a plate put down keeps its bake', () => {
    const baked: Hand = { kind: 'plate', contents: ['dough', 'sauce'], from: 'plate-1', bake: 'baked' };
    expect(interact(crate('cheese'), emptyStation('crate'), baked).effect).toBe('nope');
    const down = interact(plate, { ...emptyStation('plate'), plate: null }, baked);
    expect(down.station.bake).toBe('baked');
    expect(interact(plate, down.station, { kind: 'item', item: { ing: 'cheese', state: 'raw' } }).effect).toBe('nope');
    const up = interact(plate, down.station, null);
    expect(up.hand).toEqual(baked);
    expect(up.station.bake).toBeUndefined();
  });

  it('an oven recipe is served only baked, and a burger only unbaked', () => {
    const m = RECIPES['margherita']!;
    const contents: Ing[] = ['dough', 'sauce', 'cheese'];
    expect(matches(contents, m)).toBe(false);
    expect(matches(contents, m, 'burnt')).toBe(false);
    expect(matches(contents, m, 'baked')).toBe(true);
    expect(matches(['bun', 'patty'], RECIPES['burger']!, 'baked')).toBe(false);
    expect(dishFor([m], 0, contents, 'baked')).toBe(0);
  });

  it('the oven ring fills while baking and turns to burn near the end', () => {
    const st = bake(raw(['dough']), OVEN.bakeSec / 2);
    expect(ringOf('oven', st)).toEqual({ frac: 0.5, kind: 'cook' });
    expect(ringOf('oven', bake(raw(['dough']), OVEN.burnSec - 1))?.kind).toBe('burn');
    expect(ringOf('oven', emptyStation('oven'))).toBeNull();
  });

  it('chopped mushroom and pepper go on a pizza; the biggest pizza fits on a plate', () => {
    for (const r of Object.values(RECIPES)) {
      expect(r.needs.length).toBeLessThanOrEqual(PLATE_MAX);
      for (const n of r.needs) expect(STACK_ORDER).toContain(n);
    }
    let h: Hand = raw(['dough', 'sauce', 'cheese']);
    for (const ing of ['mushroom', 'pepper'] as const) {
      const chopped: StationState = { ...emptyStation('board'), item: { ing, state: 'chopped' } };
      h = interact({ id: 'board', kind: 'board' }, chopped, h).hand;
    }
    expect(h).toMatchObject({ contents: ['dough', 'sauce', 'cheese', 'mushroom', 'pepper'] });
  });

  it('the guide walks a pizza: build, oven, wait, take out, serve', () => {
    const order = RECIPES['margherita']!;
    const stations: StationInfo[] = [oven, plate, trash, crate('dough'), crate('sauce'), crate('cheese')];
    const state = new Map<string, StationState>(stations.map((s) => [s.id, emptyStation(s.kind)]));
    const step = (h: Hand) => nextStep(order, 0, h, stations, (id) => state.get(id));
    expect(step(raw(['dough', 'sauce']))).toMatchObject({ target: 'crate-cheese' });
    expect(step(raw(['dough', 'sauce', 'cheese']))).toMatchObject({ target: 'oven-1', hint: 'hint.oven' });
    state.set('oven-1', bake(raw(['dough', 'sauce', 'cheese']), 1));
    expect(step(null)).toMatchObject({ target: 'oven-1', wait: true });
    state.set('oven-1', bake(raw(['dough', 'sauce', 'cheese']), OVEN.bakeSec + 1));
    expect(step(null)).toMatchObject({ target: 'oven-1', hint: 'hint.pizzaReady' });
    expect(step({ kind: 'plate', contents: ['dough', 'sauce', 'cheese'], from: 'plate-1', bake: 'baked' })).toMatchObject({ target: 'seat-0', hint: 'hint.serve' });
    expect(step({ kind: 'plate', contents: ['dough', 'sauce', 'cheese'], from: 'plate-1', bake: 'burnt' })).toMatchObject({ target: 'trash', hint: 'hint.burntPizza' });
  });

  it('a pizza team order pairs a plain pizza with a chopped one (none on a day without toppings)', () => {
    const pair = pickTeamPair(PIZZA_DAYS[2]!, () => 0);
    expect(pair?.map((r) => r.id)).toEqual(['margherita', 'funghi']);
    expect(pickTeamPair(PIZZA_DAYS[0]!, () => 0)).toBeNull();
  });

  it('the farm feeds the pizza place: dough from wheat, sauce from tomatoes', () => {
    const stock: Pantry = { wheat: 1, tomato: 5 };
    expect(takeFresh(RECIPES['margherita']!, stock)).toEqual({ wheat: 1, tomato: 1 });
    expect(takeFresh(RECIPES['margherita']!, stock)).toEqual({ tomato: 1 });
    expect(stock).toEqual({ wheat: 0, tomato: 3 });
  });

  it('pizza days are their own numbers, unlock on their own, and only serve oven recipes', () => {
    expect(placeOf(3)).toBe('burger');
    expect(placeOf(PIZZA_DAY_BASE + 1)).toBe('pizza');
    expect(dayFor(102)?.title).toBe('Mushroom season');
    expect(dayFor(2)?.day).toBe(2);
    expect(dayFor(150)).toBeUndefined();
    expect(unlockedDay('pizza', { '1': 3, '2': 3, '7': 2 })).toBe(101);
    expect(unlockedDay('pizza', { '101': 1, '102': 2 })).toBe(103);
    expect(unlockedDay('burger', { '101': 3, '102': 3 })).toBe(1);
    expect(unlockedDay('pizza', { '105': 3 })).toBe(106);
    expect(unlockedDay('pizza', { '110': 3 })).toBe(110);
    for (const d of PIZZA_DAYS) {
      expect(d.day).toBeGreaterThan(PIZZA_DAY_BASE);
      expect(d.day).toBeLessThanOrEqual(200);
      for (const id of d.menu) expect(RECIPES[id]?.oven).toBe(true);
      expect(d.goals[0]).toBeLessThan(d.goals[1]);
      expect(d.goals[1]).toBeLessThan(d.goals[2]);
    }
  });
});
