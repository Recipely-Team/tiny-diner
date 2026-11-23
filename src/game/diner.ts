import { t as tx } from '../i18n';
import * as THREE from 'three';
import { CHOP_SEC, GRILL, RECIPES, VIP_PATIENCE, addToPlate, canAddToPlate, grillState, isReady, matches, needsChop, needsGrill, payFor, pickOrder, streakBonus, type DayConfig, type Ing, type Item, type Mods } from './rules';
import type { Kitchen, Station } from '../world/kitchen';
import { Chef } from '../world/chef';
import { Guest } from '../world/guests';
import { clear, itemModel, plateModel } from '../world/food';
import { Sfx } from '../systems/sfx';
import { GameKit } from '../systems/game-kit';
import { Puffs } from '../world/puffs';

/** How many taps the chef keeps on the to-do list after the current errand. */
const QUEUE_MAX = 4;

type Hand = { kind: 'item'; item: Item } | { kind: 'plate'; contents: Ing[]; from: string } | null;

interface StationState {
  item: Item | null;
  /** Plates only: null while the chef carries this plate away. */
  plate: Ing[] | null;
  grillT: number;
  chopT: number;
  respawnT: number;
}

/**
 * One cook in the kitchen: a chef, what they carry, and their to-do list. Cook 0 is the local
 * player; co-op adds more (each driven by its own player's taps).
 */
export class Cook {
  readonly chef = new Chef();
  hand: Hand = null;
  queue: { key: string; station?: string; seat?: number }[] = [];
  doing: string | null = null;
}

/** What the co-op host sends ~5 times a second; a guest player's mirror diner applies it. */
export interface DinerSnap {
  readonly v: 1;
  readonly timeLeft: number;
  readonly coins: number;
  readonly served: number;
  readonly streak: number;
  readonly over: boolean;
  readonly cooks: readonly { readonly x: number; readonly z: number; readonly hand: Hand; readonly todo: readonly { readonly station?: string; readonly seat?: number }[] }[];
  readonly guests: readonly ({ readonly id: number; readonly order: string; readonly color: number; readonly waited: number; readonly patience: number; readonly leaving: boolean; readonly happy: boolean; readonly vip: boolean } | null)[];
  readonly stations: Readonly<Record<string, { readonly item: Item | null; readonly plate: Ing[] | null; readonly chopT: number }>>;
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
  readonly cooks: Cook[] = [new Cook()];
  readonly guests: (Guest | null)[] = [null, null, null, null, null];
  readonly state = new Map<string, StationState>();
  coins = 0;
  served = 0;
  lost = 0;
  streak = 0;
  bestStreak = 0;
  timeLeft: number;
  isOver = false;
  /** A co-op guest player's diner: draws the host's state (`apply`) and simulates nothing. */
  mirror = false;
  private guestSerial = 0;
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

  /** The local player's chef and hand (cook 0). */
  get chef(): Chef {
    return (this.cooks[0] as Cook).chef;
  }

  get hand(): Hand {
    return (this.cooks[0] as Cook).hand;
  }

  /** Adds a cook (co-op); returns its index. Starts beside the first chef. */
  addCook(): number {
    const c = new Cook();
    c.chef.speed *= this.mods.speed;
    c.chef.root.position.set(1.2 * this.cooks.length, 0, -1.6);
    this.scene.add(c.chef.root);
    this.cooks.push(c);
    return this.cooks.length - 1;
  }

  /**
   * Where a cook stands to work at `approach` (facing `faces`): the spot itself, or — when another cook
   * already stands or is heading there — a step to the side along the counter, so co-op chefs never
   * stand inside each other. Solo play always gets the spot itself.
   */
  private standAt(c: Cook, approach: THREE.Vector3, faces: THREE.Vector3): THREE.Vector3 {
    if (this.cooks.length === 1) return approach;
    const nx = faces.x - approach.x;
    const nz = faces.z - approach.z;
    const len = Math.hypot(nx, nz) || 1;
    const side = new THREE.Vector3(-nz / len, 0, nx / len);
    const taken = (p: THREE.Vector3): boolean =>
      this.cooks.some((o) => o !== c && ((o.chef.goal ?? o.chef.root.position).distanceTo(p) < 0.45));
    for (const step of [0, 0.6, -0.6, 1.2, -1.2]) {
      const p = approach.clone().addScaledVector(side, step);
      if (!taken(p)) return p;
    }
    return approach;
  }

  dispose(): void {
    for (const c of this.cooks) this.scene.remove(c.chef.root);
    for (const g of this.guests) if (g !== null) this.scene.remove(g.root);
    this.puffs.dispose();
  }

  station(id: string): Station | undefined {
    return this.kitchen.stations.find((s) => s.id === id);
  }

  /**
   * A tap on a station or a guest seat joins the chef's to-do list.
   *
   * - **Queued, not replaced:** quick taps used to cancel the chef's current errand; now up to
   *   `QUEUE_MAX` taps line up and the chef does them in order (numbered markers show the list).
   * - A tap on the target the chef is already heading to, or the last queued one, is ignored.
   */
  tap(target: { station?: string; seat?: number }, who = 0): void {
    const c = this.cooks[who];
    if (this.isOver || c === undefined) return;
    if (who === 0) Sfx.unlock();
    const key = target.station !== undefined ? `s:${target.station}` : `g:${target.seat ?? -1}`;
    const lastKey = c.queue.length > 0 ? c.queue[c.queue.length - 1]?.key : c.doing;
    if (key === lastKey) return;
    if (c.queue.length >= QUEUE_MAX) {
      this.nope(c);
      return;
    }
    c.queue.push({ key, ...target });
    if (who === 0) Sfx.click();
    if (c.doing === null) this.next(c);
  }

  /** A cook's to-do list after the current errand, for the HUD's numbered markers. */
  queued(who = 0): readonly { readonly station?: string; readonly seat?: number }[] {
    return this.cooks[who]?.queue ?? [];
  }

  private next(c: Cook): void {
    c.doing = null;
    while (c.queue.length > 0 && !this.isOver) {
      const job = c.queue.shift();
      if (job === undefined) return;
      if (job.station !== undefined) {
        const s = this.station(job.station);
        if (s === undefined) continue;
        c.doing = job.key;
        c.chef.walkTo(this.standAt(c, s.approach, s.top), () => {
          c.chef.face(s.top);
          this.interact(s, c);
          this.next(c);
        });
        return;
      }
      const i = job.seat ?? -1;
      const seat = this.kitchen.seats[i];
      if (seat === undefined || this.guests[i] === null || this.guests[i] === undefined) continue;
      c.doing = job.key;
      c.chef.walkTo(this.standAt(c, seat.approach, seat.spot), () => {
        c.chef.face(seat.spot);
        if (this.guests[i] !== null && this.guests[i] !== undefined) this.serve(i, c);
        this.next(c);
      });
      return;
    }
  }

  private holdItem(c: Cook, item: Item | null): void {
    c.hand = item === null ? null : { kind: 'item', item };
    c.chef.hold(item === null ? null : itemModel(item));
  }

  private holdPlate(c: Cook, contents: Ing[], from: string): void {
    c.hand = { kind: 'plate', contents, from };
    const m = plateModel(contents);
    m.scale.setScalar(0.85);
    c.chef.hold(m);
  }

  private nope(c: Cook): void {
    c.chef.shake();
    if (c === this.cooks[0]) Sfx.land();
  }

  private interact(s: Station, c: Cook): void {
    const st = this.state.get(s.id);
    if (st === undefined) return;
    const h = c.hand;
    switch (s.kind) {
      case 'crate': {
        const ing = s.ing as Ing;
        if (h === null) {
          this.holdItem(c, { ing, state: 'raw' });
          Sfx.click();
        } else if (h.kind === 'item' && h.item.ing === ing && h.item.state === 'raw') {
          this.holdItem(c, null);
          Sfx.click();
        } else if (h.kind === 'plate' && canAddToPlate(h.contents, { ing, state: 'raw' })) {
          this.holdPlate(c, addToPlate(h.contents, ing), h.from);
          Sfx.ingredient();
        } else this.nope(c);
        return;
      }
      case 'grill': {
        if (st.item === null && h?.kind === 'item' && needsGrill(h.item.ing) && h.item.state === 'raw') {
          st.item = { ing: 'patty', state: 'raw' };
          st.grillT = 0;
          this.holdItem(c, null);
          Sfx.sizzle();
        } else if (st.item !== null && st.item.state !== 'raw' && h === null) {
          this.holdItem(c, st.item);
          st.item = null;
          Sfx.click();
        } else if (st.item !== null && h?.kind === 'plate' && canAddToPlate(h.contents, st.item)) {
          this.holdPlate(c, addToPlate(h.contents, st.item.ing), h.from);
          st.item = null;
          Sfx.ingredient();
        } else this.nope(c);
        this.drawStation(s);
        return;
      }
      case 'board': {
        if (st.item === null && h?.kind === 'item' && needsChop(h.item.ing) && h.item.state === 'raw') {
          st.item = h.item;
          st.chopT = CHOP_SEC;
          this.holdItem(c, null);
          c.chef.work(CHOP_SEC);
          Sfx.chop();
        } else if (st.item !== null && st.chopT === 0 && h === null) {
          this.holdItem(c, st.item);
          st.item = null;
          Sfx.click();
        } else if (st.item !== null && st.chopT === 0 && h?.kind === 'plate' && canAddToPlate(h.contents, st.item)) {
          this.holdPlate(c, addToPlate(h.contents, st.item.ing), h.from);
          st.item = null;
          Sfx.ingredient();
        } else this.nope(c);
        this.drawStation(s);
        return;
      }
      case 'plate': {
        if (st.plate === null) {
          if (h?.kind === 'plate') {
            st.plate = h.contents;
            this.holdItem(c, null);
            Sfx.click();
          } else this.nope(c);
        } else if (h === null) {
          this.holdPlate(c, st.plate, s.id);
          st.plate = null;
          Sfx.click();
        } else if (h.kind === 'item' && canAddToPlate(st.plate, h.item)) {
          st.plate = addToPlate(st.plate, h.item.ing);
          this.holdItem(c, null);
          Sfx.ingredient();
        } else this.nope(c);
        this.drawStation(s);
        return;
      }
      case 'trash': {
        if (h === null) return this.nope(c);
        if (h.kind === 'plate') this.holdPlate(c, [], h.from);
        else this.holdItem(c, null);
        Sfx.land();
        this.puffs.burst(s.top, 0xd9d2c5, 6);
        return;
      }
    }
  }

  private serve(seat: number, c: Cook): void {
    const g = this.guests[seat];
    const h = c.hand;
    if (g === null || g === undefined || g.state !== 'waiting') return;
    if (h?.kind !== 'plate' || !matches(h.contents, g.order)) {
      this.nope(c);
      return;
    }
    const base = payFor(g.order, g.patienceLeft, g.vip);
    const tip = Math.round(base.tip * this.mods.tip);
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const bonus = streakBonus(this.streak);
    const pay = { price: base.price + bonus, tip };
    this.coins += pay.price + pay.tip;
    this.served++;
    const plateStation = this.state.get(h.from);
    if (plateStation !== undefined) plateStation.respawnT = 0.6;
    this.holdItem(c, null);
    g.leave(true);
    c.chef.hop();
    Sfx.win();
    GameKit.haptic('success');
    const at = g.root.position.clone().setY(1.6);
    this.events.coins(pay.price + pay.tip, at, `+${pay.price + pay.tip}${pay.tip > 0 ? ` (${tx('float.tip', { n: pay.tip })})` : ''}`, 'big');
    if (bonus > 0) this.events.coins(bonus, at.clone().setY(2.4), tx('float.streak', { n: this.streak }), 'streak');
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
    for (const c of this.cooks) c.chef.update(dt, t);
    this.puffs.update(dt);
    if (this.mirror) {
      for (const s of this.kitchen.stations) {
        if (s.kind !== 'grill' || s.glow === undefined) continue;
        const st = this.state.get(s.id);
        (s.glow.material as THREE.MeshBasicMaterial).opacity = st?.item == null ? 0 : st.item.state === 'burnt' ? 0.15 : 0.55 + Math.sin(t * 6) * 0.1;
      }
      for (const [i, g] of this.guests.entries()) if (g !== null && !g.update(dt)) this.dropGuest(i);
      return;
    }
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
      const open = this.day.seats ?? 3;
      const free = this.guests.map((g, i) => (g === null && i < open ? i : -1)).filter((i) => i >= 0);
      if (free.length > 0) {
        const seat = free[Math.floor(Math.random() * free.length)] as number;
        const spot = this.kitchen.seats[seat]?.spot;
        if (spot !== undefined) {
          const vip = Math.random() < (this.day.vip ?? 0);
          const g = new Guest(pickOrder(this.day), this.day.patience * this.mods.patience * (vip ? VIP_PATIENCE : 1), seat, spot, undefined, vip);
          g.id = ++this.guestSerial;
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
        this.events.coins(0, g.root.position.clone().setY(1.5), tx('float.slow'), 'bad');
      }
      if (!g.update(dt)) this.dropGuest(i);
    }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.isOver = true;
      for (const c of this.cooks) {
        c.queue = [];
        c.doing = null;
      }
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

  /** The host's state for co-op guests (small: positions, hands, stations, guests, score). */
  snap(): DinerSnap {
    const stations: Record<string, { item: Item | null; plate: Ing[] | null; chopT: number }> = {};
    for (const [id, st] of this.state) stations[id] = { item: st.item, plate: st.plate, chopT: Math.round(st.chopT * 10) / 10 };
    const r2 = (n: number): number => Math.round(n * 100) / 100;
    return {
      v: 1,
      timeLeft: Math.round(this.timeLeft * 10) / 10,
      coins: this.coins,
      served: this.served,
      streak: this.streak,
      over: this.isOver,
      cooks: this.cooks.map((c) => ({
        x: r2(c.chef.root.position.x),
        z: r2(c.chef.root.position.z),
        hand: c.hand,
        todo: c.queue.map((j) => (j.station !== undefined ? { station: j.station } : { seat: j.seat ?? 0 })),
      })),
      guests: this.guests.map((g) =>
        g === null || g.state === 'gone'
          ? null
          : { id: g.id, order: g.order.id, color: g.colorIndex, waited: Math.round(g.waited * 10) / 10, patience: g.patience, leaving: g.state === 'leaving', happy: g.happy, vip: g.vip },
      ),
      stations,
    };
  }

  /** A co-op guest player's mirror: takes the host's state; local animation fills the gaps between. */
  apply(s: DinerSnap): void {
    this.timeLeft = s.timeLeft;
    this.coins = s.coins;
    this.served = s.served;
    this.streak = s.streak;
    while (this.cooks.length < s.cooks.length) this.addCook();
    for (const [i, sc] of s.cooks.entries()) {
      const c = this.cooks[i];
      if (c === undefined) continue;
      // Shown as the numbered markers on the guest player's screen; the host does the work.
      c.queue = sc.todo.map((j) => ({ key: j.station !== undefined ? `s:${j.station}` : `g:${j.seat ?? -1}`, ...j }));
      const to = new THREE.Vector3(sc.x, 0, sc.z);
      if (to.distanceTo(c.chef.root.position) > 0.04) c.chef.walkTo(to, () => undefined);
      if (JSON.stringify(sc.hand) !== JSON.stringify(c.hand)) {
        if (sc.hand === null) this.holdItem(c, null);
        else if (sc.hand.kind === 'item') this.holdItem(c, sc.hand.item);
        else this.holdPlate(c, sc.hand.contents, sc.hand.from);
      }
    }
    for (const st of this.kitchen.stations) {
      const ss = s.stations[st.id];
      const mine = this.state.get(st.id);
      if (ss === undefined || mine === undefined) continue;
      const changed = JSON.stringify(ss.item) !== JSON.stringify(mine.item) || JSON.stringify(ss.plate) !== JSON.stringify(mine.plate);
      mine.item = ss.item;
      mine.plate = ss.plate;
      mine.chopT = ss.chopT;
      if (changed) this.drawStation(st);
    }
    for (let i = 0; i < this.guests.length; i++) {
      const sg = s.guests[i] ?? null;
      let g = this.guests[i] ?? null;
      if (sg === null) {
        if (g !== null && g.state !== 'leaving' && g.state !== 'gone') g.leave(g.happy);
        continue;
      }
      if (g === null || g.id !== sg.id) {
        if (g !== null) this.dropGuest(i);
        const spot = this.kitchen.seats[i]?.spot;
        const order = RECIPES[sg.order];
        if (spot === undefined || order === undefined) continue;
        g = new Guest(order, sg.patience, i, spot, sg.color, sg.vip);
        g.id = sg.id;
        this.guests[i] = g;
        this.scene.add(g.root);
      }
      g.waited = sg.waited;
      if (sg.leaving && g.state !== 'leaving' && g.state !== 'gone') g.leave(sg.happy);
    }
    if (s.over && !this.isOver) {
      this.isOver = true;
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
      if (missing.length === 0) return matches(h.contents, g.order) ? { target: seatName, text: tx('hint.serve') } : { target: 'trash', text: tx('hint.wrong') };
    }
    if (h?.kind === 'item') {
      const it = h.item;
      if (it.state === 'burnt') return { target: 'trash', text: tx('hint.burnt') };
      if (needsGrill(it.ing) && it.state === 'raw') return { target: this.freeGrill() ?? 'grill-1', text: tx('hint.grill') };
      if (needsChop(it.ing) && it.state === 'raw') return { target: 'board', text: tx('hint.chop') };
      if (isReady(it)) return { target: best?.id ?? 'plate-1', text: tx('hint.plate') };
    }
    const cooking = this.kitchen.stations.find((s) => s.kind === 'grill' && this.state.get(s.id)?.item !== null);
    for (const n of missing) {
      if (needsGrill(n)) {
        const done = this.kitchen.stations.find((s) => s.kind === 'grill' && this.state.get(s.id)?.item?.state === 'cooked');
        if (done !== undefined) return { target: done.id, text: h?.kind === 'plate' ? tx('hint.addPatty') : tx('hint.pattyReady') };
        if (h?.kind === 'plate') return { target: h.from, text: tx('hint.putDown') };
        if (cooking === undefined) return { target: 'crate-patty', text: tx('hint.fetch') };
        continue;
      }
      if (needsChop(n)) {
        const b = this.state.get('board')?.item;
        if (b?.ing === n && b.state === 'chopped') return { target: 'board', text: h?.kind === 'plate' ? tx('hint.addVeg') : tx('hint.takeVeg') };
        if (h?.kind === 'plate') return { target: h.from, text: `Put the plate down first, then chop the ${n}.` };
        if (b === null || b === undefined) return { target: `crate-${n}`, text: `Grab a ${n} to chop.` };
        continue;
      }
      if (h === null || h?.kind === 'plate') return { target: `crate-${n}`, text: h?.kind === 'plate' ? `Tap the ${n} box to add it to your plate.` : `Grab a ${n}.` };
    }
    if (missing.length === 0 && h === null && best !== undefined) return { target: best.id, text: tx('hint.pickUp') };
    if (cooking !== undefined) return { target: cooking.id, text: tx('hint.wait'), wait: true };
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
