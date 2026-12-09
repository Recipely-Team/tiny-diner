import { t as tx } from '@presentation/i18n';
import { RECIPES, type Recipe } from '@domain/rules';
import { dishIcons } from '@presentation/ui/icons';
import { Progress } from '@root/composition';
import { hud } from '@presentation/app/stage';

/**
 * The cookbook (Phase 2): every dish, how often the player has served it; unserved ones stay "?".
 * Grouped by restaurant: the burger place's dishes, then the pizza place's oven dishes.
 */
export const showCookbook = (back: () => void): void => {
  const book = Progress.get().cookbook;
  const rowsOf = (list: readonly Recipe[]): string => list
    .map((r) => {
      const n = book[r.id] ?? 0;
      const ings = dishIcons(r);
      return `<div class="up ${n > 0 ? 'owned' : ''}"><div><b>${n > 0 ? tx(`recipe.${r.id}`) : '?'}</b><span class="oings">${ings}</span></div><span>${n > 0 ? tx('cookbook.count', { n }) : tx('cookbook.locked')}</span></div>`;
    })
    .join('');
  const all = Object.values(RECIPES);
  const rows = (['burger', 'pizza'] as const)
    .map((place) => `<h3 class="shop-h">${tx(`place.${place}`)}</h3><div class="shop">${rowsOf(all.filter((r) => (r.oven === true) === (place === 'pizza')))}</div>`)
    .join('');
  const served = Object.values(RECIPES).filter((r) => (book[r.id] ?? 0) > 0).length;
  const card = hud.showCard(`<h2>${tx('cookbook.title')}</h2><p class="sub">${served} / ${Object.keys(RECIPES).length}</p>${rows}<div class="btns pin"><button class="btn" data-back>${tx('btn.back')}</button></div>`, 'shop-card');
  card.querySelector('[data-back]')?.addEventListener('click', back);
};
