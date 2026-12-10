import { GameKit, Sfx } from '@root/composition';
import { t as tx } from '@presentation/i18n';
import * as THREE from 'three';
import type { DinerSnap, Hand } from '@domain/diner-snap';
import type { DayConfig, Mods, Pantry } from '@domain/rules';
import { emptyStation, type StationState } from '@domain/kitchen/station-state';
import { interact, type Effect } from '@domain/kitchen/interact';
import type { Kitchen, Station } from '@presentation/world/kitchen';
import type { Chef } from '@presentation/world/chef';
import { type Guest } from '@presentation/world/guests';
import { clear, itemModel, plateModel } from '@presentation/world/food';
import { drawStation, glowGrills, markClaims, tickStations } from './diner-stations';
import { spawnGuests } from './diner-guests';
import { Puffs } from '@presentation/world/puffs';
import { applySnap, snapOf } from './diner-sync';
import { Cook, standAt } from './cook';
import { kitchenPath } from '@presentation/world/kitchen-nav';
import { serveGuest } from './diner-serve';

/** How many taps the chef keeps on the to-do list after the current errand. */
const QUEUE_MAX = 4;
const SFX: Readonly<Record<Exclude<Effect, 'nope' | 'trash'>, () => void>> = { click: () => Sfx.click(), ingredient: () => Sfx.ingredient(), sizzle: () => Sfx.sizzle(), chop: () => Sfx.chop() };

export interface DinerEvents {
  coins(n: number, at: THREE.Vector3, text: string, cls?: string): void;
  end(): void;
}

/**
 * One day at the diner — the orchestration around the pure kitchen rules (`@domain/kitchen`).
 *
 * @remarks
 * - **Rules are domain:** what a tap at a station does (`interact`), timers (`tickStation`), pay
 *   (`settleServe`), the tutorial (`nextStep`), progress rings (`ringOf`) are pure and tested.
 * - **This class owns the scene side:** cooks walk (the 3D chef's own movement), meshes on
 *   stations, guests, puffs, sounds, and the events the HUD shows.
 * - **Co-op:** the host's state goes out as `snap()`; a guest player's `mirror` diner `apply`s it
 *   (diner-sync.ts) and simulates nothing.
 */
export class Diner {
  readonly cooks: Cook[] = [new Cook()];
  readonly guests: (Guest | null)[] = [null, null, null, null, null];
  readonly state = new Map<string, StationState>();
  readonly claims = new Map<string, number | null>(); // soft roles: who works each station now (markClaims)
  coins = 0;
  served = 0;
  /** The farm's produce this day may use (the host's pantry in co-op); set before the day starts. */
  fresh: Pantry = {};
  /** Produce actually served fresh, claimed with the round reward (the server checks the pantry). */
  readonly freshUsed: Pantry = {};
  /** Coins from fresh produce, paid by the server on top of the round. */
  freshBonus = 0;
  /** Dishes served this day, per recipe id (added to the cookbook at the end). */
  readonly dishes: Record<string, number> = {};
  lost = 0;
  streak = 0;
  bestStreak = 0;
  timeLeft: number;
  isOver = false;
  /** A co-op guest player's diner: draws the host's state (`apply`) and simulates nothing. */
  mirror = false;
  guestSerial = 0;
  spawnIn = 0.8;
  readonly puffs: Puffs;

  constructor(
    readonly scene: THREE.Scene,
    readonly kitchen: Kitchen,
    readonly day: DayConfig,
    readonly events: DinerEvents,
    readonly mods: Mods = { speed: 1, grill: 1, patience: 1, tip: 1, burn: 1 },
  ) {
    this.chef.speed *= mods.speed;
    this.timeLeft = day.seconds;
    this.chef.root.position.set(0, 0, -1.6);
    scene.add(this.chef.root);
    this.puffs = new Puffs(scene);
    for (const s of kitchen.stations) {
      this.state.set(s.id, emptyStation(s.kind));
      if (s.kind === 'plate') drawStation(this, s);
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

  dispose(): void {
    for (const c of this.cooks) this.scene.remove(c.chef.root);
    for (const g of this.guests) if (g !== null) this.scene.remove(g.root);
    this.puffs.dispose();
  }

  station(id: string): Station | undefined {
    return this.kitchen.stations.find((s) => s.id === id);
  }

  /**
   * A tap on a station or a guest seat joins the chef's to-do list (up to `QUEUE_MAX`, done in
   * order). A tap on the target already being done, or the last queued one, is ignored.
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

  /** Shows a cook holding `hand` (item, plate or nothing). */
  setHand(c: Cook, hand: Hand): void {
    c.hand = hand;
    if (hand === null) c.chef.hold(null);
    else if (hand.kind === 'item') c.chef.hold(itemModel(hand.item));
    else {
      const m = plateModel(hand.contents, hand.bake);
      m.scale.setScalar(0.85);
      c.chef.hold(m);
    }
  }

  update(dt: number, t: number): void {
    for (const c of this.cooks) c.chef.update(dt, t);
    this.puffs.update(dt);
    markClaims(this, t);
    if (this.mirror || this.isOver) {
      if (this.mirror) glowGrills(this, t);
      for (const [i, g] of this.guests.entries()) if (g !== null && !g.update(dt)) this.dropGuest(i);
      return;
    }
    this.timeLeft -= dt;
    tickStations(this, dt);
    glowGrills(this, t);
    spawnGuests(this, dt);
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
    if (this.timeLeft <= 0) this.closeDay();
  }

  /** The host's state for co-op guests. */
  snap(): DinerSnap {
    return snapOf(this);
  }

  /** A co-op guest player's mirror: takes the host's state; local animation fills the gaps. */
  apply(s: DinerSnap): void {
    applySnap(this, s);
  }

  /** Puts a guest model on a seat (spawned here, or mirrored from the host). */
  seatGuest(g: Guest, seat: number): void {
    this.guests[seat] = g;
    this.scene.add(g.root);
  }

  dropGuest(i: number): void {
    const g = this.guests[i];
    if (g === null || g === undefined) return;
    this.scene.remove(g.root);
    this.guests[i] = null;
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
        const at = standAt(this.cooks, c, s.approach, s.top);
        c.chef.walkPath(kitchenPath(c.chef.root.position, at), () => {
          c.chef.face(s.top);
          this.arrive(s, c);
          this.next(c);
        });
        return;
      }
      const i = job.seat ?? -1;
      const seat = this.kitchen.seats[i];
      if (seat === undefined || this.guests[i] === null || this.guests[i] === undefined) continue;
      c.doing = job.key;
      const at = standAt(this.cooks, c, seat.approach, seat.spot);
      c.chef.walkPath(kitchenPath(c.chef.root.position, at), () => {
        c.chef.face(seat.spot);
        if (this.guests[i] !== null && this.guests[i] !== undefined) serveGuest(this, i, c);
        this.next(c);
      });
      return;
    }
  }

  /** A refused action: the cook shakes its head. */
  nope(c: Cook): void {
    c.chef.shake();
    if (c === this.cooks[0]) Sfx.land();
  }

  /** A cook reached a station: the domain decides, this applies it to the scene. */
  private arrive(s: Station, c: Cook): void {
    const st = this.state.get(s.id);
    if (st === undefined) return;
    const r = interact(s, st, c.hand);
    if (r.effect === 'nope') return this.nope(c);
    this.state.set(s.id, r.station);
    this.setHand(c, r.hand);
    if (r.effect === 'trash') {
      Sfx.land();
      this.puffs.burst(s.top, 0xd9d2c5, 6);
    } else SFX[r.effect]();
    if (r.effect === 'chop') c.chef.work(r.station.chopT);
    if (r.redraw) drawStation(this, s);
  }

  private closeDay(): void {
    this.timeLeft = 0;
    this.isOver = true;
    for (const c of this.cooks) {
      c.queue = [];
      c.doing = null;
    }
    for (const g of this.guests) if (g !== null && g.state !== 'leaving') g.leave(false);
    const front = new THREE.Vector3(-1.2, 0, 2.3);
    this.chef.walkPath(kitchenPath(this.chef.root.position, front), () => {
      this.chef.face(front.clone().add(new THREE.Vector3(0.5, 0, 0.85)));
      if (this.served > 0) this.chef.hop();
      else this.chef.shake();
    });
    this.events.end();
  }
}
