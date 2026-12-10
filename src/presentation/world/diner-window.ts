import * as THREE from 'three';

/**
 * The burger bar's window view, painted once in the game's own toon style (owner 2026-12-10:
 * "window textures are weird" — a painted interior photo, stretched round the bay): a warm cream
 * wall under glowing pendant lamps, red booth backs with a white piping stripe, a table between
 * them with ketchup and mustard, a red floor band. It repeats left to right, so any width of glass
 * (and the curved bay) shows whole booths.
 */
let cached: THREE.CanvasTexture | null = null;
export const dinerWindowTexture = (): THREE.CanvasTexture | null => {
  if (cached !== null) return cached;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  if (x === null) return null;
  const wall = x.createLinearGradient(0, 0, 0, 128);
  wall.addColorStop(0, '#ffdca0');
  wall.addColorStop(1, '#eda25c');
  x.fillStyle = wall;
  x.fillRect(0, 0, 128, 128);
  // A red-and-white wainscot stripe behind the booths and small framed pictures above it.
  x.fillStyle = '#ffffff';
  x.fillRect(0, 58, 128, 5);
  x.fillStyle = '#d9433a';
  x.fillRect(0, 63, 128, 4);
  for (const [px, c] of [[12, '#5fb3c9'], [72, '#8fc46a'], [108, '#f2c335']] as const) {
    x.fillStyle = '#7a4a2a';
    x.fillRect(px - 1, 38, 14, 14);
    x.fillStyle = c;
    x.fillRect(px + 1, 40, 10, 10);
  }
  // Pendant lamps with a warm halo.
  for (const lx of [32, 96]) {
    const halo = x.createRadialGradient(lx, 30, 2, lx, 30, 30);
    halo.addColorStop(0, 'rgba(255,248,210,0.95)');
    halo.addColorStop(1, 'rgba(255,248,210,0)');
    x.fillStyle = halo;
    x.fillRect(lx - 32, 0, 64, 64);
    x.fillStyle = '#5b3a2a';
    x.fillRect(lx - 1, 0, 2, 22);
    x.fillStyle = '#e0483e';
    x.beginPath();
    x.arc(lx, 30, 10, Math.PI, 0);
    x.fill();
    x.fillStyle = '#fff4c8';
    x.fillRect(lx - 7, 30, 14, 3);
  }
  // A red floor band and the booths: two high backs facing each other across a table, per half.
  x.fillStyle = '#b8352e';
  x.fillRect(0, 116, 128, 12);
  for (const bx of [0, 64]) {
    for (const [px, w] of [[bx + 4, 18], [bx + 42, 18]] as const) {
      x.fillStyle = '#d9433a';
      x.beginPath();
      x.roundRect(px, 66, w, 50, 6);
      x.fill();
      x.fillStyle = '#ffffff';
      x.fillRect(px + 3, 72, w - 6, 3);
      x.fillStyle = '#a8302a';
      x.fillRect(px, 104, w, 12);
    }
    // The table and its bottles.
    x.fillStyle = '#fff8ee';
    x.fillRect(bx + 22, 90, 20, 4);
    x.fillStyle = '#c9ced3';
    x.fillRect(bx + 31, 94, 2, 22);
    x.fillStyle = '#e0483e';
    x.fillRect(bx + 26, 81, 4, 9);
    x.fillStyle = '#f2c335';
    x.fillRect(bx + 33, 82, 4, 8);
  }
  // A soft diagonal sheen on the glass, so it reads as a window, not a picture.
  x.fillStyle = 'rgba(255,255,255,0.16)';
  x.beginPath();
  x.moveTo(70, 0);
  x.lineTo(100, 0);
  x.lineTo(40, 128);
  x.lineTo(10, 128);
  x.closePath();
  x.fill();
  cached = new THREE.CanvasTexture(c);
  cached.colorSpace = THREE.SRGBColorSpace;
  cached.wrapS = THREE.RepeatWrapping;
  cached.wrapT = THREE.ClampToEdgeWrapping;
  return cached;
};
