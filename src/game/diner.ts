import * as THREE from 'three';
import { CHOP_SEC, GRILL, addToPlate, canAddToPlate, grillState, isReady, matches, needsChop, needsGrill, payFor, pickOrder, streakBonus, type DayConfig, type Ing, type Item, type Mods } from './rules';
import type { Kitchen, Station } from '../world/kitchen';
import { Chef } from '../world/chef';
import { Guest } from '../world/guests';
import { clear, itemModel, plateModel } from '../world/food';
import { Sfx } from '../systems/sfx';
import { GameKit } from '../systems/game-kit';
import { Puffs } from '../world/puffs';

type Hand = { kind: 'item'; item: Item } | { kind: 'plate'; contents: Ing[]; from: string } | null;

interface StationState {
  item: Item | null;
  /** Plates only: null while the chef carries this plate away. */
  plate: Ing[] | null;
  grillT: number;
  chopT: number;
  respawnT: number;
}

export interface DinerEvents {
  coins(n: number, at: THREE.Vector3, text: string, cls?: string): void;
  end(): void;
}

/**
 * One day at the diner: the chef, the stations' contents, the guests and the clock.
 *
 * - **Input:** a tap names a station or a guest; the chef walks there and acts on arrival
 *   (`interact`). A newer tap replaces the pending one.
 * - **Carrying:** one thing at a time — an item or a plate. Plates can collect buns and cheese
 *   straight from their crates and cooked/chopped food from the grill and board.
 * - **Guide:** `nextStep` works out what to do for the first waiting guest (Day 1 tutorial arrow).
 */
export class Diner {
  readonly chef = new Chef();
  readonly guests: (Guest | null)[] = [null, null, null];
  readonly state = new Map<string, StationState>();
  hand: Hand = null;
  coins = 0;
  served = 0;
  lost = 0;
  streak = 0;
  bestStreak = 0;
  timeLeft: number;
  isOver = false;
  private spawnIn = 0.8;
  private readonly scene: THREE.Scene;
  private readonly puffs: Puffs;

  constructor(
    scene: THREE.Scene,
    readonly kitchen: Kitchen,
    readonly day: DayConfig,
    private readonly events: DinerEvents,
    private readonly mods: Mods = { speed: 1, grill: 1, patience: 1, tip: 1 },
  ) {
    this.chef.speed *= mods.speed;
    this.scene = scene;
    this.timeLeft = day.seconds;
    this.chef.root.position.set(0, 0, -1.6);
    scene.add(this.chef.root);
    this.puffs = new Puffs(scene);
    for (const s of kitchen.stations) {
      this.state.set(s.id, { item: null, plate: s.kind === 'plate' ? [] : null, grillT: 0, chopT: 0, respawnT: 0 });
      if (s.kind === 'plate') this.drawStation(s);
      else clear(s.slot);
    }
  }

  dispose(): void {
    this.scene.remove(this.chef.root);
    for (const g of this.guests) if (g !== null) this.scene.remove(g.root);
    this.puffs.dispose();
  }

  station(id: string): Station | undefined {
    return this.kitchen.stations.find((s) => s.id === id);
  }

  /** A tap on a station or on a guest seat. */
  tap(target: { station?: string; seat?: number }): void {
    if (this.isOver) return;
    Sfx.unlock();
    if (target.station !== undefined) {
      const s = this.station(target.station);
      if (s === undefined) return;
      this.chef.walkTo(s.approach, () => {
        this.chef.face(s.top);
        this.interact(s);
      });
    } else if (target.seat !== undefined) {
      const seat = this.kitchen.seats[target.seat];
      const g = this.guests[target.seat];
      if (seat === undefined || g === null || g === undefined) return;
      this.chef.walkTo(seat.approach, () => {
        this.chef.face(seat.spot);
        this.serve(target.seat as number);
      });
    }
  }

  private holdItem(item: Item | null): void {
    this.hand = item === null ? null : { kind: 'item', item };
    this.chef.hold(item === null ? null : itemModel(item));
  }

  private holdPlate(contents: Ing[], from: string): void {
    this.hand = { kind: 'plate', contents, from };
    const m = plateModel(contents);
    m.scale.setScalar(0.85);
    this.chef.hold(m);
  }

  private nope(): void {
    this.chef.shake();
    Sfx.land();
  }

  private interact(s: Station): void {
    const st = this.state.get(s.id);
    if (st === undefined) return;
    const h = this.hand;
    switch (s.kind) {
      case 'crate': {
        const ing = s.ing as Ing;
        if (h === null) {
          this.holdItem({ ing, state: 'raw' });
          Sfx.click();
        } else if (h.kind === 'item' && h.item.ing === ing && h.item.state === 'raw') {
          this.holdItem(null);
          Sfx.click();
        } else if (h.kind === 'plate' && canAddToPlate(h.contents, { ing, state: 'raw' })) {
          this.holdPlate(addToPlate(h.contents, ing), h.from);
          Sfx.ingredient();
        } else this.nope();
        return;
      }
      case 'grill': {
        if (st.item === null && h?.kind === 'item' && needsGrill(h.item.ing) && h.item.state === 'raw') {
          st.item = { ing: 'patty', state: 'raw' };
          st.grillT = 0;
          this.holdItem(null);
          Sfx.sizzle();
        } else if (st.item !== null && st.item.state !== 'raw' && h === null) {
          this.holdItem(st.item);
          st.item = null;
          Sfx.click();
        } else if (st.item !== null && h?.kind === 'plate' && canAddToPlate(h.contents, st.item)) {
          this.holdPlate(addToPlate(h.contents, st.item.ing), h.from);
          st.item = null;
          Sfx.ingredient();
        } else this.nope();
        this.drawStation(s);
        return;
      }
      case 'board': {
        if (st.item === null && h?.kind === 'item' && needsChop(h.item.ing) && h.item.state === 'raw') {
          st.item = h.item;
          st.chopT = CHOP_SEC;
          this.holdItem(null);
          this.chef.work(CHOP_SEC);
          Sfx.chop();
        } else if (st.item !== null && st.chopT === 0 && h === null) {
          this.holdItem(st.item);
          st.item = null;
          Sfx.click();
        } else if (st.item !== null && st.chopT === 0 && h?.kind === 'plate' && canAddToPlate(h.contents, st.item)) {
          this.holdPlate(addToPlate(h.contents, st.item.ing), h.from);
          st.item = null;
          Sfx.ingredient();
        } else this.nope();
        this.drawStation(s);
        return;
      }
      case 'plate': {
        if (st.plate === null) {
          if (h?.kind === 'plate') {
            st.plate = h.contents;
            this.holdItem(null);
            Sfx.click();
          } else this.nope();
        } else if (h === null) {
          this.holdPlate(st.plate, s.id);
          st.plate = null;
          Sfx.click();
        } else if (h.kind === 'item' && canAddToPlate(st.plate, h.item)) {
          st.plate = addToPlate(st.plate, h.item.ing);
          this.holdItem(null);
          Sfx.ingredient();
        } else this.nope();
        this.drawStation(s);
        return;
      }
      case 'trash': {
        if (h === null) return this.nope();
        if (h.kind === 'plate') this.holdPlate([], h.from);
        else this.holdItem(null);
        Sfx.land();
        this.puffs.burst(s.top, 0xd9d2c5, 6);
        return;
      }
    }
  }

  private serve(seat: number): void {
    const g = this.guests[seat];
    const h = this.hand;
    if (g === null || g === undefined || g.state !== 'waiting') return;
    if (h?.kind !== 'plate' || !matches(h.contents, g.order)) {
      this.nope();
      return;
    }
    const base = payFor(g.order, g.patienceLeft);
    const tip = Math.round(base.tip * this.mods.tip);
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const bonus = streakBonus(this.streak);
    const pay = { price: base.price + bonus, tip };
    this.coins += pay.price + pay.tip;
    this.served++;
    const plateStation = this.state.get(h.from);
    if (plateStation !== undefined) plateStation.respawnT = 0.6;
    this.holdItem(null);
    g.leave(true);
    this.chef.hop();
    Sfx.win();
    GameKit.haptic('success');
    const at = g.root.position.clone().setY(1.6);
    this.events.coins(pay.price + pay.tip, at, `+${pay.price + pay.tip}${pay.tip > 0 ? ` (tip ${pay.tip})` : ''}`, 'big');
    if (bonus > 0) this.events.coins(bonus, at.clone().setY(2.4), `Streak ×${this.streak}!`, 'streak');
    this.puffs.burst(at, 0xffd96b, 14);
  }

  /** Redraws what sits on a station. */
  drawStation(s: Station): void {
    const st = this.state.get(s.id);
    if (st === undefined) return;
    clear(s.slot);
    if (s.kind === 'plate') {
      if (st.plate !== null) s.slot.add(plateModel(st.plate));
    } else if (st.item !== null) {
      const m = itemModel(st.item);
      if (s.kind === 'board' && st.chopT > 0) m.scale.setScalar(0.9);
      s.slot.add(m);
    }
  }

  update(dt: number, t: number): void {
    this.chef.update(dt, t);
    this.puffs.update(dt);
    if (this.isOver) {
      for (const [i, g] of this.guests.entries()) if (g !== null && !g.update(dt)) this.dropGuest(i);
      return;
    }
    this.timeLeft -= dt;
    for (const s of this.kitchen.stations) {
      const st = this.state.get(s.id);
      if (st === undefined) continue;
      if (s.kind === 'grill') {
        if (st.item !== null) {
          st.grillT += dt * this.mods.grill;
          const next = grillState(st.grillT);
          if (next !== st.item.state) {
            st.item = { ing: 'patty', state: next };
            this.drawStation(s);
            if (next === 'cooked') Sfx.ding();
            if (next === 'burnt') Sfx.burn();
          }
          if (Math.random() < dt * (next === 'burnt' ? 6 : 4)) this.puffs.puff(s.top.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.15, (Math.random() - 0.5) * 0.3)), next === 'burnt' ? 0x5a5250 : 0xffffff);
        }
        const heat = st.item === null ? 0 : st.item.state === 'burnt' ? 0.15 : 0.55 + Math.sin(t * 6) * 0.1;
        if (s.glow !== undefined) (s.glow.material as THREE.MeshBasicMaterial).opacity = heat;
      } else if (s.kind === 'board' && st.chopT > 0) {
        st.chopT = Math.max(0, st.chopT - dt);
        if (Math.random() < dt * 10) this.puffs.puff(s.top.clone().add(new THREE.Vector3(0, 0.1, 0)), 0xb8ea8e, 0.06);
        if (st.chopT === 0 && st.item !== null) {
          st.item = { ing: st.item.ing, state: 'chopped' };
          this.drawStation(s);
          Sfx.ding();
        }
      } else if (s.kind === 'plate' && st.respawnT > 0) {
        st.respawnT -= dt;
        if (st.respawnT <= 0 && st.plate === null) {
          st.plate = [];
          this.drawStation(s);
        }
      }
    }
    // Guests.
    this.spawnIn -= dt;
    if (this.spawnIn <= 0 && this.timeLeft > 8) {
      const free = this.guests.map((g, i) => (g === null ? i : -1)).filter((i) => i >= 0);
      if (free.length > 0) {
        const seat = free[Math.floor(Math.random() * free.length)] as number;
        const spot = this.kitchen.seats[seat]?.spot;
        if (spot !== undefined) {
          const g = new Guest(pickOrder(this.day), this.day.patience * this.mods.patience, seat, spot);
          this.guests[seat] = g;
          this.scene.add(g.root);
          Sfx.bell();
        }
      }
      this.spawnIn = this.day.every * (0.85 + Math.random() * 0.3);
    }
    for (const [i, g] of this.guests.entries()) {
      if (g === null) continue;
      if (g.state === 'waiting' && g.patienceLeft <= 0) {
        g.leave(false);
        this.lost++;
        this.streak = 0;
        Sfx.hurt();
        GameKit.haptic('fail');
        this.events.coins(0, g.root.position.clone().setY(1.5), 'Too slow…', 'bad');
      }
      if (!g.update(dt)) this.dropGuest(i);
    }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.isOver = true;
      for (const g of this.guests) if (g !== null && g.state !== 'leaving') g.leave(false);
      const front = new THREE.Vector3(-1.2, 0, 2.3);
      this.chef.walkTo(front, () => {
        this.chef.face(front.clone().add(new THREE.Vector3(0.5, 0, 0.85)));
        if (this.served > 0) this.chef.hop();
        else this.chef.shake();
      });
      this.events.end();
    }
  }

  private dropGuest(i: number): void {
    const g = this.guests[i];
    if (g === null || g === undefined) return;
    this.scene.remove(g.root);
    this.guests[i] = null;
  }

  /** The next useful tap for the first waiting guest's order (the tutorial guide). */
  nextStep(): { target: string; text: string; wait?: boolean } | null {
    const g = this.guests.find((x) => x !== null && x.state === 'waiting') ?? null;
    if (g === null) return null;
    const needs = g.order.needs;
    const h = this.hand;
    const plates = this.kitchen.stations.filter((s) => s.kind === 'plate');
    const plateOf = (id: string): Ing[] | null => this.state.get(id)?.plate ?? null;
    const best = plates.map((p) => ({ id: p.id, c: plateOf(p.id) })).filter((p) => p.c !== null).sort((a, b) => (b.c as Ing[]).length - (a.c as Ing[]).length)[0];
    const current = h?.kind === 'plate' ? h.contents : (best?.c ?? []);
    const rank = (n: Ing): number => (needsGrill(n) ? 0 : needsChop(n) ? 1 : 2);
    const missing = needs.filter((n) => !current.includes(n)).sort((a, b) => rank(a) - rank(b));
    const seatName = `seat-${g.seat}`;
    if (h?.kind === 'plate') {
      if (missing.length === 0) return matches(h.contents, g.order) ? { target: seatName, text: 'Serve it! Tap the guest.' } : { target: 'trash', text: 'That plate is not the order — tap the bin to clear it.' };
    }
    if (h?.kind === 'item') {
      const it = h.item;
      if (it.state === 'burnt') return { target: 'trash', text: 'Burnt! Throw it in the bin.' };
      if (needsGrill(it.ing) && it.state === 'raw') return { target: this.freeGrill() ?? 'grill-1', text: 'Put the patty on the grill.' };
      if (needsChop(it.ing) && it.state === 'raw') return { target: 'board', text: 'Chop it on the board.' };
      if (isReady(it)) return { target: best?.id ?? 'plate-1', text: 'Put it on a plate.' };
    }
    const cooking = this.kitchen.stations.find((s) => s.kind === 'grill' && this.state.get(s.id)?.item !== null);
    for (const n of missing) {
      if (needsGrill(n)) {
        const done = this.kitchen.stations.find((s) => s.kind === 'grill' && this.state.get(s.id)?.item?.state === 'cooked');
        if (done !== undefined) return { target: done.id, text: h?.kind === 'plate' ? 'Add the cooked patty to your plate.' : 'The patty is ready — pick it up.' };
        if (h?.kind === 'plate') return { target: h.from, text: 'Put the plate down first, then fetch a patty.' };
        if (cooking === undefined) return { target: 'crate-patty', text: 'Take a patty from the cold box.' };
        continue;
      }
      if (needsChop(n)) {
        const b = this.state.get('board')?.item;
        if (b?.ing === n && b.state === 'chopped') return { target: 'board', text: h?.kind === 'plate' ? 'Add the chopped veg to your plate.' : 'Take the chopped veg.' };
        if (h?.kind === 'plate') return { target: h.from, text: `Put the plate down first, then chop the ${n}.` };
        if (b === null || b === undefined) return { target: `crate-${n}`, text: `Grab a ${n} to chop.` };
        continue;
      }
      if (h === null || h?.kind === 'plate') return { target: `crate-${n}`, text: h?.kind === 'plate' ? `Tap the ${n} box to add it to your plate.` : `Grab a ${n}.` };
    }
    if (missing.length === 0 && h === null && best !== undefined) return { target: best.id, text: 'The order is ready — pick up the plate.' };
    if (cooking !== undefined) return { target: cooking.id, text: 'Wait for the patty to turn brown…', wait: true };
    return null;
  }

  private freeGrill(): string | null {
    return this.kitchen.stations.find((s) => s.kind === 'grill' && this.state.get(s.id)?.item === null)?.id ?? null;
  }

  /** Progress shown over busy stations. */
  progress(): { station: Station; frac: number; kind: 'cook' | 'done' | 'burn' | 'chop' }[] {
    const out: { station: Station; frac: number; kind: 'cook' | 'done' | 'burn' | 'chop' }[] = [];
    for (const s of this.kitchen.stations) {
      const st = this.state.get(s.id);
      if (st?.item === null || st === undefined) continue;
      if (s.kind === 'grill' && st.item !== null) {
        const t = st.grillT;
        if (st.item.state === 'raw') out.push({ station: s, frac: t / GRILL.cookSec, kind: 'cook' });
        else if (st.item.state === 'cooked') out.push({ station: s, frac: (t - GRILL.cookSec) / (GRILL.burnSec - GRILL.cookSec), kind: t > GRILL.burnSec - 3 ? 'burn' : 'done' });
      } else if (s.kind === 'board' && st.chopT > 0) out.push({ station: s, frac: 1 - st.chopT / CHOP_SEC, kind: 'chop' });
    }
    return out;
  }
}
