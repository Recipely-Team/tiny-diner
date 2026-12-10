import * as THREE from 'three';

/**
 * The Turkish flag, waving high over the valley (owner 2026-12-11: "add the Turkish flag, it should
 * wave in a high place", with a photo of a giant flag on a hilltop pole): a 15 m white pole on the
 * cliff top beside the waterfall, seen from everywhere in town, flying a 7 m cloth painted with the
 * flag on a canvas (red, the white crescent and star in the official proportions) that ripples in
 * a travelling wave growing toward the fly end, its folds shaded.
 *
 * @remarks
 * - One small cloth (85 vertices) moved on the CPU per frame and a pole: three draws, no shader.
 * - Kept out of the static merge (`userData.dynamic`).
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
geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count * 3).fill(1), 3));
/** How many times the 1.2 m cloth is scaled up on the big pole. */
const SCALE = 6;
const POLE = 15;

/** The cloth, its hoist edge at the mesh's origin, running along local +x before it is turned. */
const buildFlag = (): THREE.Mesh => {
  const tex = paint();
  const mat = new THREE.MeshBasicMaterial({ color: tex === null ? 0xe30a17 : 0xffffff, vertexColors: true, side: THREE.DoubleSide, ...(tex === null ? {} : { map: tex }) });
  geo.translate(W / 2, 0, 0);
  base.set(geo.getAttribute('position').array);
  const m = new THREE.Mesh(geo, mat);
  m.userData['dynamic'] = true;
  return m;
};

/** The pole and its flag, standing at (x, y, z), the cloth broadside to `face` (x, z) — the town. */
export const buildFlagpole = (x: number, y: number, z: number, face: readonly [number, number]): THREE.Group => {
  const g = new THREE.Group();
  g.userData['dynamic'] = true;
  const white = new THREE.MeshLambertMaterial({ color: 0xf4f2ee });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.8, 16), new THREE.MeshLambertMaterial({ color: 0xbdb6aa }));
  plinth.position.y = 0.2;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, POLE, 12), white);
  pole.position.y = POLE / 2;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), new THREE.MeshLambertMaterial({ color: 0xe2b33c }));
  ball.position.y = POLE + 0.25;
  const flag = buildFlag();
  flag.scale.setScalar(SCALE);
  flag.position.set(0.12, POLE - (H * SCALE) / 2 - 0.3, 0);
  g.add(plinth, pole, ball, flag);
  g.position.set(x, y, z);
  g.rotation.y = Math.atan2(face[0] - x, face[1] - z);
  return g;
};

/** Ripples the cloth (per frame, `t` in seconds). */
export const waveFlag = (t: number): void => {
  const pos = geo.getAttribute('position');
  const col = geo.getAttribute('color');
  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3] ?? 0;
    const y = base[i * 3 + 1] ?? 0;
    const u = x / W;
    const phase = t * 3.2 - u * 7 + y * 1.5;
    const wave = Math.sin(phase) * 0.09 * u + Math.sin(t * 1.9 - u * 4) * 0.03 * u;
    pos.setXYZ(i, x - Math.abs(wave) * 0.25, y - u * u * 0.06, wave);
    // The folds' slopes catch the light or fall in shade.
    const k = 0.86 + 0.14 * Math.cos(phase) * Math.min(1, u * 2.5);
    col.setXYZ(i, k, k, k);
  }
  pos.needsUpdate = true;
  col.needsUpdate = true;
};
