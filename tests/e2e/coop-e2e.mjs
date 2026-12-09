const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const URL = process.env.URL ?? 'http://localhost:5191/';
// Screenshots go to the folder given as the first argument (default /tmp), never to one named 'undefined'.
const OUT = process.argv[2] ?? '/tmp';
const out = [];
const check = (l, ok) => out.push(`${ok ? 'PASS' : 'FAIL'} ${l}`);

/** In a room everyone lands in the town (2026-11-27); the room card opens from the top bar's room chip. */
const openRoom = async (pg) => {
  await pg.waitForSelector('[data-room]', { timeout: 30000 });
  await pg.click('[data-room]');
  await pg.waitForSelector('.roomcode', { timeout: 30000 });
};
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const mk = async (seed) => {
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
  if (seed) await ctx.addInitScript((s) => { if (!localStorage.getItem('seeded')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); localStorage.setItem('seeded', '1'); } }, seed);
  await page.goto(URL);
  await page.waitForSelector('[data-town]', { timeout: 60000 });
  await page.click('[data-town]');
  await page.waitForSelector('[data-places]', { timeout: 30000 });
  return { ctx, page };
};
const netShown = (p) => p.evaluate(() => document.querySelector('.net')?.style.display === 'block');
const netText = async (p, text) => { try { await p.waitForFunction((t) => document.querySelector('.net')?.style.display === 'block' && document.querySelector('.net')?.textContent === t, text, { timeout: 4000 }); return true; } catch { return false; } };
const netGone = async (p) => { try { await p.waitForFunction(() => document.querySelector('.net')?.style.display !== 'block', null, { timeout: 30000 }); return true; } catch { return false; } };

// Host: progress from before server saves (legacy keys) must be imported.
const A = await mk({ 'tiny-diner-wallet': '300', 'tiny-diner-decor': '["plant","clock"]', 'tiny-diner-best': '{"1":3}', 'tiny-diner-name': 'Ayse' });
await A.page.waitForTimeout(1500);
const ap = await A.page.evaluate(() => window.__progress());
check(`host progress imported (wallet ${ap.wallet}, decor ${ap.decor})`, ap.wallet === 300 && ap.decor.length === 2);
const B = await mk({ 'tiny-diner-wallet': '20', 'tiny-diner-name': 'Mert' });
await B.page.waitForTimeout(1500);
check('visitor starts with their own decor (none)', (await B.page.evaluate(() => window.__decor())).length === 0);
await A.page.evaluate(() => { const g = localStorage.getItem('tiny-diner-guest'); localStorage.clear(); localStorage.setItem('seeded', '1'); localStorage.setItem('tiny-diner-guest', g); });
await A.page.reload();
await A.page.waitForSelector('[data-town]', { timeout: 60000 });
await A.page.click('[data-town]');
await A.page.waitForSelector('[data-places]', { timeout: 30000 });
await A.page.waitForTimeout(1500);
check('host progress comes back from the server after the device copy is wiped', (await A.page.evaluate(() => window.__progress())).wallet === 300);

await A.page.click('[data-places]');
await A.page.click('[data-place="mail"]');
await A.page.click('[data-host]');
await openRoom(A.page);
const code = (await A.page.textContent('.roomcode')).trim();
await B.page.click('[data-places]');
await B.page.click('[data-place="mail"]');
await B.page.fill('[data-code]', code);
await B.page.click('[data-join]');
await openRoom(B.page);
await B.page.waitForTimeout(1500);
const bTitle = await B.page.textContent('.card h2');
check(`visitor sees the host's farm: "${bTitle.trim()}"`, /Ayse/.test(bTitle));
check(`…with the host's decor ${JSON.stringify(await B.page.evaluate(() => window.__decor()))}`, (await B.page.evaluate(() => window.__decor())).length === 2);
const bp = await B.page.evaluate(() => window.__progress());
check("…while the visitor's own save is untouched", bp.wallet === 20 && bp.decor.length === 0);
check(`host sees "${(await A.page.textContent('.card h2')).trim()}"`, true);

// Weak connection: the visitor's socket dies without a clean close; it must come back by itself.
await B.page.evaluate(() => window.__sockets.at(-1).close(4001, 'drop'));
check('dropped visitor sees "Reconnecting…"', await netText(B.page, 'Reconnecting…'));
check(`visitor is back in the room`, (await netGone(B.page)) && (await B.page.$('.roomcode')) !== null);

// The host drops: the visitor is told to wait, and the room carries on when the host is back.
await A.page.evaluate(() => window.__sockets.at(-1).close(4001, 'drop'));
check('visitor sees "Waiting for the host to reconnect…" while the host is away', await netText(B.page, 'Waiting for the host to reconnect…'));
check("host is back and the visitor's notice is gone", (await netGone(B.page)) && (await A.page.$('.roomcode')) !== null);

// The host starts the day: both cook in the host's farm.
await A.page.click('[data-start]');
await B.page.waitForTimeout(2500);
check(`visitor is in the host's day (${await B.page.evaluate(() => window.__diner()?.cooks.length)} cooks)`, (await B.page.evaluate(() => window.__diner()?.mirror)) === true);
// Coins are the server's: a round reward is paid and kept; a faked wallet is put back.
const before = (await B.page.evaluate(() => window.__progress())).wallet;
await B.page.evaluate(() => window.__progressApi.reward(50));
await B.page.waitForTimeout(3000);
await B.page.evaluate(() => window.__progressApi.update((p) => ({ ...p, wallet: 99999 })));
await B.page.waitForTimeout(3000);
const after = (await B.page.evaluate(() => window.__progress())).wallet;
check(`reward paid by the server and a faked wallet corrected (${before} → ${after})`, after === before + 50);
await A.page.screenshot({ path: `${OUT}/host.png` });
await B.page.screenshot({ path: `${OUT}/visitor.png` });
await browser.close();
console.log(out.join('\n'));
