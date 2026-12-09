import { describe, expect, it } from 'vitest';
import { interact } from '@domain/kitchen/interact';
import { ringOf, tickStation } from '@domain/kitchen/tick';
import { settleServe } from '@domain/kitchen/serve';
import { nextStep } from '@domain/kitchen/guide';
import { emptyStation, type StationInfo, type StationState } from '@domain/kitchen/station-state';
import { CHOP_SEC, GRILL, RECIPES } from '@domain/rules';

const grill: StationInfo = { id: 'grill-1', kind: 'grill' };
const board: StationInfo = { id: 'board', kind: 'board' };
const plate: StationInfo = { id: 'plate-1', kind: 'plate' };
const crate = (ing: 'bun' | 'patty' | 'lettuce'): StationInfo => ({ id: `crate-${ing}`, kind: 'crate', ing });

describe('kitchen rules (pure domain)', () => {
  it('a patty goes from crate to grill, cooks, then burns', () => {
    const got = interact(crate('patty'), emptyStation('crate'), null);
    expect(got.hand).toEqual({ kind: 'item', item: { ing: 'patty', state: 'raw' } });
    const on = interact(grill, emptyStation('grill'), got.hand);
    expect(on).toMatchObject({ hand: null, effect: 'sizzle' });
    let st: StationState = on.station;
    const cooked = tickStation('grill', st, GRILL.cookSec + 0.01, 1);
    expect(cooked.event).toBe('cooked');
    st = cooked.station;
    expect(ringOf('grill', st)?.kind).toBe('done');
    expect(tickStation('grill', st, GRILL.burnSec, 1).event).toBe('burnt');
  });

  it('chops lettuce on the board, and a plate collects from crates and the board', () => {
    const chop = interact(board, emptyStation('board'), { kind: 'item', item: { ing: 'lettuce', state: 'raw' } });
    expect(chop.effect).toBe('chop');
    const done = tickStation('board', chop.station, CHOP_SEC, 1);
    expect(done.event).toBe('chopped');
    const pick = interact(plate, emptyStation('plate'), null);
    expect(pick.hand).toEqual({ kind: 'plate', contents: [], from: 'plate-1' });
    const withBun = interact(crate('bun'), emptyStation('crate'), pick.hand);
    const withVeg = interact(board, done.station, withBun.hand);
    expect(withVeg.hand).toMatchObject({ kind: 'plate', contents: ['bun', 'lettuce'] });
  });

  it('refuses what does not fit (nope) and changes nothing', () => {
    const r = interact(grill, emptyStation('grill'), { kind: 'item', item: { ing: 'bun', state: 'raw' } });
    expect(r.effect).toBe('nope');
    expect(r.station).toEqual(emptyStation('grill'));
  });

  it('pays price, streak bonus and tip, and takes fresh produce from the pantry', () => {
    const fresh = { wheat: 1 };
    const r = settleServe(RECIPES['burger']!, 1, false, 1, 2, fresh);
    expect(r.streak).toBe(3);
    expect(r.used).toEqual({ wheat: 1 });
    expect(r.freshCoins).toBe(4);
    expect(fresh).toEqual({ wheat: 0 });
  });

  it('the tutorial asks for a translatable hint, never English text', () => {
    const stations: StationInfo[] = [grill, plate, crate('bun'), crate('patty')];
    const state = new Map(stations.map((s) => [s.id, emptyStation(s.kind)]));
    const step = nextStep(RECIPES['burger']!, 0, { kind: 'plate', contents: ['patty'], from: 'plate-1' }, stations, (id) => state.get(id));
    expect(step).toEqual({ target: 'crate-bun', hint: 'hint.addCrate', vars: { ing: 'bun' } });
  });
});

describe('taking one thing back off a plate (no more binning the whole plate)', () => {
  const held = (contents: ('bun' | 'patty' | 'cheese' | 'lettuce' | 'tomato')[]) => ({ kind: 'plate' as const, contents, from: 'plate-1' });

  it('the bin takes off only the top ingredient, one tap at a time', () => {
    const r = interact({ id: 'trash', kind: 'trash' }, emptyStation('trash'), held(['bun', 'patty', 'cheese']));
    expect(r.hand).toEqual(held(['bun', 'patty']));
    expect(interact({ id: 'trash', kind: 'trash' }, emptyStation('trash'), held([])).effect).toBe('nope');
  });

  it('a crate takes back its own raw ingredient', () => {
    const r = interact(crate('bun'), emptyStation('crate'), held(['bun', 'patty']));
    expect(r.hand).toEqual(held(['patty']));
  });

  it('an empty grill takes back the cooked patty, which keeps cooking toward burnt', () => {
    const r = interact(grill, emptyStation('grill'), held(['bun', 'patty']));
    expect(r.hand).toEqual(held(['bun']));
    expect(r.station.item).toEqual({ ing: 'patty', state: 'cooked' });
    expect(tickStation('grill', r.station, GRILL.burnSec - GRILL.cookSec, 1).event).toBe('burnt');
  });

  it('the empty board takes back chopped veg, still chopped', () => {
    const r = interact(board, emptyStation('board'), held(['bun', 'lettuce', 'tomato']));
    expect(r.hand).toEqual(held(['bun', 'lettuce']));
    expect(r.station).toMatchObject({ item: { ing: 'tomato', state: 'chopped' }, chopT: 0 });
  });

  it('adding still works as before', () => {
    expect(interact(crate('bun'), emptyStation('crate'), held(['patty'])).hand).toEqual(held(['bun', 'patty']));
  });
});

describe('the tutorial for a wrong plate', () => {
  it('points at where the extra ingredient goes back, not the bin', () => {
    const stations: StationInfo[] = [grill, board, plate, crate('bun'), crate('patty'), { id: 'crate-cheese', kind: 'crate', ing: 'cheese' }];
    const state = new Map(stations.map((s) => [s.id, emptyStation(s.kind)]));
    const step = nextStep(RECIPES['burger']!, 0, { kind: 'plate', contents: ['bun', 'patty', 'cheese'], from: 'plate-1' }, stations, (id) => state.get(id));
    expect(step).toEqual({ target: 'crate-cheese', hint: 'hint.takeOff', vars: { ing: 'cheese' } });
  });
});
