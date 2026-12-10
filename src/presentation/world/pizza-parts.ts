import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { t } from '@presentation/i18n';

/**
 * The pizza place's building blocks (owner 2026-12-10: "place designs are too sharp-edged"): every
 * opening is an arch, every corner a round tower, the roof barrel tiles; `pizza-place.ts` puts them
 * together.
 */
export const PC = {
  plaster: 0xfff1dc,
  plasterShade: 0xf6dfc2,
  stone: 0xd8c3a5,
  roof: 0xd0583f,
  roofDark: 0xaf4434,
  trim: 0x8a5a3a,
  glass: 0xffd98a,
  frame: 0x7a5233,
  green: 0x4f9a5a,
  greenDark: 0x3d7d47,
  white: 0xfff6ea,
  red: 0xe85d4a,
  cheese: 0xffd86e,
  crust: 0xd99a4e,
  flower: 0xff8fab,
  door: 0x9c5b2c,
  brick: 0xc9694b,
  brickDark: 0xa9553c,
  tileA: 0xf3d3b5,
  tileB: 0xd98b62,
  hedge: 0x5fae5a,
  hedgeLight: 0x7cc96a,
} as const;

export const pbox = (w: number, h: number, d: number, color: number, outline: number | false = 0.025): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), color, { outline });

/** An arched shape in the wall's plane: a box with a half disc on top (a window, the door). */
export const arch = (w: number, h: number, color: number, depth = 0.08): THREE.Group => {
  const g = new THREE.Group();
  const body = pbox(w, h - w / 2, depth, color, 0.015);
  body.position.y = (h - w / 2) / 2;
  const top = mesh(new THREE.CylinderGeometry(w / 2, w / 2, depth, 24, 1, false, -Math.PI / 2, Math.PI), color, { outline: 0.015 });
  top.rotation.x = Math.PI / 2;
  top.position.y = h - w / 2;
  g.add(body, top);
  return g;
};

/** A warm-lit arched window with green shutters folded open and a box of flowers under it. */
export const shutteredWindow = (w: number, h: number): THREE.Group => {
  const g = new THREE.Group();
  const frame = arch(w + 0.2, h + 0.1, PC.frame, 0.1);
  frame.position.z = 0.02;
  const pane = arch(w, h, PC.glass, 0.04);
  pane.position.set(0, 0.06, 0.06);
  (pane.children as THREE.Mesh[]).forEach((m) => { m.material = new THREE.MeshBasicMaterial({ color: PC.glass }); });
  const bar = pbox(0.06, h * 0.9, 0.05, PC.frame, false);
  bar.position.set(0, h * 0.47, 0.1);
  g.add(frame, pane, bar);
  for (const s of [-1, 1]) {
    const shutter = pbox(w * 0.5, h - w * 0.25, 0.07, s < 0 ? PC.green : PC.greenDark, 0.015);
    shutter.position.set(s * (w * 0.5 + 0.2), (h - w * 0.25) / 2 + 0.05, 0.06);
    g.add(shutter);
    for (const y of [0.35, 0.55, 0.75]) {
      const slat = pbox(w * 0.42, 0.03, 0.02, PC.greenDark, false);
      slat.position.set(s * (w * 0.5 + 0.2), (h - w * 0.25) * y, 0.1);
      g.add(slat);
    }
  }
  const sill = pbox(w + 0.5, 0.08, 0.24, PC.plasterShade, 0.012);
  sill.position.set(0, -0.02, 0.12);
  const planter = pbox(w + 0.25, 0.22, 0.26, PC.frame, 0.012);
  planter.position.set(0, -0.18, 0.2);
  g.add(sill, planter);
  const n = Math.max(4, Math.round(w / 0.24));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    const leaf = mesh(new THREE.SphereGeometry(0.12, 9, 7), i % 2 === 0 ? PC.hedge : PC.hedgeLight, { outline: 0.01 });
    leaf.position.set(x, -0.04, 0.24);
    const bloom = mesh(new THREE.SphereGeometry(0.06, 8, 6), i % 3 === 0 ? PC.white : PC.flower, { outline: false });
    bloom.position.set(x + 0.04, 0.05, 0.3);
    g.add(leaf, bloom);
  }
  return g;
};

/** A round corner tower: plaster on a stone foot, a rounded cap where it meets the roof. */
export const cornerTower = (r: number, h: number): THREE.Group => {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(r, r, h, 24), PC.plaster, { outline: 0.02 });
  body.position.y = h / 2;
  const foot = mesh(new THREE.CylinderGeometry(r + 0.06, r + 0.1, 0.5, 24), PC.stone, { outline: 0.015 });
  foot.position.y = 0.25;
  const band = mesh(new THREE.TorusGeometry(r + 0.02, 0.06, 8, 24), PC.plasterShade, { outline: false });
  band.rotation.x = Math.PI / 2;
  band.position.y = h - 0.15;
  g.add(body, foot, band);
  return g;
};

/** A hanging lantern on an iron arm, lit warm. */
export const lantern = (): THREE.Group => {
  const g = new THREE.Group();
  const arm = pbox(0.05, 0.05, 0.36, 0x3d3a44, false);
  arm.position.set(0, 0.22, 0.18);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
  lamp.position.set(0, 0, 0.34);
  const cap = mesh(new THREE.ConeGeometry(0.18, 0.16, 12), 0x3d3a44, { outline: 0.01 });
  cap.position.set(0, 0.18, 0.34);
  g.add(arm, lamp, cap);
  return g;
};

/** The round sign: a cream disc framed in red, a slice of pizza and the word in the player's language. */
export const roundSign = (): THREE.Group => {
  const g = new THREE.Group();
  const disc = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.14, 36), PC.red, { outline: 0.02 });
  disc.rotation.x = Math.PI / 2;
  const face = mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.16, 36), PC.white, { outline: false });
  face.rotation.x = Math.PI / 2;
  g.add(disc, face);
  const slice = mesh(new THREE.ConeGeometry(0.34, 0.62, 3), PC.cheese, { outline: 0.015 });
  slice.rotation.set(Math.PI / 2, 0, Math.PI);
  slice.position.set(0, 0.18, 0.1);
  const crust = pbox(0.6, 0.09, 0.07, PC.crust, 0.01);
  crust.position.set(0, 0.5, 0.09);
  g.add(slice, crust);
  for (const [x, y] of [[-0.09, 0.24], [0.08, 0.07], [0, 0.36]] as const) {
    const pep = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), PC.red, { outline: false });
    pep.rotation.x = Math.PI / 2;
    pep.position.set(x, y, 0.15);
    g.add(pep);
  }
  if (typeof document === 'undefined') return g;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 96;
  const c = cv.getContext('2d');
  if (c === null) return g;
  c.fillStyle = '#e85d4a';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '800 70px "Baloo 2", system-ui, sans-serif';
  c.fillText(t('place.pizza').split(' ')[0] ?? 'Pizza', 128, 52);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const word = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.4), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  word.position.set(0, -0.32, 0.1);
  word.userData['dynamic'] = true;
  g.add(word);
  return g;
};

/**
 * A gable roof of barrel tiles: a bevelled terracotta slab with rows of round tiles across each
 * slope and a rolled ridge. The ridge runs along x; `w` its length, `d` the depth it covers.
 */
export const barrelRoof = (w: number, d: number, rise: number): THREE.Group => {
  const g = new THREE.Group();
  const half = d / 2;
  const shape = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 4 });
  geo.deleteAttribute('uv');
  const slab = mesh(geo, PC.roof, { outline: 0.03 });
  slab.rotation.y = Math.PI / 2;
  slab.position.x = -w / 2;
  g.add(slab);
  const slope = Math.atan2(rise, half);
  const len = Math.hypot(rise, half);
  for (const s of [-1, 1]) {
    for (let k = 0.18; k < 0.95; k += 0.19) {
      const tile = mesh(new THREE.CylinderGeometry(0.09, 0.09, w + 0.1, 10), PC.roofDark, { outline: false });
      tile.rotation.z = Math.PI / 2;
      const along = k * len;
      tile.position.set(0, Math.sin(slope) * along + 0.12, s * (half - Math.cos(slope) * along) + s * 0.1);
      g.add(tile);
    }
  }
  const ridge = mesh(new THREE.CylinderGeometry(0.17, 0.17, w + 0.3, 14), PC.roofDark, { outline: 0.015 });
  ridge.rotation.z = Math.PI / 2;
  ridge.position.y = rise + 0.08;
  g.add(ridge);
  return g;
};
