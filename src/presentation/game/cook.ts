import * as THREE from 'three';
import type { Hand } from '@domain/diner-snap';
import { Chef } from '@presentation/world/chef';

/**
 * One cook in the kitchen: a chef, what they carry, and their to-do list. Cook 0 is the local
 * player; co-op adds more (each driven by its own player's taps).
 */
export class Cook {
  readonly chef = new Chef();
  hand: Hand = null;
  queue: { key: string; station?: string; seat?: number }[] = [];
  doing: string | null = null;
}

/**
 * Where a cook stands at `approach` (facing `faces`): the spot, or — when another cook is there
 * or heading there — a step to the side, so co-op chefs never stand inside each other.
 */
export const standAt = (cooks: readonly Cook[], c: Cook, approach: THREE.Vector3, faces: THREE.Vector3): THREE.Vector3 => {
  if (cooks.length === 1) return approach;
  const len = Math.hypot(faces.x - approach.x, faces.z - approach.z) || 1;
  const side = new THREE.Vector3(-(faces.z - approach.z) / len, 0, (faces.x - approach.x) / len);
  const taken = (p: THREE.Vector3): boolean => cooks.some((o) => o !== c && (o.chef.goal ?? o.chef.root.position).distanceTo(p) < 0.45);
  for (const step of [0, 0.6, -0.6, 1.2, -1.2]) {
    const p = approach.clone().addScaledVector(side, step);
    if (!taken(p)) return p;
  }
  return approach;
};
