'use strict';
// Rules of «Лекарь»; a bot that follows the game's own hint plays it through.
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../../web/healer/core.js');

const Story = require('../../web/healer/story.js');
const STILL = { x: 0, y: 0 };
function bot(s, pause = 0) { const goal = C.hint(s); if (!goal) return STILL; const to = C.route(s, goal); const dx = to.x - s.x, dy = to.y - s.y, d = Math.hypot(dx, dy); return d < 14 || pause ? STILL : { x: dx / d, y: dy / d }; }
function play(s, seconds, stop = () => false, log) { const dt = 1 / 20; for (let t = 0; t < seconds; t += dt) { for (const e of C.step(s, bot(s), dt)) if (log) log(e, t); if (stop(s)) return t; } return Infinity; }

test('following the hint heals the first person within half a minute', () => {
  const s = C.newState(); assert.ok(play(s, 60, (q) => q.healed === 1) < 30); assert.ok(play(s, 60, (q) => q.built.bed2) < 60);
});

test('the hint leads through the whole game: gate, city, bell, bridge, and on to the fire in the mountains', () => {
  const s = C.newState(), when = [], at = {}; let calls = 0;
  const t = play(s, 3600, (q) => q.built.bridge, (e, sec) => { if (e.e === 'call') calls++; if (e.e === 'built') { at[e.id] = sec; when.push(`${e.id} ${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`); } });
  if (process.env.LOG) console.log(when.join(', '), Math.round(t), s.healed, calls, Math.round(s.x), Math.round(s.y), JSON.stringify(C.hint(s)), JSON.stringify(s.bag), s.coins);
  assert.ok(at.gate < 420, 'the gate opens early'); assert.ok(calls > 10); assert.ok(t > 1080 && t < 2700, `${t} s`);
  assert.equal(C.streets(s), C.STREETS.length);
  const more = [], u = play(s, 3600, (q) => q.built.fire, (e, sec) => { if (e.e === 'built') more.push(`${e.id} ${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`); });
  if (process.env.LOG) console.log('beyond the bridge', more.join(', '), Math.round(u), s.healed, Math.round(s.x), Math.round(s.y), JSON.stringify(C.hint(s)), JSON.stringify(s.bag), s.coins);
  assert.ok(u > 480 && u < 2400, `${u} s from the bridge to the fire`);
});

test('the wall lets through only at the gate, and only when it is open', () => {
  const walk = (s, dir) => { for (let i = 0; i < 200; i++) C.step(s, dir, 0.05); return s; };
  const shut = C.newState(); shut.x = 500; shut.y = 800; assert.ok(walk(shut, { x: 0, y: 1 }).y <= 850);
  for (const [x, city] of [[500, true], [300, false]]) { const s = C.newState(); s.built = { gate: 1 }; s.x = x; s.y = 800; assert.equal(walk(s, { x: 0, y: 1 }).y > C.CITY, city); }
});

test('the brew of two herbs needs both', () => {
  const s = C.newState(); s.built = { fever: 1, worm: 1 }; s.pots[4].in = { 3: 2 }; for (let i = 0; i < 100; i++) C.step(s, STILL, 0.05); assert.equal(s.pots[4].ready, 0);
  s.pots[4].in[4] = 1; for (let i = 0; i < 100; i++) C.step(s, STILL, 0.05); assert.deepEqual([s.pots[4].ready, s.pots[4].in[3], s.pots[4].in[4]], [1, 1, 0]);
});

test('a call is answered at the door and lights the house', () => {
  const s = C.newState(); s.built = { bed2: 1, bed3: 1, herbalist: 1, ward2: 1, gate: 1 }; s.calls = [{ house: 2, t: 0 }]; s.bag = [{ k: 'potion', t: 0 }]; s.x = C.HOUSES[2].x; s.y = C.HOUSES[2].y + 26; C.step(s, STILL, 0.05);
  assert.deepEqual([s.healed, s.lit[2], s.bag.length, s.coins], [1, 1, 0, 30]); assert.equal(C.normalize(JSON.parse(JSON.stringify(C.pack(s)))).lit[2], 1);
});

test('the sick wait for ever, nothing is lost while the player stands still', () => {
  const s = C.newState(); for (let i = 0; i < 20 * 600; i++) C.step(s, STILL, 0.05);
  assert.equal(s.sick.filter((p) => p.at === 'bed').length, 1); assert.equal(s.sick.filter((p) => p.at === 'line').length, 4); assert.equal(s.coins, 0);
});

test('with all helpers the hospital runs by itself', () => {
  const s = C.newState(); for (const id of Object.keys(C.PLOTS)) if (id !== 'bell' && id !== 'bridge') s.built[id] = 1;
  for (let i = 0; i < 20 * 120; i++) C.step(s, STILL, 0.05);
  assert.ok(s.healed > 15 && s.coins > 0, `${s.healed} healed, ${s.coins} coins`);
});

test('a bag full of the wrong things never blocks the way', () => {
  const s = C.newState(); s.bag = [{ k: 'potion', t: 0 }, { k: 'potion', t: 0 }, { k: 'potion', t: 0 }]; s.built = { bed2: 1, bed3: 1, herbalist: 1, ward2: 1, red: 1 }; s.sick = [];
  assert.ok(play(s, 200, (q) => q.healed >= 8) < 200);
});

test('a plot takes exactly its price and remembers a part payment', () => {
  const s = C.newState(); s.x = C.PLOTS.bed2.x; s.y = C.PLOTS.bed2.y + 20; s.coins = 5;
  for (let i = 0; i < 40; i++) C.step(s, STILL, 0.05); assert.deepEqual([s.coins, s.paid.bed2], [0, 5]);
  const back = C.normalize(JSON.parse(JSON.stringify(C.pack(s)))); assert.equal(back.paid.bed2, 5);
  back.coins = 10; for (let i = 0; i < 40; i++) C.step(back, STILL, 0.05); assert.deepEqual([back.coins, back.built.bed2], [3, 1]);
});

test('every plot can be reached and stands apart from the others offered with it', () => {
  const s = C.newState(); const left = new Set(Object.keys(C.PLOTS));
  while (left.size) { const list = C.offered(s).filter((id) => left.has(id)); assert.ok(list.length); for (const a of list) for (const b of list) if (a !== b) assert.ok(Math.hypot(C.PLOTS[a].x - C.PLOTS[b].x, C.PLOTS[a].y - C.PLOTS[b].y) > 80, `${a} ${b}`); s.built[list[0]] = 1; left.delete(list[0]); }
});

test('a frame without time, or with time running back, changes nothing', () => {
  const s = C.newState(); Object.assign(s.built, { bed2: 1, bed3: 1, herbalist: 1, ward2: 1, maid: 1, gate: 1 }); for (let i = 0; i < 1200; i++) C.step(s, STILL, 0.05);
  const was = JSON.stringify(s); for (const dt of [0, -0.004, NaN]) C.step(s, STILL, dt); assert.equal(JSON.stringify(s), was); C.step(s, STILL, 0.05); for (const q of [...s.sick, ...Object.values(s.helpers)]) assert.ok(Number.isFinite(q.x + q.y));
});

test('a broken save gives a working hospital', () => {
  for (const bad of [null, 4, {}, { built: 'x', coins: -4, x: NaN }, { built: { bell: 1, toString: 5, bag: 99 }, bond: { herbalist: 9 }, quest: { maid: 4 }, stats: { kinds: 'x' }, piles: [1e99, 'a'], paid: { bed2: 1e9 } }]) {
    const s = C.normalize(bad); assert.ok(!s.built.bell && !s.built.bag); play(s, 20); assert.ok(Number.isFinite(s.coins) && Number.isFinite(s.x));
  }
});

test('all the wishes are fulfilled by the end of the story, each by walking and healing', () => {
  const s = C.newState(), dt = 0.05; let t = 0, done = 0;
  const all = Object.values(Story.QUESTS).flat().length;
  for (; t < 4800 && done < all; t += dt) {
    for (const id of Object.keys(s.helpers)) { const q = s.helpers[id]; if (Math.hypot(q.x - s.x, q.y - s.y) < 100) { C.agree(s, id); if (C.thank(s, id)) done++; } }
    const talk = Object.keys(s.helpers).filter((id) => C.mood(s, id)).map((id) => s.helpers[id])[0], main = C.hint(s), to = main && main.why === 'build' ? main : talk || C.errand(s) || main;
    let dir = STILL; if (to) { const w = C.route(s, to), d = Math.hypot(w.x - s.x, w.y - s.y); if (d > 14) dir = { x: (w.x - s.x) / d, y: (w.y - s.y) / d }; } C.step(s, dir, dt);
  }
  const early = C.newState(); early.built = { keeper: 1, quay: 1, bell: 1 }; early.bond = { keeper: 1 }; assert.equal(C.mood(early, 'keeper'), 'done', 'no asking for what is already built');
  if (process.env.LOG) console.log('wishes', done, Math.round(t), JSON.stringify(s.bond), JSON.stringify(s.quest));
  assert.equal(done, 15); assert.equal(all, 15);
});

test('a wish: asked once, counted from the asking, thanked once, kept in the save', () => {
  const s = C.newState(); s.built = { bed2: 1, bed3: 1, herbalist: 1, ward2: 1 }; s.healed = 50;
  assert.equal(C.mood(s, 'herbalist'), 'ask'); assert.ok(C.agree(s, 'herbalist') && !C.agree(s, 'herbalist')); assert.equal(C.thank(s, 'herbalist'), false);
  [s.x, s.y] = Story.QUESTS.herbalist[0].need.find; C.step(s, STILL, 0.05); assert.equal(C.mood(s, 'herbalist'), 'done');
  const back = C.normalize(JSON.parse(JSON.stringify(C.pack(s)))); assert.equal(C.mood(back, 'herbalist'), 'done');
  assert.ok(C.thank(back, 'herbalist') && !C.thank(back, 'herbalist') && C.perk(back, 'herbalist', 1)); assert.equal(C.mood(back, 'herbalist'), null, 'the next wish waits for the lavender');
});

test('the crafts: wheat becomes flour, bread and soup, and people buy it', () => {
  const s = C.newState(); s.built = { market: 1, crafts: 1, mill: 1, stall: 1, bakery: 1, kitchen: 1, gate: 1 }; s.shops.mill.in[0] = 2; s.shops.kitchen.in = { 1: 1 }; for (let i = 0; i < 200; i++) C.step(s, STILL, 0.05);
  assert.deepEqual([s.shops.mill.ready, s.shops.mill.in[0], s.shops.kitchen.ready], [2, 0, 0], 'soup needs vegetables too');
  s.shops.kitchen.in[3] = 1; s.shops.bakery.in[1] = 1; for (let i = 0; i < 100; i++) C.step(s, STILL, 0.05); assert.deepEqual([s.shops.kitchen.ready, s.shops.bakery.ready], [2, 2]);
  s.shelf = { 2: 3 }; for (let i = 0; i < 20 * 60; i++) C.step(s, STILL, 0.05); assert.deepEqual([s.shelf[2], s.till, s.stats.sold], [0, 3 * C.PRICE[2], 3], 'whoever wanted soup takes bread');
  const back = C.normalize(JSON.parse(JSON.stringify(C.pack(s)))); assert.deepEqual([back.till, back.shops.mill.ready], [0, 0], 'a save without its buildings gives nothing');
});

test('the crew runs the quarter by itself, and the hospital still works', () => {
  const s = C.newState(); for (const id of Object.keys(C.PLOTS)) if (id !== 'bridge') s.built[id] = 1; for (let i = 0; i < 20 * 180; i++) C.step(s, STILL, 0.05);
  assert.ok(s.stats.sold > 25 && s.healed > 20, `${s.stats.sold} sold, ${s.healed} healed`); const back = C.normalize(JSON.parse(JSON.stringify(C.pack(s)))); assert.deepEqual([back.shelf, back.stats.sold], [Object.fromEntries(Object.entries(s.shelf).filter((q) => q[1])), s.stats.sold]);
});

test('the arrow leaves to the crew what the crew carries', () => {
  const s = C.newState(); for (const id of Object.keys(C.PLOTS)) if (id !== 'bridge') s.built[id] = 1; s.x = 1400; s.y = 1400; for (let i = 0; i < 1200; i++) { const h = C.hint(s); assert.ok(!h || !['reap', 'fetch'].includes(h.why)); C.step(s, STILL, 0.05); }
});

test('soup makes the sick pay more', () => {
  const run = (bag) => { const s = C.newState(); s.sick = [{ id: 0, look: 0, t: 0, at: 'bed', bed: 0, x: 150, y: 455 }]; s.x = 150; s.y = 501; s.bag = bag; let sum = 0; for (let i = 0; i < 80; i++) for (const e of C.step(s, STILL, 0.05)) if (e.e === 'coins') sum += e.n; return sum; };
  const brew = { k: 'potion', t: 0 }; assert.equal(run([{ ...brew }]), 10); assert.equal(run([{ k: 'good', t: 4 }, { ...brew }]), 15);
});

test('the quarter is entered only by the arch, and only when it is open', () => {
  for (const [y, open, east] of [[1330, true, true], [1330, false, false], [1450, true, false]]) { const s = C.newState(); s.built = { gate: 1, market: 1, ...(open ? { crafts: 1 } : {}) }; s.x = 940; s.y = y; for (let i = 0; i < 100; i++) C.step(s, { x: 1, y: 0 }, 0.05); assert.equal(s.x > C.EAST, east, `${y} ${open}`); }
  // from every corner of the quarter the way leads home, and back
  for (const from of [[1060, 1180], [1582, 1409], [1579, 1600], [1740, 1840], [1740, 1500], [1640, 1700], [1760, 1200], [1120, 1840]]) { const s = C.newState(); for (const id of ['gate', 'market', 'crafts']) s.built[id] = 1; [s.x, s.y] = from;
    for (const goal of [{ x: 520, y: 640 }, { x: from[0], y: from[1] }]) { let i = 0; for (; i < 1200 && Math.hypot(goal.x - s.x, goal.y - s.y) > 25; i++) { const w = C.route(s, goal), d = Math.hypot(w.x - s.x, w.y - s.y) || 1; C.step(s, { x: (w.x - s.x) / d, y: (w.y - s.y) / d }, 0.05); } assert.ok(i < 1200, `${from} to ${goal.x},${goal.y}: stuck at ${s.x | 0},${s.y | 0}`); } }
});

const LAND = () => { const s = C.newState(); for (const id of Object.keys(C.PLOTS)) if (id !== 'fire') s.built[id] = 1; return s; };
test('herbs of another land give way in a full bag, brews and goods do not', () => {
  const s = LAND(); s.bag = [{ k: 'herb', t: 2 }, { k: 'potion', t: 0 }, { k: 'good', t: 2 }, { k: 'herb', t: 0 }]; s.built.herbalist = s.built.ranger = 0; Object.assign(s, { x: 840, y: 2380 }); for (let i = 0; i < 40; i++) C.step(s, STILL, 0.05);
  assert.deepEqual(s.bag.map((q) => q.k + q.t).sort(), ['good2', 'herb5', 'herb5', 'potion0']);
});

test('the lost follow the healer to a bed, wait where they were left, and never vanish', () => {
  const s = LAND(); s.built.ranger = 0; s.x = 500; s.y = 2300; C.step(s, STILL, 0.05); for (let i = 0; i < 20; i++) C.step(s, STILL, 0.05); const p = s.sick.find((q) => q.at === 'lost'); assert.ok(p);
  const walk = (to, stop) => { for (let i = 0; i < 900 && !stop(); i++) { const w = C.route(s, to), d = Math.hypot(w.x - s.x, w.y - s.y) || 1; C.step(s, { x: (w.x - s.x) / d, y: (w.y - s.y) / d }, 0.05); } };
  walk(p, () => p.at === 'follow'); assert.equal(p.at, 'follow'); walk({ x: 500, y: 1800 }, () => s.y < 1900); assert.equal(p.at, 'lost', 'does not leave the forest');
  walk(p, () => p.at === 'follow'); walk({ x: 270, y: 2360 }, () => p.at === 'bed'); assert.equal(p.at, 'bed');
});

test('the bog is crossed only on planks, the river only on the bridge', () => {
  const s = LAND(), dry = () => C.PLANKS.some(([x, y, w, h]) => s.x >= x - 1 && s.x <= x + w + 1 && s.y >= y - 1 && s.y <= y + h + 1); s.x = 500; s.y = 2900; let r = 7;
  for (let i = 0; i < 6000; i++) { if (i % 30 === 0) r = (r * 16807) % 2147483647; C.step(s, { x: Math.cos(r), y: Math.sin(r) }, 0.05); if (s.y > 2645 && s.y < 3105) assert.ok(dry(), `${s.x} ${s.y}`); if (s.y > 1895 && s.y < 2080) assert.ok(Math.abs(s.x - 500) < 43); }
  for (const y of [1700, 2300]) { const q = LAND(); q.x = 300; q.y = y; for (let i = 0; i < 200; i++) C.step(q, { x: 0, y: y < 2000 ? 1 : -1 }, 0.05); assert.equal(q.y > 2000, y > 2000); }
});

test('the lands run by themselves once their people have what they asked for', () => {
  const s = LAND(); Object.assign(s.bond, { ranger: 1, ruta: 1, berg: 1 }); const from = [...s.stats.kinds]; for (let i = 0; i < 20 * 200; i++) C.step(s, STILL, 0.05);
  for (const t of [5, 6, 7]) assert.ok(s.stats.kinds[t] - from[t] >= 5, `kind ${t}: ${s.stats.kinds[t]}`); const back = C.normalize(JSON.parse(JSON.stringify(C.pack(s)))); assert.equal(back.built.berg, 1); assert.deepEqual(back.stats.kinds, s.stats.kinds);
});

test('from any place of the lands the way leads home and back', () => {
  for (const from of [[120, 2520], [930, 2100], [880, 2880], [80, 3058], [750, 2680], [60, 3600], [930, 3200]]) { const s = LAND(); [s.x, s.y] = from;
    for (const goal of [{ x: 520, y: 640 }, { x: 1400, y: 1400 }, { x: from[0], y: from[1] }]) { let i = 0; for (; i < 1600 && Math.hypot(goal.x - s.x, goal.y - s.y) > 25; i++) { const w = C.route(s, goal), d = Math.hypot(w.x - s.x, w.y - s.y) || 1; C.step(s, { x: (w.x - s.x) / d, y: (w.y - s.y) / d }, 0.05); } assert.ok(i < 1600, `${from} to ${goal.x},${goal.y}: stuck at ${s.x | 0},${s.y | 0}`); } }
});

test('coins are spent only after a second inside the circle', () => {
  const fresh = (x, y) => { const s = C.newState(); s.coins = 50; s.x = x; s.y = y; return s; }, p = C.PLOTS.bed2;
  const s = fresh(p.x, p.y); for (let i = 0; i < 19; i++) C.step(s, STILL, 0.05); assert.equal(s.coins, 50); for (let i = 0; i < 40; i++) C.step(s, STILL, 0.05); assert.ok(s.built.bed2);
  const by = fresh(p.x, p.y + 30); for (let i = 0; i < 60; i++) C.step(by, STILL, 0.05); assert.equal(by.coins, 50, 'beside the circle');
  const across = fresh(p.x - 90, p.y); for (let i = 0; i < 30; i++) C.step(across, { x: 1, y: 0 }, 0.05); assert.ok(across.x > p.x + 40); assert.equal(across.coins, 50, 'walking across');
});
