import * as THREE from 'three';
import { mesh, outline } from '@presentation/world/materials';
import { SW } from '@presentation/world/swedish-parts';
import { skin, skinMetres } from '@presentation/world/textures';

/**
 * A hipped tile roof that sweeps round a rounded corner bay (owner 2026-12-11: "the 2 roofs should
 * connect to each other naturally" — the bay had its own little roof under the main eave): one
 * surface over the footprint of the building AND the bay, every point as high as it is far from
 * the eave (the way a roof of one pitch is framed), so the eave follows the bay's curve, the slopes
 * turn into a cone round it and meet the straight slopes in a valley and hips, as on a real
 * turret corner.
 *
 * @remarks
 * - Built as a wavefront: eave points walk inward (straight off the edges, along the bisector at
 *   the corners, radially round the bay) rising with the pitch, each stopping where another part
 *   of the eave becomes nearer (a hip, a valley, the ridge). ~3k triangles, merged into the
 *   town's tile draw.
 * - Tiles run along the contours: flat slopes are mapped on their own plane, the cone round the
 *   bay by angle and slant, both at real size.
 * - In roof-local coordinates: the origin is the middle of the eaves line; `bay` is the bay's
 *   centre and eave radius.
 */
interface Eave {
  readonly p: THREE.Vector2;
  readonly n: THREE.Vector2;
  readonly onBay: boolean;
}

const STEP = 0.4;
const LEVELS = 12;

/** The eave outline: the rectangle's edges outside the bay, the bay's arc outside the rectangle, in order round. */
const outlineOf = (hw: number, hd: number, c: THREE.Vector2, r: number): Eave[] => {
  const inRect = (p: THREE.Vector2): boolean => Math.abs(p.x) < hw - 1e-4 && Math.abs(p.y) < hd - 1e-4;
  const inBay = (p: THREE.Vector2): boolean => p.distanceTo(c) < r - 1e-4;
  const out: Eave[] = [];
  // Counter-clockwise seen from above (x right, y = z towards the front): front, east, back, west.
  const corners = [new THREE.Vector2(-hw, hd), new THREE.Vector2(hw, hd), new THREE.Vector2(hw, -hd), new THREE.Vector2(-hw, -hd)];
  for (let e = 0; e < 4; e++) {
    const a = corners[e] as THREE.Vector2;
    const b = corners[(e + 1) % 4] as THREE.Vector2;
    const dir = b.clone().sub(a).normalize();
    const n = new THREE.Vector2(dir.y, -dir.x);
    const len = a.distanceTo(b);
    const k = Math.ceil(len / STEP);
    for (let i = 0; i < k; i++) {
      const p = a.clone().addScaledVector(dir, (i / k) * len);
      if (inBay(p)) continue;
      // A corner walks in along the bisector (both edges' normals: it stays as far from each).
      const nn = i === 0 ? cornerIn(corners, e) : n.clone();
      out.push({ p, n: nn, onBay: false });
    }
  }
  // Splice the arc in where the rectangle's outline enters and leaves the bay.
  const arc: Eave[] = [];
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2;
    const p = new THREE.Vector2(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r);
    if (inRect(p)) continue;
    arc.push({ p, n: new THREE.Vector2(-Math.cos(a), -Math.sin(a)), onBay: true });
  }
  return splice(out, arc, c, r);
};

/** The inward walk of rectangle corner `e`: the sum of its two edges' inward normals. */
const cornerIn = (corners: THREE.Vector2[], e: number): THREE.Vector2 => {
  const a = corners[e] as THREE.Vector2;
  const next = (corners[(e + 1) % 4] as THREE.Vector2).clone().sub(a).normalize();
  const prev = a.clone().sub(corners[(e + 3) % 4] as THREE.Vector2).normalize();
  return new THREE.Vector2(next.y, -next.x).add(new THREE.Vector2(prev.y, -prev.x));
};

/** Orders the arc's points into the outline: they go where the outline jumps across the bay. */
const splice = (rect: Eave[], arc: Eave[], c: THREE.Vector2, r: number): Eave[] => {
  let gap = 0;
  let worst = 0;
  for (let i = 0; i < rect.length; i++) {
    const d = (rect[i] as Eave).p.distanceTo((rect[(i + 1) % rect.length] as Eave).p);
    if (d > worst) {
      worst = d;
      gap = i;
    }
  }
  const from = (rect[gap] as Eave).p;
  // The arc's samples run round the circle; open it at its gap (the part inside the building), then
  // run it from the end nearest the outline's jump.
  let cut = 0;
  let wide = 0;
  for (let i = 0; i < arc.length; i++) {
    const d = (arc[i] as Eave).p.distanceTo((arc[(i + 1) % arc.length] as Eave).p);
    if (d > wide) {
      wide = d;
      cut = i + 1;
    }
  }
  const open = [...arc.slice(cut), ...arc.slice(0, cut)];
  const head = open[0];
  const tail = open[open.length - 1];
  const run = head !== undefined && tail !== undefined && head.p.distanceTo(from) > tail.p.distanceTo(from) ? open.reverse() : open;
  const a = rect[gap] as Eave;
  const b = rect[(gap + 1) % rect.length] as Eave;
  const first = run[0];
  const last = run[run.length - 1];
  if (first === undefined || last === undefined) return rect;
  return [...rect.slice(0, gap + 1), ...fan(a, first, a, c, r), ...run, ...fan(last, b, b, c, r), ...rect.slice(gap + 1)];
};

/**
 * Where the bay's curve meets a wall the eave turns inward (a valley): the roof there rises round
 * that one point, so it walks in along a fan of directions between the two sides' normals (without
 * it a wedge of roof was missing).
 */
const fan = (from: Eave, to: Eave, wall: Eave, c: THREE.Vector2, r: number): Eave[] => {
  // Exactly where the circle crosses the wall's eave line (the line through `wall` along its edge).
  const along = new THREE.Vector2(-wall.n.y, wall.n.x);
  const f = wall.p.clone().sub(c);
  const bq = f.dot(along);
  const root = Math.sqrt(Math.max(0, bq * bq - (f.lengthSq() - r * r)));
  const mid = from.p.clone().add(to.p).multiplyScalar(0.5);
  const s1 = wall.p.clone().addScaledVector(along, -bq + root);
  const s2 = wall.p.clone().addScaledVector(along, -bq - root);
  const p = s1.distanceTo(mid) < s2.distanceTo(mid) ? s1 : s2;
  const a0 = Math.atan2(from.n.y, from.n.x);
  let da = Math.atan2(to.n.y, to.n.x) - a0;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  const out: Eave[] = [];
  for (let i = 1; i < 8; i++) {
    const a = a0 + (i / 8) * da;
    out.push({ p: p.clone(), n: new THREE.Vector2(Math.cos(a), Math.sin(a)), onBay: false });
  }
  return out;
};

/** Distance from `p` to the eave outline (a closed polyline). */
const toEave = (p: THREE.Vector2, ring: readonly Eave[]): number => {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = (ring[i] as Eave).p;
    const b = (ring[(i + 1) % ring.length] as Eave).p;
    const ab = b.clone().sub(a);
    const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / Math.max(ab.lengthSq(), 1e-9)));
    best = Math.min(best, p.distanceTo(a.clone().addScaledVector(ab, t)));
  }
  return best;
};

/** How far eave point `e` walks before another stretch of eave is nearer (binary search). */
const stopOf = (e: Eave, ring: readonly Eave[], max: number): number => {
  const speed = e.n.length();
  const dir = e.n.clone().normalize();
  const ok = (t: number): boolean => toEave(e.p.clone().addScaledVector(dir, t * speed), ring) > t - 0.02;
  let lo = 0;
  let hi = max;
  if (ok(hi)) return hi;
  for (let k = 0; k < 18; k++) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
};

export const roundedHipRoof = (w: number, d: number, rise: number, overhang: number, bay: { x: number; z: number; r: number }, tile: number, tileDark: number): THREE.Group => {
  const g = new THREE.Group();
  const hw = w / 2 + overhang;
  const hd = d / 2 + overhang;
  const pitch = rise / hd;
  const ring = outlineOf(hw, hd, new THREE.Vector2(bay.x, bay.z), bay.r);
  const centre = new THREE.Vector2(bay.x, bay.z);
  const stops = ring.map((e) => stopOf(e, ring, hd));
  const at = (i: number, k: number): THREE.Vector3 => {
    const e = ring[i] as Eave;
    const t = Math.min((k / LEVELS) * hd, stops[i] as number);
    const q = e.p.clone().addScaledVector(e.n.clone().normalize(), t * e.n.length());
    return new THREE.Vector3(q.x, t * pitch, q.y);
  };
  const pos: number[] = [];
  const uv: number[] = [];
  const m = skinMetres('tiles');
  const up = new THREE.Vector3(0, 1, 0);
  const push = (tri: THREE.Vector3[], cone: boolean): void => {
    const n = new THREE.Vector3().crossVectors((tri[1] as THREE.Vector3).clone().sub(tri[0] as THREE.Vector3), (tri[2] as THREE.Vector3).clone().sub(tri[0] as THREE.Vector3));
    if (n.lengthSq() < 1e-10) return;
    n.normalize();
    if (n.y < 0) tri.reverse();
    const t = new THREE.Vector3().crossVectors(up, n.y < 0 ? n.negate() : n);
    if (t.lengthSq() < 1e-6) t.set(1, 0, 0);
    t.normalize();
    const b = new THREE.Vector3().crossVectors(n, t).normalize();
    for (const p of tri) {
      pos.push(p.x, p.y, p.z);
      if (cone) {
        const rr = Math.hypot(p.x - centre.x, p.z - centre.y);
        uv.push((Math.atan2(p.z - centre.y, p.x - centre.x) * bay.r) / m, ((bay.r - rr) * Math.hypot(1, pitch)) / m);
      } else uv.push(p.dot(t) / m, p.dot(b) / m);
    }
  };
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    const cone = (ring[i] as Eave).onBay && (ring[j] as Eave).onBay;
    for (let k = 0; k < LEVELS; k++) {
      const a = at(i, k);
      const b = at(j, k);
      const c = at(j, k + 1);
      const dd = at(i, k + 1);
      push([a, b, c], cone);
      push([a, c, dd], cone);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i));
  geo.computeVertexNormals();
  const tiles = skin('tiles');
  const shell = tiles === null ? mesh(geo, tile, { outline: 0.03 }) : outline(new THREE.Mesh(geo, tiles), 0.03);
  shell.castShadow = true;
  shell.receiveShadow = true;
  g.add(shell);
  // The ridge, and rolled caps up the three plain hips.
  const r = hw - hd;
  const ridge = mesh(new THREE.CylinderGeometry(0.13, 0.13, r * 2 + 0.3, 12), tileDark, { outline: 0.012 });
  ridge.rotation.z = Math.PI / 2;
  ridge.position.y = rise + 0.03;
  g.add(ridge);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const) {
    const a = new THREE.Vector3(sx * hw, 0.05, sz * hd);
    if (new THREE.Vector2(a.x, a.z).distanceTo(centre) < bay.r + 0.5) continue;
    const b = new THREE.Vector3(sx * r, rise + 0.05, 0);
    const hip = mesh(new THREE.CylinderGeometry(0.085, 0.085, a.distanceTo(b), 10), tileDark, { outline: 0.01 });
    hip.position.copy(a).add(b).multiplyScalar(0.5);
    hip.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    g.add(hip);
  }
  // The outline once, without the valley fans' repeated points (a curve through them overshoots).
  const edge = ring.filter((e, i) => i === 0 || e.p.distanceTo((ring[i - 1] as Eave).p) > 0.01);
  // Under the eave: a soffit of the same outline; along it a white fascia band and a rounded gutter.
  const shape = new THREE.Shape(edge.map((e) => new THREE.Vector2(e.p.x, e.p.y)));
  const soffit = mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), SW.trim, { outline: false });
  soffit.position.y = -0.03;
  g.add(soffit);
  const fp: number[] = [];
  for (let i = 0; i <= edge.length; i++) {
    const e = edge[i % edge.length] as Eave;
    fp.push(e.p.x, 0.06, e.p.y, e.p.x, -0.1, e.p.y);
  }
  const band = new THREE.BufferGeometry();
  band.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  // Both windings: the band is seen from outside and, under the eave, from inside.
  band.setIndex(Array.from({ length: edge.length }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2, 2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3]).flat());
  band.computeVertexNormals();
  g.add(mesh(band, SW.trim, { outline: false }));
  const curve = new THREE.CatmullRomCurve3(edge.map((e) => new THREE.Vector3(e.p.x - e.n.x * 0.08 / e.n.length(), -0.03, e.p.y - e.n.y * 0.08 / e.n.length())), true, 'centripetal');
  g.add(mesh(new THREE.TubeGeometry(curve, edge.length * 2, 0.06, 6, true), 0xd9d5cc, { outline: false }));
  return g;
};
