import { DurableObject } from 'cloudflare:workers';
import { MAX_PLAYERS, allow, cleanLook, cleanName, cleanRid, freeSeat, parseClientMsg, route, type Player } from './protocol';

interface Env {
  ROOMS: DurableObjectNamespace;
}

/** A socket can already be closed while the room still lists it; never let one stop a broadcast. */
const send = (w: WebSocket, text: string): void => {
  try {
    w.send(text);
  } catch {
    // closed meanwhile
  }
};
const close = (w: WebSocket, code: number, reason: string): void => {
  try {
    w.close(code, reason);
  } catch {
    // closed meanwhile
  }
};

/** How long a dropped player's seat (and a dropped host's room) is kept for them to come back. */
export const SEAT_GRACE_MS = 45_000;
/** A room nobody is in is removed after this long. */
export const EMPTY_ROOM_MS = 10 * 60_000;

/** A seat held for a player while their phone reconnects. */
interface Held {
  readonly rid: string;
  readonly name: string;
  readonly look?: Readonly<Record<string, string>>;
  /** When the socket dropped; absent while connected. */
  readonly leftAt?: number;
}
type Seats = Record<string, Held>;

/**
 * One co-op room (one Durable Object per room code).
 *
 * - **Hibernatable WebSockets** (`ctx.acceptWebSocket`): an idle room costs no duration; each
 *   player's seat lives in the socket attachment and in storage (`seats`), so both survive.
 * - **Weak connections**: the client pings (`ping` → `pong`, answered without waking the room) and
 *   reconnects with its rejoin key `rid`; the room keeps that seat for `SEAT_GRACE_MS`. A dropped
 *   host pauses the room (`away`) instead of ending it; only a host gone past the grace, or one who
 *   leaves on purpose (`leave`), ends it.
 * - **Refusals are explained**: the socket opens and closes at once with `end` + a 44xx code, so a
 *   phone can tell "no such room" from a bad connection.
 * - **The host runs the day**; the room only routes: host state/events → guests, guest intents →
 *   host (tagged with the guest's seat). A per-client rate cap keeps the free-plan budget.
 */
export class DinerRoom extends DurableObject<Env> {
  private rates = new Map<WebSocket, number[]>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.endsWith('/create')) {
      await this.ctx.storage.put('created', Date.now());
      await this.ctx.storage.setAlarm(Date.now() + EMPTY_ROOM_MS);
      return new Response('ok');
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', { status: 426 });
    const pair = new WebSocketPair();
    const server = pair[1];
    const refuse = (code: number, why: string): Response => {
      server.accept();
      send(server, JSON.stringify({ t: 'end', why }));
      close(server, code, why);
      return new Response(null, { status: 101, webSocket: pair[0] });
    };
    if ((await this.ctx.storage.get('created')) === undefined) return refuse(4404, 'no-room');
    const seats = (await this.ctx.storage.get<Seats>('seats')) ?? {};
    const rid = cleanRid(url.searchParams.get('rid'));
    const live = this.players().map((p) => p.seat);
    // A player coming back gets their own seat; their old socket (if the room still has it) goes.
    let seat = Number(Object.keys(seats).find((s) => rid !== null && seats[s]?.rid === rid) ?? -1);
    if (seat >= 0) {
      for (const w of this.ctx.getWebSockets()) if ((w.deserializeAttachment() as Player | null)?.seat === seat) close(w, 4000, 'replaced');
    } else {
      const held = Object.entries(seats).filter(([, h]) => h.leftAt !== undefined && Date.now() - h.leftAt < SEAT_GRACE_MS).map(([s]) => Number(s));
      const free = freeSeat([...live, ...held]);
      if (free === null) return refuse(4409, 'full');
      if (free === 0 && Object.keys(seats).length > 0) return refuse(4410, 'host-left');
      if (free !== 0 && seats['0'] === undefined) return refuse(4410, 'host-left');
      seat = free;
    }
    const look = cleanLook(url.searchParams.get('look'));
    const me: Player = { seat, name: cleanName(url.searchParams.get('name')), ...(look !== undefined ? { look } : {}) };
    const myRid = rid ?? crypto.randomUUID();
    seats[String(seat)] = { rid: myRid, name: me.name, ...(look !== undefined ? { look } : {}) };
    await this.ctx.storage.put('seats', seats);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(me);
    send(server, JSON.stringify({ t: 'welcome', seat, max: MAX_PLAYERS, rid: myRid }));
    if (seat === 0) this.broadcast(JSON.stringify({ t: 'back', seat: 0 }), server);
    this.broadcastRoster();
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== 'string') return;
    let times = this.rates.get(ws);
    if (times === undefined) {
      times = [];
      this.rates.set(ws, times);
    }
    if (!allow(times, Date.now())) {
      close(ws, 4429, 'too many messages');
      return;
    }
    const from = ws.deserializeAttachment() as Player | null;
    if (from === null) return;
    if (raw === '{"t":"leave"}') {
      await this.leave(ws, from, true);
      return;
    }
    const msg = parseClientMsg(raw);
    if (msg === null) return;
    const r = route(from, msg);
    if (r === null) return;
    const text = JSON.stringify(r.payload);
    for (const other of this.ctx.getWebSockets()) {
      if (other === ws) continue;
      const p = other.deserializeAttachment() as Player | null;
      if (p === null) continue;
      if (r.to === 'others' || (r.to === 'host') === (p.seat === 0)) send(other, text);
    }
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    this.rates.delete(ws);
    const p = ws.deserializeAttachment() as Player | null;
    close(ws, code === 1005 || code === 1006 ? 1000 : code, 'bye');
    if (p === null || code === 4000) return;
    await this.leave(ws, p, code === 1000);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws, 1011);
  }

  /** The grace ran out: a host still gone ends the room; seats nobody came back to are freed. */
  async alarm(): Promise<void> {
    if ((await this.ctx.storage.get('created')) === undefined) {
      await this.ctx.storage.deleteAll();
      return;
    }
    const seats = (await this.ctx.storage.get<Seats>('seats')) ?? {};
    const now = Date.now();
    const live = new Set(this.players().map((p) => p.seat));
    const host = seats['0'];
    if (live.size === 0 && (host === undefined || host.leftAt === undefined || now - host.leftAt >= SEAT_GRACE_MS)) {
      await this.end();
      return;
    }
    if (host?.leftAt !== undefined && !live.has(0) && now - host.leftAt >= SEAT_GRACE_MS) {
      await this.end();
      return;
    }
    let changed = false;
    for (const [s, h] of Object.entries(seats)) {
      if (s !== '0' && h.leftAt !== undefined && !live.has(Number(s)) && now - h.leftAt >= SEAT_GRACE_MS) {
        delete seats[s];
        changed = true;
      }
    }
    if (changed) await this.ctx.storage.put('seats', seats);
    const next = Object.values(seats).map((h) => (h.leftAt ?? Infinity) + SEAT_GRACE_MS).reduce((a, b) => Math.min(a, b), Infinity);
    if (next !== Infinity) await this.ctx.storage.setAlarm(Math.max(now + 1000, next));
  }

  /** A player left (on purpose) or dropped (seat kept for the grace). */
  private async leave(ws: WebSocket, p: Player, onPurpose: boolean): Promise<void> {
    if (p.seat === 0 && onPurpose) {
      await this.end(ws);
      return;
    }
    const seats = (await this.ctx.storage.get<Seats>('seats')) ?? {};
    const held = seats[String(p.seat)];
    if (onPurpose) delete seats[String(p.seat)];
    else if (held !== undefined) seats[String(p.seat)] = { ...held, leftAt: Date.now() };
    await this.ctx.storage.put('seats', seats);
    if (!onPurpose) await this.ctx.storage.setAlarm(Date.now() + SEAT_GRACE_MS);
    close(ws, 1000, 'bye');
    if (p.seat === 0) this.broadcast(JSON.stringify({ t: 'away', seat: 0 }), ws);
    this.broadcastRoster(ws);
  }

  private async end(except?: WebSocket): Promise<void> {
    for (const other of this.ctx.getWebSockets()) {
      if (other === except) continue;
      send(other, JSON.stringify({ t: 'end', why: 'host-left' }));
      close(other, 4410, 'host left');
    }
    if (except !== undefined) close(except, 1000, 'bye');
    // New joins see "no such room" at once; the storage goes a little later, once the closes are out.
    await this.ctx.storage.delete(['created', 'seats']);
    await this.ctx.storage.setAlarm(Date.now() + 5000);
  }

  private players(except?: WebSocket): Player[] {
    return this.ctx
      .getWebSockets()
      .filter((w) => w !== except && w.readyState === WebSocket.OPEN)
      .map((w) => w.deserializeAttachment() as Player | null)
      .filter((p): p is Player => p !== null);
  }

  private broadcast(text: string, except?: WebSocket): void {
    for (const w of this.ctx.getWebSockets()) if (w !== except) send(w, text);
  }

  private broadcastRoster(except?: WebSocket): void {
    this.broadcast(JSON.stringify({ t: 'roster', players: this.players(except) }), except);
  }
}
