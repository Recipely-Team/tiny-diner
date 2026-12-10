import * as THREE from 'three';
import { RIVER_LINE } from '@presentation/world/landscape';
import { ribbon } from '@presentation/world/ribbon';
import { SQUARE, STREAM_LINE } from '@presentation/world/town-layout';
import { insideLake } from '@presentation/world/lake-shape';
import { streamLift } from '@presentation/world/stream-level';

/**
 * Moving water (2026-11-27, owner: "the river should have animation", "the pool should have
 * animation"): soft light streaks drift down the river; on the
 * square's fountain ripples spread over the basin, the spout bobs and the water spilling from the
 * bowl runs down.
 *
 * @remarks
 * - **One streak texture** (drawn on a canvas, no file) scrolled per frame; ripples are rings that
 *   grow and fade. Kept out of the static merge (they move).
 * - `update(t)` is skipped while the player asks for reduced motion (the water then lies still).
 */
const streaks = (): THREE.Texture => {
  const cv = typeof document === 'undefined' ? null : document.createElement('canvas');
  const tex = cv === null ? new THREE.Texture() : new THREE.CanvasTexture(cv);
  if (cv !== null) {
    cv.width = 128;
    cv.height = 256;
    const c = cv.getContext('2d');
    if (c !== null) {
      c.clearRect(0, 0, 128, 256);
      c.strokeStyle = 'rgba(255,255,255,0.85)';
      c.lineCap = 'round';
      for (let i = 0; i < 14; i++) {
        const x = (i * 37) % 120 + 4;
        const y = (i * 71) % 240;
        c.lineWidth = 3 + (i % 3);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + ((i % 2) * 2 - 1) * 3, y + 22 + (i % 4) * 8);
        c.stroke();
      }
    }
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
};

const glaze = (tex: THREE.Texture, opacity: number): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false });

export class Water {
  readonly root = new THREE.Group();
  private readonly flow: THREE.Texture[] = [];
  private readonly ripples: THREE.Mesh[] = [];
  private readonly spout: THREE.Mesh;

  constructor() {
    this.root.userData['dynamic'] = true;
    const river = streaks();
    river.repeat.set(2, 1);
    const spill = river.clone();
    spill.repeat.set(4, 0.6);
    this.flow.push(river, spill);
    this.root.add(ribbon(RIVER_LINE, 2.4, -0.1, glaze(river, 0.5), 500, (x, z) => insideLake(x, z, 0)));
    // The waterfall's stream runs the same streaks down to the lake (its pool lies at the first point).
    this.root.add(ribbon(STREAM_LINE, 1.8, (x, z) => -0.1 + streamLift(x, z), glaze(river, 0.5), 260, (x, z) => insideLake(x, z, 0)));
    // The fountain: ripples in the basin, a bobbing spout, the bowl's spill running down.
    const f = SQUARE.fountain;
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 0.94, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(f.x, 0.345, f.z);
      ring.userData['phase'] = i / 3;
      this.ripples.push(ring);
      this.root.add(ring);
    }
    const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.71, 0.84, 32, 1, true), glaze(spill, 0.6));
    curtain.position.set(f.x, 0.92, f.z);
    this.root.add(curtain);
    this.spout = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), new THREE.MeshBasicMaterial({ color: 0xe6f6ff }));
    this.spout.position.set(f.x, 1.48, f.z);
    this.root.add(this.spout);
  }

  /** Moves the water to time `t` (seconds). */
  update(t: number): void {
    const [river, spill] = this.flow;
    if (river !== undefined) river.offset.y = -t * 0.35;
    if (spill !== undefined) spill.offset.y = t * 0.9;
    for (const r of this.ripples) {
      const p = (t * 0.45 + (r.userData['phase'] as number)) % 1;
      r.scale.setScalar(0.35 + p * 0.65);
      (r.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - p);
    }
    this.spout.scale.set(1, 1.4 + Math.sin(t * 6) * 0.35, 1);
  }
}
