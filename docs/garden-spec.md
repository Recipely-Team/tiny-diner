# Garden — build spec (from Claude Design)

Source of truth: Claude Design project Recipely → **Board · Tiny Diner Garden** (2026-11-23;
the board also references `specs/tiny-diner-garden-spec.md` in that project). World unit = one floor tile.

## Scene
- Three raised beds on the pavement just outside the diner's open street side, in one row; 4–9 later in
  rows further toward the street (1.5-tile pitch). Same camera; picker open eases the camera 0.35 s.
- **Bed:** outer box 1.9 × 1.2 × 0.5, planks 0.13 thick (4 boxes); 2 front posts 0.16² × 0.6; soil box
  inset 0.13, top at 0.42; marker = cylinder r 0.022 h 0.5 + tag box 0.2×0.04×0.16 in crop colour.
  Slot gap 0.4.

## Crops (box, cylinder, sphere, cone only; flat toon: base, shade band lower right, white highlight upper left, outline #4A2B1D)
- Stages by progress: seeded 0–25 % · sprouting 25–99 % · ready 100 %.
- Lettuce 10 min ×3 → 3 clumps. Seeded: soil mound sphere r .20 squash .32 + 3 seed spheres r .03.
  Sprouting: 3 ellipsoid leaves r .085 + centre sphere r .05. Ready: head sphere r .20 + 5 leaf spheres r .16 squash .65.
- Tomato 30 min ×3 → 3 clumps, one fruit each. Wheat 2 h ×2 → 2 clumps of 5 stalks.
- A bed shows as many clumps as the harvest yields.

## UI (pt at 1×)
- Pantry chip: crop icon 24, count 17/800, empty crop dims to 40 %; "+3" mint tag on receive, "-1" on use.
- Plant pill: 44 high, apricot, 18/800 ("Plant" over an empty bed).
- Ring bubble (growing): 52, ring 5 wide, time tag 13/800. Ready bubble: 56, mint fill, "Harvest" tag.
- Picker card: 400 wide, radius 26, 3 outline; tiles ≈116×178; close 44.
- Order bubble: 64, dish 47; Fresh badge 30 high, 15/800 ("Fresh · +n"); counts only what the pantry holds;
  the last tomato goes to the order that came first.

## Motion
- Ready: squash bounce 1.6 s from plant base, sparkles 1.8 s, bubble bob 4 px. Empty: soil ring pulse 1.4 s.
- Stage change: 0.25 s pop, scale 0.8 → 1.05 → 1. Harvest: plants out 0.15 s, +3 rises 0.3 s, icons arc 0.9 s
  (90 ms stagger), chip bump 0.2 s. Reduced motion: loops off, harvest is a 0.2 s cross-fade on the count.

## Colours
Ink #4A2B1D · card #FFF8EC · apricot #FF8A3D · terracotta #E0703F · bed wood #C98854 · soil #8A5636 ·
lettuce #78BE4C · tomato #FF6B4F · wheat #FFD86E · fresh mint #BFEBD8 · ring track #F8E2C6 · backdrop #FBE8D2.
