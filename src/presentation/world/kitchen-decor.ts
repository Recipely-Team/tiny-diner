import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';

/**
 * Little things that make the kitchen cute (owner 2026-11-28, reference photo: "make our kitchen
 * cuter like this — our concept is cute objects"): a red coffee machine and a stack of mugs, a
 * utensil rail with a ladle, a spatula and a whisk on the backsplash, herb pots along the wall cap,
 * a kettle and a pot on the hood's shelf. Decoration only: nothing here is a station.
 *
 * @remarks Placed clear of every station's top and tap box (crates, grills, the board, the plates).
 */
const RED = 0xe0483e;
const CREAM = 0xfff4e6;

/** A cute red espresso machine with a little green light (left counter, behind the board). */
const coffeeMachine = (): THREE.Group => {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(0.5, 0.55, 0.42), RED, { outline: 0.02 });
  body.position.y = 0.28;
  const top = mesh(new THREE.BoxGeometry(0.54, 0.08, 0.46), 0xc23a32, { outline: 0.015 });
  top.position.y = 0.59;
  const spout = mesh(new THREE.BoxGeometry(0.22, 0.08, 0.14), 0x3d3a44, { outline: 0.012 });
  spout.position.set(0.3, 0.38, 0);
  const tray = mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), 0x9a98a8, { outline: 0.01 });
  tray.position.set(0.31, 0.03, 0);
  const cup = mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 12), CREAM, { outline: 0.01 });
  cup.position.set(0.31, 0.1, 0);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: 0x7dff8a }));
  led.position.set(0.26, 0.48, 0.12);
  g.add(body, top, spout, tray, cup, led);
  return g;
};

/** A stack of white mugs, handles out. */
const mugs = (): THREE.Group => {
  const g = new THREE.Group();
  const spots: readonly [number, number, number][] = [[0, 0, 0], [0.15, 0, 0.08], [-0.13, 0, 0.1], [0.02, 0.13, 0.05]];
  for (const [i, [x, y, z]] of spots.entries()) {
    const m = mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.13, 14), i === 3 ? 0xffd36b : CREAM, { outline: 0.01 });
    m.position.set(x, y + 0.065, z);
    const handle = mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 10), i === 3 ? 0xffd36b : CREAM, { outline: false });
    handle.position.set(x + 0.08, y + 0.07, z);
    g.add(m, handle);
  }
  return g;
};

/** A rail on the backsplash with a ladle, a spatula and a whisk hanging from it. */
const utensilRail = (): THREE.Group => {
  const g = new THREE.Group();
  const rail = mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 8), 0xc9ccd6, { outline: 0.01 });
  rail.rotation.z = Math.PI / 2;
  g.add(rail);
  const handle = (x: number, len: number): void => {
    const h = mesh(new THREE.BoxGeometry(0.04, len, 0.03), 0x9c5b2c, { outline: 0.01 });
    h.position.set(x, -len / 2 - 0.03, 0.03);
    g.add(h);
  };
  handle(-0.55, 0.36);
  const ladle = mesh(new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xc9ccd6, { outline: 0.01 });
  ladle.position.set(-0.55, -0.42, 0.05);
  handle(0, 0.3);
  const spatula = mesh(new THREE.BoxGeometry(0.16, 0.18, 0.02), RED, { outline: 0.01 });
  spatula.position.set(0, -0.42, 0.04);
  handle(0.55, 0.22);
  const whisk = mesh(new THREE.SphereGeometry(0.08, 8, 8), 0xdfe2ea, { outline: 0.01 });
  whisk.scale.set(0.75, 1.5, 0.75);
  whisk.position.set(0.55, -0.37, 0.04);
  g.add(ladle, spatula, whisk);
  return g;
};

/** A tiny terracotta pot with a round herb in it. */
const herb = (color: number): THREE.Group => {
  const g = new THREE.Group();
  const pot = mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.16, 12), 0xd9774b, { outline: 0.012 });
  pot.position.y = 0.08;
  const leaves = mesh(new THREE.SphereGeometry(0.13, 10, 8), color, { outline: 0.012 });
  leaves.position.y = 0.23;
  g.add(pot, leaves);
  return g;
};

/** A copper pot and a teapot (the hood's shelf over the grills). */
const potAndKettle = (): THREE.Group => {
  const g = new THREE.Group();
  const pot = mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.2, 16), 0xd88a4a, { outline: 0.015 });
  pot.position.set(-0.3, 0.1, 0);
  const lid = mesh(new THREE.SphereGeometry(0.17, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xc77538, { outline: 0.01 });
  lid.scale.y = 0.35;
  lid.position.set(-0.3, 0.2, 0);
  const kettle = mesh(new THREE.SphereGeometry(0.15, 14, 10), 0x4b4f66, { outline: 0.015 });
  kettle.scale.y = 0.85;
  kettle.position.set(0.3, 0.13, 0);
  const knob = mesh(new THREE.SphereGeometry(0.035, 8, 6), 0xffd36b, { outline: 0.008 });
  knob.position.set(0.3, 0.27, 0);
  const spout = mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.16, 8), 0x4b4f66, { outline: 0.008 });
  spout.rotation.z = -0.9;
  spout.position.set(0.45, 0.16, 0);
  g.add(pot, lid, kettle, knob, spout);
  return g;
};

/** Adds the decoration to the kitchen (counter top at `topY`). */
export const buildKitchenDecor = (root: THREE.Group, topY: number): void => {
  const coffee = coffeeMachine();
  coffee.position.set(-4.5, topY, -2.4);
  coffee.rotation.y = Math.PI / 2;
  const cups = mugs();
  cups.position.set(-4.45, topY, -0.55);
  const rail = utensilRail();
  rail.position.set(2.25, 1.62, -3.82);
  const shelf = mesh(new THREE.BoxGeometry(1.0, 0.07, 0.3), 0xeeb468, { outline: 0.015 });
  shelf.position.set(4.2, 1.55, -3.6);
  const pk = potAndKettle();
  pk.position.set(4.2, 1.59, -3.6);
  root.add(coffee, cups, rail, shelf, pk);
  // Herb pots along the back wall's cap, between the window and the shelf.
  for (const [x, c] of [[-0.6, 0x6cc06a], [-0.27, 0x8fd46a], [0.06, 0x5fb36a]] as const) {
    const h = herb(c);
    h.position.set(x, 1.37, -3.91);
    root.add(h);
  }
};
