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
Tap a crate, the grill, the board, a plate, a guest or their order bubble. Quick taps line up (numbered markers) and the chef works through them. Played in landscape.

</td>
<td width="33%" valign="top">

**🔥 Watch the grill**<br/>
A patty turns brown in four seconds and burns if you forget it. The ring over the grill tells you when.

</td>
<td width="33%" valign="top">

**⭐ Ten story days**<br/>
The little diner grows: cheese, garden salads, the Deluxe, a full house — then VIP guests with gold crowns who pay double, picnic season, veggie week, the lunch rush and a grand reopening.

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
| Tomato Bun | bun · chopped tomato |
| Cheese Salad | cheese · chopped lettuce · chopped tomato |
| Garden Melt | bun · cheese · chopped lettuce · chopped tomato |
| Classic Burger | bun · grilled patty · chopped lettuce · chopped tomato |

Fast service earns a tip of up to 60 %; a VIP (gold crown) pays double but waits less. Each day has three coin goals for one, two and three stars.
Day 1 has a guide arrow that always points at the next useful tap.

Saved coins buy **upgrades** (faster shoes, a hotter grill, cozy music, a tip jar) and **decor** that
appears in your diner: a big monstera, a spoon clock, string lights, a round rug, a neon OPEN sign and
window flowers. Your chef wears your Recipely outfit.

## Languages and difficulty

- **14 languages**, the same as the Recipely app (English, Turkish, Spanish, Portuguese, French, German, Italian, Russian, Indonesian, Arabic, Hindi, Chinese, Japanese, Korean). The game uses the app's language from the launch message, or the browser's outside the app. Text lives in `src/i18n/locales/`; `tests/i18n.test.ts` fails if a language misses a key or a placeholder.
- **Easy, Normal and Hard** on the title screen (saved on the device; in co-op the host's mode counts). Easy gives guests 60 % more patience, sends them 35 % slower and lowers the coin goals by 30 %; Hard is the other way round (`DIFFICULTY` in `src/game/rules.ts`).
- On phones in landscape, order bubbles are compact (icons only) so they never cover the counter or other guests, and guests sit spread along the counter by a little café terrace.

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

**Measured** (headless, 844×390 at 3× density, a running day): 8.3 ms a frame and 96 draw calls, down from 22.1 ms and 217 — the static room is merged per material, its shadows are drawn once, and the pixel ratio adapts (cap 1.5).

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

## Play together

Up to four chefs in one diner. **Play together → Open a room** gives a four-letter code; friends
join with it. The host's game runs the day and sends its state a few times a second; everyone
else's taps go to the host and their chef does the job. Each chef wears its player's name and
their own Recipely outfit (hat, top, apron, aura).

The room is a tiny Cloudflare Worker with one Durable Object per room ([`worker/`](worker)):
it only routes messages, caps each player's rate, and ends the room when the host leaves.
Research and budget: [`docs/research/multiplayer.md`](docs/research/multiplayer.md).

```bash
cd worker && npm install && npm run dev   # rooms at http://localhost:8788
node test/room-live.mjs                   # 13 end-to-end checks against it
```

## Next

- **More days**: days 11–15 with new ingredients and stations (after the design pass).

## License

The code is [AGPL-3.0](LICENSE). The Recipely name, logo and chef character are trademarks of
Recipely and are not covered by the code licence.
