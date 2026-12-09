import * as THREE from 'three';
import type { DinerSnap } from '@domain/diner-snap';
import { RECIPES, type Bake, type Ing, type Item } from '@domain/rules';
import { Guest } from '@presentation/world/guests';
import type { Diner } from './diner';
import { drawStation } from './diner-stations';

/**
 * Co-op sync for a day (docs/research/multiplayer.md): the host's `snapOf` (small — positions,
 * hands, stations, guests, score; ~5 times a second) and a guest player's `applySnap`, which
 * mirrors it while local animation fills the gaps.
 */
export const snapOf = (d: Diner): DinerSnap => {
  const stations: Record<string, { item: Item | null; plate: Ing[] | null; chopT: number; bake?: Bake; grillT?: number }> = {};
  for (const [id, st] of d.state) {
    // Pizza: a plate's or oven's bake, and an oven's clock (the guest's ring); burger snapshots are unchanged.
    const bake = st.bake === undefined ? {} : { bake: st.bake };
    const clock = id.startsWith('oven-') && st.plate !== null ? { grillT: Math.round(st.grillT * 10) / 10 } : {};
    stations[id] = { item: st.item, plate: st.plate, chopT: Math.round(st.chopT * 10) / 10, ...bake, ...clock };
  }
  const r2 = (n: number): number => Math.round(n * 100) / 100;
  return {
    v: 1,
    timeLeft: Math.round(d.timeLeft * 10) / 10,
    coins: d.coins,
    served: d.served,
    streak: d.streak,
    over: d.isOver,
    cooks: d.cooks.map((c) => ({
      x: r2(c.chef.root.position.x),
      z: r2(c.chef.root.position.z),
      hand: c.hand,
      todo: c.queue.map((j) => (j.station !== undefined ? { station: j.station } : { seat: j.seat ?? 0 })),
    })),
    guests: d.guests.map((g) =>
      g === null || g.state === 'gone'
        ? null
        : { id: g.id, order: (g.dishes[0] ?? g.order).id, color: g.colorIndex, waited: Math.round(g.waited * 10) / 10, patience: g.patience, leaving: g.state === 'leaving', happy: g.happy, vip: g.vip, ...(g.isTeam ? { pair: g.dishes[1]?.id, got: g.got } : {}) },
    ),
    stations,
  };
};

export const applySnap = (d: Diner, s: DinerSnap): void => {
  d.timeLeft = s.timeLeft;
  d.coins = s.coins;
  d.served = s.served;
  d.streak = s.streak;
  while (d.cooks.length < s.cooks.length) d.addCook();
  for (const [i, sc] of s.cooks.entries()) {
    const c = d.cooks[i];
    if (c === undefined) continue;
    // Shown as the numbered markers on the guest player's screen; the host does the work.
    c.queue = sc.todo.map((j) => ({ key: j.station !== undefined ? `s:${j.station}` : `g:${j.seat ?? -1}`, ...j }));
    const to = new THREE.Vector3(sc.x, 0, sc.z);
    if (to.distanceTo(c.chef.root.position) > 0.04) c.chef.walkTo(to, () => undefined);
    if (JSON.stringify(sc.hand) !== JSON.stringify(c.hand)) d.setHand(c, sc.hand);
  }
  for (const st of d.kitchen.stations) {
    const ss = s.stations[st.id];
    const mine = d.state.get(st.id);
    if (ss === undefined || mine === undefined) continue;
    const changed = JSON.stringify(ss.item) !== JSON.stringify(mine.item) || JSON.stringify(ss.plate) !== JSON.stringify(mine.plate) || ss.bake !== mine.bake;
    const rest = { ...mine };
    delete rest.bake;
    d.state.set(st.id, { ...rest, item: ss.item, plate: ss.plate, chopT: ss.chopT, ...(ss.bake === undefined ? {} : { bake: ss.bake }), ...(ss.grillT === undefined ? {} : { grillT: ss.grillT }) });
    if (changed) drawStation(d, st);
  }
  for (let i = 0; i < d.guests.length; i++) {
    const sg = s.guests[i] ?? null;
    let g = d.guests[i] ?? null;
    if (sg === null) {
      if (g !== null && g.state !== 'leaving' && g.state !== 'gone') g.leave(g.happy);
      continue;
    }
    if (g === null || g.id !== sg.id) {
      if (g !== null) d.dropGuest(i);
      const spot = d.kitchen.seats[i]?.spot;
      const order = RECIPES[sg.order];
      if (spot === undefined || order === undefined) continue;
      g = new Guest(order, sg.patience, i, spot, sg.color, sg.vip, sg.pair === undefined ? null : (RECIPES[sg.pair] ?? null));
      g.id = sg.id;
      d.seatGuest(g, i);
    }
    g.waited = sg.waited;
    if (sg.got !== undefined && sg.got !== g.got) {
      g.got = sg.got;
      if (!sg.leaving) g.cheer();
    }
    if (sg.leaving && g.state !== 'leaving' && g.state !== 'gone') g.leave(sg.happy);
  }
  if (s.over && !d.isOver) {
    d.isOver = true;
    d.events.end();
  }
};
