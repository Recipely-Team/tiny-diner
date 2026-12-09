import { Sfx } from '@root/composition';
import { VIP_PATIENCE, pickOrder } from '@domain/rules';
import { TEAM, isTeamGuest, pickTeamPair } from '@domain/kitchen/team-order';
import { Guest } from '@presentation/world/guests';
import type { Diner } from './diner';

/** A new guest takes a free seat every `day.every` seconds (±15 %), until 8 s before closing; some are VIPs, and in co-op some are team orders. */
export const spawnGuests = (d: Diner, dt: number): void => {
  d.spawnIn -= dt;
  if (d.spawnIn > 0 || d.timeLeft <= 8) return;
  const open = d.day.seats ?? 3;
  const free = d.guests.map((g, i) => (g === null && i < open ? i : -1)).filter((i) => i >= 0);
  const seat = free[Math.floor(Math.random() * free.length)];
  const spot = seat === undefined ? undefined : d.kitchen.seats[seat]?.spot;
  if (seat !== undefined && spot !== undefined) {
    const pair = isTeamGuest(d.cooks.length) ? pickTeamPair(d.day) : null;
    const vip = pair === null && Math.random() < (d.day.vip ?? 0);
    const patience = d.day.patience * d.mods.patience * (vip ? VIP_PATIENCE : pair !== null ? TEAM.patience : 1);
    const g = new Guest(pair?.[0] ?? pickOrder(d.day), patience, seat, spot, undefined, vip, pair?.[1] ?? null);
    g.id = ++d.guestSerial;
    d.seatGuest(g, seat);
    Sfx.bell();
  }
  d.spawnIn = d.day.every * (0.85 + Math.random() * 0.3);
};
