'use strict';
// Rules of «Лекарь»; a bot that follows the game's own hint plays it through.
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../../web/healer/core.js');

const STILL = { x: 0, y: 0 };
function bot(s, pause = 0) { const to = C.hint(s); if (!to) return STILL; const dx = to.x - s.x, dy = to.y - s.y, d = Math.hypot(dx, dy); return d < 14 || pause ? STILL : { x: dx / d, y: dy / d }; }
function play(s, seconds, stop = () => false, log) { const dt = 1 / 20; for (let t = 0; t < seconds; t += dt) { for (const e of C.step(s, bot(s), dt)) if (log) log(e, t); if (stop(s)) return t; } return Infinity; }

test('following the hint heals the first person within half a minute', () => {
  const s = C.newState(); assert.ok(play(s, 60, (q) => q.healed === 1) < 30); assert.ok(play(s, 60, (q) => q.built.bed2) < 60);
});

test('the hint leads through the whole game, the bell rings in 8 to 25 minutes', () => {
  const s = C.newState(), when = [], t = play(s, 2400, (q) => q.built.bell, (e, at) => { if (e.e === 'built') when.push(`${e.id} ${Math.floor(at / 60)}:${String(Math.floor(at % 60)).padStart(2, '0')}`); });
  if (process.env.LOG) console.log(when.join(', '), Math.round(t), s.healed);
  assert.ok(t > 480 && t < 1500, `${t} s`);
  assert.equal(C.streets(s), C.STREETS.length);
});

test('the sick wait for ever, nothing is lost while the player stands still', () => {
  const s = C.newState(); for (let i = 0; i < 20 * 600; i++) C.step(s, STILL, 0.05);
  assert.equal(s.sick.filter((p) => p.at === 'bed').length, 1); assert.equal(s.sick.filter((p) => p.at === 'line').length, 4); assert.equal(s.coins, 0);
});

test('with all helpers the hospital runs by itself', () => {
  const s = C.newState(); for (const id of Object.keys(C.PLOTS)) if (id !== 'bell') s.built[id] = 1;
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

test('a broken save gives a working hospital', () => {
  for (const bad of [null, 4, {}, { built: 'x', coins: -4, x: NaN }, { built: { bell: 1, toString: 5, bag: 99 }, piles: [1e99, 'a'], paid: { bed2: 1e9 } }]) {
    const s = C.normalize(bad); assert.ok(!s.built.bell && !s.built.bag); play(s, 20); assert.ok(Number.isFinite(s.coins) && Number.isFinite(s.x));
  }
});
