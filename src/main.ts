import { GameKit, Progress, Sfx, startServices } from '@root/composition';
import * as THREE from 'three';
import '@presentation/app/fonts';
import { setLocale } from '@presentation/i18n';
import { readLook } from '@presentation/world/chef-look';
import { camera, hud, kitchen, merge, quality, relabelBurger, renderer, scene, toScreen, train } from '@presentation/app/stage';
import { S } from '@presentation/app/state';
import { dressCooks, titleChef } from '@presentation/app/chefs';
import { tilt, townYaw, turn, zoom } from '@presentation/app/town-camera';
import { friendSpots } from '@presentation/app/town-friends';
import { placeDecor, readDecor } from '@presentation/app/farm';
import { joinFromInvite } from '@presentation/screens/coop';
import { bindYardKeys } from '@presentation/app/yard-keys';
import { bindInput } from '@presentation/app/input';
import { frame } from '@presentation/app/loop';
import { act, setPaused } from '@presentation/screens/day';
import { showTitle } from '@presentation/screens/title';
import { showInside } from '@presentation/screens/inside';

/**
 * Tiny Diner — a cozy 3D time-management game starring the Recipely chef.
 *
 * - **Loop:** title → day intro (story) → 90–120 s day → results with stars → next day.
 * - **Modules:** `app/` (stage, shared state, farm and save, chefs, input, frame loop) and
 *   `screens/` (title, day, co-op); this file wires the host bridge and starts the game.
 */
hud.pauseBtn.addEventListener('click', () => setPaused(true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) setPaused(true);
});
bindInput();
bindYardKeys();
if (GameKit.isHosted()) document.documentElement.classList.add('hosted');

/** Redraws whichever hub is open: the burger place's room (quietly) or the town. */
const home = (): void => (S.inside ? showInside(true) : showTitle());

// --- Host bridge ---
GameKit.on((m) => {
  if (m.type === 'launch' && m.payload.settings?.sound === false) Sfx.setMuted(true);
  if (m.type === 'launch') {
    const name = m.payload.player?.name?.trim().slice(0, 16) ?? '';
    S.appName = name.length > 0 ? name : null;
  }
  // The app's language; the title screen is redrawn in it when nothing else is open yet.
  if (m.type === 'launch' && setLocale(m.payload.locale)) {
    relabelBurger();
    if (S.diner === null && S.coop === null) home();
  }
  if (m.type === 'launch' || m.type === 'chefChanged') {
    S.myLook = readLook(m.payload.chef);
    dressCooks();
  } else if (m.type === 'pause') setPaused(true);
});
GameKit.ready();

// The game opens inside the burger place (owner 2026-11-28); its Back to town leads out.
showInside();
placeDecor();
frame();
// An invite link (`?room=ABCD`) goes straight into the friend's room.
joinFromInvite(location.search);
// The server's save replaces the device copy when it arrives (first visit: the copy is uploaded).
Progress.onChange(() => {
  S.difficulty = Progress.get().mode;
  if (S.visitingDecor === null) placeDecor();
  // The yard redraws its bar (savings, tips) only while nothing else is open over it.
  const yardIdle = S.inside ? document.querySelector('.inside-card') !== null : S.world ? document.querySelector('.world-bar') !== null : !S.gardenOpen;
  if (S.diner === null && S.coop === null && yardIdle) home();
});
startServices();

// Test hooks for an automated browser.
Object.assign(window as object, { __diner: () => S.diner, __renderer: renderer, __scene: scene, __THREE: THREE, __camera: camera, __cam: () => camera, __kitchen: kitchen, __toScreen: toScreen, __merge: merge, __quality: quality, __act: act, __decor: readDecor, __progress: () => Progress.get(), __progressApi: Progress, __chef: titleChef, __townYaw: townYaw, __townView: { turn, tilt, zoom }, __friends: friendSpots, __train: train, __build: __BUILD__ });
