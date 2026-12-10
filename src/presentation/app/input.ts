import * as THREE from 'three';
import { act } from '@presentation/screens/day';
import { goToBuyBed, goToPlace, goToPlot } from '@presentation/screens/title';
import { sitOnBench, walkToGround } from '@presentation/screens/walk';
import { camera, garden, hud, kitchen, renderer, yard } from '@presentation/app/stage';
import { tilt, turn, zoom } from '@presentation/app/town-camera';
import type { PlaceId } from '@presentation/world/yard';
import { S } from '@presentation/app/state';
import { pickStation } from '@presentation/app/pick-station';

/** Input: a tap on the 3D room → station or guest; a tap on an order bubble or cooking ring. */
export const bindInput = (): void => {
  const ray = new THREE.Raycaster();
  // The garden answers a whole tap (click), not the finger going down: opening the picker on
  // pointerdown let the finger's release "click" a crop tile under it — one tap planted (2026-11-24).
  // In the town a sideways drag turns the view round the chef, the wheel zooms; a drag never counts as a tap.
  // Owner 2026-11-27: "when I touch too much the chef moves by itself" — only a clean tap walks:
  // one finger, short, not a drag; a second finger makes it a pinch (zoom), never a tap.
  let drag: { x: number; y: number; moved: boolean; at: number; multi: boolean } | null = null;
  let dragged = false;
  const fingers = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!S.world || S.diner !== null) return;
    if (fingers.size > 1) {
      if (drag !== null) drag.multi = true;
      const [a, b] = [...fingers.values()];
      pinch = a !== undefined && b !== undefined ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
      return;
    }
    drag = { x: e.clientX, y: e.clientY, moved: false, at: performance.now(), multi: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag === null || !S.world) return;
    if (fingers.size > 1) {
      const [a, b] = [...fingers.values()];
      const d = a !== undefined && b !== undefined ? Math.hypot(a.x - b.x, a.y - b.y) : pinch;
      if (pinch > 0 && d > 0) zoom((pinch - d) / 300);
      pinch = d;
      return;
    }
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 10) return;
    drag.moved = true;
    // Sideways turns the view round the chef; up and down tilts it (top view ↔ the horizon).
    if (Math.abs(dx) >= Math.abs(dy)) turn(dx);
    else tilt(dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  // The wheel (or a trackpad's two-finger scroll and pinch) zooms anywhere over the town — the HUD
  // layer sits over the canvas, so listening on the canvas alone missed it — except over a card.
  window.addEventListener(
    'wheel',
    (e) => {
      if (!S.world || S.diner !== null) return;
      if (e.target instanceof Element && e.target.closest('.card') !== null) return;
      e.preventDefault();
      const step = Math.max(-0.12, Math.min(0.12, e.deltaY * (e.ctrlKey ? 0.01 : 0.002)));
      zoom(step);
    },
    { passive: false },
  );
  const lift = (e: PointerEvent): void => {
    fingers.delete(e.pointerId);
    if (drag === null) return;
    // Not a tap: a drag, a second finger, or a long press.
    dragged = drag.moved || drag.multi || performance.now() - drag.at > 450;
    if (fingers.size === 0) drag = null;
  };
  window.addEventListener('pointerup', lift);
  window.addEventListener('pointercancel', lift);
  // In the yard a tap walks the chef: to a bed, a place, or any spot on the ground.
  renderer.domElement.addEventListener('click', (e) => {
    if (dragged) {
      dragged = false;
      return;
    }
    if (!S.world || S.diner !== null) return;
    ray.setFromCamera(new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1), camera);
    const gh = ray.intersectObjects(garden.hits, false)[0];
    if (gh !== undefined) return goToPlot(gh.object.userData['plot'] as number);
    const ph = ray.intersectObjects(yard.hits.children, false)[0];
    const bench = ph?.object.userData['bench'] as number | undefined;
    if (bench !== undefined) return sitOnBench(bench);
    if (ph !== undefined) return goToPlace(ph.object.userData['place'] as PlaceId);
    // Anywhere else on the ground: walk there (2026-11-27, "walk anywhere like a real game").
    const ground = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (ground !== null) walkToGround(ground);
  });
  hud.root.addEventListener('click', (e) => {
    if (!S.world) return;
    const b = (e.target as HTMLElement).closest<HTMLElement>('.bubble.garden, .bubble.place');
    const id = b?.dataset['id'];
    if (id === undefined) return;
    e.stopPropagation();
    if (id === 'gbuy') goToBuyBed();
    else if (id.startsWith('gp')) goToPlot(Number(id.slice(2)));
    else if (id.startsWith('pl-')) goToPlace(id.slice(3) as PlaceId);
  });
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (S.gardenOpen && S.diner === null) return;
    const diner = S.diner;
    if (diner === null || S.paused || diner.isOver) return;
    const ndc = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const guestRoots = diner.guests.flatMap((g) => (g !== null && g.state === 'waiting' ? [g.root] : []));
    const gh = ray.intersectObjects(guestRoots, true)[0];
    if (gh !== undefined) {
      let o: THREE.Object3D | null = gh.object;
      while (o !== null && !guestRoots.includes(o as THREE.Group)) o = o.parent;
      const seat = diner.guests.findIndex((g) => g?.root === o);
      if (seat >= 0) return act({ seat });
    }
    // The open restaurant's stations only (`usePlace` swaps the list; hidden sets still take rays).
    const crossed = ray.intersectObjects(kitchen.stations.map((s) => s.hit), false).flatMap((h) => {
      const st = kitchen.stations.find((s) => s.hit === h.object);
      return st === undefined ? [] : [{ id: st.id, spot: st.slot.getWorldPosition(new THREE.Vector3()) }];
    });
    const picked = pickStation(ray.ray, crossed);
    if (picked !== null) return act({ station: picked });
    // Tapping the order bubble area near a seat also serves: nearest seat within reach.
    const p = ray.ray.origin.clone().add(ray.ray.direction.clone().multiplyScalar(-ray.ray.origin.y / ray.ray.direction.y));
    const near = kitchen.seats.map((s, i) => ({ i, d: s.spot.distanceTo(p) })).sort((a, b) => a.d - b.d)[0];
    if (near !== undefined && near.d < 1.2 && diner.guests[near.i]?.state === 'waiting') act({ seat: near.i });
  });

  // Tapping an order bubble serves that guest, and a cooking ring taps its station: on a phone the
  // bubble is the big target over a small guest, and a tap on it used to fall through to the floor.
  hud.root.addEventListener('pointerdown', (e) => {
    const diner = S.diner;
    if (diner === null || S.paused || diner.isOver) return;
    const b = (e.target as HTMLElement).closest<HTMLElement>('.bubble.order, .bubble.ringb');
    const id = b?.dataset['id'];
    if (id === undefined) return;
    e.stopPropagation();
    if (id.startsWith('g')) {
      const seat = Number(id.slice(1));
      if (diner.guests[seat]?.state === 'waiting') act({ seat });
    } else if (id.startsWith('s-')) act({ station: id.slice(2) });
  });
};
