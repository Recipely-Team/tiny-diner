---
name: recipely-host
description: How this game runs inside the Recipely app — Game Kit v1 messages, the launch fragment (token, guest id), the app's close button room, orientation from the games catalogue, Cloudflare Pages deploy, and adding or changing the catalogue row. Use when touching GameKit, the HUD's top-left, the launch/token code, deploying, or listing the game in the app.
---

# Running inside Recipely

- **Hosting**: Cloudflare Pages project `recipely-tiny-diner` (`npx vite build && npx wrangler pages deploy dist --project-name recipely-tiny-diner --branch main`). Installed apps get the new build on the next open — no app release. Keep `public/_headers` (CSP, `frame-ancestors` = Recipely hosts).
- **Catalogue**: the Recipely backend's `game_catalog` row lists the game (id `tiny-diner`, url, orientation **landscape**, names/blurbs in 14 languages). Change orientation or copy in the admin panel (System → Game Catalog Entry) or a backend migration — never in the app.
- **Game Kit v1** (`src/systems/game-kit.ts`): envelope `{kit:1,id,type,payload}`; send `ready` once the title is up (the app shows "couldn't load" after 20 s without it); handle `launch` (locale, chef look, settings) and `pause`; `haptic` for feedback.
- **Launch fragment**: `#t=<10-min Recipely game token>&g=<device guest id>` — read once, then clear the hash. Token claims: `aud = tiny-diner`, `sub` = pairwise player id; verify against `https://api.recipely.net/.well-known/jwks.json`.
- **Close button room**: when `GameKit.isHosted()`, the app's × sits top-left; the HUD bar starts after it (`.hosted .bar`). Keep the top-left ~64 px free.
- **Taps**: order bubbles and cooking rings are tappable (they serve / tap their station); keep new HUD bubbles either tappable with a clear action or `pointer-events: none`.

## Deploy safety (2026-11-24 incident)
Right after a Pages deploy, a request on the custom domain could reach an edge without the new asset; Pages
answered with the SPA `index.html` (200) under `/assets/*`'s one-year immutable header, and the edge cached
HTML as the main script → a blank game for players on that edge. Fixed by `public/404.html` (missing assets
are real 404s now) and a build stamp (`__BUILD__` in vite.config.ts: every deploy gets new asset names).
**After deploying, check the deployment's own `*.pages.dev` URL first, wait ~1 minute, then the custom domain.**
