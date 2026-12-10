import { t as tx } from '@presentation/i18n';
import { nextStep } from '@domain/kitchen/guide';
import { ringOf, type RingKind } from '@domain/kitchen/tick';
import type { Station } from '@presentation/world/kitchen';
import type { Diner } from './diner';

/** The next useful tap for the first waiting guest's order (the tutorial guide), translated. */
export const guideStep = (d: Diner): { target: string; text: string; wait?: boolean } | null => {
  const g = d.guests.find((x) => x !== null && x.state === 'waiting') ?? null;
  if (g === null) return null;
  const step = nextStep(g.order, g.seat, d.hand, d.kitchen.stations, (id) => d.state.get(id));
  if (step === null) return null;
  const vars = step.vars?.['ing'] !== undefined ? { ing: tx(`ingr.${step.vars['ing']}`) } : undefined;
  return { target: step.target, text: tx(step.hint, vars), ...(step.wait === true ? { wait: true } : {}) };
};

/** Progress shown over busy stations. */
export const stationRings = (d: Diner): { station: Station; frac: number; kind: RingKind }[] => {
  const out: { station: Station; frac: number; kind: RingKind }[] = [];
  for (const s of d.kitchen.stations) {
    const st = d.state.get(s.id);
    const ring = st === undefined ? null : ringOf(s.kind, st, d.mods.burn);
    if (ring !== null) out.push({ station: s, ...ring });
  }
  return out;
};

