'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../../web/train/core.js');
const Story = require('../../web/train/story.js');

const empty = () => C.newCar(0);

test('the train position comes from the clock alone: it stands, rolls and never jumps', () => {
  const s = C.newState(1000), at = (sec) => C.ride(s, 1000 + sec * 1000);
  assert.equal(at(0).halt, 0);
  assert.equal(at(-5).D, at(0).D, 'a clock set back does not drive the train backwards');
  let prev = at(0);
  for (let t = 0.1; t < C.PERIOD * 3; t += 0.1) {
    const p = at(t);
    assert.ok(p.D >= prev.D && p.D - prev.D <= C.SPEED * 0.1 + 0.01, `jump at ${t}`);
    assert.ok(Math.abs(p.speed - prev.speed) < 0.02 && (p.halt === null || p.speed === 0));
    prev = p;
  }
  for (const n of [1, 2, 9]) assert.ok(Math.abs(at(C.PERIOD * n + 1).D - C.haltAt(n)) < 1e-6 && at(C.PERIOD * n + 1).halt === n);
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
  const s = C.newState(0).cars[0], order = C.drawOrder(s);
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

test('a save survives the round trip; a broken one gives a working train', () => {
  const s = C.newState(5000), car = s.cars[0];
  C.recolor(car, car.items[2].id); C.flip(car, car.items[2].id); car.wall = 2; s.hour = 21.5; s.rain = true; s.seen = ['river', 'sea'];
  C.board(s, 'maya', 0, 1, 326 - 18);
  C.add(s.cars[2], 'shell', 60, -2);
  const back = C.normalize(JSON.parse(JSON.stringify(s)), 9000);
  const key = (it) => `${it.type} ${it.x} ${it.y} ${it.color} ${it.flip} ${it.lit} ${it.on === null}`;
  s.cars.forEach((c, i) => assert.deepEqual(back.cars[i].items.map(key).sort(), c.items.map(key).sort()));
  assert.deepEqual([back.departed, back.cars[0].wall, back.hour, back.rain, back.seen, back.boarded], [5000, 2, 21.5, true, ['river', 'sea'], 0]);
  for (const id of ['captain', 'maya']) assert.deepEqual([back.people[id].car, back.people[id].x, back.people[id].on === null], [s.people[id].car, s.people[id].x, false]);
  for (const bad of [null, 7, {}, { items: 'x' }, { cars: 5 }, { cars: [null], people: { maya: { car: 9 }, captain: 4 } }]) {
    const n = C.normalize(bad, 1);
    assert.ok(n.cars.length === 3 && n.cars.every((c) => c.items.length > 0) && n.people.captain && !n.people.maya);
  }
  const odd = C.normalize({ items: [{ type: 'toString' }, { type: 'vase', x: NaN, y: 'a' }, { type: 'bell' }, null], wall: 99, departed: 1e15 }, 100);
  assert.equal(odd.cars[0].items.length, 1, 'an old one-wagon save keeps its things; a keepsake nobody earned is dropped');
  assert.ok(odd.cars[0].wall < C.WALLS && odd.departed === 100);
  assert.equal(C.normalize({ items: Array(500).fill({ type: 'vase' }) }, 1).cars[0].items.length, C.MAX_ITEMS);
});

test('passengers sit down on free places, ride with the chair and stand up when it goes', () => {
  const s = C.newState(0), car = s.cars[1], sofa = car.items.find((i) => i.type === 'sofa');
  const a = C.seat(s, 'maya', 1, sofa.x - 16, -30), b = C.seat(s, 'tim', 1, sofa.x - 16, -30);
  assert.equal(a.on, sofa.id);
  assert.ok(b.on === null || b.k !== a.k, 'two do not share one place');
  C.move(car, sofa.id, 200, -5); C.reseat(s, 1);
  assert.equal(s.people.maya.x, 200 - 18);
  C.remove(car, sofa.id); C.reseat(s, 1);
  assert.equal(s.people.maya.on, null);
});

test('one passenger gets on at a halt, nobody is missed for good', () => {
  const s = C.newState(0);
  assert.equal(C.board(s, 'maya', null, 0, 200), false, 'not on the move');
  assert.ok(C.board(s, 'maya', 0, 0, 200));
  assert.equal(C.board(s, 'tim', 0, 0, 200), false);
  assert.deepEqual(C.waiting(s), ['aglaya', 'tim']);
  assert.ok(C.board(s, 'tim', 40, 0, 200));
});

test('every meeting can be reached, in some order, with what the player has', () => {
  const s = C.newState(0), order = [];
  C.HUMANS.forEach((id, i) => { if (id !== 'captain') C.board(s, id, i, 0, 200); });
  while (s.seen.length < Story.MEETINGS.length) {
    const m = Story.MEETINGS.find((q) => !s.seen.includes(q.id) && (q.after || []).every((id) => s.seen.includes(id)));
    assert.ok(m, `stuck after ${order}`);
    const n = m.car || 0, places = {}, car = s.cars[n] = C.newCar(0);
    for (const id of m.who) places[id] = { car: n, x: 200 };
    const env = { land: m.land || 'fields', night: !!m.night, rain: !!m.rain, stop: !!m.stop };
    for (const need of m.need || []) {
      const type = need.split('|')[0];
      assert.ok(!C.CATALOG[type].gift);
      assert.notEqual(C.ready(s, places, env), m, `${m.id} does not wait for ${type}`);
      C.add(car, type, 200, -5).lit = true;
    }
    assert.equal(C.ready(s, places, env), m, m.id);
    if (m.near !== false) assert.notEqual(C.ready(s, { ...places, [m.who[0]]: { car: n, x: 20 } }, env), m, `${m.id} needs them close`);
    for (const k of ['night', 'rain', 'stop']) if (m[k]) assert.notEqual(C.ready(s, places, { ...env, [k]: false }), m, `${m.id} needs ${k}`);
    C.finish(s, m.id); order.push(m.id);
  }
  assert.deepEqual(C.gifts(s).sort(), Object.keys(C.CATALOG).filter((k) => C.CATALOG[k].gift).sort(), 'every keepsake is given by some meeting');
  assert.ok(C.HUMANS.every((id) => C.thought(s, id) === null));
});

test('meetings are whole: known people, 4 to 7 lines, everybody speaks', () => {
  assert.equal(Story.MEETINGS.length, 12);
  for (const m of Story.MEETINGS) {
    assert.ok(m.who.every((id) => Story.PEOPLE[id]) && m.hint && m.title, m.id);
    assert.ok(m.lines.length >= 4 && m.lines.length <= 7, m.id);
    assert.deepEqual([...new Set(m.lines.map((l) => l[0]))].sort(), [...m.who].sort(), m.id);
  }
});
