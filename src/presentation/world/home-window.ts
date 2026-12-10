import * as THREE from 'three';

/**
 * A lived-in house window, painted once on a canvas (owner 2026-12-10: the chalets showed a
 * restaurant's booths through every window — "the houses too ugly"): warm lamplight deepening to
 * amber at the bottom, white lace curtains tied back at both sides, a pale valance on top, and a
 * pot plant on the sill. 64×64, one texture for every house window.
 */
let cached: THREE.CanvasTexture | null = null;
export const homeWindowTexture = (): THREE.CanvasTexture | null => {
  if (cached !== null) return cached;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  if (x === null) return null;
  const glow = x.createLinearGradient(0, 0, 0, 64);
  glow.addColorStop(0, '#ffe6a8');
  glow.addColorStop(1, '#f0a24a');
  x.fillStyle = glow;
  x.fillRect(0, 0, 64, 64);
  // A lamp's warm halo in the room.
  const halo = x.createRadialGradient(32, 24, 2, 32, 24, 22);
  halo.addColorStop(0, 'rgba(255,250,220,0.9)');
  halo.addColorStop(1, 'rgba(255,250,220,0)');
  x.fillStyle = halo;
  x.fillRect(0, 0, 64, 64);
  // Lace curtains, tied back: a curve from the top corner in to the tie and out again.
  x.fillStyle = '#fffaf0';
  for (const s of [1, -1]) {
    x.beginPath();
    const e = s === 1 ? 0 : 64;
    x.moveTo(e, 0);
    x.lineTo(e + s * 20, 0);
    x.quadraticCurveTo(e + s * 8, 26, e + s * 6, 36);
    x.quadraticCurveTo(e + s * 10, 50, e + s * 12, 64);
    x.lineTo(e, 64);
    x.closePath();
    x.fill();
    x.fillStyle = '#e8d9c0';
    x.fillRect(Math.min(e, e + s * 9), 34, 9, 3);
    x.fillStyle = '#fffaf0';
  }
  x.fillStyle = '#f6efe2';
  x.fillRect(0, 0, 64, 7);
  // A pot plant on the sill.
  x.fillStyle = '#c2643a';
  x.fillRect(27, 54, 10, 10);
  x.fillStyle = '#4f9a4a';
  x.beginPath();
  x.arc(32, 51, 7, 0, Math.PI * 2);
  x.fill();
  cached = new THREE.CanvasTexture(c);
  cached.colorSpace = THREE.SRGBColorSpace;
  return cached;
};
