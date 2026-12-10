import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { DINER } from '@presentation/world/town-layout';
import { SW, brickChimney, cornerBoard, doubleDoor, drainpipe, flowerBox, paneWindow, plankWall, sbox, wallLantern, type WallColors } from '@presentation/world/swedish-parts';
import { hippedRoof } from '@presentation/world/swedish-roof';
import { stripedAwning } from '@presentation/world/pizza-parts';
import { faceUv } from '@presentation/world/face-uv';
import { windowView } from '@presentation/world/textures';

/**
 * The burger place's building (owner 2026-12-10: "Swedish historical … cute", "a real restaurant";
 * concept `docs/concepts/burger.jpg`): a 1950s Swedish roadside grill bar — one low storey of
 * mustard-yellow board-and-batten walls with white corner boards under a hipped clay-tile roof, a
 * rounded glass bay on the front-left corner, a flat-roofed glass porch at the door near the right
 * end, a takeaway hatch with a striped awning on the west wall, and a bicycle, milk cans and soda
 * crates by the green back door.
 *
 * @remarks
 * - In the room's own coordinates (`DINER`), like the room it wraps; the whole of it hides for a day.
 * - The round burger sign stands on the ridge (`burger-place.ts` adds it at `RIDGE_TOP`).
 */
export const BG = {
  wall: 0xe7b23c,
  batten: 0xd39f2f,
  tile: 0xa8462f,
  tileDark: 0x7d3222,
  red: 0xd9433a,
  chrome: 0xc9ced3,
  door: 0x5d7a4a,
  glassBlue: 0xffe0a0,
} as const;

export const BURGER_H = 3.0;
// Lower and slimmer than at first (ChatGPT review 2026-12-10: "the roof is much too large and deep").
const RISE = 1.35;
/** The top of the roof's ridge, where the round sign's frame stands. */
export const RIDGE_TOP = BURGER_H + RISE + 0.16;
const COLORS: WallColors = { wall: BG.wall, batten: BG.batten, roof: BG.tile, seam: BG.tileDark, skin: 'siding' };
const DOOR_W = 1.6;
/**
 * The rounded corner bay: a big quarter-plus drum on the front-left corner (ChatGPT review
 * 2026-12-10: "add the concept's rounded corner bay"). Its arc runs from the west wall round to the
 * front wall, ending on both, so no gap shows; it stands 0.4 out west and 0.85 out front.
 */
const BAY = { x: DINER.x0 + 1.2, z: DINER.z1 - 0.75, r: 1.6 } as const;
/** Arc angles (CylinderGeometry: x = r·sin θ, z = r·cos θ): from the west wall to the front wall. */
const BAY_A0 = -Math.PI + Math.asin((BAY.x - DINER.x0) / BAY.r);
const BAY_A1 = Math.acos((DINER.z1 - BAY.z) / BAY.r);
/** Where the bay meets the front wall. */
const BAY_FRONT_X = BAY.x + BAY.r * Math.sin(BAY_A1);

const wallAt = (g: THREE.Group, w: number, x: number, z: number, rot: number): void => {
  const wall = plankWall(w, BURGER_H, COLORS);
  wall.position.set(x, 0, z);
  wall.rotation.y = rot;
  g.add(wall);
};

/** A curved band of the bay: an arc of a cylinder around its corner. */
const arc = (r: number, h: number, color: number, glass = false): THREE.Mesh => {
  const geo = new THREE.CylinderGeometry(r, r, h, 36, 1, !glass, BAY_A0, BAY_A1 - BAY_A0);
  if (glass) return new THREE.Mesh(faceUv(geo, 2.4), windowView('diner', BG.glassBlue));
  return mesh(geo, color, { outline: 0.015 });
};

/** The rounded glass bay on the front-left corner: a yellow sill, curved glass with white mullions, a tiled cap. */
const bay = (g: THREE.Group): void => {
  const b = new THREE.Group();
  const sill = arc(BAY.r, 0.75, BG.wall);
  sill.position.y = 0.375;
  const plinth = arc(BAY.r + 0.04, 0.4, SW.stone);
  plinth.position.y = 0.2;
  const glass = arc(BAY.r - 0.02, 1.6, 0, true);
  glass.position.y = 0.75 + 0.8;
  const head = arc(BAY.r + 0.03, 0.2, SW.trim);
  head.position.y = 2.45;
  // Its own flat cream roof below the main eave, so the main roof's eave runs over it as in the
  // concept (at the eave, its cap cut through the main roof's corner — owner: "roof is broken").
  const cap = mesh(new THREE.CylinderGeometry(BAY.r + 0.22, BAY.r + 0.22, 0.16, 40, 1, false, BAY_A0, BAY_A1 - BAY_A0), SW.trim, { outline: 0.016 });
  cap.position.y = 2.63;
  const rim = arc(BAY.r + 0.23, 0.07, BG.red);
  rim.position.y = 2.68;
  b.add(sill, plinth, glass, head, cap, rim);
  for (let i = 1; i < 5; i++) {
    const a = BAY_A0 + (i / 5) * (BAY_A1 - BAY_A0);
    const light = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10), new THREE.MeshBasicMaterial({ color: 0xffe3a0 }));
    light.position.set(Math.sin(a) * (BAY.r + 0.1), 2.54, Math.cos(a) * (BAY.r + 0.1));
    b.add(light);
  }
  for (let i = 0; i <= 7; i++) {
    const a = BAY_A0 + (i / 7) * (BAY_A1 - BAY_A0);
    const m = sbox(0.07, 1.65, 0.07, SW.trim, false);
    m.position.set(Math.sin(a) * BAY.r, 1.55, Math.cos(a) * BAY.r);
    b.add(m);
  }
  b.position.set(BAY.x, 0, BAY.z);
  g.add(b);
};

/** The walls, corner boards, the hipped roof and its chimney. */
const shell = (g: THREE.Group, bayG: THREE.Group): void => {
  const { x0, x1, z0, z1, doorX } = DINER;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const left = doorX - DOOR_W / 2 - x0;
  wallAt(g, left, x0 + left / 2, z1 - 0.11, 0);
  wallAt(g, x1 - doorX - DOOR_W / 2, (doorX + DOOR_W / 2 + x1) / 2, z1 - 0.11, 0);
  wallAt(g, x1 - x0, cx, z0 + 0.11, Math.PI);
  wallAt(g, z1 - z0, x0 + 0.11, cz, -Math.PI / 2);
  wallAt(g, z1 - z0, x1 - 0.11, cz, Math.PI / 2);
  const lintel = sbox(DOOR_W, BURGER_H - 2.47, 0.22, BG.wall, 0.015);
  lintel.position.set(doorX, 2.47 + (BURGER_H - 2.47) / 2, z1 - 0.11);
  g.add(lintel);
  for (const [x, z] of [[x1, z0], [x1, z1], [x0, z0]] as const) {
    const c = cornerBoard(BURGER_H);
    c.position.set(x, 0, z);
    g.add(c);
  }
  for (const [x, z] of [[x1 - 0.3, z1 + 0.06], [x0 + 0.3, z0 - 0.06], [x1 - 0.3, z0 - 0.06]] as const) {
    const p = drainpipe(BURGER_H);
    p.position.set(x, 0, z);
    if (z < 0) p.rotation.y = Math.PI;
    g.add(p);
  }
  const roof = hippedRoof(x1 - x0, z1 - z0, RISE, BG.tile, BG.tileDark, 0.22);
  roof.position.set(cx, BURGER_H, cz);
  g.add(roof);
  const chimney = brickChimney(1.3);
  chimney.position.set(x0 + 2.6, BURGER_H + RISE * 0.55, cz - 1.9);
  g.add(chimney);
  bay(bayG);
};

/** The front: lit windows between the bay and the porch, the glass porch with the doors, lanterns. */
const front = (g: THREE.Group, porchProp: THREE.Group, name: THREE.Mesh): void => {
  const { z1, doorX } = DINER;
  const from = BAY_FRONT_X + 0.4;
  const to = doorX - 1.45;
  const n = 3;
  const ww = (to - from - 0.35 * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const win = paneWindow(ww, 1.6, 3, 2, false, 'diner');
    win.position.set(from + ww / 2 + i * (ww + 0.35), 0.85, z1);
    g.add(win);
  }
  const porch = new THREE.Group();
  // A real glass vestibule in front of the doors (ChatGPT review: "the prominent glazed entrance").
  const depth = 0.8;
  const roof = sbox(2.1, 0.18, depth + 0.15, SW.trim, 0.018);
  roof.position.set(0, 2.62, (depth + 0.15) / 2);
  porch.add(roof);
  for (const s of [-1, 1]) {
    const post = sbox(0.14, 2.54, 0.14, SW.trim, 0.012);
    post.position.set(s * 0.95, 1.27, depth);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(depth - 0.1, 2.3), windowView('diner', BG.glassBlue));
    side.rotation.y = Math.PI / 2;
    side.position.set(s * 0.95, 1.3, depth / 2);
    porch.add(post, side);
    for (const dx of [-0.5, 0.5]) {
      const light = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 12), new THREE.MeshBasicMaterial({ color: 0xffe3a0 }));
      light.position.set(dx, 2.51, depth / 2);
      porch.add(light);
    }
  }
  const door = doubleDoor(true);
  door.position.z = depth - 0.05;
  porch.add(door);
  name.position.set(0, 2.62, depth + 0.085);
  porch.add(name);
  porch.position.set(doorX, 0, z1);
  porchProp.add(porch);
  for (const s of [-1, 1]) {
    const lamp = wallLantern();
    lamp.position.set(doorX + s * 1.45, 1.9, z1 - 0.12);
    g.add(lamp);
  }
};

/** The takeaway hatch on the west wall: a lit opening with a counter and bottles, its striped awning apart. */
const hatch = (g: THREE.Group, awning: THREE.Group): void => {
  const { x0 } = DINER;
  const z = 1.6;
  const h = new THREE.Group();
  const frame = sbox(1.7, 1.1, 0.08, SW.trim, 0.014);
  frame.position.y = 1.55;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.9), new THREE.MeshBasicMaterial({ color: SW.glass }));
  glow.position.set(0, 1.58, 0.05);
  const counter = sbox(1.9, 0.08, 0.38, SW.wood, 0.012);
  counter.position.set(0, 1.02, 0.18);
  const bracket = sbox(0.06, 0.3, 0.3, SW.woodDark, false);
  bracket.position.set(0, 0.86, 0.15);
  h.add(frame, glow, counter, bracket);
  for (const [dx, c] of [[-0.6, BG.red], [-0.48, 0xf2c335]] as const) {
    const bottle = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.24, 10), c, { outline: 0.006 });
    bottle.position.set(dx, 1.18, 0.2);
    h.add(bottle);
  }
  h.rotation.y = -Math.PI / 2;
  h.position.set(x0 - 0.01, 0, z);
  g.add(h);
  const a = stripedAwning(1.9, 0.75);
  a.rotation.y = -Math.PI / 2;
  a.position.set(x0 - 0.02, 2.35, z);
  awning.add(a);
};

/** The east side and the back: windows with flower boxes, the green back door, a bicycle, cans and crates. */
const sidesAndBack = (g: THREE.Group): void => {
  const { x0, x1, z0, z1 } = DINER;
  const cz = (z0 + z1) / 2;
  const east = (o: THREE.Object3D, z: number, y: number): void => {
    o.rotation.y = Math.PI / 2;
    o.position.set(x1 + 0.01, y, z);
    g.add(o);
  };
  east(paneWindow(1.3, 1.25, 2, 2), cz + 0.3, 1.0);
  const west = (o: THREE.Object3D, z: number, y: number): void => {
    o.rotation.y = -Math.PI / 2;
    o.position.set(x0 - 0.01, y, z);
    g.add(o);
  };
  west(paneWindow(1.1, 1.2, 2, 2), -2.0, 1.0);
  const back = (o: THREE.Object3D, x: number, y: number): void => {
    o.rotation.y = Math.PI;
    o.position.set(x, y, z0 - 0.01);
    g.add(o);
  };
  for (const x of [x0 + 2.2, x0 + 4.6, x0 + 7.0]) back(paneWindow(1.2, 1.25, 2, 2), x, 1.0);
  const door = sbox(1.0, 2.2, 0.1, BG.door, 0.014);
  door.position.set(x1 - 1.9, 1.1, z0 - 0.05);
  const knob = sbox(0.06, 0.06, 0.06, SW.iron, false);
  knob.position.set(x1 - 1.55, 1.05, z0 - 0.12);
  g.add(door, knob);
  back(wallLantern(), x1 - 1.2, 2.15);
  for (const [x, y] of [[x1 - 3.1, 0.2], [x1 - 3.1, 0.6], [x1 - 0.75, 0.2]] as const) {
    const crate = sbox(0.55, 0.38, 0.42, BG.red, 0.012);
    crate.position.set(x, y, z0 - 0.35);
    g.add(crate);
    for (let i = 0; i < 3; i++) {
      const cap = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), 0x6b3a22, { outline: false });
      cap.position.set(x - 0.16 + i * 0.16, y + 0.24, z0 - 0.35);
      g.add(cap);
    }
  }
  for (const x of [x0 + 3.2, x0 + 3.6]) {
    const can = mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.6, 14), BG.chrome, { outline: 0.01 });
    can.position.set(x, 0.3, z0 - 0.3);
    g.add(can);
  }
  const bike = new THREE.Group();
  for (const dx of [-0.5, 0.5]) {
    const wheel = mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 20), SW.iron, { outline: false });
    wheel.position.set(dx, 0.34, 0);
    bike.add(wheel);
  }
  const bar = sbox(1.0, 0.06, 0.06, BG.red, false);
  bar.position.y = 0.62;
  const seat = sbox(0.22, 0.06, 0.12, SW.iron, false);
  seat.position.set(-0.22, 0.82, 0);
  const tube = sbox(0.06, 0.5, 0.06, BG.red, false);
  tube.position.set(-0.2, 0.55, 0);
  bike.add(bar, seat, tube);
  bike.position.set(x0 + 5.6, 0, z0 - 0.3);
  g.add(bike);
  const fb = flowerBox(1.4);
  fb.position.set(x0 + 1.2, 0, z0 - 0.3);
  g.add(fb);
};

/** Builds the bar into `building`, the glass porch into `porch`, the hatch awning into `awning`, the corner bay into `bayG`; `name` is the porch's name board. */
export const buildBurgerBuilding = (building: THREE.Group, porch: THREE.Group, awning: THREE.Group, bayG: THREE.Group, name: THREE.Mesh): void => {
  shell(building, bayG);
  front(building, porch, name);
  hatch(building, awning);
  sidesAndBack(building);
};
