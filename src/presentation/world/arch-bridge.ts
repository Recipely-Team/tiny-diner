import * as THREE from 'three';
import { skinBox } from '@presentation/world/swedish-parts';

/**
 * A wooden footbridge arching over the river (owner 2026-12-10: "these bridges can be better"):
 * stone footings on both banks, an arched deck of oak planks laid across, two curved stringers under
 * its edges, slender square posts with a flat handrail and a mid rail, and stout end posts with a
 * pyramid cap (the black-capped lamps read as hats).
 *
 * @remarks
 * - Built from painted boxes (oak, stone) that the landscape's static merge bakes into one draw per
 *   texture, so a bridge costs no extra draws.
 */
const OAK = { deck: 0xd6b48c, deckAlt: 0xc29f78, rail: 0xb88c62, post: 0xa47a52 } as const;
const STONE = 0xc9c2b6;

const part = (w: number, h: number, d: number, tint: number, name: 'oak' | 'stone' = 'oak'): THREE.Mesh => skinBox(w, h, d, name, tint, tint, 0.012).part;

export const archBridge = (x: number, z: number, angle: number, len = 4.6, rise = 0.55): THREE.Group => {
  const g = new THREE.Group();
  const width = 1.9;
  const yAt = (u: number): number => Math.sin(Math.PI * u) * rise;
  const zAt = (u: number): number => -len / 2 + u * len;
  // Stone footings where the bridge lands on each bank.
  for (const u of [0, 1]) {
    const foot = part(width + 0.6, 0.5, 0.9, STONE, 'stone');
    foot.position.set(0, -0.12, zAt(u) + (u === 0 ? -0.15 : 0.15));
    g.add(foot);
  }
  // The deck: planks across, alternating shades, following the arch.
  const n = Math.round(len / 0.32);
  for (let i = 0; i < n; i++) {
    const u0 = i / n;
    const u1 = (i + 1) / n;
    const plank = part(width, 0.09, len / n - 0.025, i % 3 === 1 ? OAK.deckAlt : OAK.deck);
    plank.position.set(0, (yAt(u0) + yAt(u1)) / 2 + 0.1, (zAt(u0) + zAt(u1)) / 2);
    plank.rotation.x = -Math.atan2(yAt(u1) - yAt(u0), len / n);
    g.add(plank);
  }
  const segs = 6;
  for (const sx of [-1, 1]) {
    for (let i = 0; i < segs; i++) {
      const u = i / segs;
      const u1 = (i + 1) / segs;
      const seg = Math.hypot(len / segs, yAt(u1) - yAt(u));
      const tilt = -Math.atan2(yAt(u1) - yAt(u), len / segs);
      const zMid = (zAt(u) + zAt(u1)) / 2;
      const yMid = (yAt(u) + yAt(u1)) / 2;
      const stringer = part(0.14, 0.2, seg + 0.02, OAK.post);
      stringer.position.set(sx * (width / 2 + 0.02), yMid - 0.02, zMid);
      stringer.rotation.x = tilt;
      const hand = part(0.16, 0.05, seg + 0.02, OAK.rail);
      hand.position.set(sx * (width / 2 - 0.04), yMid + 0.86, zMid);
      hand.rotation.x = tilt;
      const mid = part(0.05, 0.06, seg + 0.02, OAK.rail);
      mid.position.set(sx * (width / 2 - 0.04), yMid + 0.48, zMid);
      mid.rotation.x = tilt;
      g.add(stringer, hand, mid);
      if (i > 0) {
        const post = part(0.08, 0.78, 0.08, OAK.post);
        post.position.set(sx * (width / 2 - 0.04), yAt(u) + 0.5, zAt(u));
        g.add(post);
      }
    }
    for (const u of [0, 1]) {
      const end = part(0.2, 1.05, 0.2, OAK.post);
      end.position.set(sx * (width / 2), yAt(u) + 0.5, zAt(u));
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.16, 4).rotateY(Math.PI / 4), (end.material as THREE.Material));
      cap.position.set(sx * (width / 2), yAt(u) + 1.1, zAt(u));
      g.add(end, cap);
    }
  }
  g.position.set(x, -0.05, z);
  g.rotation.y = angle;
  return g;
};
