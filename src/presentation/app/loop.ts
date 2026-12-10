import * as THREE from 'three';
import { canUseFresh, CROP_FOR, FRESH_BONUS } from '@domain/rules';
import { Progress, Sfx } from '@root/composition';
import { CROP_ICON } from '@presentation/ui/icons';
import { drawGardenBubbles } from '@presentation/screens/garden';
import { drawWorld } from '@presentation/screens/title';
import { isSitting } from '@presentation/screens/walk';
import { groundAt } from '@presentation/world/valley';
import { drawDayFocus, driveChef } from '@presentation/app/yard-keys';
import { guideStep, stationRings } from '@presentation/game/diner-hud';
import { dressForPlace, titleChef } from '@presentation/app/chefs';
import { follow, hideBlockingTrees, townView } from '@presentation/app/town-camera';
import { updateFriends } from '@presentation/app/town-friends';
import { addSeeThrough, updateSeeThrough } from '@presentation/app/see-through';
import { addPaintedDetail } from '@presentation/world/painted-detail';
import { tipsFill } from '@domain/tips';
import { TEAM } from '@domain/kitchen/team-order';
import { isTutorialDay } from '@domain/places';
import { adaptQuality, cam, camera, clouds, train, water, garden, growGarden, tipsJar, hud, kitchen, renderer, scene, toScreen, view } from '@presentation/app/stage';
import { S, STATE_EVERY_MS, esc, myCook, nameOfSeat } from '@presentation/app/state';
import { spinLandmarks } from '@presentation/world/landmarks';
import { waveFlag } from '@presentation/world/flag';
import { updateFalls } from '@presentation/world/waterfall';

/**
 * The train's voice, quiet (owner 2026-11-28: "a real train voice, but not loudly"): only in the
 * town, fading out with the distance from the chef (silent past 60).
 */
const trainVolume = (at: { x: number; z: number }, loud: number): number => {
  if (cam.mode !== 'yard' || S.diner !== null) return 0;
  const p = titleChef.root.position;
  const k = Math.max(0, 1 - Math.hypot(at.x - p.x, at.z - p.z) / 60);
  return loud * k * k;
};
train.onHorn = (at) => Sfx.horn(trainVolume(at, 0.05));

/** The town's trees that step aside for the camera (found once, after the scene is built). */
const occluders: THREE.Object3D[] = [];
kitchen.root.traverse((o) => {
  if (o.userData['occluder'] === true) occluders.push(o);
});

/** The camera mode of the last frame: entering the town patches materials added since (decor, garden beds). */
let lastMode: 'yard' | 'room' | null = null;

/** The frame loop: runs the day, sends co-op state, places every HUD bubble, renders. */
const clock = new THREE.Clock();
let t = 0;
export const frame = (): void => {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  if (!S.paused) t += dt;
  const diner = S.diner;
  const coop = S.coop;
  // The garden grows on server time whatever screen is open (the host's farm while visiting shows none yet).
  const farm = S.visitingDecor === null ? Progress.farm() : null;
  if (farm !== null && farm.plots.length > garden.count) growGarden(farm.plots.length);
  if (!S.paused) garden.update(farm?.plots ?? [], Progress.serverNow(), t, matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (diner === null && S.gardenOpen) drawGardenBubbles();
  if (diner === null && S.world) drawWorld();
  if (!S.paused && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    clouds.drift(dt);
    water.update(t);
    spinLandmarks(dt);
    waveFlag(t);
    updateFalls(t);
  }
  // The train keeps its timetable even with reduced motion (it is part of the world, not decoration).
  if (!S.paused) train.update(dt);
  drawDayFocus();
  tipsJar.setFill(farm === null || farm.tips === null ? 0 : tipsFill(farm.tips, Progress.serverNow()));
  if (diner !== null && !S.paused && !S.netStall) {
    diner.update(dt, t);
    hud.setClock(diner.timeLeft);
    hud.setCoins(diner.coins, diner.day.goals);
    // Co-op host: the day's state to every guest, a few times a second (never per frame).
    if (coop?.isHost === true && S.roster.length > 1 && performance.now() - S.lastStateAt > STATE_EVERY_MS) {
      S.lastStateAt = performance.now();
      coop.state(diner.snap(), S.cookSeats);
    }
    // Co-op: each chef wears its player's name.
    for (let i = 0; i < 4; i++) {
      const c = diner.cooks[i];
      if (coop === null || c === undefined || S.cookSeats[i] === undefined) hud.removeBubble(`nm${i}`);
      else {
        const np = toScreen(c.chef.root.position.clone().setY(2.75));
        hud.bubble(`nm${i}`, np.x, np.y, esc(nameOfSeat(S.cookSeats[i] as number)), `pname p${(S.cookSeats[i] as number) % 4}${i === myCook() ? ' me' : ''}`);
      }
    }
    for (const [i, g] of diner.guests.entries()) {
      if (g === null || g.state !== 'waiting') hud.removeBubble(`g${i}`);
      else {
        const p = toScreen(g.root.position.clone().setY(1.55));
        const fresh = canUseFresh(g.order, diner.fresh) ? g.order.needs.filter((n) => { const c = CROP_FOR[n]; return c !== undefined && (diner.fresh[c] ?? 0) > 0; }).length * FRESH_BONUS : 0;
        const html = g.isTeam ? hud.teamHtml(g.dishes, g.got, g.patienceLeft, TEAM.bonus) : hud.orderHtml(g.order, g.patienceLeft, fresh);
        hud.bubble(`g${i}`, p.x, p.y, html, g.vip ? 'order vip' : g.isTeam ? 'order teamb' : 'order');
      }
    }
    const prog = stationRings(diner);
    for (const s of kitchen.stations) {
      const pr = prog.find((x) => x.station === s);
      if (pr === undefined) hud.removeBubble(`s-${s.id}`);
      else {
        const p = toScreen(s.top.clone().setY(s.top.y + 0.75));
        hud.bubble(`s-${s.id}`, p.x, p.y, hud.ringHtml(pr.frac, pr.kind), 'ringb');
      }
      if (s.kind === 'plate') {
        const c = diner.state.get(s.id)?.plate;
        const p = toScreen(s.top.clone().add(new THREE.Vector3(0, 0, 0.75)));
        hud.bubble(`p-${s.id}`, p.x, p.y + 34, c === null || c === undefined ? '' : hud.plateHtml(c), 'plate');
      }
    }
    // The pantry this day cooks from (counts drop as fresh dishes go out).
    if (!S.coop || S.coop.isHost) hud.pantry(Object.values(diner.fresh).some((n) => (n ?? 0) > 0) || Object.keys(diner.freshUsed).length > 0 ? (diner.fresh) : null, CROP_ICON);
    const mine = diner.cooks[myCook()] ?? diner.cooks[0];
    const hand = mine?.hand ?? null;
    const hp = toScreen((mine?.chef ?? diner.chef).root.position.clone().setY(2.3));
    hud.bubble('hand', hp.x, hp.y, hand?.kind === 'plate' ? hud.plateHtml(hand.contents) : '', 'plate');
    // The chef's to-do list: a numbered marker over each queued station or guest.
    const todo = diner.queued(myCook());
    for (let i = 0; i < 4; i++) {
      const job = todo[i];
      const at =
        job === undefined ? undefined
        : job.station !== undefined ? diner.station(job.station)?.top.clone().setY((diner.station(job.station)?.top.y ?? 0) + 1.05)
        : kitchen.seats[job.seat ?? -1]?.spot.clone().setY(2.75);
      if (at === undefined) hud.removeBubble(`q${i}`);
      else {
        const p = toScreen(at);
        hud.bubble(`q${i}`, p.x, p.y, String(i + 1), 'qmark');
      }
    }
    if (isTutorialDay(diner.day.day) && !diner.isOver && coop === null) {
      const step = guideStep(diner);
      hud.hint(step?.text ?? null);
      if (step === null) hud.point(null);
      else if (step.target.startsWith('seat-')) {
        const seat = kitchen.seats[Number(step.target.slice(5))];
        hud.point(seat === undefined ? null : toScreen(seat.spot.clone().setY(2.4)));
      } else {
        const st = diner.station(step.target);
        hud.point(st === undefined ? null : toScreen(st.top.clone().setY(st.top.y + 1.2)));
      }
    }
  } else if (diner === null) {
    driveChef();
    if (S.world) dressForPlace();
    titleChef.update(dt, t);
    // On the footbridge's arch the chef walks up and over the deck, not through it.
    if (!isSitting()) titleChef.root.position.y = groundAt(titleChef.root.position.x, titleChef.root.position.z);
    if (!titleChef.isWalking && !isSitting() && Math.random() < dt * 0.4) titleChef.hop();
    updateFriends(dt, t);
    // The town camera follows the chef (Option B, `town-camera.ts`).
    if (S.world && cam.mode === 'yard') {
      follow(titleChef.root.position, dt, titleChef.root.rotation.y, titleChef.isWalking);
      // Standing still while the player turns the view, the chef turns with the camera: the body comes round slowly, the head leads
      // and looks up when the view tilts toward the sky.
      const view = townView();
      let diff = Math.atan2(Math.sin(view.facing - titleChef.root.rotation.y), Math.cos(view.facing - titleChef.root.rotation.y));
      if (!titleChef.isWalking && !isSitting() && view.byHand) {
        titleChef.root.rotation.y += diff * Math.min(1, dt * 2.2);
        diff = Math.atan2(Math.sin(view.facing - titleChef.root.rotation.y), Math.cos(view.facing - titleChef.root.rotation.y));
        titleChef.lookToward(diff, -view.up * 0.35 + 0.05, dt);
      } else titleChef.lookToward(0, 0, dt);
      hideBlockingTrees(occluders, titleChef.root.position);
    }
  }
  // The kitchen camera shows every tree (the town camera hides the ones in its way).
  if (cam.mode === 'room') for (const o of occluders) o.visible = true;
  if (cam.mode !== lastMode) {
    addPaintedDetail(scene);
    if (cam.mode === 'yard') addSeeThrough(scene);
  }
  lastMode = cam.mode;
  updateSeeThrough(camera.position, titleChef.root.position, S.world && cam.mode === 'yard');
  // A paused day shows a card over a still scene: draw it once, then stop drawing until it resumes.
  if (!S.paused || view.needsRender) {
    renderer.render(scene, camera);
    view.needsRender = false;
    if (!S.paused) adaptQuality();
  }
  requestAnimationFrame(frame);
};
