# CLAUDE.md — Tiny Diner

A cozy 3D cooking game (Three.js, TypeScript, Vite) starring the Recipely chef. An independent system
on Cloudflare Pages, opened inside the Recipely app (landscape). Not part of the Recipely app repo.

## Layout
Clean Architecture layers like the Recipely app — see `docs/architecture.md`:
- `src/domain/` — pure rules and types (no three.js, no DOM).
- `src/application/` — `ProgressStore` (the user's one save on games-api.recipely.net) and ports.
- `src/infrastructure/` — adapters: games API, device store, launch identity, rooms WebSocket, Game Kit, Web Audio.
- `src/presentation/` — three.js world, HUD, screens, input, frame loop, i18n; `game/diner.ts` (one day).
- `src/composition.ts` — the composition root; `src/main.ts` — host bridge and start.
- `docs/` — architecture, garden spec, research.

## Commands
`npm run dev` · `npm run check` (typecheck + lint + structure + tests) · `npm run build` (runs check first) · deploy: see the `recipely-host` skill.
CI (`.github/workflows/ci.yml`) runs `build` and `check:size` (JS gzip budget, 400 KB — raise it only as a stated decision) plus the rooms worker's typecheck and tests on every PR and push to `main`.
End-to-end (real browsers, not in `check`): `tests/e2e/*.mjs`, run with `PLAYWRIGHT=../recipely-tests/node_modules/playwright/index.mjs node tests/e2e/<name>.mjs` against `npm run dev -- --port 5191`, the rooms worker (`cd worker && npm run dev -- --inspector-port 9230`: two local workers both want debugger port 9229 and the second one dies) and, for saves / garden / market, the games API (`cd ../recipely-chefs-diner/worker && npm run dev -- --port 8787`); or `URL=https://tiny-diner.recipely.net/` for the live game. Suites: garden, market, invite, remote, coop-say, coop.

## Rules
- **Measure performance changes** (frame time, `renderer.info` draw calls) before and after — `three-performance` skill.
- **No per-frame allocation**, dispose what a day creates (a GPU geometry leak was fixed here once).
- **Deploying is going live**: a Pages deploy reaches every installed Recipely app on its next open.
- **Design first** for new art and screens: the Recipely Claude Design project, then build.
- **Outside services** (GitHub, Cloudflare, Firebase, stores…): never poll, never create repos or accounts, few and batched writes — the owner's GitHub account was suspended twice in Nov 2026 for automated activity. Limits and rules: `~/.claude/docs/third-party-limits.md`, enforced by the `github-guard` / `services-guard` hooks. A Pages deploy counts too: batch changes into one deploy.
- English only in code, comments and docs.

## Skills (`.claude/skills/`)
| Skill | Use when |
|---|---|
| `three-performance` | rendering, scene, lights, materials, the frame loop, "it's slow" |
| `coop-multiplayer` | the lobby, the room worker, sync, reconnect |
| `add-a-day` | days, dishes, stations, upgrades, balance |
| `recipely-host` | Game Kit, launch token, close-button room, deploy, catalogue row |
