/**
 * Tiny Diner co-op protocol (pure, unit-tested). The room is a relay with rules: the host runs the
 * day; guests send intents; the host's state goes to everyone. Research and budget:
 * docs/research/multiplayer.md.
 */

/** Unambiguous letters (no I, L, O, 0, 1) so a code read out loud is typed right. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 4;
export const MAX_PLAYERS = 4;
/** Incoming messages bill 20:1 on Workers Free; a client above this rate is cut off. */
export const MAX_MSGS_PER_SEC = 12;
export const MAX_MSG_BYTES = 8 * 1024;

export const makeCode = (rnd: () => number = Math.random): string =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[Math.floor(rnd() * CODE_ALPHABET.length)]).join('');

export const isCode = (s: string): boolean => new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`).test(s);

/** The lowest free seat, or null when the room is full. Seat 0 is the host. */
export const freeSeat = (taken: readonly number[]): number | null => {
  for (let i = 0; i < MAX_PLAYERS; i++) if (!taken.includes(i)) return i;
  return null;
};

export interface Player {
  readonly seat: number;
  readonly name: string;
  /** The player's Recipely chef outfit (item ids only), so every screen dresses their chef. */
  readonly look?: Readonly<Record<string, string>>;
}

export type ClientMsg =
  | { readonly t: 'intent'; readonly station?: string; readonly seat?: number }
  | { readonly t: 'state'; readonly s: unknown }
  | { readonly t: 'event'; readonly e: unknown };

/** Parses and checks one client message; null when it is not something the room relays. */
export const parseClientMsg = (raw: string): ClientMsg | null => {
  if (raw.length > MAX_MSG_BYTES) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v !== 'object' || v === null) return null;
  const m = v as Record<string, unknown>;
  if (m['t'] === 'intent') {
    const station = typeof m['station'] === 'string' && m['station'].length <= 40 ? m['station'] : undefined;
    const seat = typeof m['seat'] === 'number' && Number.isInteger(m['seat']) && m['seat'] >= 0 && m['seat'] < 8 ? m['seat'] : undefined;
    if ((station === undefined) === (seat === undefined)) return null;
    return station !== undefined ? { t: 'intent', station } : { t: 'intent', seat };
  }
  if (m['t'] === 'state' && 's' in m) return { t: 'state', s: m['s'] };
  if (m['t'] === 'event' && 'e' in m) return { t: 'event', e: m['e'] };
  return null;
};

/**
 * Who gets a message: host state/events go to every guest; a guest's intent goes to the host
 * only, tagged with the guest's seat; anything else is dropped.
 */
export const route = (from: Player, msg: ClientMsg): { to: 'guests' | 'host'; payload: object } | null => {
  if (from.seat === 0) return msg.t === 'intent' ? null : { to: 'guests', payload: msg };
  return msg.t === 'intent' ? { to: 'host', payload: { ...msg, from: from.seat } } : null;
};

/** A sliding one-second window of message times; true when one more message fits. */
export const allow = (times: number[], now: number): boolean => {
  while (times.length > 0 && now - (times[0] as number) >= 1000) times.shift();
  if (times.length >= MAX_MSGS_PER_SEC) return false;
  times.push(now);
  return true;
};

/** A display name: trimmed, at most 16 characters, never empty. */
export const cleanName = (s: string | null): string => {
  const t = (s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
  return t.length > 0 ? t : 'Chef';
};

/** A chef outfit from a join URL: at most the four known slots, each a short lowercase id. */
export const cleanLook = (raw: string | null): Record<string, string> | undefined => {
  if (raw === null || raw.length > 200) return undefined;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (typeof v !== 'object' || v === null) return undefined;
  const out: Record<string, string> = {};
  for (const k of ['aura', 'hat', 'top', 'apron']) {
    const id = (v as Record<string, unknown>)[k];
    if (typeof id === 'string' && /^[a-z]{2,16}$/.test(id)) out[k] = id;
  }
  return Object.keys(out).length > 0 ? out : undefined;
};

/** A rejoin key from a join URL (a UUID the room handed out in `welcome`), or null. */
export const cleanRid = (raw: string | null): string | null => (raw !== null && /^[0-9a-f-]{36}$/i.test(raw) ? raw : null);
