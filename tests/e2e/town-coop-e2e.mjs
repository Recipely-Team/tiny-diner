/**
 * Co-op in the whole town (owner 2026-11-27: "play together can work for the full map — other users
 * walk around the town to explore; the owner can start the day and sell or upgrade"): two players in
 * a room land in the town, each sees the other's chef walk, a guest gets the host's note at the burger
 * place, and the host's day takes both in.
 * Needs: `npm run dev -- --port 5191` and the rooms worker (:8788).
 * Run: `node tests/e2e/town-coop-e2e.mjs [shots dir]` — PASS/FAIL lines, exit 1 on any FAIL.
 */
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');

const OUT = process.argv[2] ?? '/tmp';
const BASE = process.env.URL ?? 'http://localhost:5191/';
const out = [];
const check = (l, ok) => out.push(`${ok ? 'PASS' : 'FAIL'} ${l}`);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = async () => {
  const p = await (await b.newContext({ viewport: { width: 900, height: 600 } })).newPage();
  p.on('pageerror', (e) => out.push(`PAGEERROR ${e.message}`));
  return p;
};

const A = await page();
await A.goto(BASE);
await A.waitForSelector('[data-town]', { timeout: 60000 });
await A.click('[data-town]');
await A.waitForSelector('[data-places]', { timeout: 30000 });
await A.click('[data-places]');
await A.click('[data-place="mail"]');
await A.fill('[data-name]', 'Ayse');
await A.click('[data-host]');
await A.waitForSelector('[data-room]', { timeout: 30000 });
check('the host lands in the town, the room on the top bar', (await A.$$('.bubble.place')).length > 0);
const code = (await A.textContent('[data-room]')).trim();

const B = await page();
await B.goto(BASE);
await B.waitForSelector('[data-town]', { timeout: 60000 });
await B.click('[data-town]');
await B.waitForSelector('[data-places]', { timeout: 30000 });
await B.click('[data-places]');
await B.click('[data-place="mail"]');
await B.fill('[data-name]', 'Mert');
await B.fill('[data-code]', code);
await B.click('[data-join]');
await B.waitForSelector('[data-room]', { timeout: 30000 });
check(`the friend lands in the same town (room ${code})`, (await B.textContent('[data-room]')).trim() === code);

// The host walks somewhere: the friend sees the host's chef get there.
await A.evaluate(() => window.__chef.walkTo(new window.__THREE.Vector3(-1.5, 0, 7.4), () => undefined));
const seen = await B.waitForFunction(() => window.__friends().some((f) => f.shown && Math.hypot(f.x + 1.5, f.z - 7.4) < 0.6), null, { timeout: 30000 }).then(() => true, () => false);
check("the friend sees the host's chef walk there", seen);
// The friend's camera looks the way its chef walks: it walks toward the host to see the name tag.
await B.evaluate(() => window.__chef.walkTo(new window.__THREE.Vector3(1.6, 0, 7.6), () => undefined));
await B.waitForFunction(() => document.querySelector('.bubble.pname') !== null, null, { timeout: 30000 }).catch(() => undefined);
await B.screenshot({ path: `${OUT}/town-coop-guest.png` });
const tag = await B.$$eval('.bubble.pname', (els) => els.map((e) => e.textContent));
check(`…with the host's name over it (${tag.join(', ')})`, tag.includes('Ayse'));
const seenBack = await A.waitForFunction(() => window.__friends().some((f) => f.shown), null, { timeout: 30000 }).then(() => true, () => false);
check("the host sees the friend's chef too", seenBack);

// The burger place is the host's: a guest gets a note, not the day picker.
await B.click('[data-places]');
await B.click('[data-place="diner"]');
await B.waitForSelector('.card p', { timeout: 30000 });
check('a guest at the burger place gets the host-only note', (await B.$$('[data-go]')).length === 0 && /Ayse/.test(await B.textContent('.card')));
await B.click('[data-back]');

// The host opens a day from the burger place: both are in it.
await A.click('[data-places]');
await A.click('[data-place="diner"]');
await A.waitForSelector('[data-go]', { timeout: 30000 });
await A.click('[data-go]');
await A.waitForTimeout(600);
await A.click('[data-go]').catch(() => undefined);
const both = await B.waitForFunction(() => window.__diner() !== null, null, { timeout: 30000 }).then(() => true, () => false);
check("the host's day takes the friend in", both && (await A.evaluate(() => window.__diner() !== null)));

await b.close();
console.log(out.join('\n'));
process.exit(out.some((l) => !l.startsWith('PASS')) ? 1 : 0);
