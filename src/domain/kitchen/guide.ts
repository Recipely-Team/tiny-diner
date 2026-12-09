import type { Hand } from '@domain/diner-snap';
import { isReady, needsChop, needsGrill, type Ing, type Recipe } from '@domain/rules';
import type { StationInfo, StationState } from './station-state';

/** One tutorial step: where to point and which hint (an i18n key and its variables) to show. */
export interface GuideStep {
  readonly target: string;
  readonly hint: string;
  readonly vars?: Readonly<Record<string, string>>;
  readonly wait?: boolean;
}

/**
 * The next useful tap for the first waiting guest's order (the Day 1 tutorial arrow), pure.
 * `ing` variables are ingredient ids; the presentation translates them (`ingr.<id>`).
 */
export const nextStep = (
  order: Recipe,
  seat: number,
  h: Hand,
  stations: readonly StationInfo[],
  stateOf: (id: string) => StationState | undefined,
): GuideStep | null => {
  const plates = stations.filter((s) => s.kind === 'plate');
  const plateOf = (id: string): Ing[] | null => stateOf(id)?.plate ?? null;
  const best = plates.map((p) => ({ id: p.id, c: plateOf(p.id) })).filter((p): p is { id: string; c: Ing[] } => p.c !== null).sort((a, b) => b.c.length - a.c.length)[0];
  const current = h?.kind === 'plate' ? h.contents : (best?.c ?? []);
  const rank = (n: Ing): number => (needsGrill(n) ? 0 : needsChop(n) ? 1 : 2);
  const missing = order.needs.filter((n) => !current.includes(n)).sort((a, b) => rank(a) - rank(b));
  const freeGrill = stations.find((s) => s.kind === 'grill' && stateOf(s.id)?.item === null)?.id ?? null;
  if (order.oven === true) {
    const step = pizzaStep(order, seat, h, missing, stations, stateOf);
    if (step !== undefined) return step;
  }
  if (h?.kind === 'plate') {
    // Something extra on the plate: point at where that one thing goes back (not the bin).
    const extra = h.contents.find((x) => !order.needs.includes(x));
    if (extra !== undefined) {
      const back = needsGrill(extra) ? (freeGrill ?? 'trash') : needsChop(extra) ? (stateOf('board')?.item === null ? 'board' : 'trash') : `crate-${extra}`;
      return { target: back, hint: back === 'trash' ? 'hint.wrong' : 'hint.takeOff', vars: { ing: extra } };
    }
    if (missing.length === 0) return { target: `seat-${seat}`, hint: 'hint.serve' };
  }
  if (h?.kind === 'item') {
    const it = h.item;
    if (it.state === 'burnt') return { target: 'trash', hint: 'hint.burnt' };
    if (needsGrill(it.ing) && it.state === 'raw') return { target: freeGrill ?? 'grill-1', hint: 'hint.grill' };
    if (needsChop(it.ing) && it.state === 'raw') return { target: 'board', hint: 'hint.chop' };
    if (isReady(it)) return { target: best?.id ?? 'plate-1', hint: 'hint.plate' };
  }
  const cooking = stations.find((s) => s.kind === 'grill' && stateOf(s.id)?.item !== null);
  for (const n of missing) {
    if (needsGrill(n)) {
      const done = stations.find((s) => s.kind === 'grill' && stateOf(s.id)?.item?.state === 'cooked');
      if (done !== undefined) return { target: done.id, hint: h?.kind === 'plate' ? 'hint.addPatty' : 'hint.pattyReady' };
      if (h?.kind === 'plate') return { target: h.from, hint: 'hint.putDown' };
      if (cooking === undefined) return { target: 'crate-patty', hint: 'hint.fetch' };
      continue;
    }
    if (needsChop(n)) {
      const b = stateOf('board')?.item;
      if (b?.ing === n && b.state === 'chopped') return { target: 'board', hint: h?.kind === 'plate' ? 'hint.addVeg' : 'hint.takeVeg' };
      if (h?.kind === 'plate') return { target: h.from, hint: 'hint.putDownChop', vars: { ing: n } };
      if (b === null || b === undefined) return { target: `crate-${n}`, hint: 'hint.grabChop', vars: { ing: n } };
      continue;
    }
    if (h === null || h?.kind === 'plate') return { target: `crate-${n}`, hint: h?.kind === 'plate' ? 'hint.addCrate' : 'hint.grab', vars: { ing: n } };
  }
  if (missing.length === 0 && h === null && best !== undefined) return { target: best.id, hint: 'hint.pickUp' };
  if (cooking !== undefined) return { target: cooking.id, hint: 'hint.wait', wait: true };
  return null;
};

/**
 * The oven half of a pizza order (building it raw is the shared crate / board logic above):
 * a baked pizza in hand goes to the guest (a burnt or wrong one to the bin), a finished raw pizza
 * goes into a free oven, and a pizza in the oven is waited for and taken out.
 *
 * @remarks Returns undefined when the next step is building the pizza.
 */
const pizzaStep = (
  order: Recipe,
  seat: number,
  h: Hand,
  missing: readonly Ing[],
  stations: readonly StationInfo[],
  stateOf: (id: string) => StationState | undefined,
): GuideStep | undefined => {
  const ovens = stations.filter((s) => s.kind === 'oven');
  const inOven = (s: StationInfo): boolean => (stateOf(s.id)?.plate ?? null) !== null;
  const ready = ovens.find((s) => inOven(s) && stateOf(s.id)?.bake !== undefined);
  const baking = ovens.find((s) => inOven(s) && stateOf(s.id)?.bake === undefined);
  const free = ovens.find((s) => !inOven(s));
  if (h?.kind === 'plate' && h.bake !== undefined) {
    const right = h.bake === 'baked' && h.contents.length === order.needs.length && missing.length === 0;
    return right ? { target: `seat-${seat}`, hint: 'hint.serve' } : { target: 'trash', hint: h.bake === 'burnt' ? 'hint.burntPizza' : 'hint.wrong' };
  }
  if (h === null && ready !== undefined) return { target: ready.id, hint: 'hint.pizzaReady' };
  const extra = h?.kind === 'plate' && h.contents.some((x) => !order.needs.includes(x));
  if (h?.kind === 'plate' && missing.length === 0 && !extra) {
    return free !== undefined ? { target: free.id, hint: 'hint.oven' } : { target: baking?.id ?? h.from, hint: 'hint.waitPizza', wait: true };
  }
  if (h === null && baking !== undefined) return { target: baking.id, hint: 'hint.waitPizza', wait: true };
  return undefined;
};
