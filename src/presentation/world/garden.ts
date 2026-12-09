import * as THREE from 'three';
import { stageOf, type Plot } from '@domain/garden';
import { mesh } from '@presentation/world/materials';
import { FARM, bedAt, bedSpot } from '@presentation/world/town-layout';
import { CLUMPS, clump } from '@presentation/world/crops';

/**
 * The farm's garden in the diorama (docs/garden-spec.md, Claude Design "Board · Tiny Diner Garden"):
 * raised wooden beds in a grid on the farm across the street (`town-layout.ts`), each growing one crop.
 *
 * - **Primitives only** (box, cylinder, sphere, cone), toon shading, ink outlines — like the room.
 * - A plot's look follows the server's `plantedAt`/`readyAt`: seeded < 25 % < sprouting < 100 % = ready;
 *   a bed shows as many clumps as the harvest yields. Ready plants squash-bounce.
 * - `hits` are invisible boxes over each bed for tapping (userData.plot = index).
 */
const C = { wood: 0xc98854, soil: 0x8a5636 } as const;
const BED_W = 1.9;
const BED_D = 1.2;
const BED_H = 0.5;
const SOIL_TOP = 0.42;
/** Beds per row, the gap between rows, and the most beds a farm can have (the server's MAX_PLOTS). */
const ROW = FARM.cols;
const MAX_BEDS = 9;


interface Bed {
  readonly plants: THREE.Group;
  readonly hit: THREE.Mesh;
  readonly top: THREE.Vector3;
  key: string;
}

export class GardenView {
  readonly root = new THREE.Group();
  readonly hits: THREE.Mesh[] = [];
  private readonly beds: Bed[] = [];

  /** Beds bought after the first row, rebuilt (and merged) whenever the count grows. */
  private extra: THREE.Group | null = null;

  /** `count` beds in the farm's grid (rows of three); more come from `setCount`. */
  constructor(count: number) {
    for (let i = 0; i < count; i++) this.buildBed(this.root, i);
  }

  /** How many beds the garden shows. */
  get count(): number {
    return this.beds.length;
  }

  /** Grows the garden to `n` beds (beds are never removed); returns true when it changed. */
  setCount(n: number, merge: (g: THREE.Group) => void): boolean {
    const target = Math.min(MAX_BEDS, n);
    if (target <= this.beds.length) return false;
    const first = Math.min(ROW, this.beds.length);
    if (this.extra !== null) {
      this.root.remove(this.extra);
      this.extra.traverse((o) => {
        if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
      });
      this.beds.length = first;
      this.hits.length = first;
    }
    const g = new THREE.Group();
    for (let i = first; i < target; i++) this.buildBed(g, i);
    merge(g);
    this.root.add(g);
    this.extra = g;
    return true;
  }

  /** Where the chef stands to tend bed `i`, built or not (the aisle behind it). */
  spotOf(i: number): THREE.Vector3 {
    return bedSpot(i);
  }

  /** Where bed `i`'s bubble goes, built or not (the next bed's "for sale" bubble uses it). */
  slotTop(i: number): THREE.Vector3 {
    const b = bedAt(i);
    return new THREE.Vector3(b.x, 0.95, b.z + 0.2);
  }

  /** One bed in the farm's grid. */
  private buildBed(parent: THREE.Group, i: number): void {
    const { x, z } = bedAt(i);
    const bed = new THREE.Group();
    bed.position.set(x, 0, z);
    const plank = (w: number, d: number, px: number, pz: number): void => {
      const p = mesh(new THREE.BoxGeometry(w, BED_H, d), C.wood, { outline: 0.02 });
      p.position.set(px, BED_H / 2, pz);
      bed.add(p);
    };
    plank(BED_W, 0.13, 0, -BED_D / 2 + 0.065);
    plank(BED_W, 0.13, 0, BED_D / 2 - 0.065);
    plank(0.13, BED_D - 0.26, -BED_W / 2 + 0.065, 0);
    plank(0.13, BED_D - 0.26, BED_W / 2 - 0.065, 0);
    for (const sx of [-1, 1]) {
      const post = mesh(new THREE.BoxGeometry(0.16, 0.6, 0.16), C.wood, { outline: 0.02 });
      post.position.set(sx * (BED_W / 2 - 0.02), 0.3, BED_D / 2 - 0.02);
      bed.add(post);
    }
    const soil = mesh(new THREE.BoxGeometry(BED_W - 0.26, 0.1, BED_D - 0.26), C.soil, { outline: false });
    soil.position.y = SOIL_TOP - 0.05;
    bed.add(soil);
    const plants = new THREE.Group();
    plants.position.y = SOIL_TOP;
    plants.userData['dynamic'] = true;
    bed.add(plants);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(BED_W, 1.2, BED_D), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.6;
    hit.userData['plot'] = i;
    bed.add(hit);
    this.hits.push(hit);
    parent.add(bed);
    this.beds.push({ plants, hit, top: new THREE.Vector3(x, 0.95, z + 0.2), key: '' });
  }

  /** Where a plot's bubble goes (world space). */
  topOf(i: number): THREE.Vector3 | undefined {
    return this.beds[i]?.top;
  }

  /** Redraws plots whose crop or stage changed and bounces ripe ones. */
  update(plots: readonly (Plot | null)[], now: number, t: number, reduceMotion: boolean): void {
    for (const [i, b] of this.beds.entries()) {
      const p = plots[i] ?? null;
      const stage = p === null ? null : stageOf(p, now);
      const key = p === null || stage === null ? 'empty' : `${p.crop}:${stage}`;
      if (key !== b.key) {
        b.key = key;
        // Free the old plants' geometry (shared materials stay): a garden runs for hours.
        b.plants.traverse((o) => {
          if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
        });
        b.plants.clear();
        if (p !== null && stage !== null) {
          const n = CLUMPS[p.crop];
          for (let k = 0; k < n; k++) {
            const c = clump(p.crop, stage);
            c.position.x = (k - (n - 1) / 2) * ((BED_W - 0.5) / Math.max(1, n - 1));
            b.plants.add(c);
          }
        }
        b.plants.scale.setScalar(0.8);
      }
      // Stage change pops in (0.8 → 1); ripe plants squash-bounce every 1.6 s.
      const s = b.plants.scale.x < 1 ? Math.min(1, b.plants.scale.x + 0.05) : 1;
      if (stage === 'ready' && !reduceMotion) {
        const ph = (t % 1.6) / 1.6;
        const sq = ph < 0.25 ? Math.sin((ph / 0.25) * Math.PI) * 0.08 : 0;
        b.plants.scale.set(s * (1 + sq * 0.5), s * (1 - sq), s * (1 + sq * 0.5));
      } else b.plants.scale.setScalar(s);
    }
  }
}
