import * as THREE from 'three';
import { FALLS, fallsSpot } from '@presentation/world/town-layout';
import { mountainAt } from '@presentation/world/mountains';
import { leafMaterial, PINE } from '@presentation/world/trees';
import { buildFlagpole } from '@presentation/world/flag';

/**
 * The waterfall far away (owner 2026-11-28; ChatGPT compared our screenshot with its drawing,
 * scored it 3/10 and listed the fixes): a natural, irregular cliff band in the northern foothills —
 * angled rock faces in four greys, a ragged top edge with green grass ledges and pines, no panels or
 * stripes — low enough that the snowy peaks rise above it, and a waterfall that widens toward the
 * bottom (three layers: pale blue, mid blue, white highlights) into soft translucent mist.
 *
 * @remarks
 * - **One rock mesh:** the cliff is a single smooth surface (columns along an arc round the valley's
 *   middle, rows up the face, every vertex nudged in or out), coloured per face.
 * - **Moving water:** the layers' streak texture scrolls down (`updateFalls`, per frame, skipped with
 *   reduced motion); the mist breathes slowly.
 */
const ROCK = [0xa6a0ad, 0xb6a49a, 0x9a94a4, 0xc2b2a6, 0x8c8798] as const;
const GRASS = 0x79c94e;

const hash = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Light streaks running down the water (drawn once on a canvas). */
const streakTexture = (): THREE.Texture | null => {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 256;
  const c = cv.getContext('2d');
  if (c === null) return null;
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 90; i++) {
    c.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,1)' : 'rgba(150,215,235,0.55)';
    c.fillRect((i * 37) % 64, (i * 91) % 256, 2 + (i % 3), 20 + (i % 5) * 12);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 3);
  return t;
};

const tex = streakTexture();
const mist: THREE.Mesh[] = [];

/** The cliff face: columns along the arc, rows up the face; the top edge ragged, the face nudged in and out. */
const cliff = (): THREE.Mesh => {
  const cols = 40;
  const rows = 5;
  const pts: THREE.Vector3[][] = [];
  for (let i = 0; i <= cols; i++) {
    const u = (i / cols) * 2 - 1;
    const a = FALLS.angle + u * FALLS.half;
    // Tallest at the fall, lower and ragged toward the ends, sinking into the hills at the very ends.
    const top = FALLS.h * (1 - 0.45 * u * u) + (hash(i, 1) - 0.5) * 3 - Math.max(0, Math.abs(u) - 0.8) * 30;
    const col: THREE.Vector3[] = [];
    for (let j = 0; j <= rows + 1; j++) {
      const v = Math.min(j, rows) / rows;
      // The top row is the grass ledge, set back from the face.
      const back = j > rows ? 5 + hash(i, 9) * 2 : (hash(i, j + 2) - 0.5) * 2.4 + v * 1.2;
      const p = fallsSpot(a, FALLS.r + back);
      const base = mountainAt(p.x, p.z) - 1.5;
      col.push(new THREE.Vector3(p.x, base + Math.max(0, top) * v + (j > rows ? 0.3 : 0), p.z));
    }
    pts.push(col);
  }
  // One smooth, indexed surface (owner 2026-12-10: the rock was "made with squares and triangles,
  // should be smooth"): shared vertices, averaged normals, a colour per vertex blending across faces.
  const pos: number[] = [];
  const colors: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  const grass = new THREE.Color(GRASS);
  const per = rows + 2;
  for (let i = 0; i <= cols; i++) {
    for (let j = 0; j <= rows + 1; j++) {
      const p = pts[i]?.[j] ?? new THREE.Vector3();
      pos.push(p.x, p.y, p.z);
      c.setHex(ROCK[Math.floor(hash(i * 7, j) * ROCK.length)] ?? 0xa6a0ad);
      // The grass ledge on top, a soft green lip at the rim, a few mossy patches on the face.
      if (j === rows + 1) c.copy(grass);
      else if (j === rows) c.lerp(grass, 0.45);
      else if (j > 0 && hash(i * 3 + 1, j * 5) < 0.11) c.lerp(grass, 0.7);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j <= rows; j++) {
      const a = i * per + j;
      const b = (i + 1) * per + j;
      // Faces toward the valley: the arc runs one way, so wind each pair to face the middle.
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
};

/** A strip of falling water, `top` wide at the lip and `bottom` wide at the foot. */
const sheet = (top: number, bottom: number, h: number, color: number, opacity: number): THREE.Mesh => {
  const g = new THREE.PlaneGeometry(1, h, 1, 6);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const v = (p.getY(i) + h / 2) / h;
    p.setX(i, p.getX(i) * (bottom + (top - bottom) * v));
  }
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false, ...(tex === null ? {} : { map: tex }) });
  return new THREE.Mesh(g, mat);
};

/** Where the flagpole stands along the cliff top (−1…1 across the cliff; 0 is the fall). */
const FLAG_U = 0.32;

export const buildFalls = (): THREE.Group => {
  const g = new THREE.Group();
  g.userData['dynamic'] = true;
  g.add(cliff());
  // The Turkish flag on the cliff top beside the fall, facing the town.
  const fp = fallsSpot(FALLS.angle + FLAG_U * FALLS.half, FALLS.r + 3.5);
  g.add(buildFlagpole(fp.x, FALLS.h * (1 - 0.45 * FLAG_U * FLAG_U) - 0.6, fp.z, [0, 0]));
  // Pines along the grass ledges, a few sizes, never over the fall.
  for (let i = 0; i < 26; i++) {
    const u = (hash(i, 3) * 2 - 1) * 0.92;
    if (Math.abs(u) < 0.07 || Math.abs(u - FLAG_U) < 0.09) continue;
    const a = FALLS.angle + u * FALLS.half;
    const p = fallsSpot(a, FALLS.r + 5.5 + hash(i, 4) * 6);
    const top = FALLS.h * (1 - 0.45 * u * u);
    const pine = new THREE.Mesh(PINE, leafMaterial());
    pine.scale.setScalar(1.6 + hash(i, 5) * 2.2);
    pine.position.set(p.x, mountainAt(p.x, p.z) - 1.5 + top + 0.2, p.z);
    g.add(pine);
  }
  // The fall: three layers, widening toward the foot, a little in front of the face.
  const mid = fallsSpot(FALLS.angle, FALLS.r - 1.6);
  const base = mountainAt(mid.x, mid.z) - 1.5;
  const h = FALLS.h + 0.6;
  for (const [top, bottom, color, op, dz] of [[3.2, 4.6, 0x8bddf3, 0.55, 0], [2.6, 3.8, 0xd5f5ff, 0.8, 0.15], [1.2, 1.9, 0xffffff, 0.95, 0.3]] as const) {
    const s = sheet(top, bottom, h, color, op);
    const at = fallsSpot(FALLS.angle, FALLS.r - 1.6 - dz);
    s.position.set(at.x, base + h / 2, at.z);
    s.rotation.y = FALLS.angle + Math.PI;
    g.add(s);
  }
  // Soft translucent mist at the foot.
  for (let i = 0; i < 7; i++) {
    const p = fallsSpot(FALLS.angle + (i - 3) * 0.018, FALLS.r - 3.5 - (i % 3) * 1.4);
    const m = new THREE.Mesh(new THREE.SphereGeometry(2.6 + (i % 3) * 0.9, 12, 8), new THREE.MeshBasicMaterial({ color: 0xeaf5f5, transparent: true, opacity: 0.3, depthWrite: false, fog: false }));
    m.position.set(p.x, base + 1.2 + (i % 2) * 0.8, p.z);
    m.userData['phase'] = i * 0.8;
    mist.push(m);
    g.add(m);
  }
  return g;
};

/** Per frame: the water runs down, the mist breathes. */
export const updateFalls = (t: number): void => {
  if (tex !== null) tex.offset.y = (t * 0.5) % 1;
  for (const m of mist) {
    const k = 0.92 + Math.sin(t * 1.2 + (m.userData['phase'] as number)) * 0.1;
    m.scale.set(k, k * 0.75, k);
  }
};
