/**
 * Co-op quick pings, end to end: two browsers in one room; the guest pings, the host sees it over
 * the guest's chef, and free text is never relayed.
 * Needs: `npm run dev -- --port 5191` and the rooms worker (`cd worker && npm run dev`, port 8788).
 * Run: `node tests/e2e/coop-say-e2e.mjs` — prints PASS/FAIL lines, exits 1 on any FAIL.
 */
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const URL = process.env.URL ?? 'http://localhost:5191/';
const out = [];
const check = (l, ok) => out.push(`${ok ? 'PASS' : 'FAIL'} ${l}`);

/** In a room everyone lands in the town (2026-11-27); the room card opens from the top bar's room chip. */
const openRoom = async (pg) => {
  await pg.waitForSelector('[data-room]', { timeout: 30000 });
  await pg.click('[data-room]');
  await pg.waitForSelector('.roomcode', { timeout: 30000 });
};
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const mk = async (name) => {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 500 } });
  await ctx.addInitScript(() => {
    const W = window.WebSocket;
    window.__sockets = [];
    window.WebSocket = class extends W {
      constructor(...a) {
        super(...a);
        window.__sockets.push(this);
      }
    };
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => out.push(`PAGEERROR ${e.message}`));
  await page.goto(URL);
  await page.waitForSelector('[data-town]', { timeout: 60000 });
  await page.click('[data-town]');
  await page.waitForSelector('[data-places]', { timeout: 30000 });
  await page.click('[data-places]');
await page.click('[data-place=\"mail\"]');
  await page.fill('[data-name]', name);
  return page;
};
const A = await mk('Ayse');
await A.click('[data-host]');
await openRoom(A);
const code = (await A.textContent('.roomcode')).trim();
const B = await mk('Mert');
await B.fill('[data-code]', code);
await B.click('[data-join]');
await openRoom(B);
check('say button hidden in the lobby', !(await A.isVisible('.say-btn')));
await A.click('[data-start]');
await A.click('[data-go]').catch(() => undefined);
await A.waitForTimeout(2500);
check('say button shown during a co-op day (host)', await A.isVisible('.say-btn'));
check('say button shown during a co-op day (guest)', await B.isVisible('.say-btn'));
// Every ping bubble that appears is recorded (a bubble fades after a moment; a slow headless
// renderer must not make the check miss it).
const record = (pg) => pg.evaluate(() => {
  window.__said = [];
  new MutationObserver((ms) => {
    for (const m of ms) for (const n of m.addedNodes) if (n instanceof HTMLElement && n.matches('.float.say')) window.__said.push(n.textContent);
  }).observe(document.body, { childList: true, subtree: true });
});
await record(A);
await record(B);
// Both pings go in one go (the second well inside the 1.5 s cooldown): a software-rendered
// browser can take longer than the cooldown for four separate clicks.
await B.evaluate(() => {
  const say = (id) => {
    document.querySelector('.say-btn')?.click();
    document.querySelector(`[data-say="${id}"]`)?.click();
  };
  say('onit');
  say('thanks');
});
const seen = await A.waitForFunction(() => window.__said.includes('Mert: On it!'), null, { timeout: 8000 }).then(() => true, () => false);
check('host sees the guest\'s ping with their name', seen);
check('guest sees their own ping', await B.evaluate(() => window.__said.includes('Mert: On it!')));
await A.waitForTimeout(800);
check('a second ping inside the cooldown is dropped', !(await A.evaluate(() => window.__said.some((t) => t.includes('Thanks')))));
check('guest socket captured', await B.evaluate(() => window.__sockets.length > 0));
await B.evaluate(() => window.__sockets.forEach((s) => s.readyState === 1 && s.send('{"t":"say","w":"<b>hi</b>"}')));
await A.waitForTimeout(800);
check('no free text reaches the host', !(await A.evaluate(() => document.body.innerHTML.includes('&lt;b&gt;hi') || document.body.innerHTML.includes('<b>hi</b>'))));
await A.screenshot({ path: process.env.SHOT ?? '/dev/null' }).catch(() => undefined);
await browser.close();
console.log(out.join('\n'));
process.exit(out.some((l) => !l.startsWith('PASS')) ? 1 : 0);
