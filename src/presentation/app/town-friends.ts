import * as THREE from 'three';
import type { TownPos } from '@domain/coop';
import { Chef } from '@presentation/world/chef';
import { readLook } from '@presentation/world/chef-look';
import { cam, hud, onScreen, scene } from '@presentation/app/stage';
import { S, esc, nameOfSeat } from '@presentation/app/state';
import { titleChef } from '@presentation/app/chefs';
import { isSitting } from '@presentation/screens/walk';
import { groundAt } from '@presentation/world/valley';

/**
 * Friends in the town (owner 2026-11-27: "play together can work for the full map — other users
 * walk around the town to explore; the owner starts the day and sells or upgrades"): in a room,
 * every player's chef walks the same town; each phone shows the others' chefs where their players
 * walk them, with a name tag in the player's colour.
 *
 * @remarks
 * - **Few messages:** a phone sends its chef's place only while it moves (at most four a second,
 *   and only after a step of 15 cm or a turn), plus once when someone joins; the room relays it.
 * - **Smooth:** a friend's chef walks to each place it hears (a jump only when far behind).
 * - Shown in the town only; a day has its own cooks.
 */
const PLAYER_COLORS = [0xff7a45, 0x3d9bff, 0x3fbf62, 0xb26bff] as const;
const SEND_EVERY_MS = 250;

interface Friend {
  readonly chef: Chef;
  target: TownPos | null;
}

const friends = new Map<number, Friend>();
let last: TownPos | null = null;
let lastAt = 0;

/** Matches the friends to the room's roster: new players get a chef, players who left lose theirs. */
export const syncFriends = (): void => {
  const coop = S.coop;
  const others = coop === null ? [] : S.roster.filter((p) => p.seat !== coop.seat);
  for (const [seat, f] of friends) {
    if (others.some((p) => p.seat === seat)) continue;
    scene.remove(f.chef.root);
    hud.removeBubble(`fr${seat}`);
    friends.delete(seat);
  }
  for (const p of others) {
    let f = friends.get(p.seat);
    if (f === undefined) {
      const chef = new Chef();
      chef.speed = titleChef.speed;
      chef.root.visible = false;
      scene.add(chef.root);
      f = { chef, target: null };
      friends.set(p.seat, f);
    }
    f.chef.wear(readLook(p.look));
    f.chef.setPlayerColor(PLAYER_COLORS[p.seat % PLAYER_COLORS.length] ?? null);
  }
  // Someone new needs to see where this chef stands: the next frame sends it.
  last = null;
};

/** A friend's chef place arrived from the room. */
export const friendPos = (seat: number, p: TownPos): void => {
  const f = friends.get(seat);
  if (f === undefined) return;
  const first = f.target === null;
  f.target = p;
  const to = new THREE.Vector3(p.x, 0, p.z);
  const at = f.chef.root.position;
  if (first || Math.hypot(at.x - to.x, at.z - to.z) > 4) {
    at.set(p.x, p.sit === true ? 0.3 : 0, p.z);
    f.chef.root.rotation.y = p.r;
    f.chef.stop();
    return;
  }
  at.y = 0;
  f.chef.walkTo(to, () => {
    f.chef.root.rotation.y = p.r;
    if (p.sit === true) f.chef.root.position.y = 0.3;
  });
};

/** Per frame: friends walk, their name tags follow; this chef's place goes out when it changed. */
export const updateFriends = (dt: number, t: number): void => {
  const inTown = S.coop !== null && S.world && S.diner === null && cam.mode === 'yard';
  for (const [seat, f] of friends) {
    f.chef.root.visible = inTown && f.target !== null;
    if (!f.chef.root.visible) {
      hud.removeBubble(`fr${seat}`);
      continue;
    }
    f.chef.update(dt, t);
    if (f.target?.sit !== true || f.chef.isWalking) f.chef.root.position.y = groundAt(f.chef.root.position.x, f.chef.root.position.z);
    const sp = onScreen(f.chef.root.position.clone().setY(2.5));
    if (sp === null) hud.removeBubble(`fr${seat}`);
    else hud.bubble(`fr${seat}`, sp.x, sp.y, esc(nameOfSeat(seat)), `pname p${seat % 4}`);
  }
  if (!inTown || S.coop === null) return;
  const now = performance.now();
  if (now - lastAt < SEND_EVERY_MS) return;
  const p = titleChef.root.position;
  const mine: TownPos = { x: p.x, z: p.z, r: titleChef.root.rotation.y, ...(isSitting() ? { sit: true } : {}) };
  const moved = last === null || Math.hypot(mine.x - last.x, mine.z - last.z) > 0.15 || Math.abs(mine.r - last.r) > 0.3 || (mine.sit === true) !== (last.sit === true);
  if (!moved) return;
  S.coop.pos(mine);
  last = mine;
  lastAt = now;
};

/** Leaving the room: every friend's chef goes. */
export const clearFriends = (): void => {
  for (const [seat, f] of friends) {
    scene.remove(f.chef.root);
    hud.removeBubble(`fr${seat}`);
  }
  friends.clear();
  last = null;
};

/** Where each friend's chef stands now (tests read it). */
export const friendSpots = (): { seat: number; x: number; z: number; shown: boolean }[] =>
  [...friends].map(([seat, f]) => ({ seat, x: f.chef.root.position.x, z: f.chef.root.position.z, shown: f.chef.root.visible }));
