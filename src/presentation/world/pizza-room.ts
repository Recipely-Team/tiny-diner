import * as THREE from 'three';
import { skinBox, stringLights } from '@presentation/world/swedish-parts';

/**
 * The pizza place's own room (owner 2026-12-10: "pizza place inside view can be improved a lot" —
 * it was the burger kitchen's teal walls and blue cabinets): a rustic countryside pizzeria dressed
 * over the shared room, shown only while the pizza place is open (its set's group).
 *
 * @remarks
 * - **Painted surfaces** (ChatGPT, `public/textures/`): terracotta cotto floor, whitewashed brick
 *   walls with oak caps, honey-oak cabinet fronts, a red brick wall behind the ovens.
 * - **Over, not instead:** each part encloses the burger room's part a few centimetres out, so the
 *   shared room (`kitchen-shell.ts`, `kitchen.ts`) stays one build and the stations never move.
 * - Warm string lights run along the back wall.
 */
const IN = 0.22;
const T = 0.34;
const X0 = -5.3 + IN;
const X1 = 6.9 - IN;
const Z0 = -4.3 + IN;
const Z1 = 4.0 - IN;
const GROW = 0.06;
const FALLBACK = { floor: 0xe8956a, wall: 0xf4ece0, oak: 0xc98a4a, brick: 0xc0654a } as const;

/** A wall part, `GROW` bigger than the shared wall it covers, with its oak cap. */
const wall = (g: THREE.Group, x0: number, z0: number, x1: number, z1: number, h: number): void => {
  const w = x1 - x0 + GROW;
  const d = z1 - z0 + GROW;
  const { part } = skinBox(w, h + 0.02, d, 'whitebrick', 0xffffff, FALLBACK.wall, false);
  part.position.set((x0 + x1) / 2, (h + 0.02) / 2, (z0 + z1) / 2);
  const { part: cap } = skinBox(w + 0.1, 0.16, d + 0.1, 'oak', 0xffffff, FALLBACK.oak, 0.02);
  cap.position.set((x0 + x1) / 2, h + 0.06, (z0 + z1) / 2);
  g.add(part, cap);
};

/** An oak cabinet over a shared counter's blue one (`w` × `d` at x, z; its knobs still show). */
const cabinet = (g: THREE.Group, w: number, d: number, x: number, z: number): void => {
  const { part } = skinBox(w + GROW, 0.76, d + GROW, 'oak', 0xffffff, FALLBACK.oak, 0.02);
  part.position.set(x, 0.38, z);
  g.add(part);
};

export const buildPizzaRoom = (g: THREE.Group): void => {
  const { part: floor } = skinBox(9.6, 0.03, 8.2, 'floor', 0xffffff, FALLBACK.floor, false);
  floor.position.set(-0.4, 0.016, -0.1);
  floor.receiveShadow = true;
  const { part: dining } = skinBox(6.9 - 4.4, 0.02, 8.2, 'oak', 0xd9b08a, FALLBACK.oak, false);
  dining.position.set((4.4 + 6.9) / 2, 0.011, -0.1);
  g.add(floor, dining);
  wall(g, X0, Z0, X1, Z0 + T, 1.25);
  wall(g, X0, Z0 + T, X0 + T, Z1, 1.25);
  wall(g, X1 - T, Z0 + T, X1, Z1, 0.42);
  wall(g, X0 + T, Z1 - 0.3, 4.9, Z1, 0.42);
  // The red brick wall behind the ovens (over the burger place's tiled backsplash).
  const { part: splash } = skinBox(2.7, 2.36, 0.24, 'brick', 0xffffff, FALLBACK.brick, 0.02);
  splash.position.set(2.25, 1.18, -3.92);
  const { part: splashCap } = skinBox(2.8, 0.14, 0.3, 'oak', 0xffffff, FALLBACK.oak, 0.02);
  splashCap.position.set(2.25, 2.4, -3.92);
  g.add(splash, splashCap);
  cabinet(g, 8.4, 1, -0.3, -3.45);
  cabinet(g, 1, 3.2, -4.45, -1.1);
  cabinet(g, 2.6, 0.9, 0, 0.45);
  cabinet(g, 0.8, 6.4, 4.0, -0.1);
  g.add(stringLights(new THREE.Vector3(X0 + 0.2, 1.62, Z0 + 0.1), new THREE.Vector3(0.9, 1.62, Z0 + 0.1), 0.22));
  g.add(stringLights(new THREE.Vector3(3.6, 1.62, Z0 + 0.1), new THREE.Vector3(X1 - 0.2, 1.62, Z0 + 0.1), 0.22));
};
