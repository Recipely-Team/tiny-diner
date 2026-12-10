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
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), windowView('inn', C.glass));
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
  const plinth = painted(new THREE.BoxGeometry(W + 0.06, 0.32, D + 0.06), 'stone', 0xffffff, C.stone);
  plinth.position.y = 0.16;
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
    const sideRail = box(0.05, 0.3, D, C.log, 0.008);
    sideRail.position.set(side * (W / 2 + 0.42), deckY + 0.18, 0);
    g.add(sideDeck, sideRail);
  }
  const rail = box(W + 0.5, 0.3, 0.05, C.log, 0.008);
  rail.position.set(0, deckY + 0.18, D / 2 + 0.48);
  g.add(rail);
  // Geraniums along the rail: a green strip with a red one on top (two boxes, not 18 spheres).
  const leaves = box(W + 0.4, 0.12, 0.16, C.leaf);
  leaves.position.set(0, deckY + 0.37, D / 2 + 0.5);
  const blooms = box(W + 0.3, 0.1, 0.14, C.geranium);
  blooms.position.set(0, deckY + 0.47, D / 2 + 0.5);
  g.add(leaves, blooms);
  // A door at one end of the ground floor.
  const door = box(0.5, 0.82, 0.05, C.logDark, 0.01);
  door.position.set(W / 2 - 0.45, 0.41 + 0.1, D / 2 + 0.03);
  g.add(door);
  g.scale.setScalar(s);
  return g;
};
