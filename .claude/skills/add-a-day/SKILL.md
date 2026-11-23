---
name: add-a-day
description: Adding or changing a Tiny Diner day, dish, station or upgrade — where the data lives in rules.ts, how goals and balance are tuned, and the tests that must pass. Use for any content change to days, recipes, guests, prices or the shop.
---

# Adding a day or a dish

- **Data**: `src/game/rules.ts` — `DAYS` (length, menu, guest pace, three coin goals), recipes (what goes on the plate), `UPGRADES` and `modsFor`, `streakBonus`. Rules stay pure functions.
- **A day**: `src/game/diner.ts` runs it (stations, carrying, serving, guests, clock, the day-1 guide). New stations also need a mesh in `src/world/kitchen.ts` (a `hit` box with `userData.station`) and an icon in `src/ui/icons.ts`.
- **Balance**: goals are set so one star is reachable on a first try, three stars need tips and no burnt patties. Earlier tuning moved goals 50/100/130 → 130/240/330 across days 1–5; keep the curve smooth.
- **Tests**: `npx vitest run` — add a rules test for every new recipe and day (plates complete, pay and tips, goals ordered).
- **Check it plays**: a headless landscape run (844×390) that serves at least one guest of the new dish; then deploy with the `recipely-host` skill.
- **Decor** lives in `src/world/decor.ts` (id, name, price, `build()` at a fixed spot); bought ids are saved under `tiny-diner-decor`; `placeDecor()` merges it (`mergeStatic`) and re-bakes shadows. Keep new pieces to a few meshes, or instanced.
- **VIP guests**: `DayConfig.vip` is the chance per guest; `VIP_PATIENCE` and double pay are in `rules.ts`.
- Copy in the game is English; the Recipely catalogue row carries the game's name and blurb in 14 languages.
