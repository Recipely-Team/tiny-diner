import * as THREE from 'three';
import type { RoomKind } from '@presentation/world/window-interior';

/**
 * The furniture inside the window rooms (`window-interior.ts`): a see-through canvas the shader
 * stands up halfway into each room, so tables, booths and lamps sit in front of the back wall and
 * slide against it as you walk past. Painted once per room kind; 256 × 224 (a room's width : height).
 *
 * @remarks
 * - Diner: two red booths with white piping, a table with ketchup and mustard, chrome stools,
 *   pendant lamps glowing. Home: a sofa, a floor lamp, a side table with a vase, a plant.
 *   Shop (the pizza place): tables in red-check cloths, wooden chairs, lamps over them, a plant.
 */
const W = 256;
const H = 224;
type Ctx = CanvasRenderingContext2D;

const rect = (c: Ctx, color: string, x: number, y: number, w: number, h: number): void => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};

/** A pendant lamp hanging from the ceiling at x, its shade at y. */
const pendant = (c: Ctx, x: number, y: number, shade: string): void => {
  rect(c, '#3a2a22', x - 1, 0, 2, y);
  const glow = c.createRadialGradient(x, y + 10, 2, x, y + 10, 30);
  glow.addColorStop(0, 'rgba(255,226,150,0.85)');
  glow.addColorStop(1, 'rgba(255,226,150,0)');
  c.fillStyle = glow;
  c.fillRect(x - 30, y - 20, 60, 60);
  c.fillStyle = shade;
  c.beginPath();
  c.moveTo(x - 12, y + 10);
  c.lineTo(x + 12, y + 10);
  c.lineTo(x + 6, y);
  c.lineTo(x - 6, y);
  c.closePath();
  c.fill();
  rect(c, '#fff3c4', x - 5, y + 10, 10, 3);
};

const table = (c: Ctx, x: number, top: number, w: number, cloth: string | null): void => {
  rect(c, '#5b3a26', x - 3, top, 6, H - top - 8);
  rect(c, '#5b3a26', x - 14, H - 10, 28, 4);
  if (cloth === null) {
    rect(c, '#e9e4da', x - w / 2, top - 5, w, 6);
    return;
  }
  for (let i = 0; i < w; i += 8) rect(c, (i / 8) % 2 === 0 ? cloth : '#ffffff', x - w / 2 + i, top - 6, 8, 18);
};

const chair = (c: Ctx, x: number, seat: number, facing: number): void => {
  rect(c, '#8a5a34', x - 10, seat, 20, 5);
  rect(c, '#8a5a34', x - 9, seat, 3, H - seat - 8);
  rect(c, '#8a5a34', x + 6, seat, 3, H - seat - 8);
  rect(c, '#8a5a34', x + facing * 9 - 1.5, seat - 34, 3, 34);
  rect(c, '#9c6a40', x + facing * 9 - 2, seat - 32, 4, 8);
};

const diner = (c: Ctx): void => {
  for (const [x, f] of [[36, 1], [220, -1]] as const) {
    rect(c, '#b8322b', x - 22, 146, 44, 46);
    rect(c, '#ffffff', x - 22, 166, 44, 3);
    rect(c, '#9a2722', x - 22 + (f > 0 ? 0 : 30), 166, 14, 46);
  }
  table(c, 128, 160, 96, null);
  rect(c, '#c9ced3', 122, 166, 12, 40);
  rect(c, '#d9433a', 104, 138, 7, 18);
  rect(c, '#f2c335', 114, 141, 7, 15);
  for (const x of [80, 176]) {
    rect(c, '#d9433a', x - 11, 176, 22, 8);
    rect(c, '#c9ced3', x - 2, 184, 4, 30);
  }
  for (const x of [64, 192]) pendant(c, x, 60, '#d9433a');
};

const home = (c: Ctx): void => {
  rect(c, '#6f8fb0', 40, 150, 110, 44);
  rect(c, '#5e7d9c', 40, 128, 110, 30);
  rect(c, '#5e7d9c', 34, 140, 14, 54);
  rect(c, '#5e7d9c', 142, 140, 14, 54);
  rect(c, '#f1e6d2', 62, 140, 24, 16);
  rect(c, '#3a2a22', 205, 90, 3, 124);
  const glow = c.createRadialGradient(206, 84, 4, 206, 84, 40);
  glow.addColorStop(0, 'rgba(255,214,140,0.9)');
  glow.addColorStop(1, 'rgba(255,214,140,0)');
  c.fillStyle = glow;
  c.fillRect(160, 40, 92, 90);
  rect(c, '#f4d9a0', 194, 74, 24, 18);
  table(c, 176, 176, 30, null);
  rect(c, '#5aa0c8', 172, 158, 8, 14);
  rect(c, '#d9433a', 170, 150, 12, 9);
  rect(c, '#8a5a34', 12, 186, 18, 26);
  c.fillStyle = '#4f8a3a';
  for (const [x, y, r] of [[21, 176, 14], [12, 166, 10], [30, 164, 10]] as const) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
};

const shop = (c: Ctx): void => {
  for (const x of [70, 186]) {
    table(c, x, 158, 64, '#d9433a');
    chair(c, x - 40, 176, -1);
    chair(c, x + 40, 176, 1);
    pendant(c, x, 50, '#2f6b3f');
  }
  rect(c, '#8a5a34', 120, 190, 16, 22);
  c.fillStyle = '#4f8a3a';
  c.beginPath();
  c.arc(128, 178, 15, 0, Math.PI * 2);
  c.fill();
};

const cache = new Map<RoomKind, THREE.Texture | null>();
/** The furniture card for a room kind (transparent around the pieces), or null without a browser. */
export const roomProps = (kind: RoomKind): THREE.Texture | null => {
  const hit = cache.get(kind);
  if (hit !== undefined) return hit;
  let tex: THREE.Texture | null = null;
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = W * 2;
    cv.height = H * 2;
    const c = cv.getContext('2d');
    if (c !== null) {
      c.scale(2, 2);
      ({ diner, home, shop })[kind](c);
      tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
    }
  }
  cache.set(kind, tex);
  return tex;
};
