'use strict';
// Rules of «Музей чудес».
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../../web/museum/core.js');

const rich = () => { const s = C.newState(1); s.coins = 1e15; return s; };
const give = (s, id, n) => { s.finds[id] = { n, lvl: 1 }; };

test('the first crate is ready at once and already earns', () => {
  const s = C.newState(1), r = C.open(s);
  assert.ok(r.done && r.first && C.income(s) > 0);
  assert.equal(C.open(s), null, 'no crate, nothing to open');
});

test('one long step equals many short ones', () => {
  const a = C.newState(1), b = C.newState(1); C.open(a); C.open(b);
  C.advance(a, 60); for (let i = 0; i < 600; i++) C.advance(b, 0.1);
  assert.deepEqual([a.raw, a.ready], [b.raw, b.ready]); assert.ok(Math.abs(a.coins - b.coins) < 1e-6);
});

test('a full store makes the diggers wait and loses nothing', () => {
  const s = C.newState(1); C.advance(s, 1e5);
  assert.deepEqual([s.ready, s.raw, C.jam(s)], [C.storeMax(s), C.RAW_MAX, 'store']);
  C.open(s); C.advance(s, 11);
  assert.equal(s.ready, C.storeMax(s));
});

test('away time is capped, and a clock set back takes nothing', () => {
  const s = C.newState(0); C.open(s);
  assert.equal(C.away(s, 1e12).dt, C.AWAY_MAX);
  const coins = s.coins; assert.equal(C.away(s, 5).dt, 0); assert.equal(s.coins, coins);
});

test('a find earns only when whole; spares turn into stars; a full hall doubles', () => {
  const s = rich(); give(s, 'rex', 4); assert.equal(C.value(s, 'rex'), 0); assert.equal(C.improve(s, 'rex'), false);
  s.finds.rex.n = 5; const v = C.value(s, 'rex'); assert.ok(v > 0);
  s.finds.rex.n = 7; assert.equal(C.stars(s, 'rex'), 1); assert.equal(C.value(s, 'rex'), v * 1.5);
  s.finds.rex.n = 5; for (const id of C.hallIds(0)) if (id !== 'rex') give(s, id, C.FINDS[id].parts);
  assert.equal(C.value(s, 'rex'), v * 2);
});

test('nothing is bought without money', () => {
  const s = C.newState(1); C.open(s);
  assert.ok(!C.upgrade(s, 'dig') && !C.improve(s, 'ammonite') && !C.openHall(s) && s.coins === 0);
  s.coins = C.upCost(s, 'dig'); assert.ok(C.upgrade(s, 'dig')); assert.equal(s.coins, 0);
});

test('a closed hall gives no finds; whatever the luck, two spares are followed by something missing', () => {
  for (let seed = 1; seed < 40; seed++) {
    const s = C.newState(seed * 7919); let dry = 0, n = 0;
    while (!C.hallFull(s, 0)) { s.ready = 1; const r = C.open(s); assert.equal(C.FINDS[r.id].hall, 0); dry = r.part === null ? dry + 1 : 0; assert.ok(dry <= 2 && ++n < 60); }
  }
});

test('a patient player finishes both halls in 7 to 30 minutes', () => {
  for (const seed of [3, 77, 4242]) {
    const s = C.newState(seed); let t = 0;
    for (; t < 3600 && !(C.hallFull(s, 0) && C.hallFull(s, 1)); t++) {
      C.advance(s, 1); if (t % 5 === 0) C.open(s); C.claim(s);
      if (t % 4 === 0 && !C.openHall(s) && (s.halls > 1 || C.income(s) * 60 < C.HALLS[1].cost)) {
        const list = [...['dig', 'shop', 'ads'].map((k) => [C.upCost(s, k), () => C.upgrade(s, k)]), ...C.IDS.filter((id) => C.whole(s, id)).map((id) => [C.lvlCost(s, id), () => C.improve(s, id)])].sort((a, b) => a[0] - b[0]);
        list[0] && list[0][1]();
      }
    }
    assert.ok(t > 420 && t < 1800, `${t} s`);
  }
});

test('goals pay once and in order', () => {
  const s = C.newState(1); assert.equal(C.claim(s), 0); s.opened = 2; assert.ok(C.claim(s) > 0); assert.equal(C.claim(s), 0);
});

test('a save survives the round trip; a broken one gives a working museum', () => {
  const s = rich(); s.ready = 3; C.open(s); C.open(s); C.upgrade(s, 'ads'); C.openHall(s);
  assert.deepEqual(C.normalize(JSON.parse(JSON.stringify(s)), 9), s);
  for (const bad of [null, 5, {}, { finds: 7, up: 'x', coins: -1, halls: 99, ready: 1e9, digLeft: -4 }, { finds: { toString: { n: 3 }, rex: { n: NaN } } }]) {
    const q = C.normalize(bad, 10); C.advance(q, 100); C.open(q);
    assert.ok(Number.isFinite(q.coins) && q.coins >= 0 && q.halls <= C.HALLS.length && q.ready <= C.storeMax(q));
  }
});
