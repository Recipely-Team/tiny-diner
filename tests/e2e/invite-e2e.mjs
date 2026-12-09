/**
 * Mailbox invites, end to end (2026-11-27): the host opens a room from the mailbox, the invite
 * link carries the room code, and a friend who opens only that link lands in the host's room.
 * Needs: `npm run dev -- --port 5191` and the rooms worker (`cd worker && npm run dev`, :8788).
 * Run: `node tests/e2e/invite-e2e.mjs [shots dir]` — PASS/FAIL lines, exit 1 on any FAIL.
 */
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');

const OUT = process.argv[2] ?? '/tmp';
const BASE = process.env.URL ?? 'http://localhost:5191/';
const out = [];
const check = (l, ok) => out.push(`${ok ? 'PASS' : 'FAIL'} ${l}`);

/** In a room everyone lands in the town (2026-11-27); the room card opens from the top bar's room chip. */
const openRoom = async (pg) => {
  await pg.waitForSelector('[data-room]', { timeout: 30000 });
  await pg.click('[data-room]');
  await pg.waitForSelector('.roomcode', { timeout: 30000 });
};
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = async () => {
  const ctx = await b.newContext({ viewport: { width: 900, height: 600 } });
  // The share sheet is the browser's; capture what the game asks it to share.
  await ctx.addInitScript(() => {
    window.__shared = [];
    navigator.share = async (d) => {
      window.__shared.push(d.text);
    };
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => out.push(`PAGEERROR ${e.message}`));
  return p;
};

const A = await page();
await A.goto(BASE);
await A.waitForSelector('[data-town]', { timeout: 60000 });
await A.click('[data-town]');
await A.waitForSelector('[data-places]', { timeout: 30000 });
await A.click('[data-places]');
await A.click('[data-place=\"mail\"]');
await A.fill('[data-name]', 'Ayse');
await A.click('[data-host]');
await openRoom(A);
const code = (await A.textContent('.roomcode')).trim();
await A.click('[data-share]');
const shared = await A.evaluate(() => window.__shared[0] ?? '');
const link = (shared.match(/https:\/\/\S+/) ?? [''])[0];
check(`the invite carries a link to room ${code}`, link === `https://tiny-diner.recipely.net/?room=${code}`);

// The friend opens only the link (pointed at this test server).
const B = await page();
await B.goto(`${BASE}?room=${code}`);
await openRoom(B);
check('the friend lands in the same room', (await B.textContent('.roomcode')).trim() === code);
check('the code leaves the address (a reload does not join again)', !(await B.evaluate(() => location.search.includes('room='))));
check('no yard labels over the lobby', (await B.$$('.bubble.place')).length === 0);
await A.waitForFunction(() => document.querySelectorAll('.roster li').length === 2, null, { timeout: 30000 }).catch(() => undefined);
check('the host sees two players', (await A.$$('.roster li')).length === 2);
await B.screenshot({ path: `${OUT}/invite-guest.png` });

await b.close();
console.log(out.join('\n'));
process.exit(out.some((l) => !l.startsWith('PASS')) ? 1 : 0);
