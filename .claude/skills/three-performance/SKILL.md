---
name: three-performance
description: Making Tiny Diner (Three.js) fast on phones inside the Recipely WebView — how to measure (frame time, renderer.info draw calls), and the rules for pixel ratio, shadows, render-on-demand, merging and instancing. Use for any change to rendering, the scene, lights, materials or the frame loop, and whenever the game feels slow or hot.
---

# Three.js performance (Tiny Diner)

Research and sources: `docs/research/performance.md`. Measure before and after every change — a change that is not measured is a guess.

## Measure
- Draw calls / triangles: log `renderer.info.render.calls` and `.triangles` after a frame in a running day (dev only).
- Frame time: average and worst over 5 s of a running day; also on the title card (should be ~0 fps once render-on-demand lands).
- On a device: Android `chrome://inspect` → Performance; iOS Safari Web Inspector (`webviewDebuggingEnabled` in the app's dev build).
- Headless smoke (no GPU numbers, but catches regressions in calls): Playwright with `--use-gl=swiftshader` at 844×390.

## Rules
1. **Pixel ratio**: never above 1.5 by default; adaptive (drop to 1.25 / 1 when frames stay > 20 ms). `antialias` only at ratio ≤ 1.5.
2. **Shadows**: static room shadows rendered once (`renderer.shadowMap.autoUpdate = false`, `needsUpdate = true` when a caster moves or after a resize). Characters use blob shadows, not the shadow map. Prefer `PCFShadowMap` to `PCFSoftShadowMap`.
3. **Render on demand** outside a running day (cards, upgrades, results): one `requestAnimationFrame` per change.
4. **Draw calls**: share materials (never clone per mesh); merge static meshes per material with `BufferGeometryUtils.mergeGeometries` (apply matrices to cloned geometries first); `InstancedMesh` for repeated props. Target < 60 calls.
5. **No allocation per frame** in `frame()`: reuse `Vector3`s, no new materials or geometries; dispose what a day creates when it ends (the GPU leak fixed earlier came from exactly this).
6. **HUD**: DOM bubbles update `transform` only; change `innerHTML` only when the content changes (already so — keep it).

## Done means
Numbers before/after in the commit message, `npx vitest run` green, a landscape headless check that a day still plays (serve a guest).
