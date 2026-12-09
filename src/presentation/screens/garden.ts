import { GameKit, Progress, Sfx } from '@root/composition';
import { t as tx } from '@presentation/i18n';
import type { Crop } from '@domain/rules';
import { CROP_ICON } from '@presentation/ui/icons';
import { canPlant, formatLeft, GROW, SEED_COST, stageOf } from '@domain/garden';
import { COIN } from '@presentation/ui/icons';
import { garden, hud, onScreen, toScreen } from '@presentation/app/stage';
import { S } from '@presentation/app/state';
import { titleChef } from '@presentation/app/chefs';
import type * as THREE from 'three';
import { showTitle } from '@presentation/screens/title';

/**
 * The farm's garden (docs/garden-spec.md, Claude Design "Board · Tiny Diner Garden"): plant in an
 * empty bed, watch a countdown, harvest into the pantry. Every change is the server's (plant /
 * harvest calls); offline the garden says it needs a connection.
 *
 * @remarks
 * - **Lives in the yard** (screens/title.ts): the beds are always live there; the chef walks to a
 *   bed, then `tapPlot` plants or harvests. The picker returns to the yard.
 */
/** Taps within this long after the picker opens are ignored (the opening tap's release). */
const GHOST_TAP_MS = 350;

/**
 * Asks before coins are spent: what it is, what it costs, and Buy / Back. `buy` resolves to the
 * server's answer; "not enough coins" and "offline" are said in the card.
 */
export const confirmBuy = (title: string, cost: number, buy: () => Promise<'ok' | 'coins' | 'offline' | 'refused'>, done: () => void): void => {
  const coins = Progress.get().wallet;
  const card = hud.showCard(`<h2>${title}</h2><p class="sub"><span class="wallet"><i>${COIN}</i>${cost}</span></p><p class="sub" data-msg>${coins < cost ? tx('market.short', { n: cost - coins }) : ''}</p><div class="btns"><button class="btn green" data-buy ${coins < cost ? 'disabled' : ''}>${tx('market.buy')}</button><button class="btn" data-close>${tx('btn.back')}</button></div>`);
  card.querySelector('[data-close]')?.addEventListener('click', () => {
    Sfx.click();
    done();
  });
  const buyBtn = card.querySelector<HTMLButtonElement>('[data-buy]');
  buyBtn?.addEventListener('click', () => {
    buyBtn.disabled = true;
    Sfx.unlock();
    void buy().then((r) => {
      if (r === 'ok') {
        Sfx.win();
        GameKit.haptic('success');
        done();
        return;
      }
      const msg = card.querySelector('[data-msg]');
      if (msg !== null) msg.textContent = r === 'coins' ? tx('market.short', { n: cost - Progress.get().wallet }) : tx('garden.offline');
    });
  });
};

const showPicker = (plot: number): void => {
  const seeds = Progress.farm()?.seeds ?? [];
  const tiles = (Object.keys(GROW) as Crop[])
    .map((c) => {
      const cost = SEED_COST[c];
      const locked = !canPlant(c, seeds) && cost !== undefined;
      const foot = locked ? `<small class="lock"><i>${COIN}</i>${cost}</small>` : `<small>${tx('garden.yield', { n: GROW[c].yield })}</small>`;
      return `<button data-crop="${c}" class="${locked ? 'locked' : ''}"><i>${CROP_ICON[c]}</i>${tx(`crop.${c}`)}<small>${formatLeft(GROW[c].ms)}</small>${foot}</button>`;
    })
    .join('');
  const card = hud.showCard(`<h2>${tx('garden.pick')}</h2><div class="picker">${tiles}</div><div class="btns"><button class="btn" data-close>${tx('btn.back')}</button></div>`);
  card.querySelector('[data-close]')?.addEventListener('click', () => showTitle());
  // Safety net: a tap that arrives right after the picker opened is the same finger, not a choice.
  const openedAt = performance.now();
  card.querySelectorAll<HTMLButtonElement>('[data-crop]').forEach((b) =>
    b.addEventListener('click', () => {
      if (performance.now() - openedAt < GHOST_TAP_MS) return;
      Sfx.click();
      const crop = b.dataset['crop'] as Crop;
      const cost = SEED_COST[crop];
      if (!canPlant(crop, Progress.farm()?.seeds ?? []) && cost !== undefined) {
        confirmBuy(tx('market.seeds', { crop: tx(`crop.${crop}`) }), cost, async () => (await Progress.market('buy-seed', { crop })).result, () => showPicker(plot));
        return;
      }
      void Progress.plant(plot, crop).then((ok) => {
        showTitle();
        if (!ok) hud.hint(tx('garden.offline'));
        else GameKit.haptic('light');
      });
    }),
  );
};

/** The next garden bed, bought at its "for sale" spot. */
export const buyBed = (): void => {
  const cost = Progress.farm()?.nextPlotCost ?? null;
  if (cost === null) return;
  confirmBuy(tx('market.bed'), cost, async () => (await Progress.market('buy-plot')).result, () => showTitle());
};

/** A tap on a bed or its bubble. */
export const tapPlot = (plot: number): void => {
  const farm = Progress.farm();
  if (!S.gardenOpen || farm === null) return;
  const p = farm.plots[plot];
  if (p === undefined) return;
  if (p === null) {
    showPicker(plot);
    return;
  }
  if (stageOf(p, Progress.serverNow()) !== 'ready') return;
  void Progress.harvest(plot).then((got) => {
    if (got === null) return;
    Sfx.win();
    GameKit.haptic('success');
    const at = garden.topOf(plot);
    if (at !== undefined) {
      const sp = toScreen(at);
      hud.float(sp.x, sp.y, `+${got.amount} ${tx(`crop.${got.crop}`)}`, 'big');
    }
    hud.pantry(Progress.farm()?.pantry ?? {}, CROP_ICON, true);
  });
};

/** Beds farther than this from the chef show no bubble (owner: "writings all over the screen"). */
const BED_REACH = 16;
const near = (p: THREE.Vector3): boolean => Math.hypot(p.x - titleChef.root.position.x, p.z - titleChef.root.position.z) < BED_REACH;

/** Per frame while the garden is open: one bubble per bed (Plant / countdown ring / Harvest). */
export const drawGardenBubbles = (): void => {
  const farm = Progress.farm();
  hud.pantry(farm?.pantry ?? {}, CROP_ICON);
  if (farm === null) return;
  const now = Progress.serverNow();
  // The next bed for sale, where it will stand (not while visiting a friend's farm).
  if (farm.nextPlotCost !== null && S.visitingDecor === null) {
    const slot = garden.slotTop(farm.plots.length);
    const sp = near(slot) ? onScreen(slot) : null;
    // Only while its place is in view, and below any bed bubble it would sit on.
    if (sp === null) hud.removeBubble('gbuy');
    else {
      let y = sp.y;
      for (let k = 0; k < farm.plots.length; k++) {
        const t = garden.topOf(k);
        const bp = t === undefined ? null : onScreen(t);
        if (bp !== null && Math.abs(bp.x - sp.x) < 70 && Math.abs(bp.y - y) < 34) y = bp.y + 40;
      }
      hud.bubble('gbuy', sp.x, y, `<span>+</span><i>${COIN}</i>${farm.nextPlotCost}`, 'garden gbuy');
    }
  } else hud.removeBubble('gbuy');
  for (const [i, p] of farm.plots.entries()) {
    const at = garden.topOf(i);
    if (at === undefined) continue;
    const sp = near(at) ? onScreen(at) : null;
    // A bed far from the chef, behind the town camera, or far off screen, shows no bubble.
    if (sp === null) {
      hud.removeBubble(`gp${i}`);
      continue;
    }
    if (p === null) hud.bubble(`gp${i}`, sp.x, sp.y, tx('garden.plant'), 'garden gplant');
    else if (stageOf(p, now) === 'ready') hud.bubble(`gp${i}`, sp.x, sp.y, `<div class="gb"><i>${CROP_ICON[p.crop]}</i>${tx('garden.ready')}</div>`, 'garden gready');
    else {
      const f = Math.min(1, (now - p.plantedAt) / Math.max(1, p.readyAt - p.plantedAt));
      const deg = Math.round(f * 72) * 5;
      hud.bubble(`gp${i}`, sp.x, sp.y, `<div class="ring" style="background:conic-gradient(#78be4c ${deg}deg,#f8e2c6 0)"><i>${CROP_ICON[p.crop]}</i></div><span>${formatLeft(p.readyAt - now)}</span>`, 'garden ggrow');
    }
  }
};
