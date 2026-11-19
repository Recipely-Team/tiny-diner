# Performance research — Tiny Diner (Three.js in a phone WebView)

Researched 2026-11-19 from the official docs listed under Sources. What applies to this game, and what we do about it.

## Where the time goes today (audit of `src/main.ts`)

| Cost | Today | Why it hurts on a phone |
|---|---|---|
| Pixels | `setPixelRatio(min(2, dpr))` + `antialias: true` | ~4× the fragments of a 1× render, every frame |
| Shadows | `PCFSoftShadowMap`, 1024² map, re-rendered every frame | the room is static; only the chef and guests move |
| Loop | `requestAnimationFrame` always | menus and cards keep drawing at full rate |
| Draw calls | ~37 meshes + bubbles | each mesh/material pair is a draw call |

## What the docs say

**Three.js**
- *Rendering on demand* (manual): render only when something changed — a `requestRenderIfNotRequested()` that schedules one `requestAnimationFrame`; an idle scene costs nothing. The Renderer docs note that outside an animation loop the renderer must be initialised before the first render.
- *Static shadows*: `renderer.shadowMap.autoUpdate = false`, then set `renderer.shadowMap.needsUpdate = true` only when a caster moved (per light: `light.shadow.autoUpdate` / `needsUpdate`). Frozen maps must be re-rendered after a resize or a light move.
- *Optimize lots of objects* (manual): merge static meshes that share a material with `BufferGeometryUtils.mergeGeometries` (apply each mesh's matrix to a cloned geometry first; attributes must match). Merging different materials does not save draw calls.
- `InstancedMesh`: one draw call for many objects with the same geometry and material (tiles, plates, chairs). `BatchedMesh`: same material, different geometries.
- Measure with `renderer.info.render.calls` and `.triangles` per frame; share materials instead of cloning them.

**WebView**
- Android: hardware acceleration is on by default; `androidLayerType="hardware"` is a texture-backed layer that costs video memory — use only if measured to help. Keep overdraw under ~2.5× the screen's pixels.
- The WebView's render process can be killed by the OS: react-native-webview reports it as `onRenderProcessGone` (Android) and `onContentProcessDidTerminate` (iOS) — the host should reload.
- Profile on a device: Android `chrome://inspect` (WebView debugging enabled in dev builds); iOS Safari Web Inspector (`webviewDebuggingEnabled`, iOS 16.4+).

## The plan (measure before and after each step)

1. **Adaptive resolution**: start at `min(1.5, dpr)`; drop to 1.25 / 1 when the frame time stays over 20 ms, raise again under 12 ms.
2. **Shadows on change**: static room shadows rendered once; characters get a cheap blob (a transparent disc) instead of casting into the map; `PCFShadowMap` instead of soft.
3. **Render on demand** on the title, upgrades and result cards; continuous only while a day is running.
4. **Fewer draw calls**: merge the static room (walls, floor, counters) per material; `InstancedMesh` for floor tiles, plates and stools.
5. **Pause** on `visibilitychange` (already pauses the game) and stop the loop too.

Targets: 60 fps on a mid-range phone in a day, < 60 draw calls, idle cards at ~0 fps.

## Sources
- https://threejs.org/manual/en/optimize-lots-of-objects.html
- https://threejs.org/docs/pages/Renderer.html
- https://threejs.org/docs/pages/InstancedMesh.html · https://threejs.org/docs/pages/BatchedMesh.html
- https://discourse.threejs.org/t/how-to-render-shadow-map-one-time/7176 (shadowMap.autoUpdate / needsUpdate; forum, not official — verify against the installed three.js)
- https://github.com/react-native-webview/react-native-webview/blob/master/docs/Reference.md
- https://developer.android.com/develop/ui/views/graphics/hardware-accel
- https://developer.chrome.com/docs/devtools/remote-debugging/webviews
