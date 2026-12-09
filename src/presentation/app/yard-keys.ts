import * as THREE from 'three';
import { camera, garden, hud, kitchen, toScreen, yard } from '@presentation/app/stage';
import { titleChef } from '@presentation/app/chefs';
import { NAV } from '@presentation/world/valley';
import { goToPlace, goToPlot } from '@presentation/screens/title';
import { isSitting, sitOnBench, standUp } from '@presentation/screens/walk';
import { BENCHES } from '@presentation/world/town-layout';
import { S } from '@presentation/app/state';
import { act } from '@presentation/screens/day';
import type { PlaceId } from '@presentation/world/yard';

/** Keys a TV remote's D-pad (and a keyboard) sends, mapped to a screen direction. */
const DIRS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const OK_KEYS = new Set(['Enter', ' ', 'Select']);
/** WASD walks like the arrows (keyboard players). */
const WASD: Readonly<Record<string, string>> = { a: 'ArrowLeft', d: 'ArrowRight', w: 'ArrowUp', s: 'ArrowDown' };

/**
 * The game with a TV remote or a keyboard (accessibility, ROADMAP D11).
 *
 * @remarks
 * - **In town** (2026-11-27, "walk anywhere like a real game"): the arrows (or WASD) walk the chef,
 *   up the screen is up the screen whatever the camera's angle; fences and buildings stop it. The
 *   place or bed the chef stands by lights up, and OK / Enter opens it.
 * - **During a day** the same keys move a ring between stations and waiting guests (`dayKey`);
 *   OK taps what it is on (spatial: straight ahead counts more than sideways).
 * - **Only the bare yard:** while a card is open its buttons take the keys (the browser's own focus).
 */
/** The kitchen target a remote has highlighted during a day (`s:<station>` or `g:<seat>`). */
let dayFocus: string | null = null;

/** Every place the remote can reach in the kitchen now: stations, and guests who are waiting. */
const dayTargets = (): { key: string; at: THREE.Vector3 }[] => {
  const diner = S.diner;
  if (diner === null) return [];
  const st = kitchen.stations.map((s) => ({ key: `s:${s.id}`, at: s.top.clone().setY(s.top.y + 0.5) }));
  const gs = diner.guests.flatMap((g, i) => (g !== null && g.state === 'waiting' ? [{ key: `g:${i}`, at: g.root.position.clone().setY(1.2) }] : []));
  return [...st, ...gs];
};

/** Nearest target from `from` in direction `d` on screen (straight ahead counts more than sideways). */
const nearest = <T>(from: { x: number; y: number }, d: readonly [number, number], items: readonly T[], at: (t: T) => { x: number; y: number }): T | null => {
  let best: { t: T; score: number } | null = null;
  for (const t of items) {
    const c = at(t);
    const along = (c.x - from.x) * d[0] + (c.y - from.y) * d[1];
    if (along <= 4) continue;
    const score = along + Math.abs((c.x - from.x) * d[1] - (c.y - from.y) * d[0]) * 2;
    if (best === null || score < best.score) best = { t, score };
  }
  return best?.t ?? null;
};

/** Per frame during a day: the remote's ring over the highlighted station or guest. */
export const drawDayFocus = (): void => {
  const t = dayFocus === null || S.diner === null ? undefined : dayTargets().find((x) => x.key === dayFocus);
  if (t === undefined) {
    hud.removeBubble('kf');
    return;
  }
  const sp = toScreen(t.at);
  hud.bubble('kf', sp.x, sp.y + 22, '', 'kring');
};

/** A D-pad press during a day: move the ring, or tap what it is on. */
const dayKey = (e: KeyboardEvent): void => {
  const diner = S.diner;
  if (diner === null || S.paused || diner.isOver) return;
  const all = dayTargets();
  const now = all.find((x) => x.key === dayFocus);
  if (OK_KEYS.has(e.key)) {
    if (now === undefined) return;
    e.preventDefault();
    act(now.key.startsWith('s:') ? { station: now.key.slice(2) } : { seat: Number(now.key.slice(2)) });
    return;
  }
  const d = DIRS[e.key];
  if (d === undefined) return;
  e.preventDefault();
  if (now === undefined) {
    dayFocus = all.find((x) => x.key.startsWith('s:crate-'))?.key ?? all[0]?.key ?? null;
    return;
  }
  dayFocus = nearest(toScreen(now.at), d, all.filter((x) => x !== now), (x) => toScreen(x.at))?.key ?? dayFocus;
};

/** Arrow keys held down now (by their Arrow name). */
const held = new Set<string>();
/** What the chef stands by: a place (`pl-<id>`) or a bed (`gp<i>`), or null. */
let near: string | null = null;

const inTown = (): boolean => S.world && S.diner === null && document.querySelector('.world-bar') !== null;

/** The place or bed within reach of the chef, nearest first. */
const reach = (): string | null => {
  const at = titleChef.root.position;
  let best: { id: string; d: number } | null = null;
  for (const p of yard.places) {
    const d = Math.hypot(p.spot.x - at.x, p.spot.z - at.z);
    if (d < 1.4 && (best === null || d < best.d)) best = { id: `pl-${p.id}`, d };
  }
  BENCHES.forEach((b, i) => {
    const d = Math.hypot(b.x - at.x, b.z - at.z);
    if (d < 1.4 && (best === null || d < best.d)) best = { id: `bench${i}`, d };
  });
  for (let i = 0; i < garden.count; i++) {
    const s = garden.spotOf(i);
    const d = Math.hypot(s.x - at.x, s.z - at.z);
    if (d < 1.1 && (best === null || d < best.d)) best = { id: `gp${i}`, d };
  }
  return best?.id ?? null;
};

/** Per frame in town: walk the chef while arrows are held, and light up what it stands by. */
export const driveChef = (): void => {
  if (!inTown()) {
    held.clear();
    return;
  }
  let sx = 0;
  let sy = 0;
  for (const k of held) {
    const d = DIRS[k];
    if (d !== undefined) {
      sx += d[0];
      sy += d[1];
    }
  }
  if (sx !== 0 || sy !== 0) {
    // Screen right and screen up, flattened onto the ground.
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).setY(0).normalize();
    const dir = right.multiplyScalar(sx).add(up.multiplyScalar(-sy)).normalize();
    if (isSitting()) standUp();
    const at = titleChef.root.position;
    const step = 0.35;
    const tries = [dir, new THREE.Vector3(dir.x, 0, 0), new THREE.Vector3(0, 0, dir.z)];
    const ok = tries.find((d) => d.lengthSq() > 0.04 && NAV.isFree(at.x + d.x * step, at.z + d.z * step));
    if (ok === undefined) titleChef.stop();
    else titleChef.walkTo(at.clone().addScaledVector(ok.clone().normalize(), step), () => undefined);
  }
  const now = reach();
  if (now !== near) {
    hud.root.querySelectorAll('.bubble.kfocus').forEach((el) => el.classList.remove('kfocus'));
    near = now;
  }
  if (near !== null) hud.root.querySelector(`.bubble[data-id="${near}"]`)?.classList.add('kfocus');
};

export const bindYardKeys = (): void => {
  window.addEventListener('keydown', dayKey);
  window.addEventListener('keydown', (e) => {
    if (!inTown()) return;
    const k = DIRS[e.key] !== undefined ? e.key : WASD[e.key.toLowerCase()];
    if (k !== undefined) {
      e.preventDefault();
      held.add(k);
      return;
    }
    if (!OK_KEYS.has(e.key) || near === null) return;
    e.preventDefault();
    held.clear();
    if (near.startsWith('bench')) sitOnBench(Number(near.slice(5)));
    else if (near.startsWith('gp')) goToPlot(Number(near.slice(2)));
    else goToPlace(near.slice(3) as PlaceId);
  });
  window.addEventListener('keyup', (e) => {
    const k = DIRS[e.key] !== undefined ? e.key : WASD[e.key.toLowerCase()];
    if (k === undefined || !held.delete(k)) return;
    if (held.size === 0 && inTown()) titleChef.stop();
  });
  window.addEventListener('blur', () => held.clear());
};
