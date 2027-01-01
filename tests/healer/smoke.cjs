'use strict';
// E2E smoke test for «Лекарь» (/healer/) in Chromium. Not part of `node --test`:
//   node tests/healer/smoke.cjs
// Needs Playwright with Chromium (npm i -g playwright && npx playwright install chromium); with a global
// install, point NODE_PATH at the global modules, e.g. NODE_PATH="$(npm root -g)" node tests/healer/smoke.cjs.
// PW_CHROMIUM=/path/to/chromium picks a specific browser binary instead of Playwright's own.
// Starts the Go server on a free port, plays the first minutes with real input (a mouse drag, then taps) and
// reads the result only from localStorage and the DOM. Exits non-zero on failure and always stops the server.
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const { chromium } = require('playwright');

const KEY = 'healer.v1';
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
  await page.goto(`${base}/healer/?lang=ru`); await page.waitForFunction(() => self.HealerGame);
  // Walks where the arrow points until the first bed is built: taps on the phone, a drag of the mouse on the desktop.
  const w = phone ? 390 : 1280, h = phone ? 844 : 720, end = Date.now() + 55000; let down = false, q = null;
  while (Date.now() < end && !(q && q.built.bed2)) {
    const to = await page.evaluate(() => HealerGame.hint());
    if (phone) { if (to) await page.touchscreen.tap(Math.max(8, Math.min(w - 8, to.x)), Math.max(130, Math.min(h - 8, to.y))); await sleep(350); } else {
      const me = await page.evaluate(() => HealerGame.me()), dx = to ? to.x - me.x : 0, dy = to ? to.y - me.y : 0, d = Math.hypot(dx, dy);
      if (!down) { await page.mouse.move(640, 400); await page.mouse.down(); down = true; }
      const at = await page.evaluate(() => HealerGame.stick()); if (d > 16) await page.mouse.move(at.x + dx / d * 45, at.y + dy / d * 45); else await page.mouse.move(at.x, at.y); await sleep(50);
    }
    q = await saved();
  }
  if (down) await page.mouse.up();
  check(q && q.healed >= 1, `${tag}: a sick person is healed`, q); check(q && q.built.bed2 === 1, `${tag}: the coins build a bed`, q && q.built);
  await page.reload(); await page.waitForFunction(() => self.HealerGame); const back = await saved();
  check(back.built.bed2 === 1 && back.healed >= q.healed, `${tag}: the hospital survives a reload`);
  await page.goto(`${base}/healer/?lang=ro`); await page.waitForFunction(() => self.HealerGame); await sleep(400);
  check(await page.evaluate(() => document.title === 'Vindecătorul' && I18n.missing.size === 0), `${tag}: Romanian`, await page.evaluate(() => [...I18n.missing]));
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: nothing sticks out sideways`);
  check(errors.length === 0, `${tag}: no script errors`, errors);
  await ctx.close();
}

// A helper asks, the wish is taken and kept; a fulfilled one is thanked for and gives its gift.
async function story(browser, base, phone) {
  const tag = phone ? 'phone' : 'desktop', built = { bed2: 1, bed3: 1, herbalist: 1, ward2: 1 }, { HELPERS } = require('../../web/healer/core.js');
  for (const [name, extra, lines, ok] of [['a wish is taken', {}, 3, (q) => q && q.quest.herbalist], ['a wish is thanked for', { quest: { herbalist: { base: 0, found: 1 } } }, 3, (q) => q && q.bond.herbalist === 1 && !q.quest.herbalist]]) {
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
    // On a busy device a frame is stamped earlier than the click before it; here every frame is, by 30 ms.
    await page.addInitScript(() => { const now = performance.now.bind(performance); performance.now = () => now() + 30; });
    await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ ...HELPERS.herbalist, coins: 0, healed: 5, built, ...extra })]);
    await page.goto(`${base}/healer/?lang=${phone ? 'ro' : 'ru'}`); const press = (id) => (phone ? page.tap(id) : page.click(id)); await page.waitForSelector('#talk:not([hidden])'); await until(() => page.evaluate(() => HealerGame.line() >= 4), 25000); await press('#talk');
    for (let i = 0; i < lines; i++) { check(await page.evaluate(() => { const r = document.getElementById('scene').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; }), `${tag}: ${name}, line ${i + 1} fits`); await press('#on'); }
    await sleep(600); check(await page.evaluate(() => HealerGame.lost() === 0 && HealerGame.line() > 0), `${tag}: ${name}, nobody disappears after the talk`); check(await page.isHidden('#scene') && ok(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)), `${tag}: ${name}`); check(await page.evaluate(() => I18n.missing.size === 0) && !errors.length, `${tag}: ${name}, no errors`, errors); await ctx.close();
  }
}

// The crafts quarter at three ages, then the lands beyond the bridge at every step of their opening.
async function quarter(browser, base, phone) {
  const tag = phone ? 'phone' : 'desktop', C = require('../../web/healer/core.js'), some = Object.fromEntries(['bed2', 'bed3', 'herbalist', 'ward2', 'gate', 'red', 'maid', 'market', 'crafts'].map((k) => [k, 1]));
  const ids = Object.keys(C.PLOTS), late = ids.slice(ids.indexOf('forest')), upto = (n) => Object.fromEntries(ids.filter((k) => !late.slice(n).includes(k)).map((k) => [k, 1]));
  const lands = [['the bridge', 0, 2100], ['the forest', 4, 2300], ['the bog', 6, 2880], ['the mountains', late.length, 3400]].map(async ([name, n, y]) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 720 } }), page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message)); const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
    await page.addInitScript(([k, v]) => localStorage.getItem(k) || localStorage.setItem(k, v), [KEY, JSON.stringify({ x: 500, y, coins: 0, healed: 300, built: upto(n) })]); await page.goto(`${base}/healer/?lang=ro`); await until(async () => (await saved()).stats, 8000); await sleep(1500); const q = await saved();
    check(q.y > 2000 && Object.keys(q.built).length === Object.keys(upto(n)).length, `${tag}: ${name}: kept in the save`, q); check(!errors.length && await page.evaluate(() => I18n.missing.size === 0), `${tag}: ${name}: no errors`, errors.slice(0, 2)); await ctx.close();
  });
  await Promise.all([...lands, ...[['new', some], ['half built', { ...some, mill: 1, stall: 1, bakery: 1, miller: 1 }], ['complete', Object.fromEntries(Object.keys(C.PLOTS).map((k) => [k, 1]))]].map(async ([name, built]) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 720 } }), page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message)); const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
    await page.addInitScript(([k, v]) => localStorage.getItem(k) || localStorage.setItem(k, v), [KEY, JSON.stringify({ x: 1400, y: 1400, coins: 0, healed: 40, built, shelf: { 2: 4 } })]); await page.goto(`${base}/healer/?lang=ro`);
    if (built.stall) check(await until(async () => (await saved()).stats?.sold > 0, 20000), `${tag}: the quarter, ${name}: bread is sold`); else await until(async () => (await saved()).stats, 8000);
    const q = await saved(); check(q.x > C.EAST && q.built.crafts === 1, `${tag}: the quarter, ${name}: kept in the save`, q); check(!errors.length && await page.evaluate(() => I18n.missing.size === 0), `${tag}: the quarter, ${name}: no errors`, errors.slice(0, 2)); await ctx.close();
  })]);
}

(async () => {
  let server, browser;
  try {
    const port = await freePort(), base = `http://127.0.0.1:${port}`;
    server = spawn('go', ['run', '.', '-addr', `127.0.0.1:${port}`, '-data', ''], { cwd: path.join(__dirname, '..', '..'), detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
    if (!await until(() => fetch(`${base}/healthz`).then((r) => r.ok).catch(() => false), 60000)) throw new Error('the server did not start');
    browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
    await Promise.all([run(browser, base, false), run(browser, base, true), story(browser, base, false), story(browser, base, true), quarter(browser, base, false), quarter(browser, base, true)]);
  } catch (e) { console.error(e); failures.push(String(e)); } finally {
    if (browser) await browser.close();
    if (server) try { process.kill(-server.pid); } catch { /* already gone */ }
  }
  console.log(failures.length ? `${failures.length} failed` : 'all passed');
  process.exit(failures.length ? 1 : 0);
})();
