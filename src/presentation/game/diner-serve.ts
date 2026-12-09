import { GameKit, Sfx } from '@root/composition';
import { t as tx } from '@presentation/i18n';
import type { Crop } from '@domain/rules';
import { settleServe } from '@domain/kitchen/serve';
import { TEAM, allServed, dishFor } from '@domain/kitchen/team-order';
import type { Cook } from './cook';
import type { Diner } from './diner';

/**
 * A cook reached a waiting guest with a plate: pay for the dish it is, or refuse.
 *
 * @remarks
 * - **A team order** (two dishes) takes either dish first; the guest hops and keeps waiting, and the
 *   second dish brings the team bonus (`TEAM.bonus`) and sends the guest off happy.
 * - **Pay rules are domain** (`settleServe`, `dishFor`); this applies them to the scene and the HUD.
 */
export const serveGuest = (d: Diner, seat: number, c: Cook): void => {
  const g = d.guests[seat];
  const h = c.hand;
  if (g === null || g === undefined || g.state !== 'waiting') return;
  const at = h?.kind === 'plate' ? dishFor(g.dishes, g.got, h.contents, h.bake) : -1;
  const dish = g.dishes[at];
  if (h?.kind !== 'plate' || dish === undefined) {
    d.nope(c);
    return;
  }
  const r = settleServe(dish, g.patienceLeft, g.vip, d.mods.tip, d.streak, d.fresh);
  d.streak = r.streak;
  d.bestStreak = Math.max(d.bestStreak, r.streak);
  d.coins += r.price + r.tip;
  d.served++;
  d.dishes[dish.id] = (d.dishes[dish.id] ?? 0) + 1;
  const plateStation = d.state.get(h.from);
  if (plateStation !== undefined) plateStation.respawnT = 0.6;
  d.setHand(c, null);
  g.got |= 1 << at;
  const done = allServed(g.dishes, g.got);
  if (done) g.leave(true);
  else g.cheer();
  c.chef.hop();
  Sfx.win();
  GameKit.haptic('success');
  const pos = g.root.position.clone().setY(1.6);
  d.events.coins(r.price + r.tip, pos, `+${r.price + r.tip}${r.tip > 0 ? ` (${tx('float.tip', { n: r.tip })})` : ''}`, 'big');
  if (r.bonus > 0) d.events.coins(r.bonus, pos.clone().setY(2.4), tx('float.streak', { n: r.streak }), 'streak');
  if (done && g.isTeam) {
    d.coins += TEAM.bonus;
    d.events.coins(TEAM.bonus, pos.clone().setY(3.4), tx('float.team', { n: TEAM.bonus }), 'streak');
  }
  d.puffs.burst(pos, 0xffd96b, 14);
  if (r.freshCoins > 0) {
    for (const [crop, k] of Object.entries(r.used) as [Crop, number][]) d.freshUsed[crop] = (d.freshUsed[crop] ?? 0) + k;
    d.freshBonus += r.freshCoins;
    d.events.coins(r.freshCoins, pos.clone().setY(2.9), tx('float.fresh', { n: r.freshCoins }), 'fresh');
  }
};
