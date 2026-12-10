import * as THREE from 'three';
import { toon } from '@presentation/world/materials';
import { faceUv } from '@presentation/world/face-uv';
import { skin, skinMetres, windowView, type SkinName } from '@presentation/world/textures';

/**
 * A Swiss chalet like the ones in ChatGPT's alpine redraw (owner 2026-11-28: "houses should look
 * like that, not cartoon homes"): a whitewashed stone ground floor with grey corner stones, a dark
 * log upper floor with the logs showing, a long low roof with deep eaves on carved brackets, a
 * balcony running along the front and both sides full of red geraniums, green-and-white shutters
 * on every window, a stone chimney.
 */
const C = {
  plaster: 0xf3efe6,
  stone: 0xa9a49a,
  log: 0x7a4527,
  logDark: 0x5c321b,
  roof: 0x4a3024,
  roofEdge: 0x6b4630,
  shutter: 0x2f7d5b,
  glass: 0xffdf9a,
  geranium: 0xe23b35,
  leaf: 0x3f8f45,
} as const;

/**
 * Chalets stand far off: plain sharp shapes, no ink outline and no rounded edges (the rounding made
 * every little box hundreds of triangles; 13 chalets were 85k).
 */
const plain = (geo: THREE.BufferGeometry, color: number): THREE.Mesh => {
  const m = new THREE.Mesh(geo, toon(color));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};
const box = (w: number, h: number, d: number, color: number, _ink: number | false = false): THREE.Mesh => plain(new THREE.BoxGeometry(w, h, d), color);

/**
 * A part painted with skin `name` (2026-12-10, owner: "these houses can look better too"): stone
 * plinth and corners, logs and a shingled roof from the oak boards tinted dark; plain colour without it.
 */
const painted = (geo: THREE.BufferGeometry, name: SkinName, tint: number, color: number): THREE.Mesh => {
  const mat = skin(name, tint);
  if (mat === null) return plain(geo, color);
  const m = new THREE.Mesh(faceUv(geo, skinMetres(name) * 0.7), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};
const LOG_TINT = 0x9a6a4a;
const ROOF_TINT = 0x6e5040;

/** A shuttered window on a wall facing +z (local), centre at (x, y). */
const windowAt = (g: THREE.Group, x: number, y: number, z: number, w = 0.42, h = 0.48): void => {
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), windowView('home', C.glass));
  glass.position.set(x, y, z + 0.005);
  const frame = box(w + 0.08, 0.05, 0.05, 0xffffff, false);
  frame.position.set(x, y - h / 2 - 0.02, z + 0.03);
  g.add(glass, frame);
  for (const s of [-1, 1]) {
    const sh = box(w * 0.5, h + 0.04, 0.04, C.shutter, 0.008);
    sh.position.set(x + s * (w * 0.75 + 0.02), y, z + 0.02);
    g.add(sh);
  }
};

export const chalet = (s: number): THREE.Group => {
  const g = new THREE.Group();
  const W = 3.0;
  const D = 2.4;
  const G = 1.05;
  const U = 1.15;
  // Ground floor: white plaster on a stone plinth, grey corner stones.
  // The stone base runs a metre into the ground, so on a slope it never floats (owner's screenshot).
  const plinth = painted(new THREE.BoxGeometry(W + 0.06, 1.32, D + 0.06), 'stone', 0xffffff, C.stone);
  plinth.position.y = 0.32 - 0.66;
  const ground = box(W, G, D, C.plaster, 0.02);
  ground.position.y = G / 2;
  g.add(plinth, ground);
  for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]] as const) {
    for (let k = 0; k < 3; k++) {
      const q = painted(new THREE.BoxGeometry(0.22, 0.2, 0.22), 'stone', 0xffffff, C.stone);
      q.position.set(x, 0.32 + k * 0.3, z);
      g.add(q);
    }
  }
  // Upper floor: dark logs, the courses showing as darker lines.
  const upper = painted(new THREE.BoxGeometry(W, U, D), 'oak', LOG_TINT, C.log);
  upper.position.y = G + U / 2;
  g.add(upper);
  for (let k = 1; skin('oak') === null && k < 6; k++) {
    for (const z of [D / 2 + 0.006, -D / 2 - 0.006]) {
      const line = box(W, 0.025, 0.01, C.logDark, false);
      line.position.set(0, G + k * (U / 6), z);
      g.add(line);
    }
  }
  // The roof: two long slabs with deep eaves, lighter edge boards, brackets under the eaves.
  const rise = 0.75;
  const half = W / 2 + 0.7;
  const eave = G + U - rise * (1 - W / 2 / half);
  const angle = Math.atan2(rise, half);
  for (const side of [-1, 1]) {
    const slab = painted(new THREE.BoxGeometry(Math.hypot(half, rise) + 0.1, 0.14, D + 1.1), 'boards', ROOF_TINT, C.roof);
    slab.position.set((side * half) / 2, eave + rise / 2 + 0.06, 0);
    slab.rotation.z = -side * angle;
    const edge = box(Math.hypot(half, rise) + 0.1, 0.06, 0.08, C.roofEdge, false);
    edge.position.set((side * half) / 2, eave + rise / 2 + 0.02, D / 2 + 0.55);
    edge.rotation.z = -side * angle;
    g.add(slab, edge);
    for (const z of [-D / 2 + 0.3, 0, D / 2 - 0.3]) {
      const bracket = box(0.5, 0.08, 0.08, C.logDark, false);
      bracket.position.set(side * (W / 2 + 0.25), G + U - 0.12, z);
      bracket.rotation.z = side * 0.5;
      g.add(bracket);
    }
  }
  // The gable: a three-sided prism (merges with the rest, unlike an extruded shape).
  const gh = rise * (W / 2) / half;
  const gableMesh = painted(new THREE.CylinderGeometry(1, 1, D, 3, 1).rotateX(-Math.PI / 2).translate(0, 0.5, 0).scale(W / 2 / 0.866, gh / 1.5, 1), 'oak', LOG_TINT, C.log);
  gableMesh.position.y = G + U;
  g.add(gableMesh);
  const chimney = painted(new THREE.BoxGeometry(0.32, 0.8, 0.32), 'stone', 0xffffff, C.stone);
  chimney.position.set(-0.7, G + U + 0.5, -0.4);
  g.add(chimney);
  // Windows: three on the ground floor, three on the upper floor, one in the gable.
  for (const x of [-0.95, 0]) windowAt(g, x, 0.6, D / 2);
  for (const x of [-0.95, 0, 0.95]) windowAt(g, x, G + 0.6, D / 2);
  windowAt(g, 0, G + U + 0.22, D / 2, 0.3, 0.28);
  // The balcony along the front and both sides at the upper floor, geraniums along its rail.
  const deckY = G + 0.04;
  const deck = box(W + 0.5, 0.07, 0.5, C.logDark, 0.01);
  deck.position.set(0, deckY, D / 2 + 0.25);
  g.add(deck);
  for (const side of [-1, 1]) {
    const sideDeck = box(0.45, 0.07, D, C.logDark, 0.01);
    sideDeck.position.set(side * (W / 2 + 0.22), deckY, 0);
    g.add(sideDeck);
  }
  // A carved railing (owner 2026-12-10: the flat red-and-green strip was "too ugly"): a handrail
  // and a bottom rail with square balusters, on the front and both sides.
  const railH = 0.42;
  const runs: [number, number, number, number][] = [
    [0, D / 2 + 0.48, W + 0.5, 0],
    [-(W / 2 + 0.42), 0.12, D + 0.72, Math.PI / 2],
    [W / 2 + 0.42, 0.12, D + 0.72, Math.PI / 2],
  ];
  for (const [x, z, len, rot] of runs) {
    const run = new THREE.Group();
    for (const y of [deckY + 0.08, deckY + railH]) {
      const r = box(len, 0.05, 0.07, C.log);
      r.position.y = y;
      run.add(r);
    }
    const n = Math.round(len / 0.16);
    for (let k = 0; k <= n; k++) {
      const post = box(0.04, railH - 0.06, 0.04, k % 4 === 0 ? C.logDark : C.log);
      post.position.set(-len / 2 + (k * len) / n, deckY + 0.06 + (railH - 0.06) / 2, 0);
      run.add(post);
    }
    run.position.set(x, 0, z);
    run.rotation.y = rot;
    g.add(run);
  }
  // Flower boxes hung on the front rail: wooden troughs spilling green with red geranium heads.
  for (const bx of [-(W / 4 + 0.2), W / 4 + 0.2]) {
    const trough = painted(new THREE.BoxGeometry(W / 2 - 0.3, 0.16, 0.18), 'oak', LOG_TINT, C.log);
    trough.position.set(bx, deckY + railH + 0.06, D / 2 + 0.56);
    g.add(trough);
    const cnt = 5;
    for (let k = 0; k < cnt; k++) {
      const px = bx - (W / 2 - 0.5) / 2 + (k * (W / 2 - 0.5)) / (cnt - 1);
      const leaf = plain(new THREE.IcosahedronGeometry(0.11, 0), C.leaf);
      leaf.scale.set(1.2, 0.8, 1);
      leaf.position.set(px, deckY + railH + 0.16, D / 2 + 0.58);
      const bloom = plain(new THREE.IcosahedronGeometry(0.075, 0), k % 3 === 1 ? 0xff6f8a : C.geranium);
      bloom.position.set(px + 0.03, deckY + railH + 0.24, D / 2 + 0.6);
      g.add(leaf, bloom);
    }
  }
  // A door at one end of the ground floor.
  const door = box(0.5, 0.82, 0.05, C.logDark, 0.01);
  door.position.set(W / 2 - 0.45, 0.41 + 0.1, D / 2 + 0.03);
  g.add(door);
  g.scale.setScalar(s);
  return g;
};
