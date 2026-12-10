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
**Owner requirements added 2026-11-23:** (1) a player complained of a weak connection when opening a room — co-op must survive drops; (2) **the room is the user's farm**: visitors see the host's farm (decor now, garden in Phase 2); (3) **every player keeps their own data**: a visitor's level, coins and items are their own, and what they earn in a friend's farm goes into their own save; (4) **saves belong to users, not games** — every game plays on the user's one save (shared: name, coins, farm; per game: its own stats).

**Status 2026-11-23 — DEPLOYED:** one save per user in `user_saves` on the games API (`games-api.recipely.net`, worker in recipely-chefs-diner; per-game adapters in `src/games.ts`); prod `a:` + dev `d:` issuers, device import, events, retention, `/api/report` (key in `~/.recipely-games-report-key`). Tiny Diner `systems/progress.ts`; co-op rejoin + 45 s grace + ping + explained refusals; the room is the host's farm; co-op coins split per chef into each player's own save. Live two-player test 12/12. **Backend change on disk only (needs GitHub):** one games-wide player id per user + `lsub` (the old per-game id; the API moves that save). Until it ships, a signed-in user's save is per game. `main.ts` split into `app/` + `screens/` (deployed). **Phase 2 server round rewards done early** (deployed): `POST /api/reward` pays once per round id, ≤ 8 coins/s since the last reward (5-min window); a Tiny Diner save can only spend coins; the client queues rewards on the device until paid. Live e2e 13/13. Remaining: backend release (GitHub), two weeks of baseline metrics.

**Phase 2 garden — DEPLOYED 2026-11-23:** Claude Design board "Board · Tiny Diner Garden" → `docs/garden-spec.md`; server `garden.ts` (3 plots, lettuce 10 min ×3, tomato 30 min ×3, wheat 2 h ×2, harvest refused before `readyAt`, pantry cap 99) in the user's farm, shared by every game; `POST /api/garden/plant|harvest`; round rewards take `fresh` produce from the pantry (+4 coins each, inside the reward cap). Game: `world/garden.ts` beds + crops from primitives, `screens/garden.ts` (Plant / countdown / Harvest bubbles, picker card), pantry chip, Fresh badge on orders. Tips jar DEPLOYED 2026-11-24: farm-level, server time, 0.3 coins/min + 0.1 per upgrade + 0.05 per decor, capped at 4 h; `POST /api/tips/collect`; 3D jar on the service counter fills; title "Collect tips +N". Built from the garden board's spec without a new Claude Design pass (weekly limit at 76 %) — **design check pending** after the reset. Owner-reported fix DEPLOYED 2026-11-24: one wrong ingredient no longer costs the whole plate — tap its own place to take it back off (box / empty grill, keeps cooking / empty board, stays chopped), and the bin removes the top item only; the tutorial points at the extra ingredient. Cookbook + star gifts DEPLOYED 2026-11-24 (cookbook per recipe in Tiny Diner's own save, server keeps it; every 6 total stars gives the next unowned decor free; title "Cookbook" card). Phase 2 build items done — next: playtest (owner + family + testers), then design checks for the tips jar after the Claude Design reset.

**Architecture — DEPLOYED 2026-11-23 (owner: use Recipely's DDD / Clean Architecture + lint):** `src/domain|application|infrastructure|presentation` + `src/composition.ts`; ESLint (typescript-eslint type-checked), `scripts/check-structure.mjs` (layer imports, pure inner layers, ≤300-line presentation files), `npm run check` gates `npm run build`. See `docs/architecture.md`. Diner split DONE same day: kitchen rules pure in `domain/kitchen/` (tested), Diner 620 → 297 lines, KNOWN_DEBT empty; 4 tutorial hints that were hard-coded English are now translated in 14 languages.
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

### 7.2 Research additions (2026-11-26)
Web research on retention, cozy design, co-op, accessibility and quotas. Each finding names where it lands. The sources are mostly industry blogs and company A/B posts, not peer-reviewed studies, so treat the numbers as directions, not targets.

| # | Finding | Lands in | Change |
|---|---|---|---|
| R1 | D1 retention is set almost entirely by onboarding (FTUE); D7 by the core loop's depth and return reasons. Casual medians quoted: D1 ≈ 22–35 %, D7 ≈ 3–4 % (definitions differ between sources; compare like with like). | Phase 2 exit gate | Measure the **time to the first served guest** and D1/D7 from the existing events. Target: first guest served in under 60 s. **Title menu simplified 2026-11-26:** one main action (Open Day), a row of four tiles (Together / Garden / Cookbook / Upgrades), the pitch shown only to new players, and tips as a chip beside the savings. |
| R2 | Cozy design means *safety*: a player can be vulnerable without consequence. Too many small daily tasks turn coziness into pressure. Critics single out idle loops as the place where cozy games turn exploitative. | All phases (non-goal list) | Keep the rules: **no decay, no streak loss, no wilting crops, no FOMO timers**. Never more than three things asking for attention on the title screen. |
| R3 | Rigid streaks hurt and "slack" motivates more than strict rules (Duolingo's streak freezes, citing Penn/UCLA research; it reports +3.3 % D14 from a gentler streak). | Phase 4 | If a daily reason to return is ever added, make it a **welcome-back gift that grows with time away** (capped), never a streak that resets. |
| R4 | Offline caps: Egg, Inc. caps at 2 h. Players of a farm game complained about a 3 h cap because a night's sleep earned nothing. | Tips jar (deployed, 4 h cap) | **D9:** raise the tips cap to 10 h so an overnight absence pays, keeping the per-minute rate (the daily total barely moves because the jar can only be emptied a few times a day). |
| R5 | Overcooked: communication is the core co-op skill; its kitchen layouts force coordination; fixed asymmetric roles fall into a predictable pattern; co-op added on as an afterthought tends to become a race for loot. | Phase 3 | **Soft roles instead of a role picker:** stations glow for whoever is closest, and the team special order needs two stations at once. Add **quick pings** (Need bun! / On it! / Thanks!) instead of chat: safe for families, works across 14 languages. Rewards are shared per round, never raced for. |
| R6 | Casual games add social features in stages: a simple foundation first, deeper co-op months later. Gifting duplicates to friends is a proven light touch. | Phase 3 → 4 | Keep Phase 3 to invite link + read-only visit + one gift per day. Clubs or guilds only after the Phase 3 cohort data. |
| R7 | Game Accessibility Guidelines, *basic* level: game speed option, choice of difficulty, all settings saved, readable default font, simple language, start without deep menus, a way to send accessibility feedback. | Phase 2.5 (small) | Have: difficulty, saved settings, large font, one-tap start. **Add:** a *Relaxed* speed (patience ×1.5 on top of Easy), ingredients told apart by **shape as well as colour** (check the icons with a colour-blindness filter), a *Reduce motion* toggle (camera shake, puffs), and D-pad/remote focus for TV players. |
| R8 | Cloudflare Free re-checked: Durable Objects still free on Workers Free with daily limits that reset at 00:00 UTC; SQLite storage is not billed on Free (changelog 2026-01). No 2026 change to the numbers in §5 was found. | §5 | No change. Keep the 60 % trigger. |

Sources (read 2026-11-26): [Game Scientist — judging D1/D7/D30](https://thegamescientist.com/posts/how-to-judge-mobile-game-retention/), [Game Growth Advisor — retention 2026](https://gamegrowthadvisor.com/blog/2026-03-17-mobile-game-retention-strategies-2026/), [Kitfox — Designing for coziness](https://medium.com/kitfox-games/designing-for-coziness-d33d2519a59e), [Replay — idle games turned exploitative](https://czasopisma.uni.lodz.pl/Replay/issue/download/1933/945), [Duolingo — improving the streak](https://blog.duolingo.com/improving-the-streak), [Duolingo — streak research](https://blog.duolingo.com/duolingo-streak-research/), [Egg, Inc. analysis](https://www.pocketgamer.biz/egg-inc-idle-games-gold-standard/), [Game Developer — math of idle games III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii), [Overcooked — NYU interview](https://gamecenter.nyu.edu/?p=13855), [Overcooked — Road to the IGF](https://gamedeveloper.com/design/road-to-the-igf-ghost-town-games-i-overcooked-i-), [Overcooked — design creates teamwork](https://medium.com/super-jump/overcooked-how-design-creates-teamwork-ed55215261b2), [GameRefinery — casual games guilding up](https://gamerefinery.com/casual-games-guilding-up), [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/), [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing), [DO SQLite billing changelog](https://developers.cloudflare.com/changelog/2026-01-07-durable-objects-sqlite-storage-billing).

## 8. Open decisions (owner)

| # | Decision | Recommendation |
|---|---|---|
| D1 | Fold Chef's Diner into Recipely Town (its worker becomes the shared game API)? | **Decided 2026-11-23: yes** |
| D2 | Approve server-side saves for Tiny Diner (guest saves move to the account on sign-in) | **Decided 2026-11-23: yes — one save per user, shared by every game** |
| D3 | Keep host-authoritative co-op for now (defer server simulation)? | **Decided 2026-11-23: yes**, revisit after metrics |
| D4 | Playtest group for Phase 2 exit (who, how many) | **Decided 2026-11-23: owner + family + existing testers** |
| D5 | Is a paid Cloudflare plan ever acceptable, and at what quota level? | Decide when §5 trigger fires |
| D6 | Monetisation in Recipely Town (none / cosmetics only / tied to Recipely Premium) | None until Phase 4 |
| D7 | App release for the room deep link (Phase 3) | Bundle with the next app release |
| D8 | Name: "Recipely Town" vs keep "Tiny Diner" | Keep Tiny Diner until the garden ships |
| D9 | Tips jar cap 4 h → 10 h (§7.2 R4) | Yes: an overnight absence should pay. **Built 2026-11-26 (worker `TIPS_CAP_MS`), DEPLOYED 2026-11-26** |
| D10 | Phase 3 roles: soft roles + quick pings instead of a role picker (§7.2 R5) | Yes. **Quick pings DEPLOYED 2026-11-26:** `say` message (4 fixed phrases: help / on it / thanks / nice, 14 languages), room relays to everyone else and drops anything else, 1.5 s cooldown, bubble over the speaker's chef; e2e `tests/e2e/coop-say-e2e.mjs`. **Soft roles DEPLOYED 2026-11-26 (Pages dc682793):** a station rings in the colour of the cook standing at it (`@domain/kitchen/claim.ts`: reach 0.75, kept to 1.0, ties to the host; tested), drawn on host and guest screens from the chefs' positions, nothing solo. **Team special order DEPLOYED 2026-11-26 (Pages 71ed86a0):** in co-op ~18 % of guests (party hat, green bubble) want a grill dish and a board-only dish together (`@domain/kitchen/team-order.ts`, tested), patience ×1.6, each dish pays as usual, +12 team bonus with the second; from Day 3 (first menu with both kinds); synced to guests via optional `pair`/`got` in the snapshot (rooms worker unchanged). D10 done; next Phase 3 items: invite link (needs app release), friend visits |
| D11 | Accessibility pass (Relaxed speed, shape-coded ingredients, Reduce motion, TV focus) before Phase 3 (§7.2 R7) | **DEPLOYED 2026-11-26:** Relaxed mode (patience ×2.4, guests ×1.6 slower, goals ×0.5; game + worker), OS reduce-motion stops every CSS animation, `:focus-visible` ring for remotes/keyboards. Ingredients were already shape-coded. **TV remote DEPLOYED 2026-11-27 (Pages e0cd3622):** the yard and the kitchen work with a D-pad / keyboard (`app/yard-keys.ts`): arrows move a highlight to the nearest place, bed, station or waiting guest; OK does what a tap does; cards keep the browser's own focus. e2e `tests/e2e/remote-e2e.mjs` 7/7 live. D11 done. |
| D12 | Owner 2026-11-27: "instead of menu user might have an open world"; earnings must be useful | **Yard hub DEPLOYED 2026-11-27 (Pages 40ed99f7):** the title menu is now a walkable yard (`world/yard.ts`, `screens/title.ts`): tap the diner (day + mode card), a garden bed (plant / harvest, always live), the market stall (upgrades + decor), the mailbox (play together) or the cookbook stand; the chef walks there along one walkway (`WALK_Z`, no path finding), labels float over each place and step aside from bed bubbles. Replaces the earlier non-goal "no town map" — kept to one small yard. **Farm market DEPLOYED 2026-11-27 (games API a6abb1a1, Pages e3faea1e):** coins buy garden beds 4–9 (150 / 250 / 400 / 600 / 850 / 1200, built in rows behind the first; a dashed "+ price" bubble marks the next one) and seed packs (strawberry 200: 1 h, gives 4; pumpkin 500: 4 h, gives 2); the market stall buys the harvest (lettuce 2, tomato 3, wheat 4, strawberry 6, pumpkin 30 each — never more than cooking a crop fresh pays). All server-decided (`POST /api/garden/buy-plot`, `/api/garden/buy-seed`, `/api/market/sell`; 409 `coins` when short); every purchase asks first. e2e `tests/e2e/market-e2e.mjs` 9/9. **Yard decor + invites DEPLOYED 2026-11-27 (Pages ff07517c):** three yard pieces at the Market (flower pots 60, street lamps 110, garden bench 140); the room's Share is now "Invite a friend" with a link `https://tiny-diner.recipely.net/?room=CODE` that opens the game straight into that room (`joinFromInvite`; the code leaves the address after joining). e2e `tests/e2e/invite-e2e.mjs` 5/5 live. An invite that opens the Recipely app itself still needs an app release (D7). |
| D13 | Owner 2026-11-27: "a bigger world … start with the burger place, buy a pizza place and more with new updates" | **Bigger world DEPLOYED 2026-11-27 (Pages 26f544ee):** the yard camera keeps the room's zoom over a wider world and moves (drag to look around; follows the walking chef; framed back on the kitchen for a day: `cam` / `setCameraMode` in `app/stage.ts`); the pizza place stands on its own lot left of the diner (`world/pizza-lot.ts`), closed with a "coming soon" card. e2e `tests/e2e/world-e2e.mjs` 4/4 live. **Next (each its own update):** the pizza place as a second restaurant — bought with coins on the server (like a garden bed), its own kitchen (dough, sauce, cheese, oven) and recipes, its own days and stars; then more lots along the same street. **Pizza place BUILT 2026-12-10 (local, not deployed yet):** bought for 350 coins from the shared wallet (an `owned` id `pizza-place`, event `purchase:pizza-place`; no API change); its own ten days stored as 101–110 (6–10 added the same night: café tables, rainy-day breads, a VIP-heavy critic day, family feast, best in town) (`@domain/places`: `placeOf`, `dayFor`, `unlockedDay`, `shownDay`), so saves, stars, the server's day cap and co-op `start` work unchanged; crates dough / sauce / cheese / mushroom / pepper, two wood-fired ovens where the grills stand, three plates. Signature step: the pizza is built raw on its plate and the **oven bakes the whole pizza** (`OVEN` 6 s bake, 15 s burn; `Bake` on the plate and in the snapshot); a baked pizza takes no toppings, the bin throws a burnt one away and keeps the plate; seven oven recipes (flame icon in bubbles); pizza tutorial arrow on its Day 1; co-op team orders pair a plain pizza with a chopped one. One kitchen, two station sets (`usePlace`), each merged on its own. Tests: `tests/pizza.test.ts`, e2e `tests/e2e/pizza-e2e.mjs`, balance bot `tests/e2e/pizza-balance.mjs`. |
| D14 | Owner 2026-11-27: "the map seems too ugly … burger place should be separated from market, plants should be on a farm" | **Town redesign DEPLOYED 2026-11-27 (Pages 8af84f2f):** laid out by Kevin Lynch's five elements of a mental map (paths, edges, districts, nodes, landmarks — used for Breath of the Wild; cozy towns like Stardew Valley use a main street + square + separate areas). One main street past the diner and the pizza place; across it a fenced farm (beds in a 3×3 grid, gate, red barn, scarecrow) and a market square (fountain landmark; market stall, cookbook kiosk, mailbox); trees along the edges (`world/town-layout.ts`, `world/town.ts`). The chef walks real routes (street → gate → aisle; round the fountain), never through a fence or a bed (tested in `tests/yard.test.ts`). The yard camera shows more of the town (0.72× the room's zoom) and centres on the chef. |
| D15 | Owner 2026-11-27: walk anywhere with collision, burger place seen from outside (roof + sign, reference photo), mountains/rivers so the map looks endless, winding road, clouds, room to grow, farmer clothes on the farm, Places menu with Play together, cookbook in the burger place, wide market on big screens, real walk cycle, no stale day bubbles, no flickering fountain, ChatGPT for images, "Unity if needed" | **DEPLOYED 2026-11-27 (Pages 4ef7e29a):** A* walking grid (`domain/town/nav.ts`) in town and in the kitchen (`world/kitchen-nav.ts`); tap the ground / arrows / WASD / TV remote walk the chef, OK opens what it stands by. Burger place exterior (`world/burger-place.ts`) hides for a day. Landscape (`world/landscape.ts`): river with waterfall and bridges, mountains with green slopes, instanced forest, road running off both ways; two "coming soon" lots (`world/lots.ts`); clouds (`world/clouds.ts`). ChatGPT-made seamless textures (cobblestone, grass) in `public/textures/` (concept map from ChatGPT guided the layout). Rounded boxes and smoother round shapes in `mesh()`; plain colours merged into one vertex-coloured mesh per group (draw calls 234 → 133, triangles 716k → 280k). Stayed on three.js: Unity isn't installed, needs the owner's account, and its web builds are 20–40 MB. Next options: a third-person perspective camera in town; CC0 model packs (KayKit Restaurant Bits, Quaternius Nature MegaKit, Kenney Food/Nature Kit) after the owner's OK to download. |
| D16 | Owner 2026-11-27 (evening): Option B follow camera (picked from ChatGPT concept images), tables and guests inside, rounder interior, river and fountain animation, bridges like ChatGPT's, no lots yet, overlap test, no flying objects, casual and farmer clothes, Places menu flow, Back to town, clean taps, no flicker, bigger walk area with a wavy edge, benches to sit on, better trees, panorama mountains/waterfall, 3D road and grass, a prettier pizza place (outside only). Next asked: co-op in the whole town (visitors walk around, the owner runs days and the shop). | **Built 2026-11-27:** perspective follow camera in town (`app/town-camera.ts`: drag turns, wheel/pinch zooms, sky gradient, haze; the kitchen keeps its ortho camera for a day); dining room (`world/dining.ts`), guests walk in by the front door; KayKit food, crates, jars, sauces; Kenney rocks, flowers, mushrooms, logs; Quaternius trees (instanced, `world/forest.ts`); ChatGPT panorama horizon (`public/textures/panorama.jpg`) replacing cone mountains; arched bridges and a footbridge north; valley-wide walking grid with a wavy edge, river and trees as obstacles (`world/valley.ts`); benches (`screens/walk.ts`); kerbs and grass tufts (`world/ground-detail.ts`); logarithmic depth buffer; overlap and grounded tests (`tests/overlap.test.ts`). |
| D18 | Owner 2026-11-28: start the game inside the burger place with a Back-to-town button; the day menu seen inside it; tapping the burger place goes in; town labels too big and everywhere on phones; "Leave" is wrong for the host; mountains can be much better. | **DEPLOYED 2026-11-28 (Pages 16b93fa2):** `screens/inside.ts` — the game opens in the kitchen with the day menu as a side (landscape) or bottom (portrait) panel, the kitchen framed in the rest (`stage.ts` `reserveRoom`); Back to town steps out of the door; the town's burger place (tap, keys, Places) walks in. Labels only within 22 of the chef and stacked apart, bed bubbles within 16, smaller chips/pantry on short screens. Host lobby says "Close room" (`btn.closeRoom`, 14 locales). Mountains: ridged noise peaks up to ~80, rolling foothills from r 58, about 1,900 instanced painted trees on them, darker rock shade side, snow caps; town haze pushed to 80–300. Earlier the same day (Pages 0c02d2e7): bridges from the drawn curves, panorama removed, camera rises over roofs, plank floor. |
| D19 | Owner 2026-11-28 (noon): top angle again, zoom in/out but not too much; a cuter kitchen like the reference photo (cute objects); the chef jumps and celebrates a won day; Pause/end-of-day "Back to town" should go to the diner menu, and that menu's button should say "Explore town"; more detailed objects; landmarks like a cave and a mill. | **DEPLOYED 2026-11-28 (Pages 2f4d4b76):** town camera looks down ~47° (`RISE` 1.08), zoom 8–15; kitchen shell (`world/kitchen-shell.ts`): low teal walls with round caps, terracotta tiles with grout, gingham-curtain window, cooker hood with a green light; blue cabinets with doors and knobs, honey-wood tops, stove knobs, red bin. `Chef.celebrate()` (jumps, arms up waving, a twirl) plus confetti (`hud.confetti`), results card after 3 s. Pause and results "Menu" open the burger place's menu view (`btn.menu` = Menu, `btn.explore` = Explore town, 14 locales). Windmill with turning sails (south meadow) and a crystal cave at the end of the far-bank path (`world/landmarks.ts`), both walked round. Open: better CC0 model packs need the owner's yes to download. |
| D20 | Owner 2026-11-28 (afternoon): a railway and a steam train like the Hogwarts one (smoke, moving parts); performance analysis and fixes; mountains still not realistic (use ChatGPT); tilt the camera to see the mountains and clouds; the back of the diner flickers; mouse/trackpad zoom on the web. | **DEPLOYED 2026-11-28 (Pages 76ad25d0, train fix 7aabfec3):** `world/railway.ts` (curve `RAIL_LINE`, ballast, 700 instanced sleepers, tube rails, red-girder trestle over the river, passes through the mountains) and `world/train.ts` (engine with turning driving wheels, swinging coupling rods, funnel smoke as one instanced mesh; tender; three lit coaches; runs end to end every 35–75 s, direction alternating). Mountains: broad massifs + softer ridged crests (no needles), wandering tree line, ChatGPT painted rock texture (`public/textures/rock.jpg`) shown only on rock via a per-vertex weight. Camera tilt by vertical drag (`tilt`, rise 0.3–1.08), closer-before-lifting behind buildings, wheel/trackpad zoom anywhere (window listener). Kitchen walls moved inside the building walls (z-fighting). Performance (swiftshader probe `renderer.info`): town 818k → 594k triangles, 614 → 435 meshes, heap 68 → 54 MB — far forest crowns 7×5 puffs (211k → 58k), terrain 180 segments (135k → 65k), one mesh per train wheel (180 draws → 36), 2048 shadow map on touch screens. |
| D21 | Owner 2026-11-28 (afternoon): a train station ("I haven't seen a train yet"); a cuter, more detailed, cube-like burger place from a ChatGPT drawing; kitchen fixes (hood hides the burgers, decor inside walls, tables hidden); bridge still bad; sand paths over the cobbles; the train "too much like a toy" — use a free ready-made one (picked Kenney Train Kit). | **DEPLOYED 2026-11-28 (Pages 65c36e9d, 09b06dcd):** station south of the square (`world/station.ts`, `STATION` in town-layout: platform with ramp, canopy, house with clock and name board, benches, lamps; walkable via `STATION_PATH`; `groundAt` raises the chef onto it; Places → Station shows "next train in N s"); the train brakes into the station, waits 7 s, pulls away, runs every 25–45 s (regression tests caught it never appearing: the run ended on its first frame). Burger place facade from ChatGPT's concept (`world/burger-facade.ts`): cream block on a stone base, brick parapet, arched door with a bell, lit windows with flower boxes, portholes, ivy, string lights, chimney with smoke, roof bushes. Kitchen decor (`kitchen-decor.ts`), slimmer hood, decor moved onto the low walls, dining-side wall now a ledge. Footbridge with stringers, balusters and lanterns; side paths cut at the street edge. Kenney Train Kit (CC0, OpenGameArt mirror — kenney.nl answered 403) red locomotive + 4 passenger cars (`train-model.ts`), own cars as fallback. Later the same afternoon (Pages 904ecc27, 1ea799d8): far platform with a shelter and a covered footbridge over the rails, station house fronts on both sides; burger place gets a gabled upper floor (`burger-upper.ts`), the burger moves to the east roof; Play together chip on the town bar. Then (Pages 7ebc77c6): old low follow camera again (rise 0.5, tilt 0.3–0.75, never top-down); the town bar's row inside the burger place menu; station polish (`station-decor.ts`: paving, valance, baskets, hanging clock, luggage cart, cupola); roof burger on a pedestal and the leftover full-width awning removed (tests in `tests/world-extras.test.ts`). All 8 e2e suites green on this build. |
| D22 | Owner 2026-11-28: "make the map like Switzerland — white snowy mountains and green lands like a paradise"; ask ChatGPT with our screenshot, then search for sources. | **DEPLOYED 2026-11-28:** ChatGPT redrew our town screenshot as a Swiss valley (Alps, glacier, Matterhorn, chalets, lupins, turquoise water). Built: four Matterhorn-like horns (`HORNS` in mountains.ts), snow from h 19 even on steep faces with a shader that keeps snow bright in shade, blue-grey rock, lush greens, turquoise river, cooler alpine haze; `world/alpine.ts`: 13 chalets and a church on the foothills, three cows (nav obstacles, `COWS`), ~1,600 instanced wildflowers. Sources searched: no CC0 Swiss/alpine mountain pack found (Quaternius nature pack is generic); slope+height snow masking is the standard terrain technique, used here. |
| D23 | Owner 2026-11-28 (afternoon): a quiet real train sound, then "just chuff chuff"; a Turkish flag, not Swiss; the lake and houses like ChatGPT's image (not cartoon homes); flying chalet roofs; "the mountains don't look like each other". | **DEPLOYED 2026-11-28 (Pages 5acd53fb, fcf76216):** `Sfx.chuff` per quarter wheel turn, fading with distance from the chef (silent past 60, town only); `world/chalet.ts` (stone ground floor with quoins, log upper floor, deep-eave roof on brackets resting on the walls, balcony with geraniums, shutters); wavy turquoise lake with shallows, shore rocks, reeds and a sailboat where the river opens out (`LAKE`/`inLake`, kept clear of trees and props, not walkable); Turkish flag on the burger place roof; mountains faceted (non-indexed, one colour per face: crisp snow on gentle faces, dark rock on steep ones, blue shade, glacier tint), jagged summits, sharper horns, rock texture dropped. Tests: roof on walls, no trees in the lake. |
| D24 | Owner 2026-11-28 (evening): the train's voice just the horn; the Turkish flag waves; cows unnecessary; the road bridge doesn't sit right; better mountains and a waterfall. | **DEPLOYED 2026-11-28 (Pages da4af02d, 31771be6):** `Sfx.horn` (two soft reedy chords) as the train nears the station and as it leaves, chuffs removed; waving cloth flag with a canvas-painted Turkish flag (`world/flag.ts`, `waveFlag`); cows removed; road bridges span the road's exact wet gap (`ROAD_CROSSINGS` with `len`, `ROAD_WET`; test: both ends on dry road); waterfall (`world/waterfall.ts`, `FALLS`, `nearFalls`): layered faceted cliff north of the lake, scrolling-streak fall, foaming pool, stream to the lake. |
| D25 | Owner 2026-11-28 (evening): the waterfall is weird — ask ChatGPT with our screenshots, it can be far away; the chef turns with the camera, head up/down/left/right. | **DEPLOYED 2026-11-28 (Pages b3bf7c82):** ChatGPT drew a far cliff band with a thin fall (Staubbach-like); `world/waterfall.ts` rebuilt: an arc of tall faceted slabs with strata and grassy tops 74 from the middle (`FALLS`, `fallsSpot`, `nearFalls`), one merged vertex-coloured rock mesh, scrolling veil, mist. Chef: `lookToward` head yaw/pitch; after a hand turn the body follows the view and the head leads/looks up with the tilt (`townView`). Performance regression fixed (964k → 743k triangles, 308 → 207 draws): chalets/church plain unrounded shapes without ink, octahedron flowers, terrain 170 segments, extruded roofs merge. Camera kept out of the grown trattoria (it stood inside its walls); test added. Then ChatGPT compared our screenshot with its drawing (3/10: panel wall, stripes, mountains hidden, blob mist, reed poles); rebuilt: one faceted irregular cliff surface along the arc (ragged top, grass ledges, warm greys, r 84, h 16 so peaks show above), three-layer fall widening to the foot, translucent mist, lake reeds swapped for low bushes. |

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
