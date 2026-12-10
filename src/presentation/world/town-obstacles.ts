import { circle, rect, type Shape } from '@domain/town/nav';
import { BENCHES, DINER, FARM, ORCHARD, ORCHARD_TREES, PIZZA, SHOPS, SQUARE, TREES, bedAt } from '@presentation/world/town-layout';
import { COTTAGES, cottageBox } from '@presentation/world/village-plan';

/**
 * Everything the chef walks round in town, derived from the town plan (`town-layout.ts`): moving a
 * district there moves its walls, fences, beds and trees here with it (2026-12-10 re-spacing).
 */
/** Half-size of a bed (its frame) on the ground. */
const BED = { hw: 0.95, hd: 0.6 } as const;
const GATE_GAP = 0.55;

/** Everything the chef walks around (ground plane rectangles and circles). */
export const OBSTACLES: readonly Shape[] = (() => {
  const f = FARM;
  const t = 0.08;
  const shapes: Shape[] = [
    rect(DINER.x0, DINER.x1, DINER.z0, DINER.z1),
    circle(DINER.pole.x, DINER.pole.z, 0.25),
    // The burger bar's rounded corner bay stands out past its walls (burger-building.ts BAY).
    circle(DINER.x0 + 1.2, DINER.z1 - 0.75, 1.75),
    ...COTTAGES.map((c) => {
      const b = cottageBox(c);
      return rect(b.x0, b.x1, b.z0, b.z1);
    }),
    ...DINER.cafe.map((c) => rect(c.x - 0.75, c.x + 0.75, c.z - 0.3, c.z + 0.3)),
    // Planters along the terrace's street edge, open in front of the door.
    ...DINER.planters.map(([x, w]) => rect(x - w / 2, x + w / 2, DINER.terraceZ1 - 0.4, DINER.terraceZ1)),
    rect(PIZZA.body.x0, PIZZA.body.x1, PIZZA.body.z0, PIZZA.body.z1),
    circle(PIZZA.board.x, PIZZA.board.z, 0.3),
    // The farm's fence, with the gate open.
    // The street side stands a hand inside the field (town.ts).
    rect(f.x0, f.gateX - GATE_GAP, f.z0 + 0.12 - t, f.z0 + 0.12 + t),
    rect(f.gateX + GATE_GAP, f.x1, f.z0 + 0.12 - t, f.z0 + 0.12 + t),
    rect(f.x1 - t, f.x1 + t, f.z0, f.z1),
    rect(f.x0, f.x1, f.z1 - t, f.z1 + t),
    rect(f.x0 - t, f.x0 + t, f.z0, f.z1),
    rect(f.barn.x - 1.25, f.barn.x + 1.25, f.barn.z - 1.45, f.barn.z + 1.45),
    circle(f.scarecrow.x, f.scarecrow.z, 0.35),
    rect(f.barn.x - 1.4, f.barn.x + 1.0, f.barn.z - 2.45, f.barn.z - 2.15),
    rect(SHOPS.x0, SHOPS.x1, SHOPS.z0, SHOPS.z1),
    ...Array.from({ length: 9 }, (_, i) => {
      const b = bedAt(i);
      return rect(b.x - BED.hw, b.x + BED.hw, b.z - BED.hd, b.z + BED.hd);
    }),
    circle(SQUARE.fountain.x, SQUARE.fountain.z, SQUARE.fountainR + 0.1),
    rect(SQUARE.stall.x - 0.45, SQUARE.stall.x + 0.45, SQUARE.stall.z - 0.85, SQUARE.stall.z + 0.85),
    circle(SQUARE.mailbox.x, SQUARE.mailbox.z, 0.3),
    ...BENCHES.map((b) => circle(b.x, b.z, 0.3)),
    ...TREES.map(([x, z, s]) => circle(x, z, 0.4 * s)),
    ...ORCHARD_TREES.map(([x, z]) => circle(x, z, 0.35)),
    ...[-1, 1].map((d) => circle((ORCHARD.x0 + ORCHARD.x1) / 2 + d * 1.43, ORCHARD.z0 - 0.5, 0.35)),
    // The orchard's fence (open at the aisle on the street side).
    rect(ORCHARD.x0, (ORCHARD.x0 + ORCHARD.x1) / 2 - 0.9, ORCHARD.z0 - t, ORCHARD.z0 + t),
    rect((ORCHARD.x0 + ORCHARD.x1) / 2 + 0.9, ORCHARD.x1, ORCHARD.z0 - t, ORCHARD.z0 + t),
    rect(ORCHARD.x1 - t, ORCHARD.x1 + t, ORCHARD.z0, ORCHARD.z1),
    rect(ORCHARD.x0, ORCHARD.x1, ORCHARD.z1 - t, ORCHARD.z1 + t),
    rect(ORCHARD.x0 - t, ORCHARD.x0 + t, ORCHARD.z0, ORCHARD.z1),
  ];
  return shapes;
})();
