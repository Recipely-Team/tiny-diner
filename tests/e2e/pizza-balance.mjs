// Pizza balance check: a simple bot plays whole pizza days solo on Normal, one pizza at a time
// (no second oven, no planning ahead) — a floor for a real player. Prints coins against the goals.
// Usage: PLAYWRIGHT=…/playwright/index.mjs node tests/e2e/pizza-balance.mjs [day …]   (days: 101–110)
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const days = process.argv.slice(2).map(Number).filter((n) => n > 100);
// The Mac's GPU (Metal via ANGLE): software GL runs a day at ~20 % speed (frame time is capped at 1/20 s).
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: Number(process.env.W ?? 320), height: Number(process.env.H ?? 180) } })).newPage();
await p.goto(process.env.URL ?? 'http://localhost:5191/');
await p.waitForSelector('[data-town], [data-places]', { timeout: 60000 });
await p.evaluate(() => window.__progressApi.update((x) => ({ ...x, owned: [...new Set([...x.owned, 'pizza-place'])], best: { ...x.best, 101: 1, 102: 1, 103: 1, 104: 1, 105: 1, 106: 1, 107: 1, 108: 1, 109: 1 }, mode: 'normal' })));

const hand = () => p.evaluate(() => JSON.stringify(window.__diner()?.cooks[0]?.hand ?? null));
const over = () => p.evaluate(() => window.__diner()?.isOver !== false);
/** Taps a target and waits for the cook to finish the job (its queue empties). */
const tap = async (target) => {
  await p.evaluate((t) => window.__act(t), target);
  await p.waitForFunction(() => (window.__diner()?.cooks[0]?.queue.length ?? 0) === 0 && window.__diner()?.cooks[0]?.doing === null, null, { timeout: 20000 }).catch(() => undefined);
};
const chop = new Set(['mushroom', 'pepper']);

for (const day of days) {
  await p.evaluate((d) => { window.__progressApi.update((x) => x); }, day);
  await p.click('[data-places]').catch(() => undefined);
  await p.click('[data-place="pizza"]');
  await p.waitForSelector(`.dayb[data-day="${day}"]`);
  await p.click(`.dayb[data-day="${day}"]`);
  await p.click('[data-go]');
  await p.waitForSelector('[data-go]');
  await p.click('[data-go]');
  await p.waitForFunction(() => window.__diner()?.guests.some((g) => g !== null && g.state === 'waiting'), null, { timeout: 30000 });
  while (!(await over())) {
    const job = await p.evaluate(() => {
      const d = window.__diner();
      const seat = d.guests.findIndex((g) => g !== null && g.state === 'waiting');
      if (seat < 0) return null;
      const g = d.guests[seat];
      const i = g.dishes.findIndex((_, k) => (g.got & (1 << k)) === 0);
      const plate = [...d.state.entries()].find(([id, st]) => id.startsWith('plate-') && st.plate !== null && st.plate.length === 0)?.[0] ?? null;
      return { seat, needs: g.dishes[i].needs, plate };
    });
    if (job === null || job.plate === null) { await p.waitForTimeout(300); continue; }
    for (const ing of job.needs.filter((n) => chop.has(n))) {
      await tap({ station: `crate-${ing}` });
      await tap({ station: 'board' });
      await p.waitForFunction(() => window.__diner()?.state.get('board')?.chopT === 0, null, { timeout: 5000 }).catch(() => undefined);
      await tap({ station: 'board' });
      await tap({ station: job.plate });
    }
    await tap({ station: job.plate });
    for (const ing of job.needs.filter((n) => !chop.has(n))) await tap({ station: `crate-${ing}` });
    await tap({ station: 'oven-1' });
    await p.waitForFunction(() => window.__diner()?.state.get('oven-1')?.bake !== undefined || window.__diner()?.isOver, null, { timeout: 20000 }).catch(() => undefined);
    await tap({ station: 'oven-1' });
    if ((await hand()).includes('baked')) {
      const seat = await p.evaluate((needs) => window.__diner().guests.findIndex((g) => g !== null && g.state === 'waiting' && g.dishes.some((r) => r.needs.length === needs.length && r.needs.every((n) => needs.includes(n)))), job.needs);
      await tap(seat >= 0 ? { seat } : { station: 'trash' });
    }
    if ((await hand()) !== 'null') await tap({ station: 'trash' });
    if ((await hand()) !== 'null') await tap({ station: job.plate });
  }
  const r = await p.evaluate(() => ({ coins: window.__diner().coins, served: window.__diner().served, lost: window.__diner().lost, goals: window.__diner().day.goals }));
  console.log(`day ${day}: ${r.coins} coins, served ${r.served}, lost ${r.lost}, goals ${r.goals.join('/')}`);
  await p.waitForSelector('[data-menu]', { timeout: 20000 });
  await p.click('[data-menu]');
  await p.waitForSelector('.inside-card');
}
await b.close();
