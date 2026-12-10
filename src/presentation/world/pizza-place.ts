import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';
import { pottedPlant } from '@presentation/world/plants';
import { DINER, PIZZA, PIZZA_SITE } from '@presentation/world/town-layout';
import { PC, arch, barrelRoof, cornerTower, lantern, pbox, roundSign, shutteredWindow } from '@presentation/world/pizza-parts';

/**
 * The pizza place from outside (owner 2026-12-10: "why is the pizza place in the burger place";
 * "upgrade its outside design"; "too sharp-edged"): a cream Italian trattoria as big as the burger
 * place, round towers on its corners, arched windows with green shutters, a barrel-tile roof with a
 * round brick chimney for the wood oven, a round pizza sign and a terrace with checked tables.
 *
 * @remarks
 * - Built in the room's own coordinates (the burger place's footprint, `DINER`); `root` stands at
 *   `PIZZA_SITE`. For a pizza day the stage moves the world so the room sits inside it.
 * - **`outside`** (walls, roof, signs) hides while the camera looks into its room; **`terrace`**
 *   stays, low enough never to cover the kitchen.
 * - **Open or for sale** (`setPizzaOpen`): lanterns lit and a painted menu once bought, planks across
 *   the door before.
 */
export interface PizzaPlace {
  readonly root: THREE.Group;
  readonly outside: THREE.Group;
  readonly terrace: THREE.Group;
}

const H = 3.0;
const WALL = 0.24;

/** The plaster walls on a stone course, with an arched opening left for the door. */
const walls = (g: THREE.Group): void => {
  const { x0, x1, z0, z1, doorX } = DINER;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const dw = 1.5;
  const parts: readonly [number, number, number, number][] = [
    [(x0 + doorX - dw / 2) / 2, z1 - WALL / 2, doorX - dw / 2 - x0, WALL],
    [(doorX + dw / 2 + x1) / 2, z1 - WALL / 2, x1 - doorX - dw / 2, WALL],
    [cx, z0 + WALL / 2, w, WALL],
    [x0 + WALL / 2, cz, WALL, d],
    [x1 - WALL / 2, cz, WALL, d],
  ];
  for (const [x, z, ww, dd] of parts) {
    const wall = pbox(ww, H, dd, PC.plaster, 0.025);
    wall.position.set(x, H / 2, z);
    const base = pbox(ww + 0.06, 0.45, dd + 0.06, PC.stone, 0.015);
    base.position.set(x, 0.22, z);
    g.add(wall, base);
  }
  const lintel = pbox(dw, H - 2.5, WALL, PC.plaster, 0.02);
  lintel.position.set(doorX, 2.5 + (H - 2.5) / 2, z1 - WALL / 2);
  g.add(lintel);
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]] as const) {
    const tower = cornerTower(0.42, H + 0.2);
    tower.position.set(x, 0, z);
    g.add(tower);
  }
};

/** The front: shuttered windows, the arched door with its lanterns, a striped awning, the sign. */
const front = (g: THREE.Group): void => {
  const { x0, z1, doorX } = DINER;
  for (const x of [x0 + 1.6, x0 + 4.1, x0 + 6.6]) {
    const win = shutteredWindow(1.15, 1.6);
    win.position.set(x, 0.95, z1 + 0.01);
    g.add(win);
  }
  const frame = arch(1.6, 2.6, PC.plasterShade, 0.1);
  frame.position.set(doorX, 0, z1 + 0.02);
  const door = arch(1.3, 2.4, PC.door, 0.1);
  door.position.set(doorX, 0, z1 + 0.06);
  const knob = mesh(new THREE.SphereGeometry(0.06, 10, 8), PC.cheese, { outline: false });
  knob.position.set(doorX + 0.42, 1.1, z1 + 0.14);
  g.add(frame, door, knob);
  const stripes = 16;
  const from = x0 + 0.7;
  const to = x0 + 7.5;
  for (let i = 0; i < stripes; i++) {
    const st = pbox((to - from) / stripes, 0.06, 0.9, i % 2 === 0 ? PC.green : PC.white, false);
    st.position.set(from + (i + 0.5) * ((to - from) / stripes), 2.75, z1 + 0.42);
    st.rotation.x = 0.42;
    g.add(st);
  }
  const valance = mesh(new THREE.CylinderGeometry(0.07, 0.07, to - from, 10), PC.green, { outline: 0.01 });
  valance.rotation.z = Math.PI / 2;
  valance.position.set((from + to) / 2, 2.55, z1 + 0.82);
  g.add(valance);
  const sign = roundSign();
  sign.position.set(doorX, H + 0.75, z1 + 0.25);
  g.add(sign);
};

/** The sides and back: more shuttered windows, the oven's round brick chimney, a log pile. */
const sidesAndRoof = (g: THREE.Group): void => {
  const { x0, x1, z0, z1 } = DINER;
  const cz = (z0 + z1) / 2;
  for (const [x, rot] of [[x0, -Math.PI / 2], [x1, Math.PI / 2]] as const) {
    for (const z of [cz - 1.7, cz + 1.7]) {
      const win = shutteredWindow(1.0, 1.4);
      win.rotation.y = rot;
      win.position.set(x + Math.sign(rot) * 0.01, 1.0, z);
      g.add(win);
    }
  }
  for (const x of [x0 + 3, x1 - 3]) {
    const win = shutteredWindow(0.9, 1.2);
    win.rotation.y = Math.PI;
    win.position.set(x, 1.1, z0 - 0.01);
    g.add(win);
  }
  const roof = barrelRoof(x1 - x0 + 0.9, z1 - z0 + 1.1, 2.0);
  roof.position.set((x0 + x1) / 2, H, cz);
  g.add(roof);
  const cx = x0 + 2.2;
  const chimney = mesh(new THREE.CylinderGeometry(0.5, 0.58, 2.6, 20), PC.brick, { outline: 0.02 });
  chimney.position.set(cx, H + 1.5, z0 + 1.3);
  const cap = mesh(new THREE.CylinderGeometry(0.66, 0.6, 0.22, 20), PC.brickDark, { outline: 0.015 });
  cap.position.set(cx, H + 2.86, z0 + 1.3);
  g.add(chimney, cap);
  for (let i = 0; i < 3; i++) {
    const band = mesh(new THREE.TorusGeometry(0.55, 0.04, 6, 20), PC.brickDark, { outline: false });
    band.rotation.x = Math.PI / 2;
    band.position.set(cx, H + 0.9 + i * 0.55, z0 + 1.3);
    g.add(band);
  }
  for (let i = 0; i < 7; i++) {
    const log = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.9, 10), i % 2 === 0 ? PC.trim : PC.door, { outline: 0.01 });
    log.rotation.x = Math.PI / 2;
    log.position.set(x1 - 1.6 + (i % 4) * 0.28 + (i >= 4 ? 0.14 : 0), 0.13 + (i >= 4 ? 0.24 : 0), z0 - 0.55);
    g.add(log);
  }
};

/** The terrace: checked tiles, two café tables under checked cloths, basil pots, a low hedge, the menu board. */
const terrace = (g: THREE.Group): void => {
  const { x0, x1, z1, terraceZ1, doorX } = DINER;
  const n = Math.round((x1 - x0) / 0.6);
  const rows = Math.max(1, Math.round((terraceZ1 - z1) / 0.6));
  const tile = (terraceZ1 - z1) / rows;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < rows; j++) {
      const tl = pbox((x1 - x0) / n - 0.02, 0.05, tile - 0.02, (i + j) % 2 === 0 ? PC.tileA : PC.tileB, false);
      tl.position.set(x0 + (i + 0.5) * ((x1 - x0) / n), 0.025, z1 + (j + 0.5) * tile);
      g.add(tl);
    }
  }
  for (const x of [x0 + 1.7, x0 + 4.3]) {
    const leg = mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.7, 10), 0x3d3a44, { outline: 0.01 });
    leg.position.set(x, 0.35, z1 + 0.75);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24), checkedCloth());
    top.position.set(x, 0.72, z1 + 0.75);
    top.castShadow = true;
    g.add(leg, top);
    for (const s of [-1, 1]) {
      const seat = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16), PC.green, { outline: 0.01 });
      seat.position.set(x + s * 0.62, 0.44, z1 + 0.75);
      const back = pbox(0.06, 0.4, 0.36, PC.green, 0.01);
      back.position.set(x + s * 0.8, 0.66, z1 + 0.75);
      g.add(seat, back);
    }
  }
  for (const x of [x0 + 0.2, doorX - 1.05, doorX + 1.05, x1 - 0.2]) {
    const p = pottedPlant(0.55, PC.brick);
    p.position.set(x, 0, z1 + 0.35);
    g.add(p);
  }
  for (let x = x0 + 0.2; x < doorX - 1.3; x += 0.42) {
    const bush = mesh(new THREE.SphereGeometry(0.26, 10, 8), Math.round(x * 3) % 2 === 0 ? PC.hedge : PC.hedgeLight, { outline: 0.012 });
    bush.scale.y = 0.8;
    bush.position.set(x, 0.2, terraceZ1 - 0.15);
    g.add(bush);
  }
  const board = PIZZA.board.clone().sub(PIZZA_SITE);
  const easel = pbox(0.08, 1.0, 0.08, PC.trim, 0.01);
  easel.position.set(board.x, 0.5, board.z);
  const face = pbox(0.7, 0.85, 0.06, 0x3b3a36, 0.012);
  face.position.set(board.x, 0.95, board.z + 0.06);
  g.add(easel, face);
};

let cloth: THREE.Material | null = null;
/** Red-and-cream checks for the café tables (plain red without a browser). */
const checkedCloth = (): THREE.Material => {
  if (cloth !== null) return cloth;
  if (typeof document === 'undefined') return (cloth = toon(0xe0453a));
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  if (x === null) return (cloth = toon(0xe0453a));
  for (let i = 0; i < 64; i++) {
    x.fillStyle = (Math.floor(i / 8) + (i % 8)) % 2 === 0 ? '#e0453a' : '#fff6ea';
    x.fillRect((i % 8) * 8, Math.floor(i / 8) * 8, 8, 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return (cloth = new THREE.MeshToonMaterial({ map: tex }));
};

/** Bought: lanterns by the door and a pizza painted on the menu board. Kept out of the merge. */
const openLook = (): THREE.Group => {
  const o = new THREE.Group();
  o.name = 'pizza-open';
  o.userData['dynamic'] = true;
  o.visible = false;
  for (const dx of [-0.95, 0.95]) {
    const l = lantern();
    l.position.set(DINER.doorX + dx, 2.1, DINER.z1);
    o.add(l);
  }
  const at = PIZZA.board.clone().sub(PIZZA_SITE);
  const pie = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 20), PC.crust, { outline: 0.008 });
  pie.rotation.x = Math.PI / 2;
  pie.position.set(at.x, 0.98, at.z + 0.1);
  const sauce = mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 20), PC.red, { outline: false });
  sauce.rotation.x = Math.PI / 2;
  sauce.position.set(at.x, 0.98, at.z + 0.11);
  o.add(pie, sauce);
  return o;
};

/** For sale: two planks across the door. */
const closedLook = (): THREE.Group => {
  const c = new THREE.Group();
  c.name = 'pizza-closed';
  c.userData['dynamic'] = true;
  for (const r of [0.5, -0.5]) {
    const plank = pbox(1.5, 0.18, 0.06, PC.trim, 0.012);
    plank.position.set(DINER.doorX, 1.2, DINER.z1 + 0.16);
    plank.rotation.z = r;
    c.add(plank);
  }
  return c;
};

export const buildPizzaPlace = (): PizzaPlace => {
  const root = new THREE.Group();
  root.position.copy(PIZZA_SITE);
  const outside = new THREE.Group();
  const deck = new THREE.Group();
  walls(outside);
  front(outside);
  sidesAndRoof(outside);
  terrace(deck);
  outside.userData['prop'] = 'pizza place';
  deck.userData['prop'] = 'pizza terrace';
  root.add(outside, deck, openLook(), closedLook());
  return { root, outside, terrace: deck };
};

/** Shows the pizza place open (bought) or still for sale. */
export const setPizzaOpen = (place: PizzaPlace, open: boolean): void => {
  const o = place.root.getObjectByName('pizza-open');
  const c = place.root.getObjectByName('pizza-closed');
  if (o !== undefined) o.visible = open;
  if (c !== undefined) c.visible = !open;
};
