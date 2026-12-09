import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { PIZZA } from '@presentation/world/town-layout';
import { t } from '@presentation/i18n';

/**
 * The pizza place next door, from outside only (owner 2026-11-27: "make the pizza place bigger and
 * more aesthetic from outside; we shouldn't make its inside yet"): an Italian corner trattoria in
 * cream plaster on a terracotta base, a red pitched tile roof with a chimney, two tall arched
 * windows with flower boxes, an arched wooden door under a green-and-white awning, a round sign
 * with a pizza slice, and a menu board by the door; tapping the place buys or opens it (`screens/title.ts`).
 *
 * - **Primitives only**, toon shading and outlines; merged into a few draws.
 */
const C = { plaster: 0xfff1dc, base: 0xd9774f, roof: 0xc94a3a, roofDark: 0xa63a2e, trim: 0x8a5a3a, glass: 0xffd98a, frame: 0x6b4a2e, green: 0x4f9a5a, white: 0xfff6ea, sign: 0xfff6ea, red: 0xe85d4a, cheese: 0xffd86e, crust: 0xd99a4e, lawn: 0x8fcd6f, flower: 0xff8fab, door: 0x9c5b2c, chimney: 0xc9a58a } as const;

const box = (w: number, h: number, d: number, color: number, outline: number | false = 0.025): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), color, { outline });

const H = 2.9;

/** An arched opening: a box with a half-disc on top (a window or the door). */
const arch = (w: number, h: number, color: number, depth = 0.08): THREE.Group => {
  const g = new THREE.Group();
  const body = box(w, h - w / 2, depth, color, 0.015);
  body.position.y = (h - w / 2) / 2;
  const top = mesh(new THREE.CylinderGeometry(w / 2, w / 2, depth, 24, 1, false, -Math.PI / 2, Math.PI), color, { outline: 0.015 });
  top.rotation.x = Math.PI / 2;
  top.position.y = h - w / 2;
  g.add(body, top);
  return g;
};

/** The round sign: a cream disc framed in red with the word in the player's language and a slice. */
const roundSign = (): THREE.Group => {
  const g = new THREE.Group();
  const disc = mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.12, 32), C.red, { outline: 0.02 });
  disc.rotation.x = Math.PI / 2;
  const face = mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.14, 32), C.sign, { outline: false });
  face.rotation.x = Math.PI / 2;
  g.add(disc, face);
  const slice = mesh(new THREE.ConeGeometry(0.3, 0.55, 3), C.cheese, { outline: 0.015 });
  slice.rotation.set(Math.PI / 2, 0, Math.PI);
  slice.position.set(0, 0.16, 0.09);
  const crust = box(0.52, 0.08, 0.06, C.crust, 0.01);
  crust.position.set(0, 0.43, 0.08);
  g.add(slice, crust);
  for (const [x, y] of [[-0.08, 0.2], [0.07, 0.05], [0, 0.3]] as const) {
    const pep = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), C.red, { outline: false });
    pep.rotation.x = Math.PI / 2;
    pep.position.set(x, y, 0.13);
    g.add(pep);
  }
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 96;
    const c = cv.getContext('2d');
    if (c !== null) {
      c.fillStyle = '#e85d4a';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '800 70px "Baloo 2", system-ui, sans-serif';
      c.fillText(t('place.pizza').split(' ')[0] ?? 'Pizza', 128, 52);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      const word = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
      word.position.set(0, -0.28, 0.09);
      word.userData['dynamic'] = true;
      g.add(word);
    }
  }
  return g;
};

export const buildPizzaLot = (): THREE.Group => {
  const g = new THREE.Group();
  const b = PIZZA.body;
  const w = b.x1 - b.x0;
  const d = b.z1 - b.z0;
  const cx = (b.x0 + b.x1) / 2;
  const cz = (b.z0 + b.z1) / 2;
  const front = b.z1;
  // The lot's lawn (the main street runs in front of it).
  const lawn = mesh(new THREE.BoxGeometry(PIZZA.x1 - PIZZA.x0, 0.06, PIZZA.z1 - PIZZA.z0), C.lawn, { outline: false });
  lawn.position.set((PIZZA.x0 + PIZZA.x1) / 2, -0.1, (PIZZA.z0 + PIZZA.z1) / 2);
  g.add(lawn);
  // Walls on a terracotta base.
  const walls = box(w, H, d, C.plaster);
  walls.position.set(cx, H / 2, cz);
  const base = box(w + 0.08, 0.55, d + 0.08, C.base, 0.02);
  base.position.set(cx, 0.27, cz);
  g.add(walls, base);
  // A pitched tile roof (ridge along the street), rows of darker tiles, a chimney.
  const shape = new THREE.Shape([new THREE.Vector2(-(d + 0.7) / 2, 0), new THREE.Vector2((d + 0.7) / 2, 0), new THREE.Vector2(0, 1.7)]);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: w + 0.6, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 });
  rg.deleteAttribute('uv');
  const roof = mesh(rg, C.roof, { outline: 0.035 });
  roof.rotation.y = Math.PI / 2;
  roof.position.set(cx - (w + 0.6) / 2, H, cz);
  g.add(roof);
  const slope = Math.atan2(1.7, (d + 0.7) / 2);
  for (let i = 1; i < 4; i++) {
    const k = i / 4;
    const row = box(w + 0.65, 0.05, 0.08, C.roofDark, false);
    row.position.set(cx, H + 1.7 * k, cz + ((d + 0.7) / 2) * (1 - k) + 0.02);
    row.rotation.x = slope;
    g.add(row);
  }
  const chimney = box(0.5, 1.2, 0.5, C.chimney, 0.02);
  chimney.position.set(cx - w * 0.3, H + 1.3, cz - 0.6);
  const cap = box(0.64, 0.1, 0.64, C.trim, 0.015);
  cap.position.set(cx - w * 0.3, H + 1.95, cz - 0.6);
  g.add(chimney, cap);
  // Two tall arched windows with warm light and flower boxes; the arched door between them.
  for (const x of [cx - 1.6, cx + 1.6]) {
    const frame = arch(1.2, 1.75, C.frame);
    frame.position.set(x, 0.65, front + 0.03);
    const pane = arch(1.0, 1.6, C.glass, 0.04);
    pane.position.set(x, 0.72, front + 0.07);
    const flowerBox = box(1.3, 0.22, 0.3, C.trim, 0.015);
    flowerBox.position.set(x, 0.6, front + 0.2);
    g.add(frame, pane, flowerBox);
    for (let i = 0; i < 5; i++) {
      const f = mesh(new THREE.SphereGeometry(0.09, 10, 8), i % 2 === 0 ? C.flower : C.white, { outline: 0.01 });
      f.position.set(x - 0.48 + i * 0.24, 0.78, front + 0.2);
      g.add(f);
    }
  }
  const door = arch(1.0, 2.0, C.door);
  door.position.set(cx, 0, front + 0.05);
  const knob = mesh(new THREE.SphereGeometry(0.05, 10, 8), C.cheese, { outline: false });
  knob.position.set(cx + 0.3, 1.0, front + 0.12);
  g.add(door, knob);
  // A green-and-white striped awning over the door.
  for (let i = 0; i < 6; i++) {
    const st = box(0.3, 0.05, 0.8, i % 2 === 0 ? C.green : C.white, false);
    st.position.set(cx - 0.75 + i * 0.3, 2.35, front + 0.38);
    st.rotation.x = 0.4;
    g.add(st);
  }
  const sign = roundSign();
  sign.position.set(cx, H + 0.55, front + 0.45);
  g.add(sign);
  // The menu board by the door, on a little easel.
  const easel = box(0.1, 1.0, 0.1, C.trim, 0.015);
  easel.position.set(PIZZA.board.x, 0.5, PIZZA.board.z);
  const board = box(0.9, 0.55, 0.06, C.cheese, 0.02);
  board.position.set(PIZZA.board.x, 0.95, PIZZA.board.z + 0.06);
  g.add(easel, board);
  g.add(openLook(cx, front), closedLook(cx, front));
  g.userData['prop'] = 'pizza place';
  return g;
};

/**
 * Once bought (`setPizzaOpen`): warm lanterns by the door and a pizza painted on the menu board.
 * Kept out of the static merge (`dynamic`) so it can be switched on.
 */
const openLook = (cx: number, front: number): THREE.Group => {
  const o = new THREE.Group();
  o.name = 'pizza-open';
  o.userData['dynamic'] = true;
  o.visible = false;
  for (const dx of [-0.78, 0.78]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
    lamp.position.set(cx + dx, 1.75, front + 0.3);
    const cap = mesh(new THREE.ConeGeometry(0.19, 0.16, 12), C.frame, { outline: 0.012 });
    cap.position.set(cx + dx, 1.96, front + 0.3);
    const arm = box(0.05, 0.05, 0.3, C.frame, false);
    arm.position.set(cx + dx, 2.04, front + 0.16);
    o.add(lamp, cap, arm);
  }
  const at = PIZZA.board;
  const pie = mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.02, 20), C.crust, { outline: 0.008 });
  pie.rotation.x = Math.PI / 2;
  pie.position.set(at.x, 0.95, at.z + 0.1);
  const sauce = mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.02, 20), C.red, { outline: false });
  sauce.rotation.x = Math.PI / 2;
  sauce.position.set(at.x, 0.95, at.z + 0.11);
  o.add(pie, sauce);
  for (const [dx, dy] of [[-0.06, 0.05], [0.07, 0.03], [0, -0.07], [0.06, -0.06]] as const) {
    const dot = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10), C.cheese, { outline: false });
    dot.rotation.x = Math.PI / 2;
    dot.position.set(at.x + dx, 0.95 + dy, at.z + 0.12);
    o.add(dot);
  }
  return o;
};

/** Before it is bought: two planks across the door (it is for sale, not broken). */
const closedLook = (cx: number, front: number): THREE.Group => {
  const c = new THREE.Group();
  c.name = 'pizza-closed';
  c.userData['dynamic'] = true;
  for (const r of [0.5, -0.5]) {
    const plank = box(1.2, 0.16, 0.05, C.trim, 0.012);
    plank.position.set(cx, 1.05, front + 0.14);
    plank.rotation.z = r;
    c.add(plank);
  }
  return c;
};

/** Shows the pizza place open (bought) or still for sale. */
export const setPizzaOpen = (lot: THREE.Object3D, open: boolean): void => {
  const o = lot.getObjectByName('pizza-open');
  const c = lot.getObjectByName('pizza-closed');
  if (o !== undefined) o.visible = open;
  if (c !== undefined) c.visible = !open;
};
