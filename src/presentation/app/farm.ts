import { Progress, Sfx } from '@root/composition';
import { t as tx } from '@presentation/i18n';
import { UPGRADES } from '@domain/rules';
import { PIZZA_PLACE } from '@domain/places';
import { COIN, CROP_ICON } from '@presentation/ui/icons';
import { GROW, sellValue } from '@domain/garden';
import type { Crop } from '@domain/rules';
import { DECOR } from '@presentation/world/decor';
import { mergeStatic } from '@presentation/world/merge-static';
import { bakeShadows, decorGroup, hud } from '@presentation/app/stage';
import { S } from '@presentation/app/state';

/**
 * The player's farm and own save (systems/progress.ts — server + device copy): best stars, wallet,
 * upgrades, decor, and the shop that spends coins on them. In a friend's room the room shows the
 * host's decor (`S.visitingDecor`) while the player's own save stays theirs.
 */
export const readBest = (): Record<string, number> => Progress.get().best;
export const saveBest = (day: number, stars: number): void =>
  Progress.update((p) => ({ ...p, best: { ...p.best, [String(day)]: Math.max(p.best[String(day)] ?? 0, stars) } }));
const wallet = (): number => Progress.get().wallet;
export const readOwned = (): string[] => [...Progress.get().owned];
export const walletHtml = (): string => `<span class="wallet"><i>${COIN}</i>${wallet()}</span>`;
export const readDecor = (): string[] => [...(S.visitingDecor ?? Progress.get().decor)];

/** Puts the bought decor into the room and redraws the room's shadows once. */
export const placeDecor = (): void => {
  decorGroup.clear();
  const owned = readDecor();
  for (const d of DECOR) if (owned.includes(d.id)) decorGroup.add(d.build());
  mergeStatic(decorGroup);
  bakeShadows();
};

export const showShop = (back: () => void): void => {
  const owned = readOwned();
  const decor = readDecor();
  const coins = wallet();
  const row = (id: string, name: string, desc: string, cost: number, has: boolean, kind: string): string =>
    `<div class="up ${has ? 'owned' : ''}"><div><b>${name}</b><span>${desc}</span></div>${has ? `<span>${tx('shop.owned')}</span>` : `<button class="btn green" data-${kind}="${id}" ${coins < cost ? 'disabled' : ''}>${tx('shop.cost', { n: cost })}</button>`}</div>`;
  // The stone oven floor is the pizza place's: offered once the place is bought.
  const rows = UPGRADES.filter((u) => u.id !== 'stone' || owned.includes(PIZZA_PLACE.id)).map((u) => row(u.id, tx(`up.${u.id}.name`), tx(`up.${u.id}.desc`), u.cost, owned.includes(u.id), 'buy')).join('');
  const decorRows = DECOR.map((d) => row(d.id, tx(`decor.${d.id}.name`), tx(`decor.${d.id}.desc`), d.cost, decor.includes(d.id), 'decor')).join('');
  // The market buys the farm's produce (games API decides the price and pays the shared wallet).
  const pantry = Progress.farm()?.pantry ?? {};
  const sellRows = (Object.keys(GROW) as Crop[])
    .filter((c) => (pantry[c] ?? 0) > 0)
    .map((c) => `<div class="up"><div><b><i class="ci">${CROP_ICON[c]}</i>${tx(`crop.${c}`)} ×${pantry[c] ?? 0}</b></div><button class="btn green" data-sell="${c}">${tx('market.sell', { n: sellValue(c, pantry) })}</button></div>`)
    .join('');
  const sellHtml = sellRows === '' ? '' : `<h3 class="shop-h">${tx('market.produce')}</h3><div class="shop">${sellRows}</div>`;
  const card = hud.showCard(`<h2>${tx('market.title')}</h2><p class="sub">${tx('shop.savings')} ${walletHtml()}</p>${sellHtml}<h3 class="shop-h">${tx('btn.upgrades')}</h3><div class="shop">${rows}</div><h3 class="shop-h">${tx('shop.decor')}</h3><div class="shop">${decorRows}</div><div class="btns pin"><button class="btn" data-back>${tx('btn.back')}</button></div>`, 'shop-card');
  card.querySelectorAll<HTMLButtonElement>('[data-decor]').forEach((b) =>
    b.addEventListener('click', () => {
      const d = DECOR.find((x) => x.id === b.dataset['decor']);
      if (d === undefined || wallet() < d.cost) return;
      Progress.update((p) => ({ ...p, wallet: p.wallet - d.cost, decor: [...p.decor, d.id] }));
      Progress.track('purchase', `decor:${d.id}`);
      placeDecor();
      Sfx.win();
      showShop(back);
    }),
  );
  card.querySelectorAll<HTMLButtonElement>('[data-sell]').forEach((b) =>
    b.addEventListener('click', () => {
      b.disabled = true;
      Sfx.unlock();
      void Progress.market('sell', { crop: b.dataset['sell'] }).then((r) => {
        if (r.result === 'ok') {
          Sfx.win();
          const at = b.getBoundingClientRect();
          hud.float(at.left + at.width / 2, at.top, `+${r.earned ?? 0}`, 'big');
        } else hud.hint(tx('garden.offline'));
        showShop(back);
      });
    }),
  );
  card.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) =>
    b.addEventListener('click', () => {
      const u = UPGRADES.find((x) => x.id === b.dataset['buy']);
      if (u === undefined || wallet() < u.cost) return;
      Progress.update((p) => ({ ...p, wallet: p.wallet - u.cost, owned: [...p.owned, u.id] }));
      Progress.track('purchase', `up:${u.id}`);
      Sfx.win();
      showShop(back);
    }),
  );
  card.querySelector('[data-back]')?.addEventListener('click', () => {
    Sfx.click();
    back();
  });
};
