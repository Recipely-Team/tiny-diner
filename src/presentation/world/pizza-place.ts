import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { DINER, PIZZA, PIZZA_SITE } from '@presentation/world/town-layout';
import { SW, brickChimney, detail, cornerBoard, doubleDoor, drainpipe, flowerBox, paneWindow, plankWall, postLantern, sbox, stringLights, wallLantern, type WallColors } from '@presentation/world/swedish-parts';
import { gableRoof } from '@presentation/world/swedish-roof';
import { PZ, breadOven, cafeTable, hangingSign, pizzaFace, stripedAwning } from '@presentation/world/pizza-parts';

/**
 * The pizza place from outside (owner 2026-12-10: "like Swedish historical perfectly designed
 * places and cute", "it should be like a real restaurant"; concept `docs/concepts/pizza.jpg`): a
 * Falu-red country inn (värdshus) — one long low storey of board-and-batten walls with white
 * corner boards, a green metal roof, a glassed dining front under a striped awning, white double
 * doors under a little gabled porch, a carved pizza sign on a hanging post, and the brick bread
 * oven with its flue against the back wall.
 *
 * @remarks
 * - Built in the room's own coordinates (the burger place's footprint, `DINER`); `root` stands at
 *   `PIZZA_SITE`. For a pizza day the stage moves the world so the room sits inside it.
 * - **`outside`** (walls, roof, sign, oven) hides while the camera looks into its room;
 *   **`terrace`** (deck, café tables, flower boxes, lantern posts) stays — nothing on it stands
 *   taller than a chair back, so it never covers the kitchen.
 * - **Open or for sale** (`setPizzaOpen`): string lights and a painted menu once bought, planks
 *   across the door before.
 */
export interface PizzaPlace {
  readonly root: THREE.Group;
  readonly outside: THREE.Group;
  readonly terrace: THREE.Group;
}

const H = 3.0;
// A low pitch like the concept's (ChatGPT review 2026-12-10: "too tall and visually heavy").
const RISE = 1.2;
const COLORS: WallColors = { wall: PZ.wall, batten: PZ.batten, roof: PZ.roof, seam: PZ.seam, skin: 'boards' };
const PORCH: WallColors = { wall: SW.trim, batten: SW.trim, roof: PZ.roof, seam: PZ.seam };
const DOOR_W = 1.6;

/** Places a wall part `w` wide centred at (x, z), turned `rot` about y. */
const wallAt = (g: THREE.Group, w: number, x: number, z: number, rot: number): void => {
  const wall = plankWall(w, H, COLORS);
  wall.position.set(x, 0, z);
  wall.rotation.y = rot;
  g.add(wall);
};

/** The four plank walls (the front open at the door), white corner boards and the gabled roof. */
const shell = (g: THREE.Group): void => {
  const { x0, x1, z0, z1, doorX } = DINER;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const left = doorX - DOOR_W / 2 - x0;
  wallAt(g, left, x0 + left / 2, z1 - 0.11, 0);
  wallAt(g, x1 - doorX - DOOR_W / 2, (doorX + DOOR_W / 2 + x1) / 2, z1 - 0.11, 0);
  wallAt(g, x1 - x0, cx, z0 + 0.11, Math.PI);
  wallAt(g, z1 - z0, x0 + 0.11, cz, -Math.PI / 2);
  wallAt(g, z1 - z0, x1 - 0.11, cz, Math.PI / 2);
  const lintel = sbox(DOOR_W, H - 2.47, 0.22, PZ.wall, 0.015);
  lintel.position.set(doorX, 2.47 + (H - 2.47) / 2, z1 - 0.11);
  g.add(lintel);
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]] as const) {
    const b = cornerBoard(H);
    b.position.set(x, 0, z);
    g.add(b);
  }
  for (const x of [x0 + 0.32, x1 - 0.32]) {
    const p = drainpipe(H);
    p.position.set(x, 0, z1 + 0.06);
    g.add(p);
  }
  const roof = gableRoof(x1 - x0, z1 - z0, RISE, COLORS);
  roof.position.set(cx, H, cz);
  g.add(roof);
  const chimney = brickChimney(1.4);
  chimney.position.set(x0 + 2.0, H + RISE * (1 - 1.6 / ((z1 - z0) / 2)) - 0.2, cz + 1.6);
  g.add(chimney);
};

/** The front: the glassed dining windows, awning, door, porch, lanterns and the hanging sign. */
const front = (g: THREE.Group): void => {
  const { x0, z1, doorX } = DINER;
  const from = x0 + 0.35;
  const to = doorX - 1.25;
  const n = 4;
  const gap = 0.3;
  const ww = (to - from - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const win = paneWindow(ww, 1.75, 4, 3, false);
    win.position.set(from + ww / 2 + i * (ww + gap), 0.7, z1);
    g.add(win);
  }
  const awning = stripedAwning(to - from + 0.4, 1.05);
  awning.position.set((from + to) / 2, 2.82, z1);
  g.add(awning);
  const door = doubleDoor();
  door.position.set(doorX, 0, z1 - 0.06);
  g.add(door);
  for (const s of [-1, 1]) {
    const post = sbox(0.16, 2.8, 0.16, SW.trim, 0.012);
    post.position.set(doorX + s * 1.0, 1.4, z1 + 1.05);
    const lamp = wallLantern();
    lamp.position.set(doorX + s * 1.15, 1.85, z1);
    g.add(post, lamp);
  }
  const porch = gableRoof(1.15, 2.2, 0.75, PORCH, 0.12);
  porch.rotation.y = Math.PI / 2;
  porch.position.set(doorX, 2.8, z1 + 0.6);
  g.add(porch);
  const sign = hangingSign(2.9);
  sign.position.set(doorX - 1.15, H - 0.35, z1 + 0.15);
  g.add(sign);
};

/** The sides and the back: windows, lanterns, the back door, the bread oven, firewood and crates. */
const sidesAndBack = (g: THREE.Group): void => {
  const { x0, x1, z0, z1 } = DINER;
  const cz = (z0 + z1) / 2;
  for (const [x, rot] of [[x0, -Math.PI / 2], [x1, Math.PI / 2]] as const) {
    const out = Math.sign(rot);
    const place = (o: THREE.Object3D, z: number, y: number): void => {
      o.rotation.y = rot;
      o.position.set(x + out * 0.01, y, z);
      g.add(o);
    };
    place(paneWindow(1.2, 1.25, 2, 2), cz, 1.0);
    place(wallLantern(), cz - 1.25, 1.9);
    place(wallLantern(), cz + 1.25, 1.9);
    place(paneWindow(0.6, 0.5, 2, 2, false), cz, H + 0.45);
  }
  const back = (o: THREE.Object3D, x: number, y: number): void => {
    o.rotation.y = Math.PI;
    o.position.set(x, y, z0 - 0.01);
    g.add(o);
  };
  const door = sbox(1.0, 2.2, 0.1, SW.white, 0.014);
  door.position.y = 1.1;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.7), new THREE.MeshBasicMaterial({ color: SW.glass }));
  glass.position.set(0, 1.65, 0.06);
  const backDoor = new THREE.Group();
  backDoor.add(door, glass);
  back(backDoor, -1.6, 0);
  back(wallLantern(), -0.85, 2.15);
  back(paneWindow(1.3, 1.0, 3, 2), 1.4, 1.2);
  const oven = breadOven(3.7);
  oven.rotation.y = Math.PI;
  oven.position.set(x1 - 2.6, 0, z0 - 0.85);
  g.add(oven);
  for (let i = 0; i < 9; i++) {
    const log = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.7, 10), i % 2 === 0 ? SW.wood : SW.woodDark, { outline: 0.01 });
    log.rotation.x = Math.PI / 2;
    const row = i < 4 ? 0 : i < 7 ? 1 : 2;
    const k = i < 4 ? i : i < 7 ? i - 4 : i - 7;
    log.position.set(x1 - 4.6 + k * 0.27 + row * 0.135, 0.13 + row * 0.23, z0 - 0.45);
    g.add(log);
  }
  for (const y of [0.21, 0.63]) {
    const crate = sbox(0.6, 0.42, 0.5, SW.wood, 0.012);
    crate.position.set(x1 - 5.5, y, z0 - 0.4);
    g.add(crate);
  }
  for (const x of [-3.2, -2.55]) {
    const barrel = mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.6, 14), SW.wood, { outline: 0.012 });
    barrel.position.set(x, 0.3, z0 - 0.4);
    const herbs = mesh(new THREE.SphereGeometry(0.26, 10, 8), SW.leaf, { outline: 0.01 });
    herbs.scale.y = 0.8;
    herbs.position.set(x, 0.7, z0 - 0.4);
    g.add(barrel, herbs);
  }
};

/** The terrace: a plank deck, stone steps to the door, café tables, flower boxes between lantern posts. */
const terrace = (g: THREE.Group): void => {
  const { x0, x1, z1, terraceZ1, doorX } = DINER;
  for (let z = z1 + 0.15, i = 0; z < terraceZ1; z += 0.3, i++) {
    const plank = detail(doorX - 0.85 - x0, 0.06, 0.28, i % 2 === 0 ? 0xc79a66 : 0xb98b58);
    plank.position.set((x0 + doorX - 0.85) / 2, 0.03, z);
    g.add(plank);
  }
  for (let i = 0; i < 12; i++) {
    const x = doorX - 0.55 + (i % 4) * 0.52;
    if (x > x1) continue;
    const st = detail(0.5, 0.05, 0.42, i % 3 === 0 ? SW.stoneDark : SW.stone);
    st.position.set(x, 0.025, z1 + 0.25 + Math.floor(i / 4) * 0.46);
    g.add(st);
  }
  for (const x of [x0 + 1.4, x0 + 4.4, x0 + 7.4]) {
    const t = cafeTable();
    t.position.set(x, 0, z1 + 0.62);
    g.add(t);
  }
  const posts = [x0 + 0.2, x0 + 2.9, x0 + 5.9, doorX - 1.0];
  for (const x of posts) {
    const p = postLantern();
    p.position.set(x, 0, terraceZ1 - 0.15);
    g.add(p);
  }
  for (let i = 0; i < posts.length - 1; i++) {
    const a = posts[i] ?? 0;
    const b = posts[i + 1] ?? 0;
    const fb = flowerBox(b - a - 0.35);
    fb.position.set((a + b) / 2, 0.06, terraceZ1 - 0.15);
    g.add(fb);
  }
  for (const s of [-1, 1]) {
    const barrel = mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.5, 14), SW.wood, { outline: 0.012 });
    barrel.position.set(doorX + s * 1.25, 0.25, z1 + 0.35);
    const shrub = mesh(new THREE.SphereGeometry(0.28, 10, 8), SW.leafLight, { outline: 0.01 });
    shrub.position.set(doorX + s * 1.25, 0.68, z1 + 0.35);
    g.add(barrel, shrub);
  }
  const board = PIZZA.board.clone().sub(PIZZA_SITE);
  const easel = new THREE.Group();
  for (const s of [-1, 1]) {
    const leg = sbox(0.06, 1.15, 0.06, SW.woodDark, 0.008);
    leg.position.set(s * 0.32, 0.55, 0);
    leg.rotation.x = -0.12;
    easel.add(leg);
  }
  const face = sbox(0.62, 0.8, 0.05, PZ.chalk, 0.01);
  face.position.set(0, 0.78, 0.05);
  face.rotation.x = -0.12;
  easel.add(face);
  easel.position.set(board.x, 0, board.z);
  g.add(easel);
};

/** Bought: string lights under the awning and a pizza painted on the menu board. Kept out of the merge. */
const openLook = (): THREE.Group => {
  const o = new THREE.Group();
  o.name = 'pizza-open';
  o.userData['dynamic'] = true;
  o.visible = false;
  const { x0, z1, doorX } = DINER;
  o.add(stringLights(new THREE.Vector3(x0 + 0.2, 2.3, z1 + 0.95), new THREE.Vector3(doorX - 1.1, 2.3, z1 + 0.95)));
  const at = PIZZA.board.clone().sub(PIZZA_SITE);
  const pie = pizzaFace(0.2);
  pie.position.set(at.x, 0.82, at.z + 0.1);
  pie.rotation.x = -0.12;
  o.add(pie);
  return o;
};

/** For sale: two planks across the door. */
const closedLook = (): THREE.Group => {
  const c = new THREE.Group();
  c.name = 'pizza-closed';
  c.userData['dynamic'] = true;
  for (const r of [0.5, -0.5]) {
    const plank = sbox(1.6, 0.18, 0.06, SW.woodDark, 0.012);
    plank.position.set(DINER.doorX, 1.2, DINER.z1 + 0.12);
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
  shell(outside);
  front(outside);
  sidesAndBack(outside);
  terrace(deck);
  outside.userData['prop'] = 'pizza place';
  deck.userData['prop'] = 'pizza terrace';
  // The looks hang on the building, so they hide with it for a day (planks across the door showed then).
  outside.add(openLook(), closedLook());
  root.add(outside, deck);
  return { root, outside, terrace: deck };
};

/** Shows the pizza place open (bought) or still for sale. */
export const setPizzaOpen = (place: PizzaPlace, open: boolean): void => {
  const o = place.root.getObjectByName('pizza-open');
  const c = place.root.getObjectByName('pizza-closed');
  if (o !== undefined) o.visible = open;
  if (c !== undefined) c.visible = !open;
};
