/**
 * Walking anywhere in the town (2026-11-27, owner: "chef can walk anywhere like a real game, not
 * just special places"): a walkability grid over the ground with A* paths around the obstacles.
 *
 * @remarks
 * - **Shapes:** buildings, fences, beds, the fountain and trees are rectangles and circles on the
 *   ground plane (x, z); each is padded by the chef's radius, so a free cell has room for the chef.
 * - **Paths** run cell to cell (eight directions, no corner cutting), then are pulled tight: a
 *   waypoint is dropped while the straight line past it stays free, so the chef walks in long
 *   natural lines instead of a staircase.
 * - Pure numbers, no three.js: the presentation builds it from `town-layout.ts`.
 */
export interface Pt {
  readonly x: number;
  readonly z: number;
}

export type Shape =
  | { readonly kind: 'rect'; readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }
  | { readonly kind: 'circle'; readonly x: number; readonly z: number; readonly r: number };

export const rect = (x0: number, x1: number, z0: number, z1: number): Shape => ({ kind: 'rect', x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) });
export const circle = (x: number, z: number, r: number): Shape => ({ kind: 'circle', x, z, r });

const hits = (s: Shape, x: number, z: number, pad: number): boolean =>
  s.kind === 'rect' ? x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad : Math.hypot(x - s.x, z - s.z) < s.r + pad;

/** A binary min-heap of cells by score (A*'s open list). */
class Heap {
  private readonly items: { i: number; f: number }[] = [];

  push(i: number, f: number): void {
    const a = this.items;
    a.push({ i, f });
    let k = a.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      const pk = a[p] as { i: number; f: number };
      const kk = a[k] as { i: number; f: number };
      if (pk.f <= kk.f) break;
      a[p] = kk;
      a[k] = pk;
      k = p;
    }
  }

  pop(): { i: number; f: number } | null {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (top === undefined || last === undefined) return null;
    if (a.length === 0) return top;
    a[0] = last;
    let k = 0;
    for (;;) {
      const l = 2 * k + 1;
      const r = l + 1;
      let m = k;
      if ((a[l]?.f ?? Infinity) < (a[m]?.f ?? Infinity)) m = l;
      if ((a[r]?.f ?? Infinity) < (a[m]?.f ?? Infinity)) m = r;
      if (m === k) break;
      const t = a[m] as { i: number; f: number };
      a[m] = a[k] as { i: number; f: number };
      a[k] = t;
      k = m;
    }
    return top;
  }
}

export class NavGrid {
  private readonly cols: number;
  private readonly rows: number;
  private readonly free: Uint8Array;

  constructor(
    private readonly area: { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number },
    private readonly cell: number,
    shapes: readonly Shape[],
    pad: number,
    /** The land itself: false where no one can stand (water, beyond the valley's edge). */
    land: (x: number, z: number) => boolean = () => true,
  ) {
    this.cols = Math.ceil((area.x1 - area.x0) / cell);
    this.rows = Math.ceil((area.z1 - area.z0) / cell);
    this.free = new Uint8Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = area.x0 + (c + 0.5) * cell;
        const z = area.z0 + (r + 0.5) * cell;
        this.free[r * this.cols + c] = !land(x, z) || shapes.some((s) => hits(s, x, z, pad)) ? 0 : 1;
      }
    }
  }

  private colOf(x: number): number {
    return Math.floor((x - this.area.x0) / this.cell);
  }

  private rowOf(z: number): number {
    return Math.floor((z - this.area.z0) / this.cell);
  }

  private open(c: number, r: number): boolean {
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows && this.free[r * this.cols + c] === 1;
  }

  private centre(c: number, r: number): Pt {
    return { x: this.area.x0 + (c + 0.5) * this.cell, z: this.area.z0 + (r + 0.5) * this.cell };
  }

  /** Whether the chef may stand at (x, z). */
  isFree(x: number, z: number): boolean {
    return this.open(this.colOf(x), this.rowOf(z));
  }

  /** The free point nearest to `p` (itself when free), searching outwards ring by ring. */
  nearestFree(p: Pt): Pt | null {
    if (this.isFree(p.x, p.z)) return p;
    const c0 = this.colOf(p.x);
    const r0 = this.rowOf(p.z);
    for (let ring = 1; ring < Math.max(this.cols, this.rows); ring++) {
      let best: Pt | null = null;
      let bestD = Infinity;
      for (let dc = -ring; dc <= ring; dc++) {
        for (let dr = -ring; dr <= ring; dr++) {
          if (Math.max(Math.abs(dc), Math.abs(dr)) !== ring || !this.open(c0 + dc, r0 + dr)) continue;
          const q = this.centre(c0 + dc, r0 + dr);
          const d = Math.hypot(q.x - p.x, q.z - p.z);
          if (d < bestD) {
            bestD = d;
            best = q;
          }
        }
      }
      if (best !== null) return best;
    }
    return null;
  }

  /** Whether the straight walk from a to b stays on free ground. */
  clear(a: Pt, b: Pt): boolean {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (this.cell * 0.5));
    for (let i = 0; i <= n; i++) {
      const t = n === 0 ? 0 : i / n;
      if (!this.isFree(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
    }
    return true;
  }

  /**
   * Waypoints from `from` to `to` (both moved to the nearest free ground), the start left out;
   * null when no way exists.
   */
  path(from: Pt, to: Pt): Pt[] | null {
    const a = this.nearestFree(from);
    const b = this.nearestFree(to);
    if (a === null || b === null) return null;
    if (this.clear(a, b)) return [b];
    const start = this.rowOf(a.z) * this.cols + this.colOf(a.x);
    const goal = this.rowOf(b.z) * this.cols + this.colOf(b.x);
    const g = new Float64Array(this.cols * this.rows).fill(Infinity);
    const prev = new Int32Array(this.cols * this.rows).fill(-1);
    const done = new Uint8Array(this.cols * this.rows);
    const open = new Heap();
    open.push(start, 0);
    g[start] = 0;
    const h = (i: number): number => Math.hypot((i % this.cols) - (goal % this.cols), Math.floor(i / this.cols) - Math.floor(goal / this.cols));
    for (let cur = open.pop(); cur !== null; cur = open.pop()) {
      if (done[cur.i] === 1) continue;
      done[cur.i] = 1;
      if (cur.i === goal) break;
      const c = cur.i % this.cols;
      const r = Math.floor(cur.i / this.cols);
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          if ((dc === 0 && dr === 0) || !this.open(c + dc, r + dr)) continue;
          if (dc !== 0 && dr !== 0 && (!this.open(c + dc, r) || !this.open(c, r + dr))) continue;
          const ni = (r + dr) * this.cols + c + dc;
          const ng = (g[cur.i] ?? Infinity) + (dc !== 0 && dr !== 0 ? Math.SQRT2 : 1);
          if (ng < (g[ni] ?? Infinity)) {
            g[ni] = ng;
            prev[ni] = cur.i;
            open.push(ni, ng + h(ni));
          }
        }
      }
    }
    if (done[goal] !== 1) return null;
    const cells: Pt[] = [];
    for (let i = goal; i !== start && i >= 0; i = prev[i] ?? -1) cells.unshift(this.centre(i % this.cols, Math.floor(i / this.cols)));
    cells[cells.length - 1] = b;
    // Pull the path tight: keep a waypoint only where the straight line past it is blocked.
    const out: Pt[] = [];
    let anchor: Pt = a;
    for (let i = 0; i < cells.length; i++) {
      const next = cells[i + 1];
      const cur = cells[i] as Pt;
      if (next === undefined || !this.clear(anchor, next)) {
        out.push(cur);
        anchor = cur;
      }
    }
    return out;
  }
}
