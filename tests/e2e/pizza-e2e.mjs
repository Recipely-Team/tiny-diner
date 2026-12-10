// Pizza place, end to end on a local build: buy it with coins, open its Day 1, build the first
// guest's pizza raw on a plate, bake it whole in the oven, take it out and serve it.
// Usage: PLAYWRIGHT=…/playwright/index.mjs node tests/e2e/pizza-e2e.mjs [screenshot dir]
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const OUT = process.argv[2] ?? '/tmp';
const out = [];
const check = (l, ok) => out.push(`${ok ? 'PASS' : 'FAIL'} ${l}`);

const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true });
const p = await ctx.newPage();
p.on('pageerror', (e) => out.push(`PAGEERROR ${e.message}`));
await p.goto(process.env.URL ?? 'http://localhost:5191/');
await p.waitForSelector('[data-town], [data-places]', { timeout: 60000 });
await p.evaluate(() => window.__progressApi.update((x) => ({ ...x, wallet: Math.max(x.wallet, 1000), owned: x.owned.filter((id) => id !== 'pizza-place') })));

// A burger day ends with the savings for the pizza place: the results card offers it.
await p.evaluate(() => window.__progressApi.update((x) => ({ ...x, wallet: 1000 })));
await p.waitForSelector('[data-go]');
await p.click('[data-go]');
await p.waitForSelector('[data-go]');
await p.click('[data-go]');
await p.waitForFunction(() => window.__diner() !== null, null, { timeout: 30000 });
await p.evaluate(() => window.__diner().update(999, 0));
await p.waitForSelector('[data-menu]', { timeout: 20000 });
check('the results card offers the pizza place once the savings cover it', (await p.$('[data-pizza]')) !== null);
await p.click('[data-pizza]');
// Walks between the two restaurants (~19 m) take ~30 s at software GL's ~3.5 fps (the game caps
// each frame's step; under 8 s on a phone), up to ~60 s from inside the burger place: 90 s.
const WALK = { timeout: 90000 };
await p.waitForSelector('[data-buy]', WALK);
check('…and the offer opens its buy card', (await p.$('[data-buy]:not([disabled])')) !== null);
await p.click('[data-back]');
await p.waitForSelector('[data-places]');
// The burger place's menu keeps the next unlock in sight: the pizza place and what it still costs.
await p.evaluate(() => window.__progressApi.update((x) => ({ ...x, wallet: 230 })));
await p.click('[data-places]');
await p.click('[data-place="diner"]');
await p.waitForSelector('[data-switch]', WALK);
check(`the burger menu counts down to the pizza place (${await p.textContent('[data-switch]')})`, /120/.test(await p.textContent('[data-switch]')));
await p.evaluate(() => window.__progressApi.update((x) => ({ ...x, wallet: 1000 })));
// The Places menu reaches the pizza place; not owned yet, it sells itself.
await p.click('[data-places]');
await p.click('[data-place="pizza"]');
await p.waitForSelector('[data-buy]', WALK);
await p.screenshot({ path: OUT + '/pizza-1-buy.png' });
const before = await p.evaluate(() => window.__progress().wallet);
await p.click('[data-buy]');
await p.waitForSelector('.inside-card');
const after = await p.evaluate(() => window.__progress());
check(`buying spends 350 coins (${before} → ${after.wallet})`, before - after.wallet === 350);
check('the pizza place is owned', after.owned.includes('pizza-place'));
check('ten pizza days, the first one open', (await p.$$('.dayb')).length === 10 && (await p.$$('.dayb:not([disabled])')).length === 1);
check('the kitchen shows the pizza set', await p.evaluate(() => window.__kitchen.place === 'pizza' && window.__kitchen.stations.some((s) => s.id === 'oven-1')));
await p.waitForTimeout(800);
await p.screenshot({ path: OUT + '/pizza-2-inside.png' });
await p.click('[data-switch]');
await p.waitForTimeout(300);
check('the chip switches to the burger place', await p.evaluate(() => window.__kitchen.place === 'burger') && (await p.textContent('.inside-card h1')) === 'Tiny Diner');
await p.click('[data-switch]');
await p.waitForTimeout(300);
check('…and back to the pizza place', await p.evaluate(() => window.__kitchen.place === 'pizza'));
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(800);
await p.screenshot({ path: OUT + '/pizza-2b-portrait.png' });
// Turned with the menu open, the kitchen is framed again above the card (not left of a stale side panel).
const framed = await p.evaluate(() => {
  const at = window.__toScreen(new window.__THREE.Vector3(0, 0, 0));
  const top = document.querySelector('.inside-card').getBoundingClientRect().top;
  return { x: Math.round(at.x), y: Math.round(at.y), top: Math.round(top) };
});
check(`turned to portrait, the kitchen stays in view above the menu (${JSON.stringify(framed)})`, framed.x > 60 && framed.x < 330 && framed.y > 0 && framed.y < framed.top);
await p.setViewportSize({ width: 844, height: 390 });
await p.waitForTimeout(500);

await p.click('[data-go]');
await p.waitForSelector('[data-go]');
await p.waitForTimeout(400);
await p.screenshot({ path: OUT + '/pizza-3-intro.png' });
await p.click('[data-go]');
await p.waitForFunction(() => window.__diner()?.guests.some((g) => g !== null && g.state === 'waiting'), null, { timeout: 30000 });
await p.waitForTimeout(600);
await p.screenshot({ path: OUT + '/pizza-4-day.png' });

/** Taps a station and waits until the cook's hand is what `want` says (the chef walks first). */
const tap = async (station, want) => {
  await p.evaluate((s) => window.__act({ station: s }), station);
  await p.waitForFunction((w) => JSON.stringify(window.__diner()?.cooks[0]?.hand ?? null).includes(w), want, { timeout: 30000 });
};
const order = await p.evaluate(() => {
  const i = window.__diner().guests.findIndex((g) => g !== null && g.state === 'waiting');
  return { seat: i, needs: window.__diner().guests[i].dishes[0].needs, id: window.__diner().guests[i].dishes[0].id };
});
await tap('plate-1', '"plate"');
for (const ing of order.needs) await tap(`crate-${ing}`, `"${ing}"`);
await p.screenshot({ path: OUT + '/pizza-5-raw.png' });
await p.evaluate(() => window.__act({ station: 'oven-1' }));
await p.waitForFunction(() => window.__diner()?.state.get('oven-1')?.plate !== null, null, { timeout: 30000 });
check(`the raw ${order.id} went into the oven`, await p.evaluate(() => window.__diner().cooks[0].hand === null));
await p.waitForTimeout(2500);
await p.screenshot({ path: OUT + '/pizza-6-baking.png' });
// Software GL runs ~3.5 fps here and game time follows frames: the bake lands near 30 s of wall time.
await p.waitForFunction(() => window.__diner()?.state.get('oven-1')?.bake === 'baked', null, { timeout: 60000 });
await tap('oven-1', '"baked"');
await p.screenshot({ path: OUT + '/pizza-7-baked.png' });
const coins = await p.evaluate(() => window.__diner().coins);
await p.evaluate((seat) => window.__act({ seat }), order.seat);
await p.waitForFunction((c) => window.__diner().coins > c, coins, { timeout: 30000 }).catch(() => undefined);
const paid = await p.evaluate(() => window.__diner().coins);
check(`serving the baked ${order.id} pays (${coins} → ${paid})`, paid > coins);
await p.waitForTimeout(800);
await p.screenshot({ path: OUT + '/pizza-8-served.png' });
check('no page errors', !out.some((l) => l.startsWith('PAGEERROR')));
await b.close();
console.log(out.join('\n'));
