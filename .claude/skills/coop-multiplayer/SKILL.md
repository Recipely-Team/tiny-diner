---
name: coop-multiplayer
description: Online co-op for Tiny Diner — the room-code lobby, the Cloudflare Durable Object room (hibernatable WebSockets, SQLite), the event protocol, prediction and interpolation, and the free-plan message budget. Use when building or changing anything multiplayer: lobby, room worker, messages, sync, reconnect.
---

# Co-op multiplayer (Tiny Diner)

Research and sources: `docs/research/multiplayer.md`. Owner decision (2026-11-19): online co-op via room code, no server we run.

## Architecture
- `worker/` — a Cloudflare Worker with one `DinerRoom` Durable Object per room: `env.ROOMS.idFromName(code)`.
- Hibernatable sockets: `ctx.acceptWebSocket`, `webSocketMessage`, `webSocketClose`; seat/player state in `ws.serializeAttachment` (≤ 16 KB); the room in DO SQLite. No `setTimeout`/`setInterval` in the object — `ctx.storage.setAlarm()` for the day clock and guest arrivals.
- The room is **authoritative**: it spawns guests, owns stations, plates and coins, and validates every intent.

## Protocol (JSON, small, versioned)
- Client → room: `{ v:1, seq, type: 'join'|'tap'|'move'|'leave', ... }` — `tap` names a station or a seat; `move` only when the chef's target changes.
- Room → clients: `{ v:1, ack: seq?, events: [...] }` batched every 50–100 ms; a joiner gets one `snapshot`.
- **Budget rule**: a client sends events, never a per-frame stream. Free plan: 100 k requests/day and incoming messages bill 20:1 — aim ≤ 3 messages/s per player.

## Client
- Predict only the local chef (walk at once, show the tap); roll back on `reject`.
- Other chefs: interpolate 100–150 ms behind their last positions.
- Lobby: create (4-letter code, unambiguous letters), join by code, share link through the Recipely host; reconnect keeps the seat for 60 s.

## Done means
Two browser tabs can play a full day together locally (`wrangler dev`), a dropped tab reconnects, a 4-player day stays under the free-plan budget (count messages), and rules tests cover the room's validation.
