<div align="center">

# 🍔 Tiny Diner

### A cozy 3D cooking game starring the Recipely chef.

Grill the patties, chop the veg, stack the perfect burger,<br/>
and serve every guest before their patience runs out.

[![Play now](https://img.shields.io/badge/play-recipely--tiny--diner.pages.dev-E0663A?style=for-the-badge&labelColor=5A3424)](https://recipely-tiny-diner.pages.dev)
&nbsp;
![Three.js](https://img.shields.io/badge/Three.js-r181-5A3424?style=for-the-badge&logo=threedotjs&logoColor=FFC93C)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-5A3424?style=for-the-badge&logo=typescript&logoColor=FFC93C)
![Size](https://img.shields.io/badge/download-~205%20KB-5A3424?style=for-the-badge)
[![License AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-5A3424?style=for-the-badge)](#license)

<br/>

<img src="docs/screenshots/day.jpg" alt="The chef in a toon-shaded 3D diner with crates, grills, a cutting board and guests waiting at the counter" width="860" />

</div>

<br/>

## The game

<table>
<tr>
<td width="33%" valign="top">

**👆 Tap to cook**<br/>
Tap a crate, the grill, the board, a plate, a guest or their order bubble. The chef walks there and does the job. Played in landscape.

</td>
<td width="33%" valign="top">

**🔥 Watch the grill**<br/>
A patty turns brown in four seconds and burns if you forget it. The ring over the grill tells you when.

</td>
<td width="33%" valign="top">

**⭐ Five story days**<br/>
The little diner grows: cheese on day two, a garden salad on day three, the Deluxe for a visiting critic, then a full house.

</td>
</tr>
</table>

### The menu

| Dish | What goes on the plate |
|---|---|
| Burger | bun · grilled patty |
| Cheeseburger | bun · grilled patty · cheese |
| Garden Salad | chopped lettuce · chopped tomato |
| Veggie Bun | bun · chopped lettuce · chopped tomato |
| Deluxe Burger | bun · grilled patty · cheese · chopped lettuce · chopped tomato |

Fast service earns a tip of up to 60 %. Each day has three coin goals for one, two and three stars.
Day 1 has a guide arrow that always points at the next useful tap.

## How it is built

| Area | Where | Notes |
|---|---|---|
| Rules | `src/game/rules.ts` | Pure functions: grill states, plates, recipes, pay, days — unit-tested |
| A day | `src/game/diner.ts` | Stations, carrying, serving, guests, the clock, the guide |
| 3D world | `src/world/` | Diorama built from primitives (no model files): toon ramp, inverted-hull outlines, instanced floor |
| Chef | `src/world/chef.ts` | The Recipely "Mochi chef" in 3D: walk, bob, blink, hop, chop |
| HUD | `src/ui/` | DOM over the canvas: crisp text, SVG icons, order bubbles that follow the guests |
| Cameras | `src/main.ts` | Orthographic diorama, fitted to any aspect; the Recipely app opens it in landscape |
| Host bridge | `src/systems/game-kit.ts` | Game Kit v1 messages to the Recipely app |

**Measured** on desktop Chrome: 60 fps, ~217 draw calls, ~22 k triangles; 205 KB gzipped with Three.js.

```bash
npm install
npm run dev     # local server, reachable from a phone on the same network
npm test        # the rules
npm run build
```

## Inside Recipely

Recipely lists the game from its server catalogue and opens it full screen (a WebView on phones, an
embedded frame on the web) at `recipely-tiny-diner.pages.dev`. Guests play too; signed-in players
arrive with a short Recipely game token. A deploy here reaches every installed app on its next open —
no app release.

## Next

- **Online co-op**: two to four chefs in one diner, joined by a room code, on a Cloudflare Durable
  Object — see [`docs/research/multiplayer.md`](docs/research/multiplayer.md).
- **Faster on phones**: adaptive resolution, shadows drawn once, render on demand, fewer draw calls —
  see [`docs/research/performance.md`](docs/research/performance.md).
- **Your diner**: decor and upgrades between days; the player's Recipely chef outfit in 3D.
- **More days**: days 6–15 with new dishes and stations.

## License

The code is [AGPL-3.0](LICENSE). The Recipely name, logo and chef character are trademarks of
Recipely and are not covered by the code licence.
