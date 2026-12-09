import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';

/**
 * The kitchen's room (owner 2026-11-28, reference photo: "make our kitchen cuter like this — our
 * concept is cute objects"): a toy-diorama shell — low, thick teal walls with round caps, warm
 * terracotta floor tiles with grout lines, a window with gingham curtains, and a cooker hood over
 * the grills with a little green light. Low walls keep the whole room in view from above.
 *
 * @remarks
 * - **Floor:** two instanced meshes (grout slab + 0.46 tiles in four warm shades, one cream in a
 *   few), so 300 tiles cost three draw calls.
 * - **Walls:** back and left at full low height; short ledges at the front (with a gap at the door,
 *   where the guests walk in) and along the dining room, so the camera sees its tables. All stand just inside the building's own walls (`IN`): sharing
 *   a face with them made the back of the burger place flicker in town.
 */
export const KITCHEN_COL = {
  wall: 0x3aa58c,
  cap: 0x5cc9ac,
  cabinet: 0x3d79ad,
  panel: 0x4a8cc4,
  knob: 0xf6d49a,
  top: 0xeeb468,
  kick: 0x2b5c86,
} as const;

const WALL_H = 1.25;
const WALL_T = 0.34;
const TILE = 0.5;
/** The building's walls are 0.2 thick: the kitchen's start just inside them. */
const IN = 0.22;
const TILES = [0xf3a878, 0xe8956a, 0xf7c08f, 0xeda070] as const;
const CREAM = 0xfbe1c0;

/** A low wall segment with its rounded cap, from (x0, z0) to (x1, z1) (axis-aligned). */
const wall = (root: THREE.Group, x0: number, z0: number, x1: number, z1: number, h = WALL_H): void => {
  const along = x1 - x0 > z1 - z0;
  const len = along ? x1 - x0 : z1 - z0;
  const w = along ? len : WALL_T;
  const d = along ? WALL_T : len;
  const body = mesh(new THREE.BoxGeometry(w, h, d), KITCHEN_COL.wall, { outline: false });
  body.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
  const cap = mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), KITCHEN_COL.cap, { outline: 0.02 });
  cap.position.set((x0 + x1) / 2, h + 0.05, (z0 + z1) / 2);
  body.receiveShadow = true;
  root.add(body, cap);
};

/** The warm tiled floor over the kitchen and the walls round it. */
export const buildKitchenShell = (root: THREE.Group, hoodRoot: THREE.Group = root): void => {
  // Grout under the tiles.
  const grout = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.1, 8.2), toon(0xc9876a));
  grout.position.set(-0.4, -0.06, -0.1);
  grout.receiveShadow = true;
  root.add(grout);
  const geo = new THREE.BoxGeometry(TILE - 0.05, 0.06, TILE - 0.05);
  const spots: { x: number; z: number; c: number }[] = [];
  for (let x = -5.2 + TILE / 2; x < 4.4; x += TILE) {
    for (let z = -4.2 + TILE / 2; z < 4.0; z += TILE) {
      const i = Math.round((x + 10) / TILE) + Math.round((z + 10) / TILE);
      const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
      const r = h - Math.floor(h);
      spots.push({ x, z, c: r < 0.08 ? CREAM : (TILES[(i % 2) * 2 + (r < 0.5 ? 0 : 1)] ?? CREAM) });
    }
  }
  const tiles = new THREE.InstancedMesh(geo, toon(0xffffff), spots.length);
  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  spots.forEach((s, i) => {
    tiles.setMatrixAt(i, m.makeTranslation(s.x, -0.02, s.z));
    tiles.setColorAt(i, col.setHex(s.c));
  });
  tiles.receiveShadow = true;
  root.add(tiles);

  // Low walls: back (behind the counters, on into the dining room), left, right; a front ledge.
  const x0 = -5.3 + IN;
  const x1 = 6.9 - IN;
  const z0 = -4.3 + IN;
  const z1 = 4.0 - IN;
  wall(root, x0, z0, x1, z0 + WALL_T);
  wall(root, x0, z0 + WALL_T, x0 + WALL_T, z1);
  wall(root, x1 - WALL_T, z0 + WALL_T, x1, z1, 0.42);
  wall(root, x0 + WALL_T, z1 - 0.3, 4.9, z1, 0.42);
  // A taller tiled backsplash behind the grills, carrying the hood.
  const splash = mesh(new THREE.BoxGeometry(2.6, 2.3, 0.16), 0xfff1de, { outline: false });
  splash.position.set(2.25, 1.15, -3.92);
  const splashCap = mesh(new THREE.BoxGeometry(2.68, 0.12, 0.22), KITCHEN_COL.cap, { outline: 0.02 });
  splashCap.position.set(2.25, 2.33, -3.92);
  root.add(splash, splashCap);
  // Slim, high and set back: from the camera it must never cover the grills (it hid the burgers).
  const hood = mesh(new THREE.CylinderGeometry(0.32, 0.75, 0.45, 4, 1), 0x4b4f66, { outline: 0.025 });
  hood.rotation.y = Math.PI / 4;
  hood.scale.set(1.3, 1, 0.5);
  hood.position.set(2.25, 2.12, -3.72);
  const chimney = mesh(new THREE.BoxGeometry(0.5, 0.14, 0.3), 0x3d4156, { outline: 0.02 });
  chimney.position.set(2.25, 2.4, -3.82);
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.02), new THREE.MeshBasicMaterial({ color: 0x7dff8a }));
  light.position.set(2.25, 2.1, -3.52);
  // The hood belongs to the grills (`hoodRoot`: the burger set), so the pizza place's ovens stand free.
  hoodRoot.add(hood, chimney, light);

  // A window with gingham curtains standing on the back wall, over the crates.
  const win = new THREE.Group();
  const frame = mesh(new THREE.BoxGeometry(1.9, 1.05, 0.14), 0xfff6ea, { outline: 0.02 });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ color: 0xffd68a }));
  glass.position.z = 0.075;
  const sun = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
  sun.position.set(0.4, 0.12, 0.08);
  win.add(frame, glass, sun);
  for (const side of [-1, 1]) {
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.82), new THREE.MeshBasicMaterial({ map: gingham() }));
    curtain.position.set(side * 0.55, 0.02, 0.09);
    win.add(curtain);
  }
  const valance = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 0.2), new THREE.MeshBasicMaterial({ map: gingham() }));
  valance.position.set(0, 0.32, 0.095);
  win.add(valance);
  win.position.set(-1.7, WALL_H + 0.62, z0 + WALL_T / 2);
  root.add(win);
};

let check: THREE.CanvasTexture | null = null;
/** A small red-and-cream gingham pattern (curtains); drawn once. */
const gingham = (): THREE.Texture => {
  if (check !== null) return check;
  if (typeof document === 'undefined') return new THREE.Texture();
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g !== null) {
    g.fillStyle = '#fff4ea';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(226,82,72,0.55)';
    for (let i = 0; i < 64; i += 16) {
      g.fillRect(i, 0, 8, 64);
      g.fillRect(0, i, 64, 8);
    }
  }
  check = new THREE.CanvasTexture(c);
  check.wrapS = THREE.RepeatWrapping;
  check.wrapT = THREE.RepeatWrapping;
  check.repeat.set(2, 3);
  check.colorSpace = THREE.SRGBColorSpace;
  return check;
};
