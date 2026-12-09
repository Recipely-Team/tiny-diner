import { mergeProgress, type Progress as Save } from '@domain/progress-merge';
import { FRESH_BONUS, type Crop, type Pantry } from '@domain/rules';
import type { FarmState, Plot } from '@domain/garden';
import type { TipsState } from '@domain/tips';
import type { DeviceStorePort } from './ports/device-store-port';
import type { ApiReply, GamesApiPort } from './ports/games-api-port';
import type { LaunchIdentity } from './ports/launch-identity';

/** What the store needs from outside (wired in composition.ts). */
export interface ProgressDeps {
  readonly api: GamesApiPort;
  readonly device: DeviceStorePort;
  readonly game: string;
  readonly now: () => number;
  readonly newId: () => string;
}

const CACHE = 'tiny-diner-progress';
const PENDING = 'tiny-diner-pending';
const SAVE_AFTER_MS = 1500;
const EVENTS_EVERY_MS = 60_000;
const EVENTS_PER_CALL = 20;

type Pending = { roundId: string; coins: number; fresh?: Pantry };

const empty = (): Save => ({ best: {}, wallet: 0, owned: [], decor: [], mode: 'normal', name: '', cookbook: {} });
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/**
 * The player's own save (ROADMAP Phase 1–2): progress, the farm's garden and pantry, round
 * rewards and gameplay counters — on the Recipely games API, with a device copy.
 *
 * @remarks
 * - **Starts instantly from the device copy**; the server's save replaces it, and a first visit
 *   uploads the device copy once (`import`).
 * - **Writes** go to the device at once and to the server after a short quiet spell. A 409 means
 *   another device saved first: both are merged (best stars and items kept) and saved again.
 * - **Coins are the server's**: a round reward is queued on the device until the server pays it
 *   (once per round, bounded by time); a save can only spend coins.
 * - **The garden is the server's**: plant / harvest are calls, never local edits.
 * - Events are batched: at most one call a minute, and on `flush()` (the page going hidden).
 */
export class ProgressStore {
  private state: Save;
  private version = 0;
  private session: string | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private saving = false;
  private dirty = false;
  private farmState: FarmState | null = null;
  /** Server clock minus this device's clock, so countdowns match the server's `readyAt`. */
  private skew = 0;
  private readonly listeners = new Set<() => void>();
  private events: { name: string; dim?: string }[] = [];
  private lastEventsAt = 0;

  constructor(private readonly d: ProgressDeps) {
    this.state = this.fromCache();
  }

  get(): Readonly<Save> {
    return this.state;
  }

  /** Changes the player's own progress, on the device now and on the server soon. */
  update(change: (p: Save) => Save): void {
    this.state = change({ ...this.state, best: { ...this.state.best }, owned: [...this.state.owned], decor: [...this.state.decor], cookbook: { ...this.state.cookbook } });
    this.d.device.set(CACHE, JSON.stringify(this.state));
    this.dirty = true;
    this.schedule();
  }

  /** Called when the save or the farm changes from the server. */
  onChange(l: () => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  /** Signs in (token) or as a guest and loads the server's save. Never throws; offline keeps the device copy. */
  async start(who: LaunchIdentity): Promise<void> {
    const open = (withToken: boolean): Promise<ApiReply> =>
      this.call('POST', '/api/session', { game: this.d.game, guestId: who.guestId, import: this.state, ...(withToken && who.token !== null ? { token: who.token } : {}) });
    try {
      let r = await open(true);
      if (r.status !== 200 && who.token !== null) r = await open(false);
      if (r.status !== 200 || typeof r.json['session'] !== 'string') return;
      this.session = r.json['session'];
      this.version = typeof r.json['version'] === 'number' ? r.json['version'] : 1;
      const f = r.json['farm'] as { garden?: { plots?: (Plot | null)[] }; pantry?: Pantry; seeds?: Crop[]; nextPlotCost?: number | null; tips?: TipsState } | undefined;
      this.farmState = { plots: f?.garden?.plots ?? [], pantry: f?.pantry ?? {}, seeds: f?.seeds ?? [], nextPlotCost: f?.nextPlotCost ?? null, tips: f?.tips ?? null };
      if (typeof r.json['now'] === 'number') this.skew = r.json['now'] - this.d.now();
      this.adopt(r.json['save']);
      if (this.pendingCoins() > 0) {
        this.state = { ...this.state, wallet: this.state.wallet + this.pendingCoins() };
        this.schedule();
      }
    } catch {
      // offline: play on the device copy
    }
  }

  /** Coins for a finished round (+ fresh produce used): shown at once, paid by the server. */
  reward(coins: number, fresh: Pantry = {}): void {
    const hasFresh = Object.values(fresh).some((n) => (n ?? 0) > 0);
    if (coins <= 0 && !hasFresh) return;
    this.d.device.set(PENDING, JSON.stringify([...this.readPending(), { roundId: `r-${this.d.newId()}`, coins, ...(hasFresh ? { fresh } : {}) }]));
    if (this.farmState !== null && hasFresh) {
      const pantry: Pantry = { ...this.farmState.pantry };
      for (const [c, n] of Object.entries(fresh) as [Crop, number][]) pantry[c] = Math.max(0, (pantry[c] ?? 0) - n);
      this.farmState = { ...this.farmState, pantry };
    }
    const bonus = Object.values(fresh).reduce((t, n) => t + (n ?? 0), 0) * FRESH_BONUS;
    this.update((p) => ({ ...p, wallet: p.wallet + coins + bonus }));
  }

  /** The farm's garden and pantry (null offline or before the server answered). */
  farm(): Readonly<FarmState> | null {
    return this.farmState;
  }

  /** The server's time now (countdowns compare with `readyAt`). */
  serverNow(): number {
    return this.d.now() + this.skew;
  }

  /** Plants a crop; false when the server refused it or is unreachable. */
  async plant(plot: number, crop: Crop): Promise<boolean> {
    if (this.session === null) return false;
    try {
      const r = await this.call('POST', '/api/garden/plant', { plot, crop });
      if (r.status !== 200) return false;
      if (this.farmState !== null) this.farmState = { ...this.farmState, plots: (r.json['garden'] as { plots: (Plot | null)[] }).plots };
      if (typeof r.json['version'] === 'number') this.version = r.json['version'];
      this.track('crop_planted', crop);
      this.listeners.forEach((l) => l());
      return true;
    } catch {
      return false;
    }
  }

  /** Harvests a ripe plot into the pantry; resolves to what came in, or null. */
  async harvest(plot: number): Promise<{ crop: Crop; amount: number } | null> {
    if (this.session === null) return null;
    try {
      const r = await this.call('POST', '/api/garden/harvest', { plot });
      if (r.status !== 200) return null;
      if (this.farmState !== null) this.farmState = { ...this.farmState, plots: (r.json['garden'] as { plots: (Plot | null)[] }).plots, pantry: r.json['pantry'] as Pantry };
      if (typeof r.json['version'] === 'number') this.version = r.json['version'];
      const crop = r.json['crop'] as Crop;
      this.track('crop_harvested', crop);
      this.listeners.forEach((l) => l());
      return { crop, amount: Number(r.json['amount']) || 0 };
    } catch {
      return null;
    }
  }

  /**
   * A farm market action, decided by the server against the shared wallet: buy the next garden
   * bed, buy a seed pack, or sell produce at the stall. Resolves to `ok`, `coins` (not enough),
   * `offline`, or `refused`; on `ok` the farm and the wallet take the server's answer.
   */
  async market(action: 'buy-plot' | 'buy-seed' | 'sell', body: Record<string, unknown> = {}): Promise<{ result: 'ok' | 'coins' | 'offline' | 'refused'; earned?: number }> {
    if (this.session === null || this.farmState === null) return { result: 'offline' };
    const path = action === 'sell' ? '/api/market/sell' : `/api/garden/${action}`;
    try {
      const r = await this.call('POST', path, body);
      if (r.status === 409 && r.json['error'] === 'coins') return { result: 'coins' };
      if (r.status !== 200) return { result: 'refused' };
      const j = r.json;
      const garden = j['garden'] as { plots: (Plot | null)[] } | undefined;
      this.farmState = {
        ...this.farmState,
        ...(garden !== undefined ? { plots: garden.plots } : {}),
        ...(typeof j['pantry'] === 'object' && j['pantry'] !== null ? { pantry: j['pantry'] } : {}),
        ...(Array.isArray(j['seeds']) ? { seeds: j['seeds'] as Crop[] } : {}),
        ...('nextPlotCost' in j ? { nextPlotCost: typeof j['nextPlotCost'] === 'number' ? j['nextPlotCost'] : null } : {}),
      };
      if (typeof j['version'] === 'number') this.version = j['version'];
      if (typeof j['wallet'] === 'number') this.state = { ...this.state, wallet: j['wallet'] + this.pendingCoins() };
      this.d.device.set(CACHE, JSON.stringify(this.state));
      this.track(action === 'sell' ? 'produce_sold' : action === 'buy-plot' ? 'bed_bought' : 'seed_bought', typeof body['crop'] === 'string' ? body['crop'] : undefined);
      this.listeners.forEach((l) => l());
      return { result: 'ok', ...(typeof j['earned'] === 'number' ? { earned: j['earned'] } : {}) };
    } catch {
      return { result: 'offline' };
    }
  }

  /** Empties the tips jar into the wallet; resolves to the coins collected (0 offline or empty). */
  async collectTips(): Promise<number> {
    if (this.session === null || this.farmState === null || this.farmState.tips === null) return 0;
    try {
      const r = await this.call('POST', '/api/tips/collect', {});
      if (r.status !== 200) return 0;
      const earned = Number(r.json['earned']) || 0;
      if (typeof r.json['version'] === 'number') this.version = r.json['version'];
      if (typeof r.json['wallet'] === 'number') this.state = { ...this.state, wallet: r.json['wallet'] + this.pendingCoins() };
      this.d.device.set(CACHE, JSON.stringify(this.state));
      const since = typeof r.json['now'] === 'number' ? r.json['now'] : this.serverNow();
      this.farmState = { ...this.farmState, tips: { ...this.farmState.tips, since } };
      if (earned > 0) this.track('tips_collected', String(earned));
      this.listeners.forEach((l) => l());
      return earned;
    } catch {
      return 0;
    }
  }

  /** Counts one gameplay event for the daily report (no personal data). */
  track(name: string, dim?: string): void {
    this.events.push(dim !== undefined ? { name, dim } : { name });
    if (this.events.length >= EVENTS_PER_CALL || this.d.now() - this.lastEventsAt > EVENTS_EVERY_MS) this.flushEvents();
  }

  /** Sends what is waiting now (the page is going away). */
  flush(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
      void this.push();
    }
    this.flushEvents();
  }

  private call(method: 'GET' | 'POST' | 'PUT', path: string, body: unknown): Promise<ApiReply> {
    return this.d.api.request(method, path, body, this.session);
  }

  private adopt(s: unknown): void {
    this.state = { ...empty(), ...(s as Partial<Save>) };
    this.d.device.set(CACHE, JSON.stringify(this.state));
    this.listeners.forEach((l) => l());
  }

  /** Progress the game kept in separate keys before server saves (read once, for the import). */
  private legacy(): Save {
    const dev = this.d.device;
    const json = (k: string): unknown => {
      try {
        return JSON.parse(dev.get(k) ?? 'null') as unknown;
      } catch {
        return null;
      }
    };
    const best = json('tiny-diner-best');
    const mode = dev.get('tiny-diner-mode');
    return {
      best: typeof best === 'object' && best !== null ? (best as Record<string, number>) : {},
      wallet: Number(dev.get('tiny-diner-wallet') ?? 0) || 0,
      owned: strings(json('tiny-diner-owned')),
      decor: strings(json('tiny-diner-decor')),
      mode: mode === 'relaxed' || mode === 'easy' || mode === 'hard' ? mode : 'normal',
      name: dev.get('tiny-diner-name') ?? '',
      cookbook: {},
    };
  }

  private fromCache(): Save {
    const raw = this.d.device.get(CACHE);
    if (raw === null) return this.legacy();
    try {
      return { ...empty(), ...(JSON.parse(raw) as Partial<Save>) };
    } catch {
      return this.legacy();
    }
  }

  private readPending(): Pending[] {
    try {
      const v = JSON.parse(this.d.device.get(PENDING) ?? '[]') as unknown;
      return Array.isArray(v) ? (v as Pending[]).filter((p) => typeof p.roundId === 'string' && typeof p.coins === 'number') : [];
    } catch {
      return [];
    }
  }

  private pendingCoins(): number {
    return this.readPending().reduce((a, p) => a + p.coins, 0);
  }

  /** Sends waiting round rewards; the server pays (maybe less, never twice) and the wallet follows it. */
  private async payRewards(): Promise<void> {
    for (const p of this.readPending()) {
      const r = await this.call('POST', '/api/reward', p);
      if (r.status === 409) return;
      if (r.status === 200) {
        const granted = typeof r.json['granted'] === 'number' ? r.json['granted'] : 0;
        if (r.json['repeat'] !== true && granted < p.coins) this.state = { ...this.state, wallet: Math.max(0, this.state.wallet - (p.coins - granted)) };
        if (typeof r.json['version'] === 'number') this.version = r.json['version'];
        if (this.farmState !== null && typeof r.json['pantry'] === 'object' && r.json['pantry'] !== null) this.farmState = { ...this.farmState, pantry: r.json['pantry'] };
      }
      this.d.device.set(PENDING, JSON.stringify(this.readPending().filter((x) => x.roundId !== p.roundId)));
    }
    this.d.device.set(CACHE, JSON.stringify(this.state));
  }

  private async push(): Promise<void> {
    if (this.session === null || this.saving) return;
    this.saving = true;
    this.dirty = false;
    try {
      await this.payRewards();
      let r = await this.call('PUT', '/api/save', { state: this.state, version: this.version });
      if (r.status === 409 && typeof r.json['version'] === 'number') {
        this.state = mergeProgress(this.state, { ...empty(), ...(r.json['save'] as Partial<Save>) });
        this.version = r.json['version'];
        r = await this.call('PUT', '/api/save', { state: this.state, version: this.version });
      }
      if (r.status === 200 && typeof r.json['version'] === 'number') {
        this.version = r.json['version'];
        // Coins are the server's: the wallet is what it kept (plus rewards still on their way).
        const w = (r.json['save'] as Partial<Save> | undefined)?.wallet;
        if (typeof w === 'number') this.state = { ...this.state, wallet: w + this.pendingCoins() };
        this.d.device.set(CACHE, JSON.stringify(this.state));
      } else this.track('save_failed', String(r.status));
    } catch {
      this.dirty = true;
    } finally {
      this.saving = false;
    }
    if (this.dirty) this.schedule();
  }

  private schedule(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.push();
    }, SAVE_AFTER_MS);
  }

  private flushEvents(): void {
    if (this.session === null || this.events.length === 0) return;
    const batch = this.events.slice(0, EVENTS_PER_CALL);
    this.events = this.events.slice(EVENTS_PER_CALL);
    this.lastEventsAt = this.d.now();
    this.call('POST', '/api/events', { events: batch }).catch(() => undefined);
  }
}
