'use strict';
// E2E smoke test for «Музей чудес» (/museum/) in Chromium. Not part of `node --test`:
//   node tests/museum/smoke.cjs
// Needs Playwright with Chromium (npm i -g playwright && npx playwright install chromium); with a global
// install, point NODE_PATH at the global modules, e.g. NODE_PATH="$(npm root -g)" node tests/museum/smoke.cjs.
// PW_CHROMIUM=/path/to/chromium picks a specific browser binary instead of Playwright's own.
// Starts the Go server on a free port, plays the first minutes with real input (mouse, then touch) and
// reads the result only from localStorage and the DOM. Exits non-zero on failure and always stops the server.
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const { chromium } = require('playwright');

const KEY = 'museum.v1';
const failures = [];
function check(ok, name, detail) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== undefined ? ` — ${JSON.stringify(detail)}` : ''}`);
  if (!ok) failures.push(name);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 8000) { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v || Date.now() > end) return v; await sleep(80); } }
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.on('error', rej); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });

async function run(browser, base, phone) {
  const tag = phone ? 'phone' : 'desktop';
  const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  await page.goto(`${base}/museum/?lang=ru`);
  await page.locator('#btn-open').click();
  await until(() => page.evaluate(() => document.getElementById('find-name').textContent !== ''));
  check(await page.locator('#find-name').textContent() === 'Аммонит', `${tag}: the first crate holds an ammonite`);
  await page.locator('#find-ok').click();
  const lvl = async () => { const q = await saved(); return q && q.finds.ammonite.lvl; };
  check(await until(() => page.locator('[data-buy="exhibit"]').isEnabled(), 15000), `${tag}: visitors pay enough for an upgrade`);
  await page.locator('[data-buy="exhibit"]').click();
  check(await until(async () => (await lvl()) === 2), `${tag}: the exhibit is improved and kept`);

  // Away for an hour: the page says what has been earned.
  await ctx.addInitScript((k) => { if (self.name) { localStorage.setItem(k, self.name); self.name = ''; } }, KEY);
  const old = await saved(); old.at = Date.now() - 3600e3; old.coins = 5;
  await page.evaluate((v) => { self.name = v; }, JSON.stringify(old)); await page.reload();
  check(await until(() => page.locator('#back').isVisible()), `${tag}: earnings while away are shown`);
  await page.locator('#back-ok').click();
  check(await until(async () => { const q = await saved(); return q.coins > 3600 && q.ready === 4; }), `${tag}: coins and crates are waiting`);

  // A tap on the locked hall buys it.
  const all = await saved(); all.at = Date.now(); all.coins = 1e6; await page.evaluate((v) => { self.name = v; }, JSON.stringify(all)); await page.reload();
  const box = await page.locator('#view').boundingBox(), k = Math.min(box.width / 492, box.height / 540), at = { x: box.x + box.width / 2, y: box.y + box.height - (536 - 124) * k };
  if (phone) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
  check(await until(async () => (await saved()).halls === 2), `${tag}: a tap on the locked hall opens it`);
  await page.locator('#tab-col').click(); await page.locator('[data-id="ammonite"]').click();
  check(await page.locator('#card').isVisible(), `${tag}: the collection shows an exhibit`);

  await page.goto(`${base}/museum/?lang=ro`);
  check(await page.evaluate(() => document.title === 'Muzeul minunilor' && I18n.missing.size === 0), `${tag}: Romanian`, await page.evaluate(() => [...I18n.missing]));
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: nothing sticks out sideways`);
  check(errors.length === 0, `${tag}: no script errors`, errors);
  await ctx.close();
}

(async () => {
  let server, browser;
  try {
    const port = await freePort(), base = `http://127.0.0.1:${port}`;
    server = spawn('go', ['run', '.', '-addr', `127.0.0.1:${port}`, '-data', ''], { cwd: path.join(__dirname, '..', '..'), detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
    if (!await until(() => fetch(`${base}/healthz`).then((r) => r.ok).catch(() => false), 60000)) throw new Error('the server did not start');
    browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
    await Promise.all([run(browser, base, false), run(browser, base, true)]);
  } catch (e) { console.error(e); failures.push(String(e)); } finally {
    if (browser) await browser.close();
    if (server) try { process.kill(-server.pid); } catch { /* already gone */ }
  }
  console.log(failures.length ? `${failures.length} failed` : 'all passed');
  process.exit(failures.length ? 1 : 0);
})();
