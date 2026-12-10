import * as THREE from 'three';
import { GameKit, Progress, Sfx } from '@root/composition';
import { t as tx } from '@presentation/i18n';
import { titleChef } from '@presentation/app/chefs';
import { readBest, showShop, walletHtml } from '@presentation/app/farm';
import { cam, camera, focusOn, garden, hud, scene, setCameraMode, showPizzaOpen, toScreen, train, yard } from '@presentation/app/stage';
import { leaveInside, showInside } from '@presentation/screens/inside';
import { walk } from '@presentation/screens/walk';
import { S, isGuest } from '@presentation/app/state';
import { showLobby, showTogether } from '@presentation/screens/coop';
import { buyBed, tapPlot } from '@presentation/screens/garden';
import { tipsIn } from '@domain/tips';
import { showQuickSay } from '@presentation/game/quick-say';
import { CROP_ICON, FLAME, ICON, MENU_ICON } from '@presentation/ui/icons';
import type { PlaceId } from '@presentation/world/yard';
import { PIZZA_PLACE, type Place } from '@domain/places';

/**
 * The yard — the hub that replaced the title menu (2026-11-27, owner: "instead of menu user might
 * have an open world"). The player's chef walks the town: a tap on the ground walks it there
 * (round fences, beds and buildings, `NAV`), a tap on a place walks it there and opens it.
 *
 * @remarks
 * - **Places:** the burger place (walk in: its room, day menu and cookbook, `inside.ts`), the garden beds (plant /
 *   harvest, always live here), the market stall (upgrades and decor), the mailbox (play
 *   together), the pizza place (bought with coins). The world bar's Places menu reaches every one of them.
 * - **Labels** float over each place (`drawWorld`, per frame) and are tappable like the place.
 * - **Leaving** the yard for a card hides the labels and the beds' bubbles; every card's Back
 *   comes back here through `showTitle`.
 */
const LABEL: Readonly<Record<PlaceId, () => { icon: string; text: string }>> = {
  diner: () => ({ icon: ICON.bun, text: tx('place.burger') }),
  shop: () => ({ icon: MENU_ICON.shop, text: tx('market.title') }),
  mail: () => ({ icon: MENU_ICON.together, text: tx('btn.together') }),
  pizza: () => ({ icon: FLAME, text: tx('place.pizza') }),
  farm: () => ({ icon: MENU_ICON.garden, text: tx('place.farm') }),
  station: () => ({ icon: MENU_ICON.train, text: tx('place.station') }),
};

/** Opens a restaurant's room and day menu. */
const enter = (place: Place): void => {
  S.place = place;
  showInside();
};

/**
 * The pizza place: open when the player owns it; otherwise a card that sells it for coins from the
 * shared wallet (an `owned` id, like an upgrade — the save may only spend coins).
 */
export const showPizzaPlace = (): void => {
  if (Progress.get().owned.includes(PIZZA_PLACE.id)) return enter('pizza');
  leaveWorld();
  const can = Progress.get().wallet >= PIZZA_PLACE.cost;
  const card = hud.showCard(`<h2>${tx('place.pizza')}</h2><p>${tx('pizza.pitch')}</p><p class="sub">${walletHtml()}</p><div class="btns"><button class="btn green" data-buy ${can ? '' : 'disabled'}>${tx('pizza.buy', { n: PIZZA_PLACE.cost })}</button><button class="btn" data-back>${tx('btn.back')}</button></div>${can ? '' : `<p class="sub">${tx('pizza.save', { n: PIZZA_PLACE.cost - Progress.get().wallet })}</p>`}`);
  card.querySelector('[data-buy]')?.addEventListener('click', () => {
    const p = Progress.get();
    if (p.wallet < PIZZA_PLACE.cost || p.owned.includes(PIZZA_PLACE.id)) return;
    Sfx.unlock();
    Sfx.win();
    GameKit.haptic('success');
    Progress.update((x) => ({ ...x, wallet: x.wallet - PIZZA_PLACE.cost, owned: [...x.owned, PIZZA_PLACE.id] }));
    Progress.track('purchase', PIZZA_PLACE.id);
    enter('pizza');
  });
  card.querySelector('[data-back]')?.addEventListener('click', () => {
    Sfx.click();
    showTitle();
  });
};

/** Hides the yard (labels, bed bubbles, hints) before another screen takes over. */
export const leaveWorld = (): void => {
  S.world = false;
  S.gardenOpen = false;
  hud.point(null);
  hud.hint(null);
  for (const p of yard.places) hud.removeBubble(`pl-${p.id}`);
  for (let i = 0; i < 9; i++) hud.removeBubble(`gp${i}`);
  hud.removeBubble('gbuy');
  hud.pantry(null, CROP_ICON);
};

/** In a friend's room the host runs the burger place and the market; a guest gets a friendly note. */
const showHostOnly = (): void => {
  leaveWorld();
  const card = hud.showCard(`<h2>${tx('btn.together')}</h2><p>${tx('coop.hostOnly', { name: S.hostName ?? tx('coop.host') })}</p><div class="btns"><button class="btn" data-back>${tx('btn.back')}</button></div>`);
  card.querySelector('[data-back]')?.addEventListener('click', () => {
    Sfx.click();
    showTitle();
  });
};

const open = (id: PlaceId): void => {
  if (!S.world) return;
  Sfx.click();
  if (isGuest() && (id === 'diner' || id === 'shop' || id === 'pizza')) return showHostOnly();
  if (id === 'mail' && S.coop !== null) {
    leaveWorld();
    showLobby(S.roomCode);
    return;
  }
  if (id === 'diner') enter('burger');
  else if (id === 'pizza') showPizzaPlace();
  else if (id === 'farm') hud.hint(tx('farm.hint'));
  else if (id === 'station') {
    // The platform: when the next train comes (it stops here, `train.ts`).
    const n = Math.round(train.nextIn());
    hud.hint(n <= 0 ? tx('station.here') : tx('station.next', { n }));
  }
  else if (id === 'shop') {
    leaveWorld();
    showShop(showTitle);
  } else {
    leaveWorld();
    Sfx.unlock();
    showTogether();
  }
};

/** A tap on a place (or its label): the chef walks there, then it opens. A new tap replaces the walk. */
export const goToPlace = (id: PlaceId): void => {
  const p = yard.places.find((q) => q.id === id);
  if (!S.world || p === undefined) return;
  Sfx.unlock();
  GameKit.haptic('light');
  hud.point(null);
  walk(p.spot, () => {
    titleChef.face(p.faces);
    open(id);
  });
};

/** A tap on a garden bed: walk to the aisle behind it (straight from bed to bed), then plant or harvest. */
export const goToPlot = (plot: number): void => {
  const top = garden.topOf(plot);
  if (!S.world || top === undefined) return;
  Sfx.unlock();
  walk(garden.spotOf(plot), () => {
    titleChef.face(top);
    tapPlot(plot);
  });
};

/** The next bed's "for sale" bubble: the chef walks to its place on the farm, then the price is asked. */
export const goToBuyBed = (): void => {
  if (!S.world) return;
  const slot = garden.slotTop(garden.count);
  Sfx.unlock();
  walk(garden.spotOf(garden.count), () => {
    titleChef.face(slot);
    leaveWorld();
    buyBed();
  });
};

/** How far from the chef a place still shows its label (world units). */
const LABEL_REACH = 22;

/** Per frame in the yard: a label over each place near the chef; the beds draw their own (screens/garden.ts). */
export const drawWorld = (): void => {
  const edge = Math.min(80, window.innerWidth * 0.2);
  const beds = Array.from({ length: garden.count }, (_, i) => i).flatMap((i) => {
    const top = garden.topOf(i);
    return top === undefined ? [] : [toScreen(top)];
  });
  const placed: { x: number; y: number }[] = [];
  const me = titleChef.root.position;
  for (const p of yard.places) {
    const sp = toScreen(p.label);
    const l = LABEL[p.id]();
    // Behind the town camera (it looks one way at a time), or far from the chef: no label, so a
    // small screen is not covered in them (owner: "writings too big and all over the screen").
    if (p.label.clone().project(camera).z > 1 || Math.hypot(p.label.x - me.x, p.label.z - me.z) > LABEL_REACH) {
      hud.removeBubble(`pl-${p.id}`);
      continue;
    }
    // Far off screen (the town is bigger than the view): no label until it is scrolled into view.
    if (sp.x < -40 || sp.x > window.innerWidth + 40 || sp.y < -40 || sp.y > window.innerHeight + 40) {
      hud.removeBubble(`pl-${p.id}`);
      continue;
    }
    // A label landing on a bed's bubble or another label steps aside, and stays on screen below
    // the world bar in the top-left corner.
    let x = sp.x;
    let y = sp.y;
    for (const b of beds) if (Math.abs(b.y - y) < 36 && Math.abs(b.x - x) < 80) x = b.x + 80;
    for (const q of placed) if (Math.abs(q.y - y) < 30 && Math.abs(q.x - x) < 130) y = q.y - 32;
    x = Math.min(window.innerWidth - edge, Math.max(edge, x));
    y = Math.max(x < 330 || x > window.innerWidth - 300 ? 100 : 64, y);
    placed.push({ x, y });
    hud.bubble(`pl-${p.id}`, x, y, `<i>${l.icon}</i><span>${l.text}</span>`, p.id === 'diner' ? 'place main' : 'place');
  }
  const isNew = Object.keys(readBest()).length === 0;
  const diner = yard.places.find((p) => p.id === 'diner');
  if (diner !== undefined && isNew) hud.point(toScreen(diner.label.clone().setY(diner.label.y + 0.5)));
  // The farm arrives after the yard opens (or never, offline): the hint follows it live.
  hud.hint(S.visitingDecor === null && Progress.farm() === null ? tx('garden.offline') : isNew ? tx('world.hint') : null);
};

/** The Places menu (owner: "play together should be in places menu"): every place, one tap away. */
export const showPlaces = (): void => {
  leaveWorld();
  const ids: readonly PlaceId[] = ['diner', 'farm', 'shop', 'station', 'mail', 'pizza'];
  const name = (id: PlaceId): string => (id === 'diner' ? tx('place.burger') : LABEL[id]().text);
  const rows = ids.map((id) => `<button class="placeb" data-place="${id}"><i>${LABEL[id]().icon}</i><span>${name(id)}</span></button>`).join('');
  const card = hud.showCard(`<h2>${tx('places.title')}</h2><div class="places">${rows}</div><div class="btns"><button class="btn" data-back>${tx('btn.back')}</button></div>`, 'places-card');
  card.querySelectorAll<HTMLButtonElement>('[data-place]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.dataset['place'] as PlaceId;
      Sfx.click();
      if (id === 'mail') {
        Sfx.unlock();
        if (S.coop !== null) showLobby(S.roomCode);
        else showTogether();
        return;
      }
      showTitle();
      goToPlace(id);
    }),
  );
  card.querySelector('[data-back]')?.addEventListener('click', () => {
    Sfx.click();
    showTitle();
  });
};

/** The yard: the chef outside the burger place, every place labelled; a bar with savings, tips and Places. */
export const showTitle = (): void => {
  showPizzaOpen(Progress.get().owned.includes(PIZZA_PLACE.id));
  // A day's bubbles (cooking rings, plates, orders) never outlive it; the yard draws its own each frame.
  hud.clearBubbles();
  hud.showPlaying(false);
  showQuickSay(false);
  leaveInside();
  scene.add(titleChef.root);
  // Out of the burger place (its room, or a day): the chef steps out of its door.
  if (cam.mode === 'room') {
    const door = yard.places.find((q) => q.id === (S.place === 'pizza' ? 'pizza' : 'diner'));
    titleChef.stop();
    if (door !== undefined) {
      titleChef.root.position.copy(door.spot);
      titleChef.face(door.spot.clone().add(new THREE.Vector3(0, 0, 3)));
    }
    setCameraMode('yard');
    focusOn(titleChef.root.position);
  }
  titleChef.hop();
  S.world = true;
  S.gardenOpen = true;
  hud.showBubbles(true);
  const farm = S.visitingDecor === null ? Progress.farm() : null;
  const tips = farm === null || farm.tips === null ? 0 : tipsIn(farm.tips, Progress.serverNow());
  const tipsChip = tips > 0 ? `<button class="chip" data-tips>${tx('tips.collect', { n: tips })}</button>` : '';
  const roomChip = S.coop === null ? '' : `<button class="chip room" data-room><i>${MENU_ICON.together}</i>${S.roomCode}</button>`;
  // Play together on the bar itself (owner 2026-11-28: "more reachable"); in a room the room chip takes its place.
  const togetherChip = S.coop === null ? `<button class="chip together" data-together><i>${MENU_ICON.together}</i>${tx('btn.together')}</button>` : '';
  const card = hud.showCard(`<b class="wname">Tiny Diner</b>${walletHtml()}${tipsChip}${roomChip}${togetherChip}<button class="chip places" data-places><i>${MENU_ICON.garden}</i>${tx('btn.places')}</button>`, 'world-bar');
  card.parentElement?.classList.add('corner', 'top');
  card.querySelector('[data-room]')?.addEventListener('click', () => {
    Sfx.click();
    leaveWorld();
    showLobby(S.roomCode);
  });
  card.querySelector('[data-together]')?.addEventListener('click', () => {
    Sfx.unlock();
    Sfx.click();
    leaveWorld();
    showTogether();
  });
  card.querySelector('[data-places]')?.addEventListener('click', () => {
    Sfx.unlock();
    Sfx.click();
    showPlaces();
  });
  card.querySelector('[data-tips]')?.addEventListener('click', (e) => {
    (e.currentTarget as HTMLButtonElement).disabled = true;
    Sfx.unlock();
    void Progress.collectTips().then((n) => {
      if (n > 0) {
        Sfx.win();
        hud.float(window.innerWidth / 2, window.innerHeight * 0.3, tx('tips.got', { n }), 'big');
      }
      showTitle();
    });
  });
};
