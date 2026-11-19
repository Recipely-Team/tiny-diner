# Multiplayer research — Tiny Diner online co-op

Researched 2026-11-19. Owner: "without a server can we make it multiplayer". Decision: online co-op through a room code, on a Cloudflare Durable Object (no server we run).

## Why something sits in the middle
Two phones on the internet cannot find each other alone; even WebRTC peer-to-peer needs a signalling point. A Durable Object is that point and also the referee.

## Cloudflare Durable Objects (official docs)
- **One object per room**: `env.ROOMS.idFromName(roomCode)` routes every player of a room to the same object; never one global object (a bottleneck).
- **Hibernatable WebSockets**: `this.ctx.acceptWebSocket(server)`; handlers `webSocketMessage(ws, msg)`, `webSocketClose(ws, code, reason, wasClean)`; `this.ctx.getWebSockets()` lists players. While hibernating, duration is not billed and in-memory state is lost — keep per-player state in `ws.serializeAttachment()` (≤ 16 KB) and the room in the object's SQLite storage. `setTimeout`/`setInterval` prevent hibernation; use `ctx.storage.setAlarm()` for timers (alarms do not repeat; make them idempotent). Ping/pong does not wake the object.
- **Free plan** (resets 00:00 UTC): 100,000 requests/day, 13,000 GB-s/day, SQLite 5 M rows read / 100 k written / 5 GB. A WebSocket connect = 1 request; **incoming messages bill at 20:1**; outgoing messages are free. Over a limit, further operations fail.
- **Budget**: 4 players × 20 msg/s ≈ 345,600 billed requests/day — over the free cap after ~7 h. 2–4 players sending **events** (~1–3 msg/s each) fit easily. Batch outgoing broadcasts every 50–100 ms.
- Limits: 32 MiB message, CPU resets per message (30 s default), soft 1,000 req/s per object.

## Netcode for a tap-to-act cooking game (Gambetta, Fiedler)
- **Authoritative room**: clients send intents (`tap station grill`, `serve seat 2`) with a sequence number; the room validates (station free, plate ready) and broadcasts the result. Prevents two chefs taking the same patty.
- **Prediction only for the local chef**: walk immediately and show the tap; roll back if the room rejects it.
- **Interpolate other chefs** 100–150 ms behind from their latest positions (sent on change, not every frame).
- **Not** snapshot interpolation (bandwidth, 150–350 ms delay) and **not** physics state sync — this game has no physics.
- Shared state (orders, stations, plates, coins) as small versioned events; a late joiner gets one full snapshot.

## Plan
1. `worker/` in this repo: Worker + `DinerRoom` Durable Object (SQLite), routes `POST /rooms` (new 4-letter code), `GET /rooms/:code/ws`.
2. The room runs the day's rules (the same `rules.ts` + a server-side `diner` model) and is the only one that spawns guests and pays coins.
3. Client: lobby (create / join by code / share link via the Recipely host), two chefs in different colours (each player's Recipely chef look), latency indicator, reconnect with the same seat.
4. Load-test 4 players for a full day; check the free-plan request budget.

## Sources
- https://developers.cloudflare.com/durable-objects/best-practices/websockets/
- https://developers.cloudflare.com/durable-objects/platform/limits/
- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/
- https://www.gabrielgambetta.com/client-server-game-architecture.html
- https://www.gabrielgambetta.com/client-side-prediction-server-reconciliation.html
- https://www.gabrielgambetta.com/entity-interpolation.html
- https://gafferongames.com/post/snapshot_interpolation/ · https://gafferongames.com/post/state_synchronization/
