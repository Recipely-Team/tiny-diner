import { GameKit, Progress, Sfx } from '@root/composition';
import { t as tx } from '@presentation/i18n';
import * as THREE from 'three';
import { Diner } from '@presentation/game/diner';
import { RECIPES, modsFor, starsFor, withDifficulty, withPlayers, type DayConfig } from '@domain/rules';
import { starsRow } from '@presentation/ui/hud';
import { dishIcons } from '@presentation/ui/icons';
import { dressCooks, titleChef } from '@presentation/app/chefs';
import { placeDecor, readOwned, saveBest, showShop, walletHtml } from '@presentation/app/farm';
import { giftsFor, totalStars } from '@domain/rewards';
import { DECOR } from '@presentation/world/decor';
import { hud, kitchen, scene, setCameraMode, toScreen } from '@presentation/app/stage';
import { usePlace } from '@presentation/world/kitchen';
import { PIZZA_PLACE, dayFor as dayNumbered, placeOf, shownDay } from '@domain/places';
import { S, isGuest } from '@presentation/app/state';
import { leaveCoop } from '@presentation/screens/coop';
import { showQuickSay } from '@presentation/game/quick-say';
import { showPizzaPlace, showTitle } from '@presentation/screens/title';
import { showInside } from '@presentation/screens/inside';

/** One day: the intro card, the day itself, the results, pause — solo or in a co-op room. */
const recipeChip = (id: string): string => {
  const r = RECIPES[id];
  if (r === undefined) return '';
  return `<span class="menu-item">${tx(`recipe.${r.id}`)}<span class="oings">${dishIcons(r)}</span></span>`;
};

/** The day as played now: the chosen difficulty, scaled for the cooks in the room (1 solo). */
const dayFor = (base: DayConfig): DayConfig => withPlayers(withDifficulty(base, S.difficulty), S.coop === null ? 1 : Math.max(1, S.roster.length));

/** A tap: the host (or solo player) acts; a co-op guest asks the host. */
export const act = (target: { station?: string; seat?: number }): void => {
  if (S.diner === null) return;
  if (isGuest()) {
    Sfx.click();
    S.coop?.intent(target);
  } else S.diner.tap(target, 0);
};

/**
 * A won day: every cook jumps and cheers, turned to the camera, with confetti over the kitchen
 * (owner 2026-11-28: "the character can jump and celebrate when a game finishes successfully").
 */
const celebrate = (diner: Diner): void => {
  for (const c of diner.cooks) {
    c.chef.stop();
    c.chef.face(c.chef.root.position.clone().add(new THREE.Vector3(1, 0, 1)));
    c.chef.celebrate();
  }
  hud.confetti();
};

export const showIntro = (base: DayConfig): void => {
  const d = dayFor(base);
  const card = hud.showCard(`<h2>${tx('intro.title', { n: shownDay(d.day), title: tx(`day.${d.day}.title`) })}</h2><p>${tx(`day.${d.day}.story`)}</p><div class="menu-row">${d.menu.map(recipeChip).join('')}</div><p class="sub">${tx('intro.goal', { a: d.goals[0], b: d.goals[1], c: d.goals[2] })}</p><div class="btns"><button class="btn green" data-go>${tx('btn.cook')}</button></div>`);
  card.querySelector('[data-go]')?.addEventListener('click', () => {
    Sfx.click();
    startDay(base);
  });
};

export const startDay = (base: DayConfig): void => {
  const d = dayFor(base);
  // The restaurant the day belongs to opens in the kitchen (its crates, grills or ovens, plates).
  S.place = placeOf(base.day);
  usePlace(kitchen, S.place);
  hud.hideCard();
  setCameraMode('room');
  scene.remove(titleChef.root);
  S.diner?.dispose();
  hud.clearBubbles();
  S.paused = false;
  const diner = new Diner(scene, kitchen, d, {
    coins: (_n, at, text, cls) => {
      const p = toScreen(at);
      hud.float(p.x, p.y, text, cls);
      if (S.coop?.isHost === true) S.coop.event({ kind: 'coins', x: at.x, y: at.y, z: at.z, text, ...(cls !== undefined ? { cls } : {}) });
    },
    // A won day: the cooks cheer first, then the results card comes up over them.
    end: () => {
      const won = starsFor(diner.coins, d.goals) > 0;
      if (won) celebrate(diner);
      setTimeout(() => showResults(d), won ? 3000 : 1400);
    },
  }, modsFor(readOwned()));
  S.diner = diner;
  // Solo or hosting: the day can use the farm's own produce (a co-op guest cooks in the host's farm).
  if (!isGuest()) diner.fresh = { ...(Progress.farm()?.pantry ?? {}) };
  const coop = S.coop;
  if (coop !== null) {
    if (coop.isHost) {
      S.cookSeats = [0];
      for (const p of S.roster) if (p.seat !== 0) {
        diner.addCook();
        S.cookSeats.push(p.seat);
      }
      coop.event({ kind: 'start', day: d.day, mode: S.difficulty });
      S.lastStateAt = 0;
    } else diner.mirror = true;
  }
  dressCooks();
  hud.setDay(shownDay(d.day));
  hud.setCoins(0, d.goals);
  hud.showPlaying(true);
  showQuickSay(true);
};

const showResults = (d: DayConfig): void => {
  const diner = S.diner;
  if (diner === null) return;
  const coins = diner.coins;
  const stars = starsFor(coins, d.goals);
  // Everyone keeps what they earned, in their own save: the team's coins split by the chefs who
  // cooked (the day was scaled up for them), and the stars of the day they played.
  const share = Math.floor(coins / (S.coop === null ? 1 : Math.max(1, S.roster.length)));
  const starsBefore = totalStars(Progress.get().best);
  saveBest(d.day, stars);
  // The cookbook and star gifts are the player's own (a co-op guest records what they served together).
  const gifts = giftsFor(starsBefore, totalStars(Progress.get().best), DECOR.map((x) => x.id), Progress.get().decor);
  Progress.update((p) => {
    const cookbook = { ...p.cookbook };
    for (const [r, n] of Object.entries(diner.dishes)) cookbook[r] = (cookbook[r] ?? 0) + n;
    return { ...p, cookbook, decor: [...p.decor, ...gifts] };
  });
  if (gifts.length > 0 && S.visitingDecor === null) placeDecor();
  const giftLine = gifts.map((g) => `<p class="sub">${tx('gift.got', { name: tx(`decor.${g}.name`) })}</p>`).join('');
  const fresh = isGuest() ? {} : diner.freshUsed;
  Progress.reward(share, fresh);
  if (diner.freshBonus > 0) Progress.track('fresh_served', String(diner.freshBonus / 4));
  Progress.track('day_completed', `${S.coop === null ? 'solo' : `coop${S.roster.length}`}:${stars}`);
  if (isGuest()) {
    hud.showPlaying(false);
    showQuickSay(false);
    hud.clearBubbles();
    if (stars > 0) Sfx.win();
    const gc = hud.showCard(`<h2>${stars > 0 ? tx('res.complete') : tx('res.closing')}</h2>${starsRow(stars)}<p><b style="font-size:28px">${coins}</b> ${tx('res.coinsTogether')} · ${tx('res.served', { n: diner.served })}</p><p class="sub">${tx('res.saved')} ${walletHtml()}</p><p class="sub">${tx('res.waitHost')}</p><div class="btns"><button class="btn" data-leave>${tx('btn.leaveRoom')}</button></div>`);
    gc.querySelector('[data-leave]')?.addEventListener('click', () => {
      leaveCoop();
      S.diner?.dispose();
      S.diner = null;
      showTitle();
    });
    return;
  }
  GameKit.submitScore(`diner-day-${d.day}`, coins, { durationMs: d.seconds * 1000, stars, ingredients: diner.served, hits: diner.lost });
  hud.showPlaying(false);
  showQuickSay(false);
  hud.clearBubbles();
  const next = dayNumbered(d.day + 1);
  const title = stars === 3 ? tx('res.perfect') : stars > 0 ? tx('res.complete') : tx('res.closing');
  if (stars > 0) Sfx.win();
  const card = hud.showCard(`<h2>${title}</h2>${starsRow(stars)}<p><b style="font-size:28px">${coins}</b> ${tx('res.coins')} · ${tx('res.served', { n: diner.served })}${diner.lost > 0 ? ` · ${tx('res.lost', { n: diner.lost })}` : ''}${diner.bestStreak > 2 ? ` · ${tx('res.streak', { n: diner.bestStreak })}` : ''}${diner.freshBonus > 0 ? ` · ${tx('res.fresh', { n: diner.freshBonus })}` : ''}</p><p class="sub">${tx('res.saved')} ${walletHtml()}</p>${giftLine}<div class="btns"><button class="btn blue" data-again>${tx('btn.again')}</button>${next !== undefined && stars > 0 ? `<button class="btn green" data-next>${tx('btn.next')}</button>` : ''}<button class="btn" data-shop>${tx('btn.upgrades')}</button>${canBuyPizza() ? `<button class="btn green" data-pizza>${tx('pizza.forSale')}</button>` : ''}<button class="btn" data-menu>${tx('btn.menu')}</button></div>`);
  card.querySelector('[data-shop]')?.addEventListener('click', () => {
    Sfx.click();
    showShop(() => showResultsAgain());
  });
  const showResultsAgain = (): void => {
    const c2 = hud.showCard(card.innerHTML);
    c2.querySelector('[data-again]')?.addEventListener('click', () => startDay(dayNumbered(d.day) ?? d));
    c2.querySelector('[data-next]')?.addEventListener('click', () => next !== undefined && showIntro(next));
    c2.querySelector('[data-menu]')?.addEventListener('click', () => {
      S.diner?.dispose();
      S.diner = null;
      if (S.coop?.isHost === true) S.coop.event({ kind: 'menu' });
      showInside();
    });
    c2.querySelector('[data-shop]')?.addEventListener('click', () => showShop(showResultsAgain));
    c2.querySelector('[data-pizza]')?.addEventListener('click', () => {
      S.diner?.dispose();
      S.diner = null;
      showPizzaPlace();
    });
  };
  card.querySelector('[data-again]')?.addEventListener('click', () => {
    Sfx.click();
    startDay(dayNumbered(d.day) ?? d);
  });
  card.querySelector('[data-next]')?.addEventListener('click', () => {
    Sfx.click();
    if (next !== undefined) {
      S.selectedDay = next.day;
      showIntro(next);
    }
  });
  card.querySelector('[data-menu]')?.addEventListener('click', () => {
    Sfx.click();
    S.diner?.dispose();
    S.diner = null;
    // Back to the burger place's menu (owner 2026-11-28); in a room the friends go out to the town.
    if (S.coop?.isHost === true) S.coop.event({ kind: 'menu' });
    showInside();
  });
  card.querySelector('[data-pizza]')?.addEventListener('click', () => {
    Sfx.click();
    S.diner?.dispose();
    S.diner = null;
    if (S.coop?.isHost === true) S.coop.event({ kind: 'menu' });
    showPizzaPlace();
  });
};

/** A solo or host player whose savings now cover the pizza place they do not own yet (the moment to say so). */
const canBuyPizza = (): boolean => {
  const p = Progress.get();
  return !isGuest() && !p.owned.includes(PIZZA_PLACE.id) && p.wallet >= PIZZA_PLACE.cost;
};

export const setPaused = (on: boolean): void => {
  if (S.diner === null || S.diner.isOver || S.paused === on) return;
  S.paused = on;
  if (!on) {
    hud.hideCard();
    return;
  }
  const card = hud.showCard(`<h2>${tx('paused')}</h2><div class="btns"><button class="btn green" data-resume>${tx('btn.resume')}</button><button class="btn" data-menu>${tx('btn.menu')}</button></div>`);
  card.querySelector('[data-resume]')?.addEventListener('click', () => setPaused(false));
  card.querySelector('[data-menu]')?.addEventListener('click', () => {
    S.paused = false;
    S.diner?.dispose();
    S.diner = null;
    hud.clearBubbles();
    if (S.coop?.isHost === true) S.coop.event({ kind: 'menu' });
    if (isGuest()) showTitle();
    else showInside();
  });
};
