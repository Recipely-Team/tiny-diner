import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { SHOPS } from '@presentation/world/town-layout';
import { SW, brickChimney, paneWindow, sbox } from '@presentation/world/swedish-parts';
import { gableRoof } from '@presentation/world/swedish-roof';
import { stripedAwning } from '@presentation/world/pizza-parts';

/**
 * The old-town shop fronts behind the market stall (owner 2026-12-10: "Swedish historical … cute";
 * concept `docs/concepts/market.jpg`): three narrow houses like Stockholm's Gamla Stan — ochre,
 * pink and sage — each with a curved white-edged gable, a shop window under a striped awning, a
 * green door, lit upper windows with flower boxes and a round window high in the gable.
 *
 * @remarks Built along local +x with their fronts toward local +z, then turned to face the square
 * (west); `SHOPS` in `town-layout.ts` holds their place, which the walking grid and camera avoid.
 */
const COLORS = [0xf6c95e, 0xf6a796, 0xc2d9b0] as const;
const TILE = 0xb5513a;
const H = 3.1;

/** A curved Dutch-style gable outline, `w` wide and `h` tall, for the top of a facade. */
const gableShape = (w: number, h: number): THREE.Shape => {
  const s = new THREE.Shape();
  const x = w / 2;
  s.moveTo(-x, 0);
  s.quadraticCurveTo(-x, h * 0.4, -x * 0.55, h * 0.48);
  s.lineTo(-x * 0.42, h * 0.72);
  s.quadraticCurveTo(0, h * 1.12, x * 0.42, h * 0.72);
  s.lineTo(x * 0.55, h * 0.48);
  s.quadraticCurveTo(x, h * 0.4, x, 0);
  s.lineTo(-x, 0);
  return s;
};

/** One narrow shop house, its front toward +z. */
const shop = (w: number, d: number, color: number, flip: boolean): THREE.Group => {
  const g = new THREE.Group();
  const body = sbox(w, H, d, color, 0.025);
  body.position.y = H / 2;
  const plinth = sbox(w + 0.04, 0.3, d + 0.04, SW.stone, 0.012);
  plinth.position.y = 0.15;
  g.add(body, plinth);
  const trimGeo = new THREE.ExtrudeGeometry(gableShape(w + 0.14, 1.25), { depth: 0.12, bevelEnabled: false });
  const trim = mesh(trimGeo, SW.trim, { outline: 0.015 });
  trim.position.set(0, H - 0.02, d / 2 - 0.16);
  const faceGeo = new THREE.ExtrudeGeometry(gableShape(w - 0.06, 1.12), { depth: 0.14, bevelEnabled: false });
  const face = mesh(faceGeo, color, { outline: false });
  face.position.set(0, H, d / 2 - 0.12);
  const roof = gableRoof(d - 0.2, w, 0.85, { wall: color, batten: color, roof: TILE, seam: 0x96402e }, 0.08);
  roof.rotation.y = Math.PI / 2;
  roof.position.set(0, H, -0.1);
  g.add(trim, face, roof);
  const round = new THREE.Mesh(new THREE.CircleGeometry(0.17, 18), new THREE.MeshBasicMaterial({ color: SW.glass }));
  round.position.set(0, H + 0.62, d / 2 + 0.03);
  const ring = mesh(new THREE.TorusGeometry(0.19, 0.04, 6, 18), SW.trim, { outline: false });
  ring.position.set(0, H + 0.62, d / 2 + 0.04);
  g.add(round, ring);
  for (const x of [-w * 0.24, w * 0.24]) {
    const win = paneWindow(0.4, 0.55, 2, 2);
    win.position.set(x, 2.05, d / 2);
    g.add(win);
  }
  const sx = flip ? 1 : -1;
  const shopWin = paneWindow(w * 0.46, 0.95, 3, 2, false);
  shopWin.position.set(sx * w * 0.2, 0.55, d / 2);
  const door = sbox(0.5, 1.35, 0.06, 0x4f6e4a, 0.012);
  door.position.set(-sx * w * 0.3, 0.68, d / 2 + 0.03);
  const awning = stripedAwning(w * 0.6, 0.55);
  awning.position.set(sx * w * 0.2, 1.72, d / 2);
  g.add(shopWin, door, awning);
  return g;
};

/** The three shop houses in a row, placed and turned toward the square. */
export const buildShops = (): THREE.Group => {
  const root = new THREE.Group();
  const n = COLORS.length;
  const w = (SHOPS.z1 - SHOPS.z0) / n;
  COLORS.forEach((color, i) => {
    const s = shop(w - 0.04, SHOPS.x1 - SHOPS.x0, color, i % 2 === 0);
    s.position.x = -((SHOPS.z1 - SHOPS.z0) / 2) + (i + 0.5) * w;
    root.add(s);
  });
  const chimney = brickChimney(0.7);
  chimney.scale.set(0.6, 1, 0.6);
  chimney.position.set(-w, H + 0.3, -0.4);
  root.add(chimney);
  // Local +x runs along the row (world +z), the fronts face world -x.
  root.rotation.y = -Math.PI / 2;
  root.position.set((SHOPS.x0 + SHOPS.x1) / 2, 0, (SHOPS.z0 + SHOPS.z1) / 2);
  return root;
};
