import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { DINER } from '@presentation/world/town-layout';
import { buildFlag } from '@presentation/world/flag';

/**
 * The burger place's walls and roof (owner 2026-11-28: "make a better burger place from outside —
 * more cube, more detailed and cuter, not an ordinary burger place; ask ChatGPT and make what it
 * draws"). After ChatGPT's concept: a chunky cream block on a stone base, a brick-red parapet
 * with a top course of bricks, an arched wooden door with a brass bell, warm wooden-framed windows
 * with flower boxes, round porthole windows on the sides with ivy climbing the corners, string
 * lights under the parapet, a brick chimney with smoke, an air-con box, bushes and spotlights on
 * the roof.
 *
 * @remarks Fills `building` (one prop for the overlap test) and `awning` (its own prop: it joins
 * the front wall). The roof sign and the burger on top stay in `burger-place.ts`.
 */
export const FACADE_H = 3.0;

const C = {
  wall: 0xfff1de,
  stone: 0xc9bba6,
  stoneDark: 0xa8977f,
  brick: 0xd4553f,
  brickDark: 0xb8432f,
  wood: 0x9c5b2c,
  woodLight: 0xc98854,
  glow: 0xffd98a,
  brass: 0xe9b949,
  red: 0xe0483e,
  white: 0xfff6ea,
  ivy: 0x5fae5a,
  ivyLight: 0x7cc96a,
  roof: 0xe9dfd3,
  metal: 0xd9dde2,
} as const;

const box = (w: number, h: number, d: number, color: number, outline: number | false = 0.025): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), color, { outline });

/** A warm-lit window in a chunky wooden frame with a cross bar and a flower box under it. */
const window_ = (w: number, h: number, flowers: readonly number[]): THREE.Group => {
  const g = new THREE.Group();
  const frame = box(w + 0.22, h + 0.22, 0.14, C.wood, 0.02);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C.glow }));
  glass.position.z = 0.075;
  const barV = box(0.07, h, 0.06, C.wood, false);
  barV.position.z = 0.09;
  const barH = box(w, 0.07, 0.06, C.wood, false);
  barH.position.set(0, h * 0.12, 0.09);
  const sill = box(w + 0.4, 0.08, 0.26, C.woodLight, 0.015);
  sill.position.set(0, -h / 2 - 0.14, 0.13);
  const planter = box(w + 0.2, 0.24, 0.26, C.wood, 0.015);
  planter.position.set(0, -h / 2 - 0.3, 0.2);
  g.add(frame, glass, barV, barH, sill, planter);
  const n = Math.max(3, Math.round(w / 0.28));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    const leaf = mesh(new THREE.SphereGeometry(0.13, 10, 8), i % 2 === 0 ? C.ivy : C.ivyLight, { outline: 0.01 });
    leaf.position.set(x, -h / 2 - 0.13, 0.24);
    const bloom = mesh(new THREE.SphereGeometry(0.065, 8, 6), flowers[i % flowers.length] ?? C.white, { outline: false });
    bloom.position.set(x + 0.04, -h / 2 - 0.04, 0.3);
    g.add(leaf, bloom);
  }
  return g;
};

/** A round porthole window with a thick wooden ring. */
const porthole = (r: number): THREE.Group => {
  const g = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(r, 0.09, 8, 22), C.wood, { outline: 0.015 });
  const glass = new THREE.Mesh(new THREE.CircleGeometry(r, 22), new THREE.MeshBasicMaterial({ color: C.glow }));
  glass.position.z = -0.02;
  const bar = box(r * 2, 0.05, 0.04, C.wood, false);
  const bar2 = box(0.05, r * 2, 0.04, C.wood, false);
  g.add(ring, glass, bar, bar2);
  return g;
};

/** Ivy climbing a corner: a column of leafy puffs, thicker near the top. */
const ivy = (h: number): THREE.Group => {
  const g = new THREE.Group();
  for (let y = 0.6; y < h; y += 0.32) {
    const k = y / h;
    const p = mesh(new THREE.SphereGeometry(0.14 + k * 0.1, 9, 7), Math.round(y * 10) % 2 === 0 ? C.ivy : C.ivyLight, { outline: 0.01 });
    p.position.set(Math.sin(y * 3) * 0.08, y, 0);
    g.add(p);
  }
  return g;
};

/** The arched wooden door with planks, little lit windows, a brass knob and a bell on a bracket. */
const door = (): THREE.Group => {
  const g = new THREE.Group();
  const W = 1.3;
  const frame = box(W + 0.28, 2.2, 0.16, C.woodLight, 0.02);
  frame.position.y = 1.1;
  // Half discs turned upright in the wall's plane (geometry turns apply in order: x, then z).
  const archF = mesh(new THREE.CylinderGeometry((W + 0.28) / 2, (W + 0.28) / 2, 0.16, 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), C.woodLight, { outline: 0.02 });
  archF.position.y = 2.2;
  const leaf = box(W, 2.1, 0.08, C.wood, 0.015);
  leaf.position.set(0, 1.05, 0.06);
  const arch = mesh(new THREE.CylinderGeometry(W / 2, W / 2, 0.08, 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), C.wood, { outline: 0.015 });
  arch.position.set(0, 2.1, 0.06);
  g.add(frame, archF, leaf, arch);
  for (const x of [-0.32, 0, 0.32]) {
    const plank = box(0.03, 1.9, 0.02, 0x7a4524, false);
    plank.position.set(x + 0.16, 1.05, 0.11);
    g.add(plank);
  }
  for (const x of [-0.25, 0.25]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.5), new THREE.MeshBasicMaterial({ color: C.glow }));
    pane.position.set(x, 1.75, 0.105);
    g.add(pane);
  }
  const knob = mesh(new THREE.SphereGeometry(0.06, 10, 8), C.brass, { outline: 0.01 });
  knob.position.set(0.48, 1.05, 0.14);
  const bracket = box(0.42, 0.05, 0.05, 0x3d3a44, false);
  bracket.position.set(W / 2 + 0.36, 2.2, 0.22);
  const bell = mesh(new THREE.CylinderGeometry(0.06, 0.15, 0.22, 14), C.brass, { outline: 0.012 });
  bell.position.set(W / 2 + 0.5, 2.02, 0.22);
  g.add(knob, bracket, bell);
  return g;
};

/** Fills the building (walls, windows, door, parapet, roof things) and the striped awning. */
export const buildFacade = (building: THREE.Group, awning: THREE.Group): void => {
  const { x0, x1, z0, z1 } = DINER;
  const H = FACADE_H;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  // Walls: cream blocks on a stone base course all round.
  const walls: readonly [number, number, number, number][] = [
    [cx, z1 - 0.1, w, 0.2],
    [cx, z0 + 0.1, w, 0.2],
    [x0 + 0.1, cz, 0.2, d],
    [x1 - 0.1, cz, 0.2, d],
  ];
  for (const [x, z, ww, dd] of walls) {
    const wall = box(ww, H, dd, C.wall, false);
    wall.position.set(x, H / 2, z);
    const base = box(ww + 0.06, 0.5, dd + 0.06, C.stone, 0.02);
    base.position.set(x, 0.25, z);
    building.add(wall, base);
  }
  // Stone blocks along the base (a few darker ones), so it reads as masonry.
  for (let x = x0 + 0.35, i = 0; x < x1 - 0.2; x += 0.7, i++) {
    const s = box(0.6, 0.2, 0.05, i % 3 === 0 ? C.stoneDark : C.stone, false);
    s.position.set(x, 0.18 + (i % 2) * 0.2, z1 + 0.035);
    building.add(s);
  }
  // Corner posts in wood (the block's chunky edges).
  for (const [x, z] of [[x0, z1], [x1, z1], [x0, z0], [x1, z0]] as const) {
    const post = box(0.3, H, 0.3, C.woodLight, 0.02);
    post.position.set(x + (x === x0 ? 0.1 : -0.1), H / 2, z + (z === z1 ? -0.1 : 0.1));
    building.add(post);
  }
  // The front: the door, two big windows to its west, one to its east.
  const dr = door();
  dr.position.set(DINER.doorX, 0, z1 + 0.02);
  building.add(dr);
  const blooms = [0xffffff, 0xff8fab, 0xffd36b] as const;
  for (const x of [x0 + 1.9, x0 + 5.2]) {
    const win = window_(2.3, 1.3, blooms);
    win.position.set(x, 1.55, z1 + 0.02);
    building.add(win);
  }
  // The dining room's side: round portholes with flower boxes; one on the west side too.
  for (const z of [-2.3, 0, 2.3]) {
    const ph = porthole(0.48);
    ph.position.set(x1 + 0.02, 1.7, z);
    ph.rotation.y = Math.PI / 2;
    building.add(ph);
  }
  const west = porthole(0.45);
  west.position.set(x0 - 0.02, 1.7, cz);
  west.rotation.y = -Math.PI / 2;
  building.add(west);
  // Ivy up the front corners.
  for (const x of [x0 + 0.1, x1 - 0.1]) {
    const v = ivy(H + 0.2);
    v.position.set(x, 0, z1 + 0.18);
    building.add(v);
  }
  // The roof: a flat deck inside a thick brick parapet with a top course of bricks.
  const roof = box(w - 0.1, 0.16, d - 0.1, C.roof, 0.02);
  roof.position.set(cx, H + 0.08, cz);
  building.add(roof);
  for (const [px, pz, pw, pd] of [[cx, z1 - 0.05, w + 0.3, 0.42], [cx, z0 + 0.05, w + 0.3, 0.42], [x0 + 0.05, cz, 0.42, d + 0.3], [x1 - 0.05, cz, 0.42, d + 0.3]] as const) {
    const rim = box(pw, 0.55, pd, C.brick, 0.03);
    rim.position.set(px, H + 0.27, pz);
    const top = box(pw + 0.08, 0.14, pd + 0.08, C.brickDark, 0.02);
    top.position.set(px, H + 0.6, pz);
    building.add(rim, top);
  }
  // Brick courses on the parapet's street face.
  for (let x = x0 + 0.3, i = 0; x < x1 - 0.2; x += 0.62, i++) {
    const b = box(0.52, 0.18, 0.04, i % 2 === 0 ? C.brickDark : 0xe0664f, false);
    b.position.set(x + (i % 2) * 0.1, H + 0.2 + (i % 2) * 0.2, z1 + 0.18);
    building.add(b);
  }
  // A brick chimney with puffs of smoke, an air-con box, bushes in the roof's corners.
  const chimney = box(0.7, 1.3, 0.7, C.brick, 0.025);
  chimney.position.set(x1 - 1.2, H + 0.65, z0 + 1.1);
  const cap = box(0.85, 0.16, 0.85, 0x8c8a94, 0.02);
  cap.position.set(x1 - 1.2, H + 1.36, z0 + 1.1);
  building.add(chimney, cap);
  for (const [i, s] of [0.32, 0.42, 0.52].entries()) {
    const puff = mesh(new THREE.SphereGeometry(s, 12, 9), 0xffffff, { outline: false });
    puff.position.set(x1 - 1.2 - i * 0.25, H + 1.75 + i * 0.5, z0 + 1.1);
    building.add(puff);
  }
  const ac = box(1.0, 0.6, 0.8, C.metal, 0.02);
  ac.position.set(x1 - 2.8, H + 0.46, z0 + 1.2);
  const fan = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 16), 0x6b6f7a, { outline: false });
  fan.position.set(x1 - 2.8, H + 0.78, z0 + 1.2);
  building.add(ac, fan);
  for (const [x, z] of [[x1 - 0.8, z1 - 0.8], [x1 - 0.8, cz]] as const) {
    const bush = mesh(new THREE.SphereGeometry(0.45, 12, 9), C.ivy, { outline: 0.015 });
    bush.scale.y = 0.8;
    bush.position.set(x, H + 0.5, z);
    const bush2 = mesh(new THREE.SphereGeometry(0.3, 10, 8), C.ivyLight, { outline: 0.012 });
    bush2.position.set(x + 0.3, H + 0.55, z + 0.15);
    building.add(bush, bush2);
  }
  // The Turkish flag on the east roof (owner 2026-11-28): red, a white crescent and star, both sides.
  const fx = x1 - 0.7;
  const fy = H + 2.15;
  const pole = box(0.07, 2.4, 0.07, 0xdfe2ea, 0.01);
  pole.position.set(fx, H + 1.36, z0 + 2.4);
  building.add(pole);
  // The cloth waves (`flag.ts`): its hoist edge on the pole, flying toward +z.
  const flag = buildFlag();
  flag.position.set(fx, fy, z0 + 2.43);
  flag.rotation.y = -Math.PI / 2;
  building.add(flag);
  // Two spotlights on the parapet aimed at the name board.
  for (const s of [-1, 1]) {
    const lamp = mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.26, 12), 0x3d3a44, { outline: 0.012 });
    lamp.rotation.x = 0.9;
    lamp.position.set(cx + s * 2.6, H + 0.82, z1 - 0.05);
    building.add(lamp);
  }
  // String lights under the parapet across the front: a sagging wire with warm bulbs.
  const n = 22;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + 0.2 + t * (w - 0.4);
    const sag = Math.abs(Math.sin(t * Math.PI * 4)) * 0.16;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff0a8 }));
    bulb.position.set(x, H - 0.12 - sag, z1 + 0.22);
    building.add(bulb);
  }
  // The striped awning over the west windows (red and cream, a scalloped edge).
  const aw0 = x0 + 0.5;
  const aw1 = DINER.doorX - 1.0;
  const stripes = 10;
  const sw = (aw1 - aw0) / stripes;
  for (let i = 0; i < stripes; i++) {
    const st = box(sw, 0.06, 1.05, i % 2 === 0 ? C.red : C.white, false);
    st.position.set(aw0 + (i + 0.5) * sw, 2.62, z1 + 0.48);
    st.rotation.x = 0.45;
    awning.add(st);
    const scallop = mesh(new THREE.SphereGeometry(sw / 2, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), i % 2 === 0 ? C.red : C.white, { outline: 0.01 });
    scallop.scale.set(1, 0.5, 0.25);
    scallop.position.set(aw0 + (i + 0.5) * sw, 2.38, z1 + 0.95);
    awning.add(scallop);
  }
};
