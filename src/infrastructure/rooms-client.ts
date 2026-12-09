import type { RoomsPort } from '@application/ports/rooms-port';
import { SAYS, type CoopEvent, type CoopHandlers, type CoopPlayer, type CoopSession, type Say, type TownPos } from '@domain/coop';
import type { DinerSnap } from '@domain/diner-snap';

/** Where the co-op rooms live (Worker `tiny-diner-rooms`, see worker/). */
const ROOMS = (import.meta.env['VITE_ROOMS_URL'] as string | undefined) ?? (location.hostname === 'localhost' ? 'http://localhost:8788' : 'https://tiny-diner-rooms.recipely.net');

/** Waits between reconnect tries (~30 s in all, then the session ends and says so). */
const RETRY_MS = [500, 1000, 2000, 3000, 5000, 8000, 10_000];
const PING_MS = 5000;
/** No message (not even a pong) for this long means the connection is dead even if not closed. */
const SILENT_MS = 12_000;
const CREATE_TIMEOUT_MS = 8000;
const CREATE_TRIES = 3;

/** Close codes that end the session (no reconnect): host left, room full, no such room, too fast. */
const FINAL: Readonly<Record<number, string>> = { 4410: 'host-left', 4409: 'full', 4404: 'no-room', 4429: 'too-fast' };

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * The game's side of a co-op room (docs/research/multiplayer.md).
 *
 * - **Few messages:** guests send a message per tap; the host sends state ~5 times a second and
 *   events as they happen. The room caps each player (12 messages a second).
 * - **Weak connections:** a ping every 5 s (answered by the room without waking it) finds a dead
 *   socket within 12 s; a dropped socket reconnects with the seat's rejoin key on a short, capped
 *   schedule (never an endless loop), and the room keeps the seat meanwhile.
 * - Opening a room retries a slow or failed request a few times before giving up.
 */
export class Coop implements CoopSession {
  seat = -1;
  private ws: WebSocket | null = null;
  private rid: string | null = null;
  private left = false;
  private ping: ReturnType<typeof setInterval> | null = null;
  private heardAt = 0;

  static async create(): Promise<string> {
    let last: unknown = null;
    for (let i = 0; i < CREATE_TRIES; i++) {
      try {
        const r = await fetch(`${ROOMS}/rooms`, { method: 'POST', signal: AbortSignal.timeout(CREATE_TIMEOUT_MS) });
        if (r.ok) return ((await r.json()) as { code: string }).code;
        last = new Error(`room not created (${r.status})`);
        if (r.status < 500) break;
      } catch (e) {
        last = e;
      }
      await wait(RETRY_MS[i + 1] ?? 1000);
    }
    throw last instanceof Error ? last : new Error('room not created');
  }

  get isHost(): boolean {
    return this.seat === 0;
  }

  join(code: string, name: string, look: object, h: CoopHandlers): void {
    let tries = 0;
    let joined = false;
    let ended = false;
    const end = (why: string): void => {
      if (ended) return;
      ended = true;
      this.stopPing();
      h.ended(why);
    };
    const open = (): void => {
      const q = `name=${encodeURIComponent(name)}&look=${encodeURIComponent(JSON.stringify(look))}${this.rid !== null ? `&rid=${this.rid}` : ''}`;
      const ws = new WebSocket(`${ROOMS.replace(/^http/, 'ws')}/rooms/${encodeURIComponent(code)}/ws?${q}`);
      this.ws = ws;
      let final: string | null = null;
      ws.onopen = () => {
        this.heardAt = Date.now();
        this.startPing(ws);
      };
      ws.onmessage = (e) => {
        this.heardAt = Date.now();
        if (e.data === 'pong') return;
        let m: Record<string, unknown>;
        try {
          m = JSON.parse(String(e.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        switch (m['t']) {
          case 'welcome': {
            const again = joined;
            joined = true;
            if (tries > 0) h.reconnecting(false);
            tries = 0;
            this.seat = Number(m['seat']);
            if (typeof m['rid'] === 'string') this.rid = m['rid'];
            h.welcome(this.seat, again);
            break;
          }
          case 'roster':
            h.roster((m['players'] as CoopPlayer[] | undefined) ?? []);
            break;
          case 'intent':
            h.intent(Number(m['from']), typeof m['station'] === 'string' ? { station: m['station'] } : { seat: Number(m['seat']) });
            break;
          case 'state': {
            const s = m['s'] as { snap: DinerSnap; seats: number[] } | undefined;
            if (s !== undefined) h.state(s.snap, s.seats);
            break;
          }
          case 'event':
            h.event(m['e'] as CoopEvent);
            break;
          case 'say': {
            const w = SAYS.find((x) => x === m['w']);
            if (w !== undefined) h.say(Number(m['from']), w);
            break;
          }
          case 'pos': {
            const n = (k: string): number | null => (typeof m[k] === 'number' && Number.isFinite(m[k]) ? (m[k]) : null);
            const x = n('x');
            const z = n('z');
            const r = n('r');
            if (x !== null && z !== null && r !== null) h.pos(Number(m['from']), { x, z, r, ...(m['sit'] === true ? { sit: true } : {}) });
            break;
          }
          case 'away':
            h.hostAway(true);
            break;
          case 'back':
            h.hostAway(false);
            break;
          case 'end':
            // Act on it now: the close frame can lag behind on a slow connection.
            final = typeof m['why'] === 'string' ? m['why'] : 'ended';
            this.left = true;
            this.stopPing();
            ws.close(1000, 'bye');
            end(final);
            break;
        }
      };
      ws.onclose = (e) => {
        if (this.ws !== ws) return;
        this.stopPing();
        if (this.left) return;
        const why = final ?? FINAL[e.code];
        if (why !== undefined) return end(why);
        const delay = RETRY_MS[tries];
        if (delay === undefined) return end(joined ? 'lost' : 'unreachable');
        if (tries === 0 && joined) h.reconnecting(true);
        tries++;
        setTimeout(() => {
          if (!this.left && !ended) open();
        }, delay);
      };
    };
    open();
  }

  private startPing(ws: WebSocket): void {
    this.stopPing();
    this.ping = setInterval(() => {
      if (Date.now() - this.heardAt > SILENT_MS) {
        ws.close(4001, 'silent');
        return;
      }
      if (ws.readyState === WebSocket.OPEN) ws.send('ping');
    }, PING_MS);
  }

  private stopPing(): void {
    if (this.ping !== null) clearInterval(this.ping);
    this.ping = null;
  }

  send(payload: object): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(payload));
  }

  intent(target: { station?: string; seat?: number }): void {
    this.send({ t: 'intent', ...target });
  }

  state(snap: DinerSnap, seats: readonly number[]): void {
    this.send({ t: 'state', s: { snap, seats } });
  }

  event(e: CoopEvent): void {
    this.send({ t: 'event', e });
  }

  say(what: Say): void {
    this.send({ t: 'say', w: what });
  }

  /** Leaves on purpose: the room frees the seat (and ends, for the host) right away. */
  pos(p: TownPos): void {
    this.send({ t: 'pos', x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100, r: Math.round(p.r * 100) / 100, ...(p.sit === true ? { sit: true } : {}) });
  }

  leave(): void {
    this.left = true;
    this.stopPing();
    const ws = this.ws;
    this.ws = null;
    if (ws?.readyState === WebSocket.OPEN) ws.send('{"t":"leave"}');
    ws?.close(1000, 'bye');
  }
}

/** Co-op rooms on the tiny-diner-rooms Worker. */
export const rooms: RoomsPort = { create: () => Coop.create(), session: () => new Coop() };
