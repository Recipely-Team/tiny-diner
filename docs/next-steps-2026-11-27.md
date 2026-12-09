> **Done 2026-11-28 (Pages 0c02d2e7):** items 1–3 below — bridges from the drawn curves, road cut at the water, smooth 3D mountain ranges (Lambert, no panorama), camera rises over roofs / steps in past buildings, ChatGPT plank floor. Still open: pizza place inside (later).

# Tiny Diner — where we stopped (2026-11-27, late)

Live: Pages `38b3bc8d` (tiny-diner.recipely.net), rooms worker `bc39e231`. Everything below is
**not built yet**; the live game is the D17 state in ROADMAP.md (town co-op, painted trees,
3D mountain ring, one-waterfall panorama, new chef body, auto-turning camera).

## Owner feedback still open (23:05–23:06 screenshots)

1. **Bridges sit beside the road/river crossing.**
   - **Cause:** `landscape.ts` places them at the *polyline* intersection (-27.18, 9.39) and
     (57.9, -13.97), but the road and river are drawn as Catmull-Rom curves, which bend away
     from the polylines near their vertices.
   - **Fix:**
     - Sample both curves the way `ribbon()` does (`CatmullRomCurve3(..., 'centripetal')`) and find
       the closest pair of points. Put the bridge there, along the road curve's tangent, about 7
       long (the bank is 4 wide).
     - Add a `skip(x, z)` option to `ribbon()` so the road ribbon has no quads in the water
       (`distTo(RIVER_LINE) < 2.1`). Today the cobbles still show across the river.
     - The footbridge path: check the same.
2. **"3D mountains too ugly; panorama ugly and too close."**
   - **Plan:**
     - Drop the stretched panorama (`landscape.ts` `panorama()`, `textures.ts` `paintedSky`, and
       `public/textures/panorama.jpg` if unused).
     - Rebuild `world/mountains.ts` as smooth painted ranges:
       - `MeshLambertMaterial` with vertex colours, so there are no toon bands.
       - About 260 segments.
       - Lower-frequency noise.
       - Colours: meadow `0x8fd07a`, forest `0x5ea860` with speckles, lavender rock `0xa7a3d6`,
         white snow.
       - Fade toward blue with distance.
       - Keep the passes for the road and river.
     - Maybe two layers: near green hills, and far bluish peaks with snow.
     - Possibly one real 3D waterfall down the north face, animated with the streak texture from
       `water.ts`.
     - Check the look from all four directions (`look.mjs`-style script: teleport the chef, wait,
       screenshot) before deploying.
3. Owner also wants **pizza place inside later** (not now), **dining floor planks texture**
   (ChatGPT image, `public/textures/planks.jpg`; `textures.ts` already tries to load it).

## How to verify (same as every round)

- **Gates:** `npm run check`, which includes `tests/overlap.test.ts` (props never overlap or float)
  and `tests/yard.test.ts` (walking grid, valley, benches, kitchen paths).
- **Local servers:** vite on :5191, rooms (`cd worker && npx wrangler dev --port 8788
  --inspector-port 9233`), games API (`cd ../recipely-chefs-diner/worker && npm run dev --
  --port 8787`).
- **e2e:** all 8 suites with `PLAYWRIGHT=/Users/recep/Documents/GitHub/recipely-tests/node_modules/playwright/index.mjs`:
  world, remote, garden, market, invite, coop, coop-say, town-coop.
- **Live:** check the live domain once (no polling loops). Co-op live e2e must use
  tiny-diner.recipely.net, because the rooms server's CORS rejects pages.dev preview links.
- **Deploys:** game deploys have the owner's standing go.
