'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../../web/train/core.js');

const empty = () => ({ ...C.newState(0), items: [], nextId: 1 });

test('the train position comes from the clock alone', () => {
  const s = C.newState(1000);
  assert.equal(C.distance(s, 1000), 0);
  assert.equal(C.distance(s, 11000), C.SPEED * 10);
  assert.equal(C.distance(s, 0), 0, 'a clock set back does not drive the train backwards');
});

test('every land comes up on the way and the change between lands has no jumps', () => {
  const seen = new Set();
  let prev = C.landValue(0, 'hill');
  for (let x = 0; x < C.LEG * C.LANDS.length; x += 50) {
    seen.add(C.landName(x));
    const v = C.landValue(x, 'hill');
    assert.ok(Math.abs(v - prev) < 0.05, `jump at ${x}`);
    prev = v;
  }
  assert.equal(seen.size, C.LANDS.length);
});

test('the light is continuous around the clock: bright at noon, dark at midnight', () => {
  let prev = C.light(0);
  for (let h = 0.05; h <= 24.0001; h += 0.05) {
    const l = C.light(h);
    for (const k of ['top', 'mid', 'low', 'ambient', 'haze']) for (let i = 0; i < 3; i++) assert.ok(Math.abs(l[k][i] - prev[k][i]) < 10, `${k} jumps at ${h}`);
    prev = l;
  }
  assert.ok(C.light(13).day > 0.95);
  assert.ok(C.light(1).day < 0.1);
  assert.deepEqual(C.light(24).top, C.light(0).top);
});

test('small things land on the table under the hand, or on the floor', () => {
  const s = empty();
  const t = C.add(s, 'table', 200, -6);
  const onTable = C.add(s, 'vase', 205, -60);
  assert.equal(onTable.on, t.id);
  assert.equal(onTable.y, t.y - C.CATALOG.table.surface[0]);
  const below = C.add(s, 'vase', 205, -2);
  assert.equal(below.on, null, 'let go below the table top: it stands on the floor');
  const aside = C.add(s, 'vase', 320, -60);
  assert.equal(aside.on, null);
  assert.ok(aside.y <= 0 && aside.y >= -C.WAGON.DEPTH);
});

test('what stands on the table rides with it and comes down when the table goes', () => {
  const s = empty();
  const t = C.add(s, 'table', 100, -6), v = C.add(s, 'vase', 104, -60);
  const gap = v.x - t.x;
  C.move(s, t.id, 300, -4);
  assert.equal(v.x - t.x, gap);
  assert.equal(v.y, t.y - C.CATALOG.table.surface[0]);
  C.remove(s, t.id);
  assert.equal(v.on, null);
  assert.ok(v.y >= -C.WAGON.DEPTH, 'the vase is on the floor');
});

test('nothing can be put in a wrong place: any drop ends inside the wagon', () => {
  for (const type of Object.keys(C.CATALOG)) {
    for (const [x, y] of [[-500, -500], [900, 300], [200, -60], [0, 0]]) {
      const s = empty(), it = C.add(s, type, x, y), w = C.CATALOG[type].w / 2;
      assert.ok(it.x - w >= 0 && it.x + w <= C.WAGON.W, `${type} sticks out`);
      assert.ok(it.y <= 0 && it.y >= -C.WAGON.H, `${type} at y ${it.y}`);
    }
  }
});

test('drawing order keeps every thing once, and things on a table right after it', () => {
  const s = C.newState(0), order = C.drawOrder(s);
  assert.equal(order.length, s.items.length);
  assert.equal(new Set(order.map((i) => i.id)).size, s.items.length);
  const sam = order.findIndex((i) => i.type === 'samovar'), tab = order.findIndex((i) => i.type === 'table');
  assert.ok(sam > tab && sam - tab <= 2);
});

test('the dog sleeps by the lit stove and leaves it when the fire is out', () => {
  const s = empty();
  const stove = C.add(s, 'stove', 60, -8);
  C.add(s, 'rug', 300, 0);
  assert.ok(Math.abs(C.dogSpot(s).x - 60) < 20);
  C.toggle(s, stove.id);
  assert.ok(Math.abs(C.dogSpot(s).x - 300) < 20);
});

test('a save survives the round trip; a broken one gives a working wagon', () => {
  const s = C.newState(5000);
  C.recolor(s, s.items[2].id); C.flip(s, s.items[2].id); s.wall = 2; s.hour = 21.5; s.rain = true;
  const back = C.normalize(JSON.parse(JSON.stringify(s)), 9000);
  const key = (it) => `${it.type} ${it.x} ${it.y} ${it.color} ${it.flip} ${it.lit} ${it.on === null}`;
  assert.deepEqual(back.items.map(key).sort(), s.items.map(key).sort());
  assert.deepEqual([back.departed, back.wall, back.hour, back.rain], [5000, 2, 21.5, true]);
  for (const bad of [null, 7, {}, { items: 'x' }]) assert.ok(C.normalize(bad, 1).items.length > 0);
  const odd = C.normalize({ items: [{ type: 'toString' }, { type: 'vase', x: NaN, y: 'a' }, null], wall: 99, departed: 1e15 }, 100);
  assert.equal(odd.items.length, 1);
  assert.ok(odd.wall < C.WALLS && odd.departed === 100);
  assert.equal(C.normalize({ items: Array(500).fill({ type: 'vase' }) }, 1).items.length, C.MAX_ITEMS);
});
