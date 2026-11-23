/**
 * The player's own progress (best stars, wallet, upgrades, decor, mode, name), kept on the
 * Recipely games API (`games-api.recipely.net`, ROADMAP.md Phase 1) with a device copy.
 *
 * - **Starts instantly from the device copy**, then the server's save replaces it; a first visit
 *   uploads the device copy once (`import`), so nobody loses what they played before server saves.
 * - **Identity** comes from the app's launch fragment: `t` (Recipely game token, signed in) and
 *   `g` (the device's guest id). Both are read once and wiped from the address. Outside the app
 *   the game keeps its own guest id.
 * - **Writes** go to the device at once and to the server after a short quiet spell (one request,
 *   not one per tap). A 409 means another device saved first: both are merged (best stars and
 *   items are kept from both) and saved again.
 * - **Offline** the game keeps playing on the device copy and saves again on the next change.
 * - Events (`track`) are batched and sent at most once a minute and when the game is hidden.
 */
import { mergeProgress, type Progress as Save } from '../game/progress-merge';

const API = (import.meta.env['VITE_GAMES_API_URL'] as string | undefined) ?? (location.hostname === 'localhost' ? 'http://localhost:8787' : 'https://games-api.recipely.net');
const GAME = 'tiny-diner';
const CACHE = 'tiny-diner-progress';
const GUEST = 'tiny-diner-guest';
const SAVE_AFTER_MS = 1500;
const EVENTS_EVERY_MS = 60_000;

const empty = (): Save => ({ best: {}, wallet: 0, owned: [], decor: [], mode: 'normal', name: '' });

const store = {
  get: (k: string): string | null => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string): void => {
    try {
      localStorage.setItem(k, v);
    } catch {
      // private mode: the server keeps it
    }
  },
};

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Progress the game kept in separate keys before this module (read once, for the import). */
const legacy = (): Save => {
  const json = (k: string): unknown => {
    try {
      return JSON.parse(store.get(k) ?? 'null') as unknown;
    } catch {
      return null;
    }
  };
  const best = json('tiny-diner-best');
  const mode = store.get('tiny-diner-mode');
  return {
    best: typeof best === 'object' && best !== null ? (best as Record<string, number>) : {},
    wallet: Number(store.get('tiny-diner-wallet') ?? 0) || 0,
    owned: strings(json('tiny-diner-owned')),
    decor: strings(json('tiny-diner-decor')),
    mode: mode === 'easy' || mode === 'hard' ? mode : 'normal',
    name: store.get('tiny-diner-name') ?? '',
  };
};

const fromCache = (): Save => {
  const raw = store.get(CACHE);
  if (raw === null) return legacy();
  try {
    return { ...empty(), ...(JSON.parse(raw) as Partial<Save>) };
  } catch {
    return legacy();
  }
};

const readLaunch = (): { token: string | null; guestId: string } => {
  const p = new URLSearchParams(location.hash.slice(1));
  const token = p.get('t');
  let guestId = p.get('g') ?? store.get(GUEST);
  if (location.hash.length > 1) history.replaceState(null, '', location.pathname + location.search);
  if (guestId === null || !/^[0-9a-f-]{36}$/i.test(guestId)) guestId = crypto.randomUUID();
  store.set(GUEST, guestId);
  return { token, guestId };
};

let state: Save = fromCache();
let version = 0;
let session: string | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let saving = false;
let dirty = false;
const listeners = new Set<() => void>();
let events: { name: string; dim?: string }[] = [];
let lastEventsAt = 0;

const call = async (method: string, path: string, body: unknown): Promise<{ status: number; json: Record<string, unknown> }> => {
  const r = await fetch(API + path, {
    method,
    keepalive: true,
    headers: { 'content-type': 'application/json', ...(session !== null ? { authorization: `Bearer ${session}` } : {}) },
    body: JSON.stringify(body),
  });
  return { status: r.status, json: (await r.json().catch(() => ({}))) as Record<string, unknown> };
};

const adopt = (s: unknown): void => {
  state = { ...empty(), ...(s as Partial<Save>) };
  store.set(CACHE, JSON.stringify(state));
  listeners.forEach((l) => l());
};

const push = async (): Promise<void> => {
  if (session === null || saving) return;
  saving = true;
  dirty = false;
  try {
    let r = await call('PUT', '/api/save', { state, version });
    if (r.status === 409 && typeof r.json['version'] === 'number') {
      state = mergeProgress(state, { ...empty(), ...(r.json['save'] as Partial<Save>) });
      version = r.json['version'];
      r = await call('PUT', '/api/save', { state, version });
    }
    if (r.status === 200 && typeof r.json['version'] === 'number') version = r.json['version'];
    else Progress.track('save_failed', String(r.status));
  } catch {
    dirty = true;
  } finally {
    saving = false;
  }
  if (dirty) schedule();
};

const schedule = (): void => {
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void push();
  }, SAVE_AFTER_MS);
};

const flushEvents = (): void => {
  if (session === null || events.length === 0) return;
  const batch = events.slice(0, 20);
  events = events.slice(20);
  lastEventsAt = Date.now();
  call('POST', '/api/events', { events: batch }).catch(() => undefined);
};

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
    void push();
  }
  flushEvents();
});

export const Progress = {
  get: (): Readonly<Save> => state,

  /** Changes the player's own progress, on the device now and on the server soon. */
  update: (change: (p: Save) => Save): void => {
    state = change({ ...state, best: { ...state.best }, owned: [...state.owned], decor: [...state.decor] });
    store.set(CACHE, JSON.stringify(state));
    dirty = true;
    schedule();
  },

  /** Redraws whatever shows progress when the server's save arrives. */
  onChange: (l: () => void): (() => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  },

  /** Signs in (token) or as a guest and loads the server's save. Never throws; offline keeps the device copy. */
  start: async (): Promise<void> => {
    const { token, guestId } = readLaunch();
    const open = (withToken: boolean) => call('POST', '/api/session', { game: GAME, guestId, import: state, ...(withToken && token !== null ? { token } : {}) });
    try {
      let r = await open(true);
      if (r.status !== 200 && token !== null) r = await open(false);
      if (r.status !== 200 || typeof r.json['session'] !== 'string') return;
      session = r.json['session'];
      version = typeof r.json['version'] === 'number' ? r.json['version'] : 1;
      adopt(r.json['save']);
    } catch {
      // offline: play on the device copy
    }
  },

  /** Counts one gameplay event for the daily report (no personal data). */
  track: (name: string, dim?: string): void => {
    events.push(dim !== undefined ? { name, dim } : { name });
    if (events.length >= 20 || Date.now() - lastEventsAt > EVENTS_EVERY_MS) flushEvents();
  },
};
