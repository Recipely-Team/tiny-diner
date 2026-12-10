import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';
import { pottedPlant } from '@presentation/world/plants';
import { DINER } from '@presentation/world/town-layout';
import { RIDGE_TOP, buildBurgerBuilding } from '@presentation/world/burger-building';
import { t } from '@presentation/i18n';

/**
 * The burger place seen from the street (2026-11-27, owner: "before the user goes into the diner
 * they shouldn't see inside — a roof and a signboard"; 2026-12-10: "Swedish historical … cute", "a
 * real restaurant"; concept `docs/concepts/burger.jpg`): the yellow grill bar (`burger-building.ts`)
 * with a round burger sign standing on its ridge, its name on the glass porch, a burger on a pole,
 * and a checkered front terrace with hedges, a menu board and a welcome mat.
 *
 * @remarks
 * - **`outside`** (walls, roof, signs) shows in the town and hides for a day, when the camera looks
 *   into the kitchen (stage.ts `setCameraMode`).
 * - **`terrace`** (tiles, mat) is low and stays: it never covers the kitchen.
 * - The name board is a canvas texture in the player's language; it is kept out of the merge.
 */
const C = { red: 0xe0483e, redDark: 0xb8352e, white: 0xfff6ea, cream: 0xffe9cf, glass: 0x9fd3e6, glassDark: 0x6aa9c4, frame: 0x8a3a2e, tileA: 0xfff3e6, tileB: 0xe0675a, hedge: 0x5fae5a, planter: 0xfff1e2, canvas: 0xffffff, roofTop: 0xe9dfd3, bun: 0xe8a55a, bunTop: 0xdc8f45, patty: 0x7a4a2a, cheese: 0xffc93c, lettuce: 0x7cc96a, tomato: 0xe85d4a, iron: 0x3e4a52, board: 0x3b3a36, mat: 0xc7483e } as const;

const box = (w: number, h: number, d: number, color: number, outline: number | false = 0.025): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), color, { outline });

/** The top of the iron frame on the ridge: the round burger sign stands on it. */
export const ROOF_TOP = RIDGE_TOP + 0.3;
const SIGN_R = 0.78;

/** A cartoon burger: domed bun, lettuce frill, cheese, patty, bottom bun. `s` = its radius. */
export const bigBurger = (s: number): THREE.Group => {
  const g = new THREE.Group();
  const layer = (r: number, h: number, y: number, color: number): void => {
    const m = mesh(new THREE.CylinderGeometry(r, r, h, 28), color, { outline: 0.02 * s });
    m.position.y = y;
    g.add(m);
  };
  layer(s, 0.28 * s, 0.14 * s, C.bun);
  layer(s * 1.02, 0.22 * s, 0.39 * s, C.patty);
  const cheese = mesh(new THREE.BoxGeometry(s * 1.75, 0.06 * s, s * 1.75), C.cheese, { outline: 0.015 * s });
  cheese.position.y = 0.53 * s;
  cheese.rotation.y = Math.PI / 4;
  g.add(cheese);
  layer(s * 1.08, 0.08 * s, 0.6 * s, C.lettuce);
  layer(s * 0.92, 0.08 * s, 0.68 * s, C.tomato);
  const top = mesh(new THREE.SphereGeometry(s, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), C.bunTop, { outline: 0.025 * s });
  top.scale.y = 0.75;
  top.position.y = 0.72 * s;
  g.add(top);
  for (let i = 0; i < 9; i++) {
    const seed = mesh(new THREE.SphereGeometry(0.06 * s, 10, 8), C.white, { outline: false, shadow: false });
    const a = i * 2.3;
    const r = (0.25 + (i % 3) * 0.2) * s;
    seed.scale.set(1, 0.5, 1.6);
    seed.position.set(Math.cos(a) * r, 0.72 * s + Math.sqrt(Math.max(0, s * s - r * r)) * 0.75, Math.sin(a) * r);
    g.add(seed);
  }
  return g;
};

/** The name board: the place's name in round letters on a canvas. */
const nameBoard = (w: number, h: number): { mesh: THREE.Mesh; draw: () => void } => {
  // No browser (unit tests): an empty canvas stand-in, the board stays blank.
  const cv = typeof document === 'undefined' ? ({ width: 0, height: 0, getContext: () => null } as unknown as HTMLCanvasElement) : document.createElement('canvas');
  cv.width = 1024;
  cv.height = Math.round((1024 * h) / w);
  const tex = new THREE.CanvasTexture(cv);
  const draw = (): void => {
  if (typeof document === 'undefined') return;
  const c = cv.getContext('2d');
  if (c !== null) {
    c.fillStyle = '#fff6ea';
    c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = '#e0483e';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const name = t('place.burger');
    let size = cv.height * 0.72;
    c.font = `800 ${size}px "Baloo 2", system-ui, sans-serif`;
    while (c.measureText(name).width > cv.width * 0.9 && size > 20) {
      size -= 4;
      c.font = `800 ${size}px "Baloo 2", system-ui, sans-serif`;
    }
    c.fillText(name, cv.width / 2, cv.height / 2 + size * 0.06);
  }
  tex.needsUpdate = true;
  };
  draw();
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  m.userData['dynamic'] = true;
  return { mesh: m, draw };
};

/** A hedge in a white planter box, `w` long, flowers dotted on top. */
const hedge = (w: number): THREE.Group => {
  const g = new THREE.Group();
  const planter = box(w, 0.32, 0.36, C.planter, 0.018);
  planter.position.y = 0.16;
  g.add(planter);
  const n = Math.max(2, Math.round(w / 0.42));
  for (let i = 0; i < n; i++) {
    const b = mesh(new THREE.SphereGeometry(0.26, 12, 9), C.hedge, { outline: 0.015 });
    b.scale.set(1, 0.8, 0.85);
    b.position.set(-w / 2 + (i + 0.5) * (w / n), 0.48, 0);
    g.add(b);
    if (i % 2 === 0) {
      const f = mesh(new THREE.SphereGeometry(0.05, 10, 8), i % 4 === 0 ? 0xffd86e : 0xff8fab, { outline: false, shadow: false });
      f.position.set(b.position.x + 0.05, 0.7, 0.08);
      g.add(f);
    }
  }
  return g;
};

export interface BurgerPlace {
  readonly outside: THREE.Group;
  readonly terrace: THREE.Group;
  /** The props in front (pole sign, planter, menu board, door plants): each tagged `userData.prop`. */
  readonly extras: THREE.Group;
  /** Redraws the name board (the language changed). */
  readonly relabel: () => void;
}

/** The round sign on the ridge: a red ring around a cream face with a big burger in front, on an iron frame. */
const roofSign = (cx: number, cz: number): THREE.Group => {
  const g = new THREE.Group();
  g.userData['prop'] = 'roof sign';
  for (const s of [-1, 1]) {
    const leg = box(0.08, ROOF_TOP - RIDGE_TOP + 0.2, 0.08, C.iron, false);
    leg.position.set(cx + s * 0.5, (ROOF_TOP + RIDGE_TOP - 0.2) / 2, cz);
    g.add(leg);
  }
  const rail = box(1.3, 0.08, 0.16, C.iron, 0.01);
  rail.position.set(cx, ROOF_TOP - 0.04, cz);
  g.add(rail);
  const sign = new THREE.Group();
  sign.name = 'roof burger';
  const ring = mesh(new THREE.CylinderGeometry(SIGN_R, SIGN_R, 0.16, 36), C.red, { outline: 0.02 });
  ring.rotation.x = Math.PI / 2;
  const face = mesh(new THREE.CylinderGeometry(SIGN_R - 0.13, SIGN_R - 0.13, 0.18, 36), C.cream, { outline: false });
  face.rotation.x = Math.PI / 2;
  const burger = bigBurger(0.42);
  burger.position.set(0, -0.3, 0.12);
  burger.scale.z = 0.45;
  sign.add(ring, face, burger);
  sign.position.set(cx, ROOF_TOP + SIGN_R, cz);
  g.add(sign);
  return g;
};

export const buildBurgerPlace = (): BurgerPlace => {
  const outside = new THREE.Group();
  const terrace = new THREE.Group();
  const { x0, x1, z1 } = DINER;
  const cx = (x0 + x1) / 2;
  // The building, the glass porch and the hatch's awning are separate props for the overlap test.
  const building = new THREE.Group();
  building.userData['prop'] = 'burger place';
  const porch = new THREE.Group();
  porch.userData['prop'] = 'porch';
  const awning = new THREE.Group();
  awning.userData['prop'] = 'awning';
  outside.add(building, porch, awning);
  const board = nameBoard(1.9, 0.36);
  buildBurgerBuilding(building, porch, awning, board.mesh);
  outside.add(roofSign(cx, (DINER.z0 + z1) / 2));
  // The burger on a pole at the terrace's west corner (its own prop: the overlap test sees it alone).
  const poleG = new THREE.Group();
  const pole = mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.9, 10), C.red, { outline: 0.015 });
  pole.position.set(DINER.pole.x, 1.45, DINER.pole.z);
  const poleBurger = bigBurger(0.34);
  poleBurger.position.set(DINER.pole.x, 2.9, DINER.pole.z);
  poleG.add(pole, poleBurger);
  poleG.userData['prop'] = 'burger pole';
  const extras = new THREE.Group();
  extras.add(poleG);
  // The terrace: checker tiles, hedges along the street (open at the door), the mat, a menu board.
  const tz0 = z1;
  const tz1 = DINER.terraceZ1;
  const tile = 0.6;
  for (let x = x0, i = 0; x < x1 - 0.01; x += tile, i++) {
    for (let z = tz0, j = 0; z < tz1 - 0.01; z += tile, j++) {
      const tw = Math.min(tile, x1 - x);
      const td = Math.min(tile, tz1 - z);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.06, td), toon((i + j) % 2 === 0 ? C.tileA : C.tileB));
      tl.position.set(x + tw / 2, -0.07, z + td / 2);
      tl.receiveShadow = true;
      terrace.add(tl);
    }
  }
  const hd = hedge(DINER.doorX - 1.85 - (x0 + 1.0));
  hd.position.set((x0 + 1.0 + DINER.doorX - 1.85) / 2, 0, tz1 - 0.18);
  hd.userData['prop'] = 'planter';
  extras.add(hd);
  const mat = box(1.3, 0.02, 0.7, C.mat, false);
  mat.position.set(DINER.doorX, -0.03, z1 + 0.45);
  terrace.add(mat);
  const menu = new THREE.Group();
  const easel = box(0.6, 0.85, 0.06, C.board, 0.02);
  easel.position.y = 0.48;
  easel.rotation.x = -0.18;
  const easelFrame = box(0.68, 0.93, 0.04, 0xc98854, false);
  easelFrame.position.set(0, 0.48, -0.03);
  easelFrame.rotation.x = -0.18;
  menu.add(easelFrame, easel);
  menu.position.set(DINER.doorX - 2.15, 0, z1 + 0.75);
  menu.rotation.y = 0.3;
  menu.userData['prop'] = 'menu board';
  extras.add(menu);
  for (const s of [-1, 1]) {
    const pl = pottedPlant(0.52, C.planter, 6);
    pl.position.set(DINER.doorX + s * 1.35, 0, z1 + 0.9);
    pl.userData['prop'] = 'door plant';
    extras.add(pl);
  }
  return { outside, extras, terrace, relabel: board.draw };
};
