import { GRILL, CHOP_SEC, OVEN, bakeState, grillState } from '@domain/rules';
import type { StationKind, StationState } from './station-state';

/** A timed change on a station this frame (the presentation plays its sound and redraws). */
export type TickEvent = 'cooked' | 'burnt' | 'chopped' | 'plate' | null;

/**
 * Advances one station by `dt` seconds (pure): grills cook then burn (sped up by the grill
 * upgrade `grillMod`), the board finishes chopping, a served plate comes back after a moment.
 */
export const tickStation = (kind: StationKind, st: StationState, dt: number, grillMod: number, burnMod = 1): { station: StationState; event: TickEvent } => {
  if (kind === 'grill' && st.item !== null) {
    const grillT = st.grillT + dt * grillMod;
    const next = grillState(grillT);
    if (next === st.item.state) return { station: { ...st, grillT }, event: null };
    return { station: { ...st, grillT, item: { ing: 'patty', state: next } }, event: next === 'cooked' ? 'cooked' : next === 'burnt' ? 'burnt' : null };
  }
  if (kind === 'oven' && st.plate !== null) {
    const grillT = st.grillT + dt * grillMod;
    const next = bakeState(grillT, burnMod);
    if (next === st.bake) return { station: { ...st, grillT }, event: null };
    return { station: { ...st, grillT, ...(next === undefined ? {} : { bake: next }) }, event: next === 'baked' ? 'cooked' : next === 'burnt' ? 'burnt' : null };
  }
  if (kind === 'board' && st.chopT > 0) {
    const chopT = Math.max(0, st.chopT - dt);
    if (chopT > 0 || st.item === null) return { station: { ...st, chopT }, event: null };
    return { station: { ...st, chopT, item: { ing: st.item.ing, state: 'chopped' } }, event: 'chopped' };
  }
  if (kind === 'plate' && st.respawnT > 0) {
    const respawnT = st.respawnT - dt;
    if (respawnT <= 0 && st.plate === null) return { station: { ...st, respawnT, plate: [] }, event: 'plate' };
    return { station: { ...st, respawnT }, event: null };
  }
  return { station: st, event: null };
};

/** Progress rings over busy stations: cooking, done (turning to burn) and chopping. */
export type RingKind = 'cook' | 'done' | 'burn' | 'chop';
export const ringOf = (kind: StationKind, st: StationState, burnMod = 1): { frac: number; kind: RingKind } | null => {
  if (kind === 'oven') {
    if (st.plate === null || st.bake === 'burnt') return null;
    const t = st.grillT;
    if (st.bake === undefined) return { frac: t / OVEN.bakeSec, kind: 'cook' };
    const burnSec = OVEN.burnSec * burnMod;
    return { frac: (t - OVEN.bakeSec) / (burnSec - OVEN.bakeSec), kind: t > burnSec - 3 ? 'burn' : 'done' };
  }
  if (st.item === null) return null;
  if (kind === 'grill') {
    const t = st.grillT;
    if (st.item.state === 'raw') return { frac: t / GRILL.cookSec, kind: 'cook' };
    if (st.item.state === 'cooked') return { frac: (t - GRILL.cookSec) / (GRILL.burnSec - GRILL.cookSec), kind: t > GRILL.burnSec - 3 ? 'burn' : 'done' };
    return null;
  }
  if (kind === 'board' && st.chopT > 0) return { frac: 1 - st.chopT / CHOP_SEC, kind: 'chop' };
  return null;
};
