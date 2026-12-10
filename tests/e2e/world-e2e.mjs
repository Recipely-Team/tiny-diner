/**
 * The bigger world (2026-11-27): the pizza place next door (closed until an update), a drag that
 * looks around without tapping anything, and the camera back on the kitchen for a day.
 * Needs: `npm run dev -- --port 5191`. Run: `node tests/e2e/world-e2e.mjs [shots dir]`.
 */
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');

const OUT = process.argv[2] ?? '/tmp';
const BASE = process.env.URL ?? 'http://localhost:5191/';
const out = [];
const check = (l, ok) => out.push(`${ok ? 'PASS' : 'FAIL'} ${l}`);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1000, height: 700 } })).newPage();
p.on('pageerror', (e) => out.push(`PAGEERROR ${e.message}`));
const yaw = () => p.evaluate(() => window.__townYaw());

await p.goto(BASE);
await p.waitForSelector('[data-town]', { timeout: 60000 });
// Owner 2026-11-28: the game opens inside the burger place, its day menu beside the kitchen.
check('the game opens inside the burger place with the day menu', (await p.$$('.inside-card [data-go]')).length === 1 && (await p.$$('.world-bar')).length === 0);
await p.click('[data-town]');
await p.waitForSelector('[data-places]', { timeout: 30000 });
await p.waitForTimeout(800);
// The follow camera may not face the pizza place yet: the Places menu walks there.
await p.click('[data-places]');
await p.click('[data-place="pizza"]');
// Software GL runs ~3.5 fps and the game caps each frame's step, so this 19 m walk takes ~30 s
// here (under 8 s on a phone); 60 s as in pizza-e2e's bake wait.
await p.waitForSelector('.card h2', { timeout: 60000 });
check('the pizza place, not owned yet, offers itself for coins', (await p.$$('[data-buy]')).length === 1 && (await p.$$('[data-go]')).length === 0);
await p.click('[data-back]');
await p.waitForTimeout(600);

const before = await yaw();
await p.mouse.move(700, 400);
await p.mouse.down();
await p.mouse.move(400, 400, { steps: 12 });
await p.mouse.up();
await p.waitForTimeout(400);
const after = await yaw();
check(`a drag turns the town camera (${before.toFixed(2)} → ${after.toFixed(2)})`, Math.abs(after - before) > 0.5);
check('a drag opens nothing', (await p.$$('.card-wrap:not(.corner)')).length === 0);

// The Places menu reaches the burger place whichever way the view now faces.
await p.click('[data-places]');
await p.click('[data-place="diner"]');
// The same 19 m walk back (see the pizza walk above).
await p.waitForSelector('[data-go]', { timeout: 60000 });
check('walking to the burger place goes inside it (its day menu, no town bar)', (await p.$$('.inside-card')).length === 1 && (await p.$$('.world-bar')).length === 0);
await p.click('[data-go]');
await p.waitForTimeout(600);
await p.click('[data-go]').catch(() => undefined);
await p.waitForFunction(() => window.__diner() !== null, null, { timeout: 30000 });
await p.waitForTimeout(500);
const k = await p.evaluate(() => {
  const s = window.__toScreen(window.__kitchen.seats[0].spot);
  return s.x > 0 && s.x < innerWidth && s.y > 0 && s.y < innerHeight;
});
check('a day frames the kitchen again (guest seats on screen)', k);
await p.screenshot({ path: `${OUT}/world-day.png` });

// Owner 2026-11-27: "when the game finishes the circular timer stayed on screen". Put a patty on
// the grill (a cooking ring shows), end the day, go back to town: no ring or plate is left behind.
await p.evaluate(() => window.__act({ station: 'crate-patty' }));
await p.waitForTimeout(2500);
await p.evaluate(() => window.__act({ station: 'grill-1' }));
await p.waitForFunction(() => document.querySelector('.bubble.ringb') !== null, null, { timeout: 30000 }).catch(() => undefined);
const ringDuring = (await p.$$('.bubble.ringb')).length > 0;
await p.evaluate(() => { window.__diner().timeLeft = 0.05; });
await p.waitForSelector('[data-menu]', { timeout: 30000 });
await p.click('[data-menu]');
// Owner 2026-11-28: the day's Menu comes back to the burger place's menu view, not the town.
const backInside = await p.waitForSelector('.inside-card [data-town]', { timeout: 30000 }).then(() => true, () => false);
check('the day\'s Menu comes back to the burger place\'s menu (Explore town leads out)', backInside && (await p.$$('.world-bar')).length === 0);
await p.waitForTimeout(600);
const staleInside = await p.$$('.bubble.ringb, .bubble.plate:not(:empty), .bubble.order, .bubble.qmark');
await p.click('[data-town]');
await p.waitForSelector('.world-bar', { timeout: 30000 });
await p.waitForTimeout(600);
const stale = [...staleInside, ...(await p.$$('.bubble.ringb, .bubble.plate:not(:empty), .bubble.order, .bubble.qmark'))];
check(`back in town no day bubble is left (ring during the day: ${ringDuring}, left: ${stale.length})`, stale.length === 0);

await b.close();
console.log(out.join('\n'));
process.exit(out.some((l) => !l.startsWith('PASS')) ? 1 : 0);
