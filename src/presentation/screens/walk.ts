import * as THREE from 'three';
import { Sfx } from '@root/composition';
import { titleChef } from '@presentation/app/chefs';
import { hud } from '@presentation/app/stage';
import { S } from '@presentation/app/state';
import { NAV } from '@presentation/world/valley';
import { BENCHES } from '@presentation/world/town-layout';

/**
 * Walking in town (2026-11-27, "walk anywhere"; "sit on benches"): the chef walks round every
 * obstacle on the valley's walking grid to a tapped spot, a place or a bench, and sits down on a
 * bench until the next walk stands it up.
 */
/**
 * Walks the chef from wherever it stands to `to` round every obstacle (the town's walking grid),
 * then calls `then`. A new walk replaces the old one; no way there means no walk.
 */
export const walk = (to: THREE.Vector3, then: () => void): void => {
  standUp();
  const from = titleChef.root.position;
  const path = NAV.path({ x: from.x, z: from.z }, { x: to.x, z: to.z });
  if (path === null) return;
  titleChef.walkPath(path.map((p) => new THREE.Vector3(p.x, 0, p.z)), then);
};

/** The bench the chef sits on (index in BENCHES), or null when standing. */
let seated: number | null = null;

/** Whether the chef sits on a bench now (no idle hops, the next walk stands it up). */
export const isSitting = (): boolean => seated !== null;

/** Stands the chef up from its bench, onto the spot in front of it. */
export const standUp = (): void => {
  const b = seated === null ? undefined : BENCHES[seated];
  seated = null;
  if (b === undefined) return;
  titleChef.root.position.set(b.spot.x, 0, b.spot.z);
};

/** Walks to bench `i` and sits down on it, facing out (owner 2026-11-27: "the user should be able to sit on benches"). */
export const sitOnBench = (i: number): void => {
  const b = BENCHES[i];
  if (!S.world || b === undefined) return;
  Sfx.unlock();
  hud.point(null);
  walk(b.spot, () => {
    seated = i;
    // On the seat (its top is 0.42 high), a little forward of the bench's middle.
    titleChef.root.position.set(b.x + Math.sin(b.rot) * 0.08, 0.3, b.z + Math.cos(b.rot) * 0.08);
    titleChef.root.rotation.y = b.rot;
  });
};

/** A tap on the ground: the chef walks there (the nearest free spot when it is a wall or a bed). */
export const walkToGround = (p: THREE.Vector3): void => {
  if (!S.world) return;
  Sfx.unlock();
  hud.point(null);
  walk(p, () => undefined);
};

