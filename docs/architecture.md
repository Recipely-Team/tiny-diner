# Architecture

Tiny Diner follows the same Clean Architecture / DDD layering as the Recipely app, adapted to a
game: the **simulation and rules** are plain TypeScript, the **renderer** only reads state and owns
the three.js scene, and **input** sends commands — the split recommended by Game Programming
Patterns (Update Method / Game Loop) and common three.js practice (model ↔ view).

| Layer | Folder | Holds | May import |
|---|---|---|---|
| Domain | `src/domain/` | rules (days, recipes, pay, fresh produce), garden rules, save merge, chef look, co-op and snapshot types | domain only — no three.js, no DOM |
| Application | `src/application/` | `ProgressStore` (the user's save, garden, rewards, events) and its **ports** (`ports/`) | domain, application — no DOM (timers only) |
| Infrastructure | `src/infrastructure/` | adapters: games API (`fetch`), device store (`localStorage`), launch identity, rooms (WebSocket), Game Kit (`postMessage`), Web Audio | domain, application (implements ports) |
| Presentation | `src/presentation/` | `app/` (stage, shared screen state `S`, farm & shop, chefs, input, frame loop), `world/` (three.js models), `ui/` (HUD), `screens/`, `game/diner.ts`, `i18n/` | domain, application, presentation, `@root/composition`, three |
| Composition root | `src/composition.ts` | the only place that picks concrete infrastructure | everything |

**Gates** (`npm run check`, also run by `npm run build`): `tsc --noEmit` (strict), ESLint with
typescript-eslint type-checked rules, `scripts/check-structure.mjs` (layer imports, pure inner layers,
no `../` imports, presentation files ≤ 300 lines with a shrinking `KNOWN_DEBT`), and Vitest.

**The day (2026-11-23 split):** every kitchen rule is pure domain in `src/domain/kitchen/` — `interact` (a tap at a station), `tickStation` / `ringOf` (grill, board, plate timers and progress rings), `settleServe` (pay, streak, tip, fresh produce), `nextStep` (the tutorial, returning i18n keys) — and unit-tested. `presentation/game/` orchestrates: `diner.ts` (cooks walk, events, sounds), `diner-stations.ts` (station meshes and timers), `diner-guests.ts` (spawning), `diner-sync.ts` (co-op snapshot / mirror), `diner-hud.ts` (what the HUD reads), `cook.ts`. Remaining debt: walking belongs to the 3D chef; a fully pure day would own positions too.

**Two restaurants, one kitchen (2026-12-10):** `@domain/places` names the restaurants (`burger`, `pizza`) and maps a stored day number to its place (pizza day *n* is stored as 100 + *n*, so saves, the server's day cap and co-op's `start` need no change). The pizza place adds an `oven` station kind: the pizza is built raw on a plate and the oven bakes it whole (`Bake` lives on the plate — in the hand, on a plate station, in the oven and in the co-op snapshot). `world/kitchen.ts` builds the shared room once plus one station set per restaurant (burger: crates, grills, hood, two plates; pizza: crates, two ovens, a peel, three plates), each merged on its own; `usePlace` shows one set and swaps `kitchen.stations` in place, and `startDay` / `showInside` call it. **Each restaurant has its own building (same day, owner: "why is the pizza place in the burger place"):** the pizza place stands at `PIZZA_SITE` (19 west, past a garden yard) with the burger place's footprint. The room is never moved: everything outside it lives in `world` (`app/town-world.ts`), and `openPlace` / `syncPlace` (`app/stage.ts`) shift `world` by −`PIZZA_SITE` for a pizza day, so the pizza building wraps the room and every station, seat, guest path, tap and screen point keeps the room's own coordinates. In town `world` stands still and both buildings show from outside.

Sources: Game Programming Patterns — Update Method / Game Loop (gameprogrammingpatterns.com);
Cornell CS 5152 lecture 4 (game loop: update vs draw); three.js MVC/ECS write-ups (dev.to, i_babkov).
