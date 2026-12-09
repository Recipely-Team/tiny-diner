/**
 * The farm market, end to end (2026-11-27): buy a garden bed and a seed pack with coins, plant the
 * new crop in the new bed, harvest it and sell it at the stall. Coins are always the server's.
 * Needs: `npm run dev -- --port 5191` and the games API (`recipely-chefs-diner/worker`, `npm run dev`, :8787).
 * Run: `node tests/e2e/market-e2e.mjs [shots dir]` — PASS/FAIL lines, exit 1 on any FAIL.
 */
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
import { execFileSync } from 'node:child_process';

const OUT = process.argv[2] ?? '/tmp';
const BASE = process.env.URL ?? 'http://localhost:5191/';
const API = new URL('../../../recipely-chefs-diner/worker/', import.meta.url).pathname;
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
const d1 = (sql) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'chefs-diner', '--local', '--command', sql], { cwd: API, stdio: 'ignore' });

const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
p.on('pageerror', (e) => out.push(`PAGEERROR ${e.message}`));
const wallet = () => p.evaluate(() => window.__progress().wallet);

await p.goto(BASE);
await toFarm(p);
await p.waitForSelector('.bubble.gplant');
const guest = await p.evaluate(() => localStorage.getItem('tiny-diner-guest'));
d1(`UPDATE user_saves SET state = json_set(state, '$.wallet', 1000) WHERE player_id = 'g:${guest}'`);
await p.reload();
await toFarm(p);
await p.waitForSelector('.bubble.gbuy');
await p.waitForTimeout(1200);
check('a garden bed is for sale (150)', (await p.textContent('.bubble.gbuy'))?.includes('150'));
await p.screenshot({ path: `${OUT}/m1-yard.png` });

await p.click('.bubble.gbuy');
await p.waitForSelector('[data-buy]', { timeout: 30000 });
await p.screenshot({ path: `${OUT}/m2-confirm.png` });
await p.click('[data-buy]');
await p.waitForSelector('.bubble.place');
await p.waitForTimeout(1500);
check('the fourth bed is built', (await p.$$('.bubble.gplant')).length === 4);
check('the bed cost 150 (server wallet)', (await wallet()) === 850);
check('the next bed costs 250', (await p.textContent('.bubble.gbuy'))?.includes('250'));
await p.screenshot({ path: `${OUT}/m3-four-beds.png` });

await p.click('.bubble[data-id="gp3"]');
await p.waitForSelector('[data-crop="strawberry"].locked', { timeout: 30000 });
await p.screenshot({ path: `${OUT}/m4-picker.png` });
await p.waitForTimeout(400);
await p.click('[data-crop="strawberry"]');
await p.click('[data-buy]');
await p.waitForSelector('[data-crop="strawberry"]:not(.locked)');
check('strawberry seeds bought (200)', (await wallet()) === 650);
await p.waitForTimeout(400);
await p.click('[data-crop="strawberry"]');
await p.waitForSelector('.bubble.ggrow');
check('strawberries grow in the new bed', (await p.$$('.bubble.ggrow')).length === 1);

d1(`UPDATE user_saves SET state = json_set(state, '$.farm.garden.plots[3].readyAt', 1, '$.farm.garden.plots[3].plantedAt', 0) WHERE player_id = 'g:${guest}'`);
await p.reload();
await toFarm(p);
await p.waitForSelector('.bubble.gready');
await p.waitForTimeout(1500);
await p.screenshot({ path: `${OUT}/m5-ripe.png` });
await p.click('.bubble.gready', { force: true });
// The chef walks to the bed first (slow in a software-rendered browser).
await p.waitForFunction(() => /4/.test(document.querySelector('.pantry')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => undefined);
check('harvest reaches the pantry', /4/.test((await p.textContent('.pantry')) ?? ''));

// The follow camera turns with the chef: the Places menu reaches the place whichever way it faces.
await p.click('[data-places]');
await p.click('[data-place="shop"]');
await p.waitForSelector('[data-sell="strawberry"]', { timeout: 30000 });
await p.screenshot({ path: `${OUT}/m6-market.png` });
await p.click('[data-sell="strawberry"]');
await p.waitForTimeout(1500);
check('sold 4 strawberries for 24', (await wallet()) === 674);
check('nothing left to sell', (await p.$$('[data-sell="strawberry"]')).length === 0);
await p.screenshot({ path: `${OUT}/m7-sold.png` });

await b.close();
console.log(out.join('\n'));
process.exit(out.some((l) => !l.startsWith('PASS')) ? 1 : 0);
