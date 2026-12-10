import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mesh, outline, toon } from '@presentation/world/materials';
import { faceUv } from '@presentation/world/face-uv';
import { skin, skinMetres, windowView, type SkinName } from '@presentation/world/textures';

/**
 * Building blocks for the town's Swedish village buildings (owner 2026-12-10: "like Swedish
 * historical perfectly designed places and cute"; concepts in `docs/concepts/`): board-and-batten
 * walls with white corner boards on a stone plinth, a standing-seam metal roof, many-paned white
 * windows with flower boxes, white double doors, lanterns and string lights.
 *
 * @remarks
 * - Every wall part is built in its own plane (front face toward +z); callers turn and place it.
 * - Colours come in per building (`WallColors`), so the pizza inn is Falu red and the burger bar
 *   mustard yellow from the same parts.
 */
export const SW = {
  white: 0xfff6ea,
  trim: 0xf3eadb,
  stone: 0xa9a39a,
  stoneDark: 0x8d877f,
  glass: 0xffd27a,
  frame: 0xf7efe2,
  iron: 0x37363b,
  wood: 0x9c6a3e,
  woodDark: 0x7a5233,
  leaf: 0x5fae5a,
  leafLight: 0x7cc96a,
  bloomRed: 0xe8503e,
  bloomWhite: 0xfff7ef,
  brick: 0xc0654a,
  brickDark: 0x9c4f3a,
} as const;

/** One building's colours: walls, their battens, and the roof. */
export interface WallColors {
  readonly wall: number;
  readonly batten: number;
  readonly roof: number;
  readonly seam: number;
  /** The painted wall skin (horizontal clapboard or vertical boards), tinted `wall`. */
  readonly skin?: 'siding' | 'boards';
}

/**
 * A box painted with skin `name` (tinted) at real size, outlined like every part; without the
 * texture, a plain rounded part in `fallback`. Reports whether the paint is on (callers then skip
 * the modelled battens, seams and stones the painting already shows).
 */
export const skinBox = (w: number, h: number, d: number, name: SkinName, tint: number, fallback: number, ink: number | false = 0.02): { part: THREE.Mesh; painted: boolean } => {
  const mat = skin(name, tint);
  if (mat === null) return { part: sbox(w, h, d, fallback, ink), painted: false };
  const part = new THREE.Mesh(faceUv(new THREE.BoxGeometry(w, h, d), skinMetres(name)), mat);
  part.castShadow = true;
  part.receiveShadow = true;
  if (ink !== false) outline(part, ink);
  return { part, painted: true };
};

export const sbox = (w: number, h: number, d: number, color: number, outline: number | false = 0.02): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), color, { outline });

/**
 * A thin surface detail (batten, glazing bar, seam, stone): a plain box, not rounded, casting no
 * shadow — hundreds of them per building, so each costs 12 triangles, not a rounded box and a
 * shadow pass (the pizza e2e's oven missed its 30 s wait in software GL when they were full parts).
 */
export const detail = (w: number, h: number, d: number, color: number): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(color));
  m.receiveShadow = true;
  return m;
};

/** A plank wall `w` wide and `h` tall: the boards, a batten every 0.32 and a grey stone plinth. */
export const plankWall = (w: number, h: number, c: WallColors, depth = 0.22): THREE.Group => {
  const g = new THREE.Group();
  const { part: body, painted } = c.skin === undefined ? { part: sbox(w, h, depth, c.wall, 0.02), painted: false } : skinBox(w, h, depth, c.skin, c.wall, c.wall);
  body.position.y = h / 2;
  g.add(body);
  const { part: plinth, painted: stony } = skinBox(w + 0.04, 0.42, depth + 0.08, 'stone', 0xffffff, SW.stone, 0.015);
  plinth.position.y = 0.21;
  g.add(plinth);
  if (painted && stony) return g;
  const n = Math.floor(w / 0.32);
  for (let i = 1; i < n; i++) {
    const b = detail(0.05, h - 0.55, 0.03, c.batten);
    b.position.set(-w / 2 + i * (w / n), 0.45 + (h - 0.55) / 2, depth / 2 + 0.012);
    g.add(b);
  }
  for (let x = -w / 2 + 0.3; x < w / 2 - 0.1; x += 0.55) {
    const s = detail(0.36, 0.12, 0.03, SW.stoneDark);
    s.position.set(x, 0.24 + ((Math.round(x * 4) % 2) * 0.1), depth / 2 + 0.05);
    g.add(s);
  }
  return g;
};

/** A white corner board standing at a building's corner, `h` tall. */
export const cornerBoard = (h: number): THREE.Group => {
  const g = new THREE.Group();
  const b = sbox(0.3, h, 0.3, SW.trim, 0.015);
  b.position.y = h / 2;
  g.add(b);
  return g;
};

const LEAF = new THREE.IcosahedronGeometry(0.075, 0).scale(1.25, 0.45, 1.1);
const FLORET = new THREE.IcosahedronGeometry(0.03, 0);
const STALK = new THREE.CylinderGeometry(0.008, 0.008, 0.16, 4);

/**
 * A window box of geraniums (owner 2026-12-10: "should seem like something real, not just shapes" —
 * it was a row of green and red balls): soil, then per plant a low mound of broad flat leaves in two
 * greens, and on thin stalks above them round heads of small florets, mostly red with some pink and
 * white, a few trailing leaves over the front edge. Plain toon parts: the town merge bakes them away.
 */
export const flowerBox = (w: number, box: number = SW.wood): THREE.Group => {
  const g = new THREE.Group();
  const planter = sbox(w, 0.22, 0.26, box, 0.012);
  planter.position.y = 0.11;
  const soil = sbox(w - 0.06, 0.02, 0.2, 0x5a3b26, false);
  soil.position.y = 0.215;
  g.add(planter, soil);
  const n = Math.max(2, Math.round(w / 0.3));
  const jitter = (i: number, k: number): number => Math.sin(i * 12.9898 + k * 78.233) * 0.5;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    for (let l = 0; l < 5; l++) {
      const a = (l / 5) * Math.PI * 2 + i;
      const leaf = mesh(LEAF, l % 2 === 0 ? SW.leaf : SW.leafLight, { outline: false });
      leaf.position.set(x + Math.cos(a) * 0.08, 0.25 + (l % 2) * 0.03, Math.sin(a) * 0.07);
      leaf.rotation.set(jitter(i, l) * 0.5, a, Math.cos(a) * 0.35);
      g.add(leaf);
    }
    const trail = mesh(LEAF, SW.leaf, { outline: false });
    trail.position.set(x + 0.06, 0.2, 0.15);
    trail.rotation.x = 0.9;
    g.add(trail);
    const color = i % 4 === 2 ? SW.bloomWhite : i % 4 === 3 ? 0xff7a9a : SW.bloomRed;
    for (let h = 0; h < 2; h++) {
      const hx = x + (h === 0 ? -0.05 : 0.06);
      const hz = h === 0 ? 0.03 : -0.02;
      const top = 0.36 + h * 0.05 + jitter(i, h + 7) * 0.04;
      const stalk = mesh(STALK, SW.leaf, { outline: false });
      stalk.position.set(hx, top - 0.08, hz);
      g.add(stalk);
      for (let f = 0; f < 6; f++) {
        const fa = (f / 6) * Math.PI * 2;
        const flo = mesh(FLORET, color, { outline: false });
        flo.position.set(hx + Math.cos(fa) * 0.035, top + (f % 2) * 0.02, hz + Math.sin(fa) * 0.035);
        g.add(flo);
      }
    }
  }
  return g;
};

/** A many-paned white window, warm-lit, `cols` × `rows` panes, with a flower box under it. */
export const paneWindow = (w: number, h: number, cols = 2, rows = 2, flowers = true, view: 'diner' | 'inn' | 'home' = 'inn'): THREE.Group => {
  const g = new THREE.Group();
  const frame = sbox(w + 0.2, h + 0.2, 0.08, SW.frame, 0.014);
  frame.position.set(0, h / 2, 0.02);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), windowView(view, SW.glass));
  pane.position.set(0, h / 2, 0.065);
  g.add(frame, pane);
  for (let i = 1; i < cols; i++) {
    const bar = detail(0.05, h, 0.04, SW.frame);
    bar.position.set(-w / 2 + (i * w) / cols, h / 2, 0.08);
    g.add(bar);
  }
  for (let j = 1; j < rows; j++) {
    const bar = detail(w, 0.05, 0.04, SW.frame);
    bar.position.set(0, (j * h) / rows, 0.08);
    g.add(bar);
  }
  const head = sbox(w + 0.36, 0.1, 0.14, SW.trim, 0.01);
  head.position.set(0, h + 0.15, 0.06);
  g.add(head);
  if (flowers) {
    const fb = flowerBox(w + 0.1);
    fb.position.set(0, -0.22, 0.16);
    g.add(fb);
  }
  return g;
};

/** White double doors with glass panes, a frame and a pair of handles; 1.5 wide, 2.35 tall. */
export const doubleDoor = (fullGlass = false): THREE.Group => {
  const g = new THREE.Group();
  const frame = sbox(1.62, 2.47, 0.1, SW.trim, 0.014);
  frame.position.y = 1.235;
  g.add(frame);
  for (const s of [-1, 1]) {
    const leaf = sbox(0.68, 2.25, 0.08, SW.white, 0.012);
    leaf.position.set(s * 0.36, 1.13, 0.05);
    // A full-glass leaf (the 1950s grill bar's) shows the lit room; the inn's has a glass top and a panel.
    const gh = fullGlass ? 1.85 : 1.05;
    const gy = fullGlass ? 1.15 : 1.55;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.52, gh), fullGlass ? windowView('diner', SW.glass) : new THREE.MeshBasicMaterial({ color: SW.glass }));
    glass.position.set(s * 0.36, gy, 0.095);
    const bar = detail(0.04, gh, 0.03, SW.white);
    bar.position.set(s * 0.36, gy, 0.1);
    const bar2 = detail(0.52, 0.04, 0.03, SW.white);
    bar2.position.set(s * 0.36, gy, 0.1);
    const handle = sbox(0.04, 0.32, 0.05, fullGlass ? 0xc9ced3 : SW.iron, false);
    handle.position.set(s * 0.08, 1.05, 0.13);
    g.add(leaf, glass, handle);
    if (!fullGlass) {
      const panel = detail(0.46, 0.55, 0.03, SW.trim);
      panel.position.set(s * 0.36, 0.5, 0.1);
      g.add(bar, bar2, panel);
    }
  }
  return g;
};

/** A wall lantern on a little iron bracket, glowing warm. Faces +z. */
export const wallLantern = (): THREE.Group => {
  const g = new THREE.Group();
  const arm = sbox(0.05, 0.05, 0.22, SW.iron, false);
  arm.position.set(0, 0.2, 0.11);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), new THREE.MeshBasicMaterial({ color: SW.glass }));
  glow.position.set(0, 0.05, 0.24);
  const cap = mesh(new THREE.ConeGeometry(0.15, 0.12, 4), SW.iron, { outline: 0.008 });
  cap.rotation.y = Math.PI / 4;
  cap.position.set(0, 0.22, 0.24);
  const foot = sbox(0.12, 0.04, 0.12, SW.iron, false);
  foot.position.set(0, -0.08, 0.24);
  g.add(arm, glow, cap, foot);
  return g;
};

/** A lantern on a short wooden post (under a metre: the terrace never hides the kitchen). */
export const postLantern = (h = 0.85): THREE.Group => {
  const g = new THREE.Group();
  const post = sbox(0.14, h - 0.22, 0.14, SW.woodDark, 0.01);
  post.position.y = (h - 0.22) / 2;
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.15), new THREE.MeshBasicMaterial({ color: SW.glass }));
  glow.position.y = h - 0.14;
  const cap = mesh(new THREE.ConeGeometry(0.15, 0.1, 4), SW.iron, { outline: 0.008 });
  cap.rotation.y = Math.PI / 4;
  cap.position.y = h - 0.01;
  g.add(post, glow, cap);
  return g;
};

/** Warm bulbs on a sagging wire from `a` to `b` (string lights), as one mesh: they sit outside the merge. */
export const stringLights = (a: THREE.Vector3, b: THREE.Vector3, sag = 0.18): THREE.Mesh => {
  const n = Math.max(4, Math.round(a.distanceTo(b) / 0.35));
  const bulbs: THREE.BufferGeometry[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    bulbs.push(new THREE.SphereGeometry(0.05, 8, 6).translate(p.x, p.y, p.z));
  }
  return new THREE.Mesh(mergeGeometries(bulbs) ?? new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffe3a0 }));
};

/** A drainpipe down a corner, `h` tall, with a little kick at the foot. */
export const drainpipe = (h: number): THREE.Group => {
  const g = new THREE.Group();
  const pipe = mesh(new THREE.CylinderGeometry(0.05, 0.05, h - 0.25, 8), SW.iron, { outline: false });
  pipe.position.y = 0.25 + (h - 0.25) / 2;
  const kick = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), SW.iron, { outline: false });
  kick.rotation.x = Math.PI / 2.6;
  kick.position.set(0, 0.18, 0.1);
  g.add(pipe, kick);
  return g;
};

/** A square brick chimney with a darker cap, `h` tall above its base. */
export const brickChimney = (h: number): THREE.Group => {
  const g = new THREE.Group();
  const { part: stack, painted } = skinBox(0.6, h, 0.6, 'brick', 0xffffff, SW.brick);
  stack.position.y = h / 2;
  const cap = sbox(0.76, 0.16, 0.76, SW.brickDark, 0.015);
  cap.position.y = h + 0.08;
  g.add(stack, cap);
  if (painted) return g;
  for (let y = 0.3; y < h - 0.1; y += 0.3) {
    const band = detail(0.62, 0.03, 0.62, SW.brickDark);
    band.position.y = y;
    g.add(band);
  }
  return g;
};
