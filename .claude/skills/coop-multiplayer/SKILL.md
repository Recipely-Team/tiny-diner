---
name: coop-multiplayer
description: Online co-op for Tiny Diner — the room-code lobby, the Cloudflare Durable Object room (hibernatable WebSockets, SQLite), the event protocol, prediction and interpolation, and the free-plan message budget. Use when building or changing anything multiplayer: lobby, room worker, messages, sync, reconnect.
---

# Co-op multiplayer (Tiny Diner)

Research and sources: `docs/research/multiplayer.md`. Owner decision (2026-11-19): online co-op via room code, no server we run.

## Architecture (built 2026-11-19)
- `worker/` — Worker `tiny-diner-rooms` with one `DinerRoom` Durable Object per room (`env.ROOMS.idFromName(code)`): `POST /rooms` → `{code}`, `GET /rooms/:code/ws?name=` → WebSocket. Pure rules in `worker/src/protocol.ts` (unit tests in `worker/test/protocol.test.ts`); live end-to-end check: `npm run dev` then `node test/room-live.mjs` (13 checks).
- **Host-authoritative**: seat 0 (the room's creator) runs the day with `Diner` (several `Cook`s: `diner.addCook()`, `diner.tap(target, who)`). The room only routes: host `state`/`event` → every guest; a guest's `intent` → the host, tagged `from: seat`. Guests draw what the host sends. (Chosen over a server-side simulation: the game rules already run in the client, and the room stays tiny.)
- Hibernatable sockets (`ctx.acceptWebSocket`); seat and name in `serializeAttachment`; host leaving sends `{t:'end',why:'host-left'}` and closes guests (4410); a flooding client is closed (4429, `MAX_MSGS_PER_SEC` 12); full room / unknown room refused.
- **Client** (built): `src/systems/coop.ts` (`Coop.create()`, `join`, `intent`, `state`, `event`); `main.ts` co-op section — Play together card, lobby (`showLobby`), host sends `diner.snap()` every 200 ms only when someone else is in the room, guests run `diner.mirror = true` and `diner.apply(snap)`, taps go through `act()`, name tags over chefs, host leaving ends the session. Tests: `tests/coop-mirror.test.ts` (host and mirror agree; a mirror never runs the day; a snapshot < 4 KB). A two-browser check passed (room code → join → start → the guest's tap moves the host's second chef).
- Outfits: each player's Recipely look (from the launch message) travels in the join URL (`look=`, cleaned by `cleanLook`) and the roster; `dressCooks()` in main.ts dresses every chef (`Chef.wear`, own material copies). Guests see their own to-do markers (`todo` per cook in the snapshot).
- Not built yet: the lobby's Claude Design pass, deploying the worker (`npx wrangler deploy` in worker/, then set `VITE_ROOMS_URL` if the URL differs).

## Protocol (as built — JSON)
- Room → a joiner: `{t:'welcome', seat, max}`; to everyone on join/leave: `{t:'roster', players:[{seat,name}]}`; on host exit: `{t:'end', why:'host-left'}`.
- Guest → host (via room): `{t:'intent', station}` or `{t:'intent', seat}` — one message per tap; the room adds `from`.
- Host → guests: `{t:'state', s:{snap, seats}}` every 200 ms while anyone else is in the room (`DinerSnap`, < 4 KB; `seats` maps cook index → seat) and `{t:'event', e}` for `start` (day), `coins` (pop-ups), `menu` (back to the lobby).
- **Budget**: incoming messages bill 20:1 on Workers Free (100 k requests/day). A 4-player day ≈ host 5/s + guests' taps — keep state at ≤ 5/s and never add per-frame messages.

## Client rules
- A guest never simulates: `diner.mirror` skips spawning, timers and the clock; local animation (walking to the reported spot) fills the gaps between snapshots.
- Taps go through `act()`: solo/host → `diner.tap(target, 0)`; guest → `coop.intent(target)`.
- Guests do not save stars or coins; only the host's wallet changes.
- No reconnect loop: a dropped connection ends the session and says so (third-party-limits rule).

## Done means
Two browsers play a day together locally (`npm run dev` in worker/, `vite preview`), the guest's taps move its chef on both screens, tests green (`npx vitest run`, `node worker/test/room-live.mjs`), and the snapshot stays under 4 KB.
