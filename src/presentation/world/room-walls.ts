import * as THREE from 'three';
import type { RoomKind } from '@presentation/world/window-interior';

/**
 * The back walls of the window rooms (`window-interior.ts`; owner 2026-12-11: the window views
 * "are getting better but not enough"): drawn at 512 × 448, a room's width : height, the back of
 * each room as you would see it through the glass.
 *
 * @remarks
 * - Diner: cream wall over a red-and-white wainscot, a long counter with chrome stools, a pie case,
 *   a chalk menu board, a round clock, framed pictures, a strip of warm light along the top.
 * - Home: striped wallpaper over a wooden dado, a bookshelf, two pictures, a dresser with a lamp.
 * - Shop (the pizza place) keeps its painted photo; no wall is drawn for it.
 */
const W = 512;
const H = 448;
type Ctx = CanvasRenderingContext2D;

const box = (c: Ctx, color: string, x: number, y: number, w: number, h: number): void => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};

/** A vertical light-to-dark gradient fill, for a lit, rounded look. */
const shaded = (c: Ctx, top: string, bottom: string, x: number, y: number, w: number, h: number): void => {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
};

const frame = (c: Ctx, x: number, y: number, w: number, h: number, inner: string): void => {
  box(c, '#6b4428', x, y, w, h);
  box(c, '#f4ead6', x + 4, y + 4, w - 8, h - 8);
  box(c, inner, x + 9, y + 9, w - 18, h - 18);
};

const diner = (c: Ctx): void => {
  shaded(c, '#fff1cf', '#f6d9a2', 0, 0, W, H);
  // Warm cove light under the ceiling.
  const cove = c.createLinearGradient(0, 0, 0, 70);
  cove.addColorStop(0, 'rgba(255,214,130,0.75)');
  cove.addColorStop(1, 'rgba(255,214,130,0)');
  c.fillStyle = cove;
  c.fillRect(0, 0, W, 70);
  // Wainscot: red with a white stripe, chequered tiles below.
  box(c, '#ffffff', 0, 268, W, 8);
  shaded(c, '#d9433a', '#b5302a', 0, 276, W, 46);
  for (let x = 0; x < W; x += 24) for (let y = 322; y < H; y += 24) box(c, ((x + y) / 24) % 2 === 0 ? '#c8352d' : '#fbefe0', x, y, 24, 24);
  // Menu board, clock, pictures.
  box(c, '#3a2a22', 176, 70, 160, 96);
  box(c, '#2f4a3a', 182, 76, 148, 84);
  c.fillStyle = '#f4ead6';
  for (let i = 0; i < 5; i++) c.fillRect(194, 88 + i * 14, 60 + ((i * 37) % 50), 4);
  for (let i = 0; i < 5; i++) c.fillRect(296, 88 + i * 14, 20, 4);
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(420, 110, 28, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#d9433a';
  c.lineWidth = 6;
  c.stroke();
  c.strokeStyle = '#3a2a22';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(420, 110);
  c.lineTo(420, 92);
  c.moveTo(420, 110);
  c.lineTo(434, 116);
  c.stroke();
  frame(c, 40, 86, 74, 60, '#5fb3c9');
  frame(c, 70, 160, 50, 44, '#f2c335');
  // The counter with its pie case and stools.
  shaded(c, '#e9e4da', '#c9c2b6', 30, 228, 452, 16);
  shaded(c, '#d9433a', '#a92a24', 36, 244, 440, 62);
  box(c, '#ffffff', 36, 266, 440, 5);
  box(c, 'rgba(220,240,255,0.55)', 300, 186, 110, 42);
  for (const [x, col] of [[318, '#e8a03c'], [352, '#f4d06a'], [386, '#c8553a']] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, 216, 13, Math.PI, 0);
    c.fill();
  }
  for (let i = 0; i < 6; i++) {
    const x = 70 + i * 72;
    shaded(c, '#e85a4f', '#b5302a', x - 20, 314, 40, 12);
    box(c, '#c9ced3', x - 3, 326, 6, 72);
    box(c, '#aab0b6', x - 14, 396, 28, 5);
  }
};

const home = (c: Ctx): void => {
  for (let x = 0; x < W; x += 32) {
    box(c, '#f3e7cf', x, 0, 16, 300);
    box(c, '#eadbbe', x + 16, 0, 16, 300);
  }
  shaded(c, '#a57449', '#7f5534', 0, 300, W, H - 300);
  box(c, '#f4ead6', 0, 294, W, 8);
  // A bookshelf of coloured spines.
  box(c, '#7f5534', 40, 90, 140, 200);
  for (let r = 0; r < 4; r++) {
    box(c, '#5f3d24', 46, 96 + r * 48, 128, 42);
    for (let i = 0; i < 9; i++) box(c, ['#c8553a', '#4f7fa8', '#e8b04a', '#6f9e57', '#a65f8c'][(i + r) % 5] as string, 50 + i * 13, 104 + r * 48 + (i % 3) * 3, 11, 34 - (i % 3) * 3);
  }
  frame(c, 236, 80, 90, 70, '#8fc46a');
  frame(c, 350, 96, 60, 80, '#5fb3c9');
  // A dresser with a lamp.
  shaded(c, '#a57449', '#7f5534', 300, 220, 170, 80);
  box(c, '#5f3d24', 300, 256, 170, 3);
  shaded(c, '#ffe6a8', '#f3c46a', 412, 168, 40, 30);
  box(c, '#3a2a22', 430, 198, 4, 22);
  const glow = c.createRadialGradient(432, 182, 6, 432, 182, 80);
  glow.addColorStop(0, 'rgba(255,214,140,0.55)');
  glow.addColorStop(1, 'rgba(255,214,140,0)');
  c.fillStyle = glow;
  c.fillRect(340, 100, 184, 170);
};

const cache = new Map<RoomKind, THREE.Texture | null>();
/** The back wall for a room kind, or null (the shop, or no browser). */
export const roomWall = (kind: RoomKind): THREE.Texture | null => {
  const hit = cache.get(kind);
  if (hit !== undefined) return hit;
  let tex: THREE.Texture | null = null;
  if (kind !== 'shop' && typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d');
    if (c !== null) {
      (kind === 'diner' ? diner : home)(c);
      tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
    }
  }
  cache.set(kind, tex);
  return tex;
};
