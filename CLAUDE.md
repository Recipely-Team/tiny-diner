# CLAUDE.md — Tiny Diner

A cozy 3D cooking game (Three.js, TypeScript, Vite) starring the Recipely chef. An independent system
on Cloudflare Pages, opened inside the Recipely app (landscape). Not part of the Recipely app repo.

## Layout
- `src/game/` — `rules.ts` (pure, unit-tested: grill, plates, recipes, pay, days, upgrades) and
  `diner.ts` (one day: stations, carrying, serving, guests, clock, guide).
- `src/world/` — the diorama from primitives: kitchen, chef, guests, food, materials (toon ramp,
  inverted-hull outlines, instanced floor).
- `src/ui/` — DOM HUD over the canvas (bubbles follow guests; order bubbles and cooking rings are tappable).
- `src/systems/` — `game-kit.ts` (Recipely host bridge), `sfx.ts`.
- `src/main.ts` — renderer, camera fit, input, the frame loop.
- `docs/research/` — performance and multiplayer research with sources.

## Commands
`npm run dev` · `npm test` · `npm run typecheck` · `npm run build` · deploy: see the `recipely-host` skill.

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
