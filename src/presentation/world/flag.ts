import * as THREE from 'three';

/**
 * The Turkish flag on the burger place's roof, waving (owner 2026-11-28: "the Turkish flag can
 * wave"): a cloth of 16 strips painted with the flag on a canvas (red, the white crescent and
 * star in the official proportions), rippling in a travelling wave that grows toward the fly end.
 * The hoist edge stays on the pole. Kept out of the static merge (`userData.dynamic`).
 */
const W = 1.2;
const H = 0.8;
const SEGS = 16;

/** The flag drawn on a canvas, hoist on the left (1.5 : 1, crescent and star after the law's measures). */
const paint = (): THREE.Texture | null => {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 300;
  cv.height = 200;
  const c = cv.getContext('2d');
  if (c === null) return null;
  const h = 200;
  c.fillStyle = '#e30a17';
  c.fillRect(0, 0, 300, 200);
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(0.5 * h, h / 2, 0.25 * h, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#e30a17';
  c.beginPath();
  c.arc(0.5625 * h, h / 2, 0.2 * h, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffffff';
  const sx = 0.5 * h + 0.3333 * h;
  const r = 0.125 * h;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI;
    const rr = i % 2 === 0 ? r : r * 0.382;
    const x = sx + Math.cos(a) * rr;
    const y = h / 2 + Math.sin(a) * rr;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

const geo = new THREE.PlaneGeometry(W, H, SEGS, 4);
const base = Float32Array.from(geo.getAttribute('position').array);

/** The cloth, its hoist edge at the mesh's origin, running along local +x before it is turned. */
export const buildFlag = (): THREE.Mesh => {
  const tex = paint();
  const mat = new THREE.MeshBasicMaterial({ color: tex === null ? 0xe30a17 : 0xffffff, side: THREE.DoubleSide, ...(tex === null ? {} : { map: tex }) });
  geo.translate(W / 2, 0, 0);
  base.set(geo.getAttribute('position').array);
  const m = new THREE.Mesh(geo, mat);
  m.userData['dynamic'] = true;
  return m;
};

/** Ripples the cloth (per frame, `t` in seconds). */
export const waveFlag = (t: number): void => {
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3] ?? 0;
    const y = base[i * 3 + 1] ?? 0;
    const u = x / W;
    const wave = Math.sin(t * 5.5 - u * 7 + y * 1.5) * 0.09 * u + Math.sin(t * 3.1 - u * 4) * 0.03 * u;
    pos.setXYZ(i, x - Math.abs(wave) * 0.25, y - u * u * 0.06, wave);
  }
  pos.needsUpdate = true;
};
