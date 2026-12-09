/**
 * The town with a TV remote or keyboard (2026-11-27, "walk anywhere"): the arrows (or WASD) walk
 * the chef, a fence or building stops it, the place it stands by lights up and OK opens it; every
 * card's buttons still take the remote; during a day the keys move a ring over stations.
 * Needs: `npm run dev -- --port 5191`. Run: `node tests/e2e/remote-e2e.mjs [shots dir]`.
 */
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');

const OUT = process.argv[2] ?? '/tmp';
const BASE = process.env.URL ?? 'http://localhost:5191/';
const out = [];
const check = (l, ok) => out.push(`${ok ? 'PASS' : 'FAIL'} ${l}`);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
p.on('pageerror', (e) => out.push(`PAGEERROR ${e.message}`));
const focused = () => p.evaluate(() => document.querySelector('.bubble.kfocus')?.getAttribute('data-id') ?? null);
const chef = () => p.evaluate(() => ({ x: window.__chef.root.position.x, z: window.__chef.root.position.z }));
const hold = async (key, ms) => {
  await p.keyboard.down(key);
  await p.waitForTimeout(ms);
  await p.keyboard.up(key);
  await p.waitForTimeout(200);
};

await p.goto(BASE);
await p.waitForSelector('[data-town]', { timeout: 60000 });
await p.click('[data-town]');
await p.waitForSelector('.bubble.place[data-id="pl-diner"]', { timeout: 30000 });
await p.waitForTimeout(800);
const start = await chef();
await hold('ArrowLeft', 2000);
const moved = await chef();
check(`an arrow walks the chef (${start.x.toFixed(2)},${start.z.toFixed(2)} → ${moved.x.toFixed(2)},${moved.z.toFixed(2)})`, Math.hypot(moved.x - start.x, moved.z - start.z) > 0.8);
await hold('d', 2000);
const back = await chef();
check('WASD walks too', Math.hypot(back.x - moved.x, back.z - moved.z) > 0.8);
// Walk up the screen into the burger place: the chef never gets inside it (it may slide along the
// wall and round the corner — the camera turns with it).
const insideAt = [];
const watch = setInterval(() => {
  chef().then((c) => {
    if (c.x > -5.2 && c.x < 6.8 && c.z > -4.2 && c.z < 3.9) insideAt.push(c);
  }, () => undefined);
}, 150);
await hold('ArrowUp', 5000);
clearInterval(watch);
check(`a wall stops the chef (never inside the building${insideAt.length > 0 ? `: ${JSON.stringify(insideAt[0])}` : ''})`, insideAt.length === 0);
await p.evaluate(() => {
  window.__chef.stop();
  window.__chef.root.position.set(5.6, 0, 4.85);
});
await p.waitForTimeout(800);
check('standing at the door lights up the burger place', (await focused()) === 'pl-diner');
await p.screenshot({ path: `${OUT}/remote-focus.png` });
await p.keyboard.press('Enter');
await p.waitForSelector('[data-go]', { timeout: 30000 });
check('OK opens its card', true);
await p.keyboard.press('Tab');
check('the card takes the remote (a button has focus)', await p.evaluate(() => document.activeElement?.tagName === 'BUTTON'));

// A day: the same keys move a ring over stations and guests; OK sends the chef.
await p.click('[data-go]');
await p.waitForTimeout(600);
await p.click('[data-go]').catch(() => undefined);
await p.waitForFunction(() => window.__diner() !== null, null, { timeout: 30000 });
await p.waitForTimeout(1500);
await p.keyboard.press('ArrowRight');
check('a day: the first press puts the ring on a station', (await p.$$('.bubble.kring')).length === 1);
await p.keyboard.press('Enter');
await p.waitForTimeout(300);
check('a day: OK sends the chef to it', await p.evaluate(() => window.__diner().cooks[0].doing !== null || window.__diner().hand !== null));
await p.screenshot({ path: `${OUT}/remote-day.png` });

await b.close();
console.log(out.join('\n'));
process.exit(out.some((l) => !l.startsWith('PASS')) ? 1 : 0);
