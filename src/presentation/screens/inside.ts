import * as THREE from 'three';
import { Progress, Sfx } from '@root/composition';
import { t as tx } from '@presentation/i18n';
import type { DayConfig, Difficulty } from '@domain/rules';
import { PIZZA_PLACE, dayFor, daysOf, placeOf, shownDay, unlockedDay } from '@domain/places';
import { usePlace } from '@presentation/world/kitchen';
import { dressCooks, titleChef } from '@presentation/app/chefs';
import { readBest, walletHtml } from '@presentation/app/farm';
import { tipsIn } from '@domain/tips';
import { showLobby, showTogether } from '@presentation/screens/coop';
import { hud, kitchen, reserveRoom, scene, setCameraMode } from '@presentation/app/stage';
import { S } from '@presentation/app/state';
import { showIntro } from '@presentation/screens/day';
import { showCookbook } from '@presentation/screens/cookbook';
import { standUp } from '@presentation/screens/walk';
import { leaveWorld, showPizzaPlace, showPlaces, showTitle } from '@presentation/screens/title';
import { FLAME, ICON, MENU_ICON } from '@presentation/ui/icons';

/**
 * Inside the burger place (2026-11-28, owner: "start the game in the burger place, there might be a
 * go-to-town button"; "the diner menu should be seen inside the diner"; "when we touch the diner we
 * should go inside"): the game opens here, in the kitchen, with the day menu beside it.
 *
 * @remarks
 * - **The menu** sits on the right (landscape) or at the bottom (portrait), and the kitchen camera
 *   frames the room in the rest of the screen (`reserveRoom`).
 * - **Explore town** walks out of the door: the town camera picks the chef up outside it.
 * - The town's burger place (a tap, or the Places menu) walks the chef to the door and comes in here.
 */
const KITCHEN_SPOT = new THREE.Vector3(0, 0, -1.6);
const LOOK_AT = new THREE.Vector3(3, 0, 1);

/** Gives the kitchen the part of the screen the menu does not cover. */
const frame = (card: HTMLElement): void => {
  const r = card.getBoundingClientRect();
  if (r.width === 0) return;
  const side = window.innerWidth > window.innerHeight;
  reserveRoom(side ? window.innerWidth - r.left : 0, side ? 0 : window.innerHeight - r.top);
};

// Turning the phone with the menu open: measure the card again, or the kitchen keeps the other
// orientation's room (a landscape side panel in portrait pushed it off screen, 2026-12-10).
window.addEventListener('resize', () => {
  const card = S.inside ? document.querySelector<HTMLElement>('.inside-card') : null;
  if (card !== null) requestAnimationFrame(() => frame(card));
});

/**
 * The other restaurant, one tap away: once the pizza place is owned it switches between the two;
 * before that it shows how many coins are still missing (the next unlock, always in sight).
 */
const placeChip = (): string => {
  if (Progress.get().owned.includes(PIZZA_PLACE.id)) {
    const other = S.place === 'pizza' ? 'burger' : 'pizza';
    return `<button class="chip switch" data-switch><i>${other === 'pizza' ? FLAME : ICON.bun}</i>${tx(`place.${other}`)}</button>`;
  }
  const left = PIZZA_PLACE.cost - Progress.get().wallet;
  return `<button class="chip switch" data-switch><i>${FLAME}</i>${left > 0 ? tx('pizza.toGo', { n: left }) : tx('pizza.forSale')}</button>`;
};

/** Leaving the burger place's room: the kitchen gets the whole screen back (a day, or the town). */
export const leaveInside = (): void => {
  S.inside = false;
  reserveRoom(0, 0);
};

/** A restaurant's room (`S.place`: burger or pizza) and its day menu. `quiet` redraws it without the card's pop-in. */
export const showInside = (quiet = false): void => {
  leaveWorld();
  hud.clearBubbles();
  hud.showPlaying(false);
  S.inside = true;
  setCameraMode('room');
  standUp();
  titleChef.stop();
  titleChef.root.position.copy(KITCHEN_SPOT);
  titleChef.face(LOOK_AT);
  scene.add(titleChef.root);
  dressCooks();
  titleChef.wear(S.myLook);
  usePlace(kitchen, S.place);
  const best = readBest();
  const unlocked = unlockedDay(S.place, best);
  S.selectedDay = placeOf(S.selectedDay) === S.place ? Math.min(S.selectedDay, unlocked) : unlocked;
  const days = daysOf(S.place).map((d) => {
    const s = best[d.day] ?? 0;
    return `<button class="dayb ${d.day === S.selectedDay ? 'sel' : ''}" data-day="${d.day}" ${d.day > unlocked ? 'disabled' : ''}>${shownDay(d.day)}<small>${'★'.repeat(s)}${'☆'.repeat(3 - s)}</small></button>`;
  }).join('');
  const modes = (['relaxed', 'easy', 'normal', 'hard'] as const).map((m) => `<button class="modeb ${m === S.difficulty ? 'sel' : ''}" data-mode="${m}">${tx(`mode.${m}`)}</button>`).join('');
  const isNew = Object.keys(best).length === 0 && S.place === 'burger';
  // The town bar's row, here too (owner 2026-11-28: "this should be reachable inside the store"):
  // savings, tips to collect, Play together (or the room), Places.
  const farm = S.visitingDecor === null ? Progress.farm() : null;
  const tips = farm === null || farm.tips === null ? 0 : tipsIn(farm.tips, Progress.serverNow());
  const bar = `<div class="inside-bar">${walletHtml()}${tips > 0 ? `<button class="chip" data-tips>${tx('tips.collect', { n: tips })}</button>` : ''}${S.coop === null ? `<button class="chip together" data-together><i>${MENU_ICON.together}</i>${tx('btn.together')}</button>` : `<button class="chip room" data-room><i>${MENU_ICON.together}</i>${S.roomCode}</button>`}<button class="chip places" data-places><i>${MENU_ICON.garden}</i>${tx('btn.places')}</button>${placeChip()}</div>`;
  const card = hud.showCard(`${bar}<h1>${S.place === 'pizza' ? tx('place.pizza') : 'Tiny Diner'}</h1>${isNew ? `<p class="pitch">${tx('title.pitch')}</p>` : `<p class="sub">${tx(S.place === 'pizza' ? 'pizza.sub' : 'title.sub')}</p>`}<div class="modes">${modes}</div><div class="days">${days}</div><div class="btns"><button class="btn big" data-go>${tx('btn.open', { n: shownDay(S.selectedDay) })}</button></div><div class="btns"><button class="btn ghost" data-book><i>${MENU_ICON.book}</i>${tx('cookbook.title')}</button><button class="btn" data-town>${tx('btn.explore')}</button></div>`, `title-card inside-card${quiet ? ' still' : ''}`);
  card.parentElement?.classList.add('inside');
  frame(card);
  requestAnimationFrame(() => frame(card));
  card.querySelector('[data-tips]')?.addEventListener('click', (e) => {
    (e.currentTarget as HTMLButtonElement).disabled = true;
    Sfx.unlock();
    void Progress.collectTips().then((n) => {
      if (n > 0) {
        Sfx.win();
        hud.float(window.innerWidth / 2, window.innerHeight * 0.3, tx('tips.got', { n }), 'big');
      }
      showInside(true);
    });
  });
  card.querySelector('[data-together]')?.addEventListener('click', () => {
    Sfx.unlock();
    Sfx.click();
    leaveInside();
    showTogether();
  });
  card.querySelector('[data-room]')?.addEventListener('click', () => {
    Sfx.click();
    leaveInside();
    showLobby(S.roomCode);
  });
  card.querySelector('[data-switch]')?.addEventListener('click', () => {
    Sfx.unlock();
    Sfx.click();
    if (!Progress.get().owned.includes(PIZZA_PLACE.id)) {
      leaveInside();
      showPizzaPlace();
      return;
    }
    S.place = S.place === 'pizza' ? 'burger' : 'pizza';
    showInside(true);
  });
  card.querySelector('[data-places]')?.addEventListener('click', () => {
    Sfx.unlock();
    Sfx.click();
    leaveInside();
    showPlaces();
  });
  card.querySelector('[data-book]')?.addEventListener('click', () => {
    Sfx.click();
    showCookbook(() => showInside());
  });
  // A pick updates the card in place (owner: "the days menu flickers").
  const go = card.querySelector<HTMLButtonElement>('[data-go]');
  card.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      S.difficulty = b.dataset['mode'] as Difficulty;
      Progress.update((p) => ({ ...p, mode: S.difficulty }));
      Sfx.click();
      card.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('sel', x === b));
    }),
  );
  card.querySelectorAll<HTMLButtonElement>('.dayb').forEach((b) =>
    b.addEventListener('click', () => {
      S.selectedDay = Number(b.dataset['day']);
      Sfx.click();
      card.querySelectorAll('.dayb').forEach((x) => x.classList.toggle('sel', x === b));
      if (go !== null) go.textContent = tx('btn.open', { n: shownDay(S.selectedDay) });
    }),
  );
  go?.addEventListener('click', () => {
    Sfx.unlock();
    Sfx.click();
    leaveInside();
    showIntro(dayFor(S.selectedDay) as DayConfig);
  });
  card.querySelector('[data-town]')?.addEventListener('click', () => {
    Sfx.unlock();
    Sfx.click();
    showTitle();
  });
};
