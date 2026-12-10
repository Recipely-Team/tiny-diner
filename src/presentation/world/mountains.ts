import * as THREE from 'three';
import { POOL, RAIL_LINE, ROAD_LINE, STREAM_LINE, inLake, nearFalls } from '@presentation/world/town-layout';
import { RIVER_LINE, distTo } from '@presentation/world/valley';
import { FAR_PINE, FAR_ROUND, leafMaterial } from '@presentation/world/trees';

/**
 * Real 3D mountains round the valley (owner 2026-11-27: "the panorama is too much copy — can we make
 * it more 3D"; 2026-11-28: "mountains can be so much better"): rolling forested foothills just past
 * the forest, then a ring of sharp snowy peaks, with passes where the road and the river leave.
 *
 * @remarks
 * - **Heights:** zero inside the valley; foothills rise from 58, the range from 92. Ridged noise
 *   (folded value-noise) gives crisp crests and valleys between the peaks, so the skyline reads as
 *   real mountains, not soft lumps.
 * - **Colours by height and steepness**, per vertex: meadow, forest green, lavender rock with its
 *   shaded side deeper, snow caps (blue in the shade), a light aerial fade with distance.
 * - **Forests** of painted pines and round trees cover the foothills and lower slopes in patches
 *   (two instanced meshes, about 1,900 trees).
 */
const CENTER = { x: -3, z: 3 } as const;

const hash = (x: number, z: number): number => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const smooth = (t: number): number => t * t * (3 - 2 * t);
const noise = (x: number, z: number): number => {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const fx = smooth(x - xi);
  const fz = smooth(z - zi);
  const a = hash(xi, zi);
  const b = hash(xi + 1, zi);
  const c = hash(xi, zi + 1);
  const d = hash(xi + 1, zi + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
};
const fbm = (x: number, z: number): number => {
  let v = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < 4; i++) {
    v += amp * noise(x * f, z * f);
    f *= 2.1;
    amp *= 0.5;
  }
  return v;
};
const ramp = (a: number, b: number, t: number): number => smooth(Math.min(1, Math.max(0, (t - a) / (b - a))));

/**
 * Lone horns like the Matterhorn and the Eiger (owner 2026-11-28: "like Switzerland"): steep
 * pyramids standing out of the range in a few directions, so the skyline has its landmarks.
 */
const HORNS: readonly { x: number; z: number; h: number; r: number }[] = [
  { x: 60, z: -175, h: 98, r: 46 },
  { x: -120, z: -140, h: 86, r: 44 },
  { x: 170, z: 95, h: 90, r: 44 },
  { x: -175, z: 120, h: 80, r: 42 },
];
const horn = (x: number, z: number): number => {
  let best = 0;
  for (const p of HORNS) {
    const d = Math.hypot(x - p.x, z - p.z) / p.r;
    if (d < 1) best = Math.max(best, p.h * 1.08 * Math.pow(1 - d, 1.9) * (0.85 + 0.15 * Math.abs(Math.sin(Math.atan2(z - p.z, x - p.x) * 2))));
  }
  return best;
};

/** Ridged noise: folded so the crests are sharp (0..1, 1 on a ridge line). */
const ridged = (x: number, z: number): number => {
  let v = 0;
  let amp = 0.55;
  let f = 1;
  let w = 1;
  for (let i = 0; i < 4; i++) {
    const r = 1 - Math.abs(2 * noise(x * f, z * f) - 1);
    const sharp = r * r * w;
    v += amp * sharp;
    w = Math.min(1, sharp * 1.6);
    f *= 2.05;
    amp *= 0.42;
  }
  return v;
};

/** The terrain height at (x, z) (0 in the valley). */
export const mountainAt = (x: number, z: number): number => {
  const r = Math.hypot(x - CENTER.x, z - CENTER.z);
  const hills = ramp(58, 95, r);
  if (hills === 0) return 0;
  const rise = ramp(100, 175, r);
  // Rolling foothills, then the range: broad massifs (big, slow shapes) carrying ridged crests, so
  // peaks rise out of wide mountain bodies like real ranges instead of standing alone as needles.
  const roll = hills * (1.2 + 9 * fbm(x / 26 + 3, z / 26 - 7));
  const massif = fbm(x / 150 + 2, z / 150 - 3);
  const crest = ridged(x / 85, z / 85);
  const tall = 0.6 + 0.8 * fbm(x / 120 - 4, z / 120 + 9);
  let h = Math.max(roll + rise * (6 + 30 * massif + 44 * Math.pow(crest, 1.5) * tall), horn(x, z));
  // Jagged crests up high: a fine ridged pattern cuts the summits into rocky teeth.
  h += ramp(18, 40, h) * 7 * (ridged(x / 22, z / 22) - 0.3);
  // Passes where the road, the river and the railway run out of the valley.
  const pass = Math.min(distTo(ROAD_LINE, x, z), distTo(RIVER_LINE, x, z), distTo(RAIL_LINE, x, z));
  h *= ramp(5, 22, pass);
  // The stream from the waterfall's pool cuts a narrower gorge down the foothills.
  h *= ramp(3.5, 14, Math.min(distTo(STREAM_LINE, x, z), Math.hypot((x - POOL.x) / 1.4, (z - POOL.z) / 1.4) - POOL.rx * 0.6));
  return h;
};

// Alpine colours: lush meadow and dark pine, blue-grey rock, white snow with glacier-blue shade.
const COL = { grass: new THREE.Color(0x7fd35e), forest: new THREE.Color(0x3f9a4f), rock: new THREE.Color(0x7f8799), rockShade: new THREE.Color(0x565e74), glacier: new THREE.Color(0xb9e1f4), snow: new THREE.Color(0xffffff), shade: new THREE.Color(0xc4dcf2), air: new THREE.Color(0xc9e2f5) } as const;

/** Painted forests on the foothills and lower slopes, in patches (two instanced meshes). */
const slopeForest = (keepOff: (x: number, z: number) => boolean): THREE.Group => {
  const g = new THREE.Group();
  const pines: THREE.Matrix4[] = [];
  const rounds: THREE.Matrix4[] = [];
  const tint: number[] = [];
  const tintR: number[] = [];
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let n = 0; n < 40000 && pines.length + rounds.length < 1900; n++) {
    const a = hash(n, 1) * Math.PI * 2;
    const r = 56 + Math.pow(hash(n, 2), 0.8) * 120;
    const x = CENTER.x + Math.cos(a) * r;
    const z = CENTER.z + Math.sin(a) * r;
    const h = mountainAt(x, z);
    if (h > 22 || fbm(x / 14 + 5, z / 14) < 0.5) continue;
    // Never on the road or in the river where they run out of the valley.
    if (keepOff(x, z)) continue;
    if (distTo(ROAD_LINE, x, z) < 4.5 || distTo(RIVER_LINE, x, z) < 5 || distTo(RAIL_LINE, x, z) < 4.5 || distTo(STREAM_LINE, x, z) < 4 || inLake(x, z, 2) || nearFalls(x, z, 2)) continue;
    const steep = Math.abs(mountainAt(x + 1, z) - h) + Math.abs(mountainAt(x, z + 1) - h);
    if (steep > 1.3) continue;
    const s = 1.4 + hash(n, 3) * 1.4;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, h - 0.3, z), q.setFromAxisAngle(up, hash(n, 4) * 6.3), new THREE.Vector3(s, s * (0.9 + hash(n, 5) * 0.4), s));
    const fade = ramp(70, 220, r) * 0.35;
    const isPine = h > 5 || hash(n, 6) < 0.55;
    (isPine ? pines : rounds).push(m);
    (isPine ? tint : tintR).push(fade);
  }
  const air = new THREE.Color(0xc4dcf0);
  const add = (geo: THREE.BufferGeometry, list: readonly THREE.Matrix4[], fades: readonly number[]): void => {
    const mat = leafMaterial();
    mat.fog = false;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const c = new THREE.Color();
    list.forEach((m, i) => {
      im.setMatrixAt(i, m);
      im.setColorAt(i, c.setRGB(1, 1, 1).lerp(air, fades[i] ?? 0));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor !== null) im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;
    g.add(im);
  };
  add(FAR_PINE, pines, tint);
  add(FAR_ROUND, rounds, tintR);
  return g;
};

/**
 * Smooth alpine slopes (owner 2026-12-10: "they are like made with squares and triangles, they should
 * be smooth"): one indexed mesh with shared, averaged normals and a colour per vertex from its height
 * and slope — meadow and forest low down, blue-grey rock on the steep faces, snow on the gentler
 * high ones, pale blue where a snowy face turns from the sun, glacier blue in the high flat basins.
 *
 * @remarks
 * - Indexed: ~29k vertices instead of the faceted mesh's ~173k for the same 58k triangles, so it
 *   is lighter on phones as well as smoother.
 */
export const buildMountains = (keepOff: (x: number, z: number) => boolean = () => false): THREE.Group => {
  const size = 540;
  const seg = 170;
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  g.translate(CENTER.x, 0, CENTER.z);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setY(i, mountainAt(pos.getX(i), pos.getZ(i)) - 0.2);
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const nrm = g.getAttribute('normal');
  const colors = new Float32Array(pos.count * 3);
  const snowW = new Float32Array(pos.count);
  const c = new THREE.Color();
  for (let t = 0; t < pos.count; t++) {
    const x = pos.getX(t);
    const h = pos.getY(t);
    const z = pos.getZ(t);
    const ny = nrm.getY(t);
    const away = Math.max(0, -(nrm.getX(t) * 0.75 + nrm.getZ(t) * 0.35));
    // Meadow and forest below the tree line.
    c.copy(COL.grass).lerp(COL.forest, ramp(2, 9, h) * (0.6 + 0.4 * ramp(0.4, 0.6, fbm(x / 9, z / 9))));
    const treeLine = 15 + (fbm(x / 11, z / 11) - 0.5) * 8;
    // Soft blends instead of crisp per-face steps: rock fades in over the tree line, snow over its line.
    const rockK = Math.max(ramp(treeLine - 2, treeLine + 2, h), ny < 0.6 && h > 8 ? ramp(0.6, 0.45, ny) : 0);
    if (rockK > 0) {
      const rock = COL.rock.clone().lerp(COL.rockShade, Math.min(1, away * 1.2 + (ny < 0.5 ? 0.25 : 0)));
      c.lerp(rock, rockK);
    }
    const line = 23 + (noise(x / 6, z / 6) - 0.5) * 9 - (ny - 0.6) * 18;
    const snow = ramp(line - 1.5, line + 1.5, h) * ramp(0.38, 0.5, ny);
    if (snow > 0) {
      const white = COL.snow.clone().lerp(COL.shade, Math.min(1, away * 1.4));
      if (h > 30 && ny > 0.85) white.lerp(COL.glacier, 0.45);
      c.lerp(white, snow);
    }
    const r = Math.hypot(x - CENTER.x, z - CENTER.z);
    c.lerp(COL.air, ramp(110, 260, r) * 0.3);
    colors.set([c.r, c.g, c.b], t * 3);
    snowW[t] = snow;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('snoww', new THREE.BufferAttribute(snowW, 1));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
  // Snow keeps most of its brightness in the shade (its blue tint is painted in).
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float snoww;\nvarying float vSnow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnow = snoww;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSnow;')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix( outgoingLight, diffuseColor.rgb, vSnow * 0.45 );\n#include <opaque_fragment>');
  };
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = false;
  m.castShadow = false;
  const root = new THREE.Group();
  root.userData['dynamic'] = true;
  root.add(m, slopeForest(keepOff));
  return root;
};
