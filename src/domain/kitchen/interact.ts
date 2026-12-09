import type { Hand } from '@domain/diner-snap';
import { CHOP_SEC, GRILL, addToPlate, canAddToPlate, canBake, needsChop, needsGrill, type Bake, type Ing } from '@domain/rules';
import type { StationInfo, StationState } from './station-state';

/** What the presentation does after a tap (sound, chef animation, a puff, a redraw). */
export type Effect = 'click' | 'ingredient' | 'sizzle' | 'chop' | 'trash' | 'nope';

export interface InteractResult {
  readonly hand: Hand;
  readonly station: StationState;
  readonly effect: Effect;
  /** The station's contents changed (redraw it). */
  readonly redraw: boolean;
}

/**
 * A cook arrives at a station holding `hand`: what happens (pure — the Diner applies it).
 *
 * - **Crates** hand out raw items; a plate in hand collects the crate's ingredient.
 * - **Grill** takes a raw patty and gives back what it became; a plate collects it.
 * - **Board** chops lettuce/tomato (CHOP_SEC), then gives it back or onto a plate.
 * - **Plates** are picked up and put down; items in hand go onto a plate on the counter.
 * - **Taking one thing back off a plate** (players used to bin the whole plate for one mistake):
 *   a plate already holding an ingredient gives it back where it came from — a crate takes back
 *   its bun/cheese, an empty grill takes back a cooked patty (it keeps cooking toward burnt), the
 *   empty board takes back chopped veg.
 * - **Trash** takes the top ingredient off a plate (one tap, one item); an item in hand is thrown away.
 * - **Oven (pizza place):** takes a raw pizza on its plate (anything with dough) and bakes it whole;
 *   tapped with empty hands once it is baked (or burnt), it gives the plate back. A baked pizza takes
 *   no more toppings and gives none back; the bin throws a baked or burnt pizza away whole, plate kept.
 */
export const interact = (s: StationInfo, st: StationState, h: Hand): InteractResult => {
  const same = (effect: Effect): InteractResult => ({ hand: h, station: st, effect, redraw: false });
  const done = (hand: Hand, station: StationState, effect: Effect, redraw = true): InteractResult => ({ hand, station, effect, redraw });
  const plateWith = (contents: Ing[], ing: Ing, from: string): Hand => ({ kind: 'plate', contents: addToPlate(contents, ing), from });
  const plateWithout = (contents: Ing[], ing: Ing, from: string): Hand => ({ kind: 'plate', contents: contents.filter((x) => x !== ing), from });
  const held = (contents: Ing[], from: string, bake: Bake | undefined): Hand => (bake === undefined ? { kind: 'plate', contents, from } : { kind: 'plate', contents, from, bake });
  if (h?.kind === 'plate' && h.bake !== undefined && (s.kind === 'crate' || s.kind === 'grill' || s.kind === 'board')) return same('nope');
  switch (s.kind) {
    case 'crate': {
      const ing = s.ing as Ing;
      if (h === null) return done({ kind: 'item', item: { ing, state: 'raw' } }, st, 'click', false);
      if (h.kind === 'item' && h.item.ing === ing && h.item.state === 'raw') return done(null, st, 'click', false);
      if (h.kind === 'plate' && canAddToPlate(h.contents, { ing, state: 'raw' })) return done(plateWith(h.contents, ing, h.from), st, 'ingredient', false);
      if (h.kind === 'plate' && h.contents.includes(ing) && !needsGrill(ing) && !needsChop(ing)) return done(plateWithout(h.contents, ing, h.from), st, 'click', false);
      return same('nope');
    }
    case 'grill': {
      if (st.item === null && h?.kind === 'item' && needsGrill(h.item.ing) && h.item.state === 'raw') return done(null, { ...st, item: { ing: 'patty', state: 'raw' }, grillT: 0 }, 'sizzle');
      if (st.item !== null && st.item.state !== 'raw' && h === null) return done({ kind: 'item', item: st.item }, { ...st, item: null }, 'click');
      if (st.item !== null && h?.kind === 'plate' && canAddToPlate(h.contents, st.item)) return done(plateWith(h.contents, st.item.ing, h.from), { ...st, item: null }, 'ingredient');
      if (st.item === null && h?.kind === 'plate' && h.contents.includes('patty')) return done(plateWithout(h.contents, 'patty', h.from), { ...st, item: { ing: 'patty', state: 'cooked' }, grillT: GRILL.cookSec }, 'click');
      return same('nope');
    }
    case 'board': {
      if (st.item === null && h?.kind === 'item' && needsChop(h.item.ing) && h.item.state === 'raw') return done(null, { ...st, item: h.item, chopT: CHOP_SEC }, 'chop');
      if (st.item !== null && st.chopT === 0 && h === null) return done({ kind: 'item', item: st.item }, { ...st, item: null }, 'click');
      if (st.item !== null && st.chopT === 0 && h?.kind === 'plate' && canAddToPlate(h.contents, st.item)) return done(plateWith(h.contents, st.item.ing, h.from), { ...st, item: null }, 'ingredient');
      const veg = h?.kind === 'plate' ? [...h.contents].reverse().find((x) => needsChop(x)) : undefined;
      if (st.item === null && h?.kind === 'plate' && veg !== undefined) return done(plateWithout(h.contents, veg, h.from), { ...st, item: { ing: veg, state: 'chopped' }, chopT: 0 }, 'click');
      return same('nope');
    }
    case 'plate': {
      if (st.plate === null) return h?.kind === 'plate' ? done(null, withBake({ ...st, plate: h.contents }, h.bake), 'click') : same('nope');
      if (h === null) return done(held(st.plate, s.id, st.bake), withBake({ ...st, plate: null }, undefined), 'click');
      if (h.kind === 'item' && st.bake === undefined && canAddToPlate(st.plate, h.item)) return done(null, { ...st, plate: addToPlate(st.plate, h.item.ing) }, 'ingredient');
      return same('nope');
    }
    case 'oven': {
      if (st.plate === null && h?.kind === 'plate' && canBake(h.contents, h.bake)) return done(null, { ...st, plate: h.contents, from: h.from, grillT: 0 }, 'sizzle');
      if (st.plate !== null && st.bake !== undefined && h === null) return done(held(st.plate, st.from ?? s.id, st.bake), emptyOven(st), 'click');
      return same('nope');
    }
    case 'trash':
      if (h === null || (h.kind === 'plate' && h.contents.length === 0)) return same('nope');
      if (h.kind === 'plate' && h.bake !== undefined) return done({ kind: 'plate', contents: [], from: h.from }, st, 'trash', false);
      return done(h.kind === 'plate' ? { kind: 'plate', contents: h.contents.slice(0, -1), from: h.from } : null, st, 'trash', false);
  }
};

/** A station with `bake` set, or without the key when there is none (snapshots compare as JSON). */
const withBake = (st: StationState, bake: Bake | undefined): StationState => {
  const next = { ...st };
  delete next.bake;
  return bake === undefined ? next : { ...next, bake };
};

/** An oven after its pizza came out. */
const emptyOven = (st: StationState): StationState => {
  const next = { ...st, plate: null, grillT: 0 };
  delete next.bake;
  delete next.from;
  return next;
};
