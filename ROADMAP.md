# Tiny Diner → Recipely Town — Roadmap

> **Status:** Draft — awaiting product-owner approval. No feature work starts before approval.
> **Last reviewed:** 2026-11-21
> **Inputs:** `RECIPLY_TOWN_ROADMAP_DRAFT.md` (strategy draft, 2026-11-21), the review brief, a code audit of this repo, `recipely-chefs-diner/worker`, the Recipely app's Games hub and the Recipely backend's games routes.
> **Rule kept from the draft:** multiplayer is a core asset. Everything below extends the existing co-op rooms; there is no second room system, account system, inventory or currency.

---

## 1. What exists today (verified in code)

### 1.1 The game
| Area | Fact | Evidence |
|---|---|---|
| Engine | Three.js + Vite + TypeScript, one page, orthographic diorama camera | `src/main.ts` (renderer, `fit()`), `src/world/kitchen.ts` |
| Play | 10 days, 9 recipes, grill/board/plate/trash stations, tap-to-act chef with a tap queue, VIP guests | `src/game/rules.ts` (`DAYS`, `RECIPES`), `src/game/diner.ts` (`Diner.tap`, `QUEUE_MAX`) |
| Difficulty | Easy/Normal/Hard scale patience, guest pace, goals | `rules.ts` `DIFFICULTY`, `withDifficulty` |
| Co-op scaling | Guest pace and goals scale with 1–4 cooks; 3+ cooks open two café-table seats | `rules.ts` `withPlayers`; `kitchen.ts` seats 3–4; `diner.ts` `day.seats` |
| Economy | Coins per day → "savings"; 4 upgrades (`modsFor`); 6 decor items | `main.ts` (`readSavings`, `readOwned`, `DECOR_KEY`), `rules.ts` `UPGRADES`, `src/world/decor.ts` |
| Identity in game | Recipely chef outfit (aura/top/apron/hat colours) and display name arrive in the Game Kit `launch` message | `main.ts` host bridge (`m.payload.chef`, `m.payload.player`), `src/world/chef-look.ts` |
| Languages | 14 locales with parity tests | `src/i18n/`, `tests/i18n.test.ts` |
| Tests | 27 rule/i18n tests (game), 7 protocol tests (worker) | `tests/`, `worker/test/` |
| Performance | Pixel ratio cap 2 + antialias, adaptive floor 1.5, baked shadow map, merged static meshes; desktop ~8 ms/frame, phone-size emulation ~19 ms (software GL) | `main.ts` (`PIXEL_CAP`, `adaptQuality`, `bakeShadows`), `src/world/merge-static.ts`, `docs/research/performance.md` |
| Hosting | Cloudflare Pages `recipely-tiny-diner`, served at `tiny-diner.recipely.net` (pages.dev is blocked by Turkish carriers) | `public/_headers`; Pages custom domain (2026-11-21) |

### 1.2 Multiplayer (traced end to end)
- **Transport:** Worker `tiny-diner-rooms` + one Durable Object `DinerRoom` per 4-letter code, hibernatable WebSockets, served at `tiny-diner-rooms.recipely.net`. `worker/src/index.ts`, `worker/src/room.ts`, `worker/wrangler.toml`.
- **Lifecycle:** `POST /rooms` creates a code (`storage.put('created')`); players join over `GET /rooms/:code/ws?name&look`; seat 0 is the host; max 4 seats (`protocol.ts` `MAX_PLAYERS`, `freeSeat`).
- **Authority:** the **host's device runs the whole day** (`Diner` simulation in `main.ts`). The room only routes: guest `intent` (tap) → host; host `state` (full `DinerSnap`, ~5/s, `STATE_EVERY_MS = 200`) and `event` → guests. Guests mirror (`Diner.apply`). The room's own rules are not run on the server — this differs from `docs/research/multiplayer.md`, which planned a room-authoritative model.
- **Limits:** 12 messages/s per client (`protocol.ts` `allow`), names/looks sanitised (`cleanName`, `cleanLook`), origin allowlist (`ALLOWED_ORIGIN`).
- **Host leaves:** room ends for everyone (close code 4410, storage deleted). **Guest disconnect:** removed from roster; **no reconnect or rejoin** (`coop.ts` "never retries"; `onclose` ends the session).
- **Rewards:** each device adds the day's coins to its own local savings; nothing is checked by a server.
- **Gap found:** a room that is created but never joined keeps its `created` key forever (no alarm or cleanup).

### 1.3 Persistence and identity
- **Tiny Diner stores everything in the WebView's `localStorage`:** savings, upgrades, decor, best stars per day, difficulty, co-op name (`main.ts` lines using `localStorage`). Progress is per device, can be wiped with app data, and can be edited by the player.
- **The Recipely app already sends identity** to every game: a signed game token (`t`) for signed-in users and a device guest id (`g`) in the URL fragment (`recipely/src/presentation/app/games/play/hooks/use-game-launch-url.ts`). The backend mints it at `POST /api/v1/games/:gameId/session` and serves the player at `GET /games/v1/me` (`recipely-backend/src/presentation/routes/games/games.routes.ts`). **Tiny Diner ignores both today.**
- **A server-side save system already exists — in Chef's Diner:** `recipely-chefs-diner/worker` verifies the Recipely token (ES256 via JWKS, `recipely-token.ts`), supports guests and guest→account save migration (`api.ts` `session`, `store.moveSave`), keeps saves in D1 (`migrations/0001_init.sql`: `players`, `saves`, `scores`), and decides the economy on the server (`economy.ts`: coins only grow through `collect` with an 8-hour cap and rate-limited `serve`). It is deployed as `chefs-diner-api` but **points at the dev backend** (`RECIPELY_JWKS_URL = dev-api…`) and its game was never launched.

### 1.4 Analytics
- **None in the game.** No events are recorded anywhere. Retention, session length and co-op participation are **unknown**. (The Recipely app has its own Firebase Analytics; game screens are not instrumented beyond opening the Games hub.)

### 1.5 Known debt
- Monolithic `src/main.ts` (~770 lines: UI cards, co-op glue, HUD loop).
- Host-authoritative co-op: a host with a slow phone slows everyone; host can cheat; host leaving ends the round.
- Web Games page frames only `*.pages.dev` (app `firebase.json` CSP) — games on `recipely.net` load in the phone apps only until a web deploy.

---

## 2. Audit of the draft (Keep / Modify / Defer / Drop)

| Draft item | Verdict | Why |
|---|---|---|
| One persistent identity, no second account/save system | **Keep — and reuse Chef's Diner's** | The token + guest id already arrive; Chef's Diner's worker already verifies tokens, migrates guest saves and keeps a server economy. Building another would violate the draft's own rule. |
| Offline diner income | **Modify** | Reuse `collect` (server-decided, capped). Show it as guests' tips waiting in the jar, not abstract income. |
| Garden with timestamp growth | **Keep, small** | Fits the server-timestamp model exactly (`plantedAt`, `readyAt`, validated on harvest). Must live in the existing 3D diner (a planter strip on the street side), not a new scene. |
| Crops feeding cooking | **Keep — this is the core change** | Today ingredients are infinite crates; garden produce should make better/special dishes (bonus tips, special orders), never block the basic day. |
| Cookbook/collection | **Keep** | 9 recipes exist; discovery of new combinations is cheap and fits `RECIPES`. |
| Randomised "packs" (from the earlier chat proposal) | **Drop** | Transparent, earnable rewards only (draft §Pillar E). |
| Rotating market with rare seeds | **Defer** | Only after the garden loop proves fun; must never gate core ingredients. |
| Decoration + visible upgrades | **Keep** | Already exists (`UPGRADES`, `decor.ts`); move ownership to the server save. |
| Friend visits | **Modify** | First version: **read-only async visit** = load a friend's saved diner and render it (cheap D1 read). No live shared 3D world, no mutations except one capped, server-validated gift per day. |
| Co-op Restaurant Rush with roles | **Keep — deepen what exists** | The rush already exists. Add roles that matter (grill / board / plating / serving), reconnect, and server-granted capped rewards. |
| Moving co-op simulation into the Durable Object | **Defer** | Correct long term (fairness, host-leave), but it keeps the object awake for every round (duration quota) and is a rewrite of `diner.ts`. Revisit with data. |
| Weekly/seasonal live events | **Defer to after retention data** | Start with one manual themed week; no event engine. |
| Referral program | **Defer** | No deep-link join exists yet; build "invite to my room" link first (Phase 3), referral rewards much later. |
| Dish → real Recipely recipe link | **Modify** | Recipely recipes are AI-generated and do not map 1:1 to game dishes. Use an optional "Find recipes like this" search link into the app, never a mandatory task. |
| Cloudflare Free capacity claims | **Modify** | See §5 — the co-op room duration, not requests, is the first limit; requests per check-in must be designed down. |
| "4–6 working days" estimate | **Drop** | Replaced by per-phase estimates in §7 with confidence levels. |
| Daily Dish guess-the-recipe puzzle | **Dropped earlier (owner)** | Users cannot guess AI-generated recipes. |
| 3D outfits converted from the app chef | **Parked (owner)** | Too costly for the value; colour-only outfits stay. |

---

## 3. Product pillars and core loop

**Pillars:** (1) a diner you own and shape, (2) cooking that feels great in your hands, (3) funny, fair co-op with friends, (4) always one more thing to discover — never a chore.

**Core loop (vertical slice):**
plant → grow while away → harvest → cook a day (solo or co-op) with fresh produce → special orders pay more → coins and cookbook entries → visible upgrade/decor → plant again.

**Rhythms:** quick check-in (harvest, collect tips, replant, one upgrade: 2–5 min) and a day/rush (2–3 min, solo or 2–4 players). Both write to the same save.

**First session (target):** play Day 1 as today (already teaches by doing) → results show "your tips are in the jar" → plant one seed in the planter → one decor choice → optional "Play together". Measure every step (§6).

**Not punitive:** no streak loss, crops never die, offline income capped generously, missed market items return later.

---

## 4. Architecture plan (extends what exists)

### 4.1 State by lifetime and owner
| State | Lives in | Owner / authority |
|---|---|---|
| Player + home diner (coins, upgrades, decor, garden plots with `plantedAt`/`readyAt`, cookbook, best stars) | D1 `saves` row, versioned | Game Worker (server-validated) |
| Live co-op round (positions, stations, plates, timers, round score) | Host device + room relay | Host device (as today) |
| Round rewards | Granted by the Worker | Server, capped per player per day, idempotent by round id |
| Live-ops config (crop catalogue, special orders, event theme) | Static JSON on Pages | Read-only |

### 4.2 One backend, not two
Evolve `chefs-diner-api` into **the** Recipely Town game API (rename later), reusing `recipely-token.ts`, `session`, `moveSave` and `economy.ts` patterns. Chef's Diner as a separate product is folded into Recipely Town (**Open Decision D1**). Switch its JWKS/issuer from dev to production before any player uses it (**blocking**). Tiny Diner reads `t`/`g` from the URL fragment exactly as Chef's Diner does.

### 4.3 Server-authoritative actions
`session` (load + collect in one call), `plant`, `harvest` (rejects if `now < readyAt`), `buy` (upgrade/decor), `roundReward` (idempotent by `roundId`, capped), `visit` (read a friend's diner by share code), `gift` (1/day, capped). Each mutating call carries an idempotency key; D1 writes use the save `version` for optimistic concurrency.

### 4.4 Co-op changes (same room system)
1. **Reconnect:** keep a seat for 30 s after a drop (seat + name in the socket attachment already), rejoin with the same seat; host gets a fresh `roster` and re-sends a full snapshot.
2. **Host leaves mid-round:** end the round gracefully, every player keeps the coins earned so far (server reward call), offer "open a new room".
3. **Round id + reward:** the host announces `roundId` in the `start` event; each player claims their share once from the Worker (cap per day).
4. **Stale rooms:** set a storage alarm on create; delete rooms nobody joined within 10 minutes.
5. **Fewer messages:** send state on change + 5/s cap (already capped), compact deltas later if needed.

### 4.5 Graceful degradation
If the game API or a quota fails: play continues with a local cache of the save; mutations queue and sync later; co-op shows "back at 03:00" when the room quota is exhausted; nothing is lost or duplicated (idempotency keys).

---

## 5. Cloudflare Free capacity (official docs checked 2026-11-21)

Free plan, resets 00:00 UTC (03:00 Istanbul); over a limit, operations **fail with errors — no charges**:
Workers 100,000 requests/day, 10 ms CPU per request · D1 5 M rows read, 100,000 rows written per day, 5 GB · Durable Objects 100,000 requests/day (incoming WebSocket messages billed 20:1, outgoing free), 13,000 GB-s duration/day at 128 MB per active object · KV 100,000 reads, 1,000 writes per day · Pages static requests and bandwidth unlimited, 500 builds/month.
Sources: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) (read 2026-11-21).

### 5.1 Co-op room cost (from the current code)
Assumptions: 4 players, one day ≈ 140 s incl. intro; host sends 5 state msgs/s; each guest ~1 tap/s; the object stays awake for the whole round because messages arrive every 200 ms.
- Requests ≈ (700 host + 420 guest messages) / 20 + 4 connects + 1 create ≈ **61 per round** → ~1,600 rounds/day.
- Duration ≈ 140 s × 0.125 GB = **17.5 GB-s per round** → **~740 rounds/day**. **Duration is the binding limit.**
- Unknown: real round length distribution, lobby idle time (hibernates), reconnect traffic. Measure with room-level counters (§6).

### 5.2 Home-diner API cost (proposed design)
Assumption per check-in: 1 `session` call (reads ~3 rows, writes 1–2) + 1–2 mutating calls (plant/harvest/buy: 1 row each) → ~3 Worker requests, ~4 rows written.
| DAU (assumed 2 check-ins + 1 round reward/day) | Worker requests/day | D1 rows written/day | Fits Free? |
|---|---|---|---|
| 1,000 | ~7,000 | ~10,000 | Yes, large headroom |
| 5,000 | ~35,000 | ~50,000 | Yes, ~50 % of the write cap |
| 10,000 | ~70,000 | ~100,000 | **At the write cap** — batch writes (one save write per check-in) or move to the paid Workers plan |
These are models, not forecasts; replace with measured per-player numbers after Phase 1.

**Trigger for change:** when any daily quota passes 60 % on 3 days in a week → reduce calls first (batching, caching), then present the paid plan to the owner as a decision (owner rule: no spending without a decision).

---

## 6. Analytics plan (none exists today)

**North Star:** Weekly Engaged Players — unique players with ≥ 1 meaningful action in a week (completed day, harvest, purchase, completed co-op round). Social play tracked as its own dimension.

**Minimal events** (written by the game API as daily aggregate counters per cohort in D1 — no personal data, no third-party SDK in the game): `session_start`, `day_completed` (day, stars, solo/coop, players), `onboarding_step` (1–5), `crop_planted`, `crop_harvested`, `special_order_served`, `purchase`, `room_created`, `room_joined`, `round_completed`, `round_abandoned`, `reconnect_ok/failed`, `visit`, `invite_opened`, `save_failed`, plus client perf samples (median frame time, device class).

**Reports:** D1/D7/D30 cohort retention (by platform, new vs returning, co-op vs solo), onboarding funnel, garden activation, crop→cooking conversion, co-op participation and repeat co-play, invite→qualified play, active days/week.

**Benchmarks are context only.** Draft cites GameAnalytics (Oct 2026, games ≥ 10k MAU): median D1 20.78 %, D7 3.80 %, D30 0.87 %; 75th percentile 28.32 / 6.90 / 2.00 % ([GameAnalytics Benchmarks Hub](https://www.gameanalytics.com/benchmarks-hub), not re-verified here). Set our targets only after two weeks of our own cohorts.

---

## 7. Phased roadmap

Estimates are in **focused work sessions** (one session ≈ one long working day of agent work like 2026-11-21), after this audit. Confidence noted. Art, real-device QA and balancing are included.

### Phase 0 — Audit ✅ (this document)
Exit gate met when the owner approves this roadmap and the Open Decisions in §8.

### Phase 1 — Foundations (no new gameplay)
- Tiny Diner reads `t`/`g`; game API (from `chefs-diner-api`) switched to production JWKS; save moves from `localStorage` to the server with a one-time import of existing local progress.
- Aggregate analytics counters + a tiny report page; room counters in `DinerRoom`.
- Room fixes: stale-room alarm, reconnect with seat, graceful host-leave.
- Split `main.ts` into title/co-op/results modules (no behaviour change).
- **Multiplayer:** unchanged gameplay; rewards still local until Phase 2's server reward.
- **Exit gate:** progress survives reinstall/sign-in on a second device; existing co-op passes a 4-client disconnect test; 2 weeks of baseline metrics.
- **Estimate:** 3–5 sessions (medium confidence; the Chef's Diner worker cuts the risk).

### Phase 2 — Vertical slice: garden → cooking → reward
- Claude Design art pass first (planter strip, 3–4 crops, harvest/collect moments).
- 3–4 crops with server timestamps; harvested produce in the pantry; "fresh" special orders paying more in the existing day; tips jar (capped offline income); cookbook entries; one visible upgrade reward; server-granted round rewards (idempotent `roundId`).
- **Multiplayer:** in co-op the host's pantry is used; every player earns their own capped reward; guests' gardens untouched.
- **Exit gate:** playtest group (owner + family + testers) returns on 3+ days unprompted; no duplication/loss in disconnect tests; phone frame time within budget (§7.1).
- **Estimate:** 5–8 sessions (low–medium confidence; art and balancing dominate).

### Phase 3 — Co-op depth and friends
- Roles in the rush (grill / board / plating / serving) with a light role picker; team special order needing every role; rematch button; invite link that opens the app's game straight into the room (app deep link + Game Kit `launch` payload with the room code).
- Read-only friend visits by share code; one capped gift per day.
- **Exit gate:** repeat co-play rate measurable and rising across two weekly cohorts; reconnect success ≥ 95 % in tests.
- **Estimate:** 5–7 sessions (low confidence; needs an app release for the deep link).

### Phase 4 — Collections, expression, progression depth
Cookbook completion goals, more decor sets, crop mastery, currency sinks; market rotation only if Phase 2 data shows demand. **Estimate:** unknown until Phase 2 data.

### Phase 5 — First small event
One themed week (e.g. Pizza Week) driven by a static JSON file: themed orders, an earnable decor item, a shared team goal; shareable result card. **Estimate:** 2–3 sessions.

### Phase 6 — Acquisition, Phase 7 — LiveOps
Only after retention is healthy: invite rewards for qualified play, creator kit, Recipely cross-links; sustainable cadence. Re-check Cloudflare quotas before any campaign.

### 7.1 Real-device test matrix and budgets
Devices: a low-end Android (2–3 GB RAM), a mid Android, an older iPhone (A13-class), a recent iPhone; portrait and landscape; Wi-Fi and Turkish mobile data.
Budgets (to confirm by profiling): first playable ≤ 4 s on mid devices over 4G; median frame ≤ 16.7 ms on mid, ≤ 33 ms on low; no thermal throttling drop below 30 fps after 15 minutes; JS heap ≤ 150 MB; co-op traffic ≤ 30 KB/s per guest.

---

## 8. Open decisions (owner)

| # | Decision | Recommendation |
|---|---|---|
| D1 | Fold Chef's Diner into Recipely Town (its worker becomes the shared game API)? | Yes |
| D2 | Approve server-side saves for Tiny Diner (guest saves move to the account on sign-in) | Yes |
| D3 | Keep host-authoritative co-op for now (defer server simulation)? | Yes, revisit after metrics |
| D4 | Playtest group for Phase 2 exit (who, how many) | Owner + family + existing testers |
| D5 | Is a paid Cloudflare plan ever acceptable, and at what quota level? | Decide when §5 trigger fires |
| D6 | Monetisation in Recipely Town (none / cosmetics only / tied to Recipely Premium) | None until Phase 4 |
| D7 | App release for the room deep link (Phase 3) | Bundle with the next app release |
| D8 | Name: "Recipely Town" vs keep "Tiny Diner" | Keep Tiny Diner until the garden ships |

## 9. Risk register
| Risk | Mitigation |
|---|---|
| Save migration loses local progress | One-time import with a backup copy kept locally; tests with real devices |
| Free quota exhaustion (room duration first) | Counters + 60 % trigger; degrade co-op only |
| Host cheating / host leave | Capped server rewards; graceful end; server simulation later |
| Feature sprawl | Phase exit gates; non-goals below |
| Idle loop becomes a chore | Generous caps, no decay, no streak loss |
| Phone heat/frame drops | Device matrix + sustained-play test each phase |
| Production token setup (JWKS) missing | Checked 2026-11-21: `https://api.recipely.net/.well-known/jwks.json` answers 200; still verify a real production token end to end in Phase 1 |
| GitHub suspended (no commits/CI) | Work stays local; ship via Cloudflare deploys; commit when restored |

## 10. Non-goals for the first public milestone
Seamless open town · live shared 3D visits · server-side co-op simulation · dozens of crops or a rarity economy · random packs · guilds, chat, leaderboards · event engine · monetisation · 3D outfit models.

## 11. Recommendation
**Build Phase 1 first** — real saves on the existing identity, analytics, and co-op reliability. Without them nothing later can be measured or trusted. Then the garden vertical slice. **Do not build** the market, events, referral or a town map yet.

## 12. Change log vs the draft
- Replaced assumptions with verified facts: saves are local-only; co-op is host-authoritative relay without reconnect; identity token is sent but unused; a reusable server save system exists in Chef's Diner.
- Made "reuse Chef's Diner's worker" the persistence path (the draft required one system; the code shows which).
- Re-modelled capacity from the real message rates: room duration (~740 four-player rounds/day) is the first Free limit, not requests.
- Moved analytics into Phase 1 (none exists).
- Changed friend visits to read-only async snapshots; dish→recipe link to an optional search; dropped random packs; deferred market, events, referral.
- Replaced the "4–6 days" estimate with per-phase estimates and confidence.

## 13. References (read 2026-11-21 unless noted)
Cloudflare: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) · [DO WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/).
Market/design context: [Grow a Garden](https://en.wikipedia.org/wiki/Grow_a_Garden) · [AppMagic friendslop 2025](https://appmagic.rocks/blog/friendslop-steam-games-2025) · [Aggro Crab on Peak](https://www.gamedeveloper.com/business/peak-co-developer-aggro-crab-shares-lessons-in-friendslop) · [AppMagic casual H1 2026](https://appmagic.rocks/research/casual-report-H12026) · [Mistplay puzzle trends](https://business.mistplay.com/resources/puzzle-game-trends) · [GameAnalytics Benchmarks Hub](https://www.gameanalytics.com/benchmarks-hub) (cited by the draft, not re-verified).
