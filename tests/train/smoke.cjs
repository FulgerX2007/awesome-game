'use strict';
// E2E smoke test for «Дальний поезд» (/train/) in Chromium. Not part of `node --test`:
//   node tests/train/smoke.cjs
// Needs Playwright with Chromium (npm i -g playwright && npx playwright install chromium); with a global
// install, point NODE_PATH at the global modules, e.g. NODE_PATH="$(npm root -g)" node tests/train/smoke.cjs.
// PW_CHROMIUM=/path/to/chromium picks a specific browser binary instead of Playwright's own.
// Starts the Go server on a free port, furnishes the wagon with real input (mouse, then touch) and reads the
// result only from localStorage and the DOM. Exits non-zero on failure and always stops the server.
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const { chromium } = require('playwright');

const KEY = 'train.sketch.v1';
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
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/train/?lang=ru`);
  const whole = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const saved = async () => { const q = await whole(); return q && { ...q, ...q.cars[0] }; };
  const at = (x, y) => page.evaluate(([a, b]) => TrainGame.toScreen(a, b), [x, y]);
  const count = async (type) => ((await saved()) || { items: [] }).items.filter((i) => i.type === type).length;
  const cdp = await ctx.newCDPSession(page);
  // One finger or the mouse, from a to b in small steps.
  async function dragTo(a, b) {
    const steps = 12, p = (i) => ({ x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps });
    if (phone) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
      for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p(i)] }); await sleep(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else { await page.mouse.move(a.x, a.y); await page.mouse.down(); for (let i = 1; i <= steps; i++) await page.mouse.move(p(i).x, p(i).y); await page.mouse.up(); }
  }
  const tap = (p) => (phone ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
  const centre = async (sel) => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };

  await until(() => page.evaluate(() => /, \d\d:\d\d$/.test(document.getElementById('status').textContent)));
  // A tap on the wagon itself opens it.
  await tap(await at(130, -90));
  await until(() => page.evaluate(() => TrainGame.view.e === 1));
  check(await page.locator('#inside').isVisible(), `${tag}: a tap on the wagon lets you in`);

  // From the chest to the table: the vase must stand on it.
  await page.locator('#things [data-type="vase"]').scrollIntoViewIfNeeded();
  await dragTo(await centre('#things [data-type="vase"]'), await at(168, -62));
  await until(async () => (await count('vase')) === 1);
  let s = await saved();
  const vase = s && s.items.find((i) => i.type === 'vase'), table = s && s.items.find((i) => i.type === 'table');
  check(vase && vase.on === table.id, `${tag}: a bouquet dragged from the chest stands on the table`, vase);

  // The table moves and carries what is on it.
  await dragTo(await at(table.x - 20, table.y - 14), await at(table.x + 25, table.y - 14));
  await until(async () => (await saved()).items.find((i) => i.type === 'table').x > table.x + 10);
  s = await saved();
  const moved = s.items.find((i) => i.type === 'table'), rode = s.items.find((i) => i.type === 'vase');
  check(Math.abs((rode.x - moved.x) - (vase.x - table.x)) < 0.01, `${tag}: the table carries the bouquet along`);

  // A picture stays where it was hung.
  await page.locator('#things [data-type="clock"]').scrollIntoViewIfNeeded();
  await dragTo(await centre('#things [data-type="clock"]'), await at(200, -62));
  await until(async () => (await count('clock')) === 1);
  const clock = (await saved()).items.find((i) => i.type === 'clock');
  check(clock && Math.abs(clock.y + 62) < 4, `${tag}: the clock hangs where it was let go`, clock);

  // Colour from the menu, then back into the chest by dragging down.
  await tap(await at(200, clock.y)); await page.locator('#m-color').click();
  check(await until(async () => (await saved()).items.find((i) => i.type === 'clock').color === 1), `${tag}: the menu recolours a thing`);
  await dragTo(await at(200, clock.y), { x: phone ? 200 : 640, y: phone ? 800 : 690 });
  check(await until(async () => (await count('clock')) === 0), `${tag}: a thing dropped on the chest goes back into it`);

  // A plain tap on the chest adds a thing too.
  await page.locator('#things [data-type="ficus"]').click();
  check(await until(async () => (await count('ficus')) === 1), `${tag}: a tap on the chest puts a thing in the wagon`);

  await page.locator('#btn-time').click(); await page.locator('#btn-rain').click();
  await page.locator('#hour').fill('21.5');
  check(await until(async () => { const q = await saved(); return q.rain && q.hour === 21.5; }), `${tag}: hour and rain are kept`);
  const before = await saved();
  await page.reload(); await page.waitForFunction(() => self.TrainGame);
  await page.locator('#btn-in').click(); await page.locator('#btn-wall').click(); await until(async () => (await saved()).wall === 1);
  const after = await saved();
  check(after.items.length === before.items.length && after.departed === before.departed, `${tag}: the wagon survives a reload`);

  // The first halt: Maya is called from the platform, and only she.
  await ctx.addInitScript((k) => { if (self.name) { localStorage.setItem(k, self.name); self.name = ''; } }, KEY);
  const start = async (st) => { await page.evaluate((v) => { self.name = v; }, JSON.stringify(st)); await page.reload(); await page.waitForFunction(() => self.TrainGame); };
  await start({ departed: Date.now(), cars: [null, null, null], hour: 12 });
  await until(() => page.evaluate(() => !document.getElementById('note').hidden));
  await tap(await at(222, 0)); await page.locator('#say-ok').click();
  check(await until(async () => { const q = await whole(); return q && q.people?.maya && !q.people.tim; }), `${tag}: a passenger is called from the platform`, (await whole() || {}).people);

  // Two people side by side start talking; the meeting goes into the diary.
  const two = (await whole()); two.people = { captain: { car: 0, x: 205, on: null }, tim: { car: 0, x: 380, on: null } }; two.departed = Date.now() - 60000;
  await start(two);
  await page.locator('#btn-in').click(); await until(() => page.evaluate(() => TrainGame.view.e === 1));
  await page.locator('#tab-people').click(); await dragTo(await centre('#people [data-who="tim"]'), await at(240, -30));
  check(await until(async () => { const q = await whole(); return q.people?.tim.x < 260; }), `${tag}: a passenger is dragged to another place`);
  await page.locator('#note').click({ timeout: 5000 });
  for (let i = 0; i < 12 && await page.locator('#say').isVisible(); i++) await page.locator('#say-ok').click();
  check(await until(async () => (await whole()).seen.includes('river')), `${tag}: a meeting is talked through and kept`);
  await page.locator('#btn-diary').click();
  check(await page.locator('#diary details').count() === 1, `${tag}: the diary holds it`);
  await page.locator('#btn-diary').click(); await page.locator('#btn-left').click(); await page.locator('#people [data-who="tim"]').click();
  check(await until(async () => (await whole()).people.tim.car === 1), `${tag}: a passenger is called into another wagon`);

  await page.goto(`${base}/train/?lang=ro`);
  check(await page.evaluate(() => document.title === 'Trenul depărtărilor' && I18n.missing.size === 0), `${tag}: Romanian`, await page.evaluate(() => [...I18n.missing]));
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
