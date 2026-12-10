import { describe, expect, it } from 'vitest';
import { DAYS, DIFFICULTY, GRILL, RECIPES, UPGRADES, VIP_PATIENCE, withDifficulty, addToPlate, canAddToPlate, grillState, isReady, matches, modsFor, payFor, pickOrder, starsFor, streakBonus } from '@domain/rules';
import { needsChop, needsGrill, withPlayers, type DayConfig } from '@domain/rules';

describe('Tiny Diner rules', () => {
  it('grills a patty from raw to cooked to burnt', () => {
    expect(grillState(0)).toBe('raw');
    expect(grillState(GRILL.cookSec)).toBe('cooked');
    expect(grillState(GRILL.burnSec)).toBe('burnt');
  });

  it('only ready items go on a plate, each once', () => {
    expect(isReady({ ing: 'patty', state: 'raw' })).toBe(false);
    expect(isReady({ ing: 'patty', state: 'cooked' })).toBe(true);
    expect(isReady({ ing: 'patty', state: 'burnt' })).toBe(false);
    expect(isReady({ ing: 'lettuce', state: 'raw' })).toBe(false);
    expect(isReady({ ing: 'lettuce', state: 'chopped' })).toBe(true);
    expect(isReady({ ing: 'bun', state: 'raw' })).toBe(true);
    expect(canAddToPlate(['bun'], { ing: 'bun', state: 'raw' })).toBe(false);
    expect(canAddToPlate(['bun'], { ing: 'cheese', state: 'raw' })).toBe(true);
  });

  it('stacks in burger order and matches recipes exactly', () => {
    let plate = addToPlate([], 'cheese');
    plate = addToPlate(plate, 'patty');
    plate = addToPlate(plate, 'bun');
    expect(plate).toEqual(['bun', 'patty', 'cheese']);
    expect(matches(plate, RECIPES['cheeseburger']!)).toBe(true);
    expect(matches(plate, RECIPES['burger']!)).toBe(false);
  });

  it('pays more for a short wait', () => {
    const r = RECIPES['burger']!;
    expect(payFor(r, 1)).toEqual({ price: 10, tip: 6 });
    expect(payFor(r, 0)).toEqual({ price: 10, tip: 0 });
  });

  it('every day is winnable: its menu exists and its goals rise', () => {
    for (const d of DAYS) {
      for (const id of d.menu) expect(RECIPES[id]).toBeDefined();
      expect(d.goals[0]).toBeLessThan(d.goals[1]);
      expect(d.goals[1]).toBeLessThan(d.goals[2]);
      // Three-star goal must be reachable: at most one guest per `every` seconds, best tip.
      const guests = Math.floor(d.seconds / d.every) + 1;
      const best = Math.max(...d.menu.map((id) => RECIPES[id]!.price * 1.6));
      expect(guests * best).toBeGreaterThan(d.goals[2]);
    }
    expect(starsFor(105, DAYS[0]!.goals)).toBe(2);
    expect(pickOrder(DAYS[0]!, () => 0.99).id).toBe('burger');
  });
});

describe('Tiny Diner meta', () => {
  it('upgrades change the right knobs only when owned', () => {
    expect(modsFor([])).toEqual({ speed: 1, grill: 1, patience: 1, tip: 1, burn: 1 });
    expect(modsFor(['shoes', 'tipjar'])).toEqual({ speed: 1.2, grill: 1, patience: 1, tip: 1.5, burn: 1 });
    expect(modsFor(['stone']).burn).toBe(1.5);
    expect(UPGRADES.every((u, i, a) => i === 0 || u.cost >= (a[i - 1] as typeof u).cost)).toBe(true);
  });

  it('a streak pays from the second serve and caps', () => {
    expect([1, 2, 3, 5, 9].map(streakBonus)).toEqual([0, 3, 6, 12, 12]);
  });

  it('has ten days whose menus only use real recipes, with goals rising', () => {
    expect(DAYS).toHaveLength(10);
    for (const d of DAYS) {
      for (const id of d.menu) expect(RECIPES[id], `${d.day}: ${id}`).toBeDefined();
      expect(d.goals[0] < d.goals[1] && d.goals[1] < d.goals[2]).toBe(true);
    }
    for (let i = 1; i < DAYS.length; i++) expect(DAYS[i]!.goals[0]).toBeGreaterThanOrEqual(DAYS[i - 1]!.goals[0]);
  });

  it('every recipe can be plated (no ingredient twice, fits the stack)', () => {
    for (const r of Object.values(RECIPES)) {
      let plate: string[] = [];
      for (const ing of r.needs) {
        const it = { ing, state: needsGrill(ing) ? 'cooked' : needsChop(ing) ? 'chopped' : 'raw' } as const;
        expect(canAddToPlate(plate as never, it as never), `${r.id}: ${ing}`).toBe(true);
        plate = addToPlate(plate as never, ing);
      }
      expect(matches(plate as never, r, r.oven === true ? 'baked' : undefined)).toBe(true);
    }
  });

  it('a VIP pays double and waits less', () => {
    const r = RECIPES['burger']!;
    expect(payFor(r, 1, true).price).toBe(payFor(r, 1).price * 2);
    expect(payFor(r, 1, true).tip).toBe(payFor(r, 1).tip * 2);
    expect(VIP_PATIENCE).toBeLessThan(1);
  });

  it('relaxed is gentler than easy on every day (patience, guest pace, goals)', () => {
    for (const d of DAYS) {
      const relaxed = withDifficulty(d, 'relaxed');
      const easy = withDifficulty(d, 'easy');
      expect(relaxed.patience).toBeGreaterThan(easy.patience);
      expect(relaxed.every).toBeGreaterThan(easy.every);
      expect(relaxed.goals[0]).toBeLessThanOrEqual(easy.goals[0]);
    }
  });

  it('easy gives more patience, slower guests and lower goals; hard the opposite; normal is unchanged', () => {
    const d = DAYS[3]!;
    const easy = withDifficulty(d, 'easy');
    const hard = withDifficulty(d, 'hard');
    expect(withDifficulty(d, 'normal')).toEqual(d);
    expect(easy.patience).toBeGreaterThan(d.patience);
    expect(easy.every).toBeGreaterThan(d.every);
    expect(easy.goals[2]).toBeLessThan(d.goals[2]);
    expect(hard.patience).toBeLessThan(d.patience);
    expect(hard.goals[0]).toBeGreaterThan(d.goals[0]);
    for (const mode of Object.keys(DIFFICULTY) as (keyof typeof DIFFICULTY)[]) {
      const g = withDifficulty(d, mode).goals;
      expect(g[0] < g[1] && g[1] < g[2]).toBe(true);
    }
  });
});

describe('withPlayers', () => {
  const day = DAYS[4] as DayConfig;
  it('leaves a solo day unchanged', () => {
    expect(withPlayers(day, 1)).toEqual(day);
  });
  it('keeps four cooks busy: faster guests, higher goals and the café tables open', () => {
    const four = withPlayers(day, 4);
    expect(four.every).toBeLessThan(day.every / 2);
    expect(four.goals[0]).toBeGreaterThan(day.goals[0] * 2.5);
    expect(four.seats).toBe(5);
    expect(withPlayers(day, 2).seats).toBe(3);
  });
});

describe('fresh produce from the farm', () => {
  it('uses one of each crop a dish needs while the stock lasts', async () => {
    const { RECIPES, takeFresh, canUseFresh } = await import('@domain/rules');
    const stock = { lettuce: 1, wheat: 5 };
    const veggie = RECIPES['veggie']!;
    expect(canUseFresh(veggie, stock)).toBe(true);
    expect(takeFresh(veggie, stock)).toEqual({ wheat: 1, lettuce: 1 });
    expect(takeFresh(veggie, stock)).toEqual({ wheat: 1 });
    expect(stock).toEqual({ lettuce: 0, wheat: 3 });
    expect(canUseFresh(RECIPES['burger']!, { lettuce: 2 })).toBe(false);
  });
});

describe('tips jar (as the game shows it)', () => {
  it('builds up on server time, capped', async () => {
    const { tipsIn, tipsFill } = await import('@domain/tips');
    const t = { since: 1_000, perMinute: 0.3, capMs: 4 * 3_600_000 };
    expect(tipsIn(t, 1_000 + 60 * 60_000)).toBe(18);
    expect(tipsIn(t, 1_000 + 99 * 3_600_000)).toBe(72);
    expect(tipsFill(t, 1_000 + 2 * 3_600_000)).toBe(0.5);
    expect(tipsIn({ ...t, since: 0 }, 5_000)).toBe(0);
  });
});

describe('star gifts', () => {
  it('every 6 stars in total unlocks the next decor piece not owned yet', async () => {
    const { giftsFor, totalStars } = await import('@domain/rewards');
    expect(totalStars({ 1: 3, 2: 2 })).toBe(5);
    expect(giftsFor(5, 6, ['plant', 'clock', 'rug'], ['plant'])).toEqual(['clock']);
    expect(giftsFor(6, 8, ['plant', 'clock'], [])).toEqual([]);
    expect(giftsFor(4, 13, ['plant', 'clock', 'rug'], [])).toEqual(['plant', 'clock']);
  });
});
