import type { Hand } from '@domain/diner-snap';
import { CHOP_SEC, GRILL, addToPlate, canAddToPlate, needsChop, needsGrill, type Ing } from '@domain/rules';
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
 */
export const interact = (s: StationInfo, st: StationState, h: Hand): InteractResult => {
  const same = (effect: Effect): InteractResult => ({ hand: h, station: st, effect, redraw: false });
  const done = (hand: Hand, station: StationState, effect: Effect, redraw = true): InteractResult => ({ hand, station, effect, redraw });
  const plateWith = (contents: Ing[], ing: Ing, from: string): Hand => ({ kind: 'plate', contents: addToPlate(contents, ing), from });
  const plateWithout = (contents: Ing[], ing: Ing, from: string): Hand => ({ kind: 'plate', contents: contents.filter((x) => x !== ing), from });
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
      if (st.plate === null) return h?.kind === 'plate' ? done(null, { ...st, plate: h.contents }, 'click') : same('nope');
      if (h === null) return done({ kind: 'plate', contents: st.plate, from: s.id }, { ...st, plate: null }, 'click');
      if (h.kind === 'item' && canAddToPlate(st.plate, h.item)) return done(null, { ...st, plate: addToPlate(st.plate, h.item.ing) }, 'ingredient');
      return same('nope');
    }
    case 'trash':
      if (h === null || (h.kind === 'plate' && h.contents.length === 0)) return same('nope');
      return done(h.kind === 'plate' ? { kind: 'plate', contents: h.contents.slice(0, -1), from: h.from } : null, st, 'trash', false);
  }
};
