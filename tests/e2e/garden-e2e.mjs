const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
import { execSync } from 'node:child_process';
const OUT = process.argv[2] ?? '/tmp';
const out = [];
const check = (l, ok) => out.push(`${ok ? 'PASS' : 'FAIL'} ${l}`);

/** The follow camera shows the farm once the chef is there (2026-11-27 Option B camera). */
const toFarm = async (pg) => {
  // The game opens inside the burger place (2026-11-28): step out to the town first.
  await pg.waitForSelector('[data-town], [data-places]', { timeout: 60000 });
  if ((await pg.$('[data-town]')) !== null) await pg.click('[data-town]');
  await pg.waitForSelector('.bubble.place[data-id="pl-diner"]', { timeout: 30000 });
  await pg.evaluate(() => window.__chef.root.position.set(-7.3, 0, 7.2));
  await pg.waitForTimeout(1500);
};
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true });
const p = await ctx.newPage();
p.on('pageerror', (e) => out.push(`PAGEERROR ${e.message}`));
await p.goto(process.env.URL ?? 'http://localhost:5191/');
await toFarm(p);
// The garden lives in the yard (the hub): its beds are live as soon as the game opens.
await p.waitForSelector('.bubble.gplant');
await p.waitForTimeout(1200);
await p.screenshot({ path: OUT + '/garden-1-empty.png' });
check('three Plant bubbles', (await p.$$('.bubble.gplant')).length === 3);
await p.click('.bubble[data-id="gp0"]');
await p.waitForSelector('[data-crop]');
await p.screenshot({ path: OUT + '/garden-2-picker.png' });
await p.click('[data-crop="lettuce"]');
await p.waitForTimeout(1500);
check('bed 1 is growing (countdown ring)', (await p.$$('.bubble.ggrow')).length === 1);
await p.screenshot({ path: OUT + '/garden-3-growing.png' });
// Ripen it on the local server.
const guest = await p.evaluate(() => localStorage.getItem('tiny-diner-guest'));
execSync(`cd /Users/recep/Documents/GitHub/recipely-chefs-diner/worker && npx wrangler d1 execute chefs-diner --local --command "UPDATE user_saves SET state = json_set(state, '$.farm.garden.plots[0].readyAt', 1, '$.farm.garden.plots[0].plantedAt', 0) WHERE player_id = 'g:${guest}'"`, { stdio: 'ignore' });
await p.reload();
await toFarm(p);
await p.waitForSelector('.bubble.gready');
await p.waitForTimeout(800);
check('ripe bed shows Harvest', (await p.$$('.bubble.gready')).length === 1);
await p.screenshot({ path: OUT + '/garden-4-ready.png' });
await p.click('.bubble.gready', { force: true });
// The chef walks to the bed first (slow in a software-rendered browser): wait for the bed to empty.
await p.waitForFunction(() => document.querySelectorAll('.bubble.gplant').length === 3, null, { timeout: 30000 }).catch(() => undefined);
await p.waitForTimeout(500);
const pantry = await p.textContent('.pantry');
check(`harvest reaches the pantry (${pantry?.trim()})`, /3/.test(pantry ?? ''));
check('bed is empty again', (await p.$$('.bubble.gplant')).length === 3);
await p.screenshot({ path: OUT + '/garden-5-harvested.png' });
// A day uses the produce: the salad/veggie orders get a Fresh badge only if those dishes are on the menu (day 1 = burger: bun from wheat only) — check the pantry chip shows in the day.
// The follow camera turns with the chef: the Places menu reaches the place whichever way it faces.
await p.click('[data-places]');
await p.click('[data-place="diner"]');
await p.waitForSelector('[data-go]');
await p.click('[data-go]'); await p.waitForTimeout(600); await p.click('[data-go]').catch(() => undefined);
await p.waitForTimeout(4000);
check('pantry chip shows during the day', await p.$eval('.pantry', (e) => e.style.display === 'flex'));
await b.close();
console.log(out.join('\n'));
