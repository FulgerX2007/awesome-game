'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../web/rush/core.js');

const { TICK, HZ, SPEED, STEER } = R;

const level = (extra) => ({
  length: 100, gates: [], obstacles: [], platforms: [], enemy: { count: 5, power: 1 }, ...extra,
});

// A fresh run with the crowd parked at x (and steering to stay there).
function runAt(def, x = 0, count) {
  const run = R.newRun(def, {});
  if (count !== undefined) run.count = count;
  run.x = x;
  run.target = x;
  return run;
}

// Steps one tick at a time until the crowd passes z (or the run stops). `target` may be a function of the run.
function driveTo(run, z, target = run.target) {
  while (run.status === 'running' && run.z < z) R.step(run, TICK, typeof target === 'function' ? target(run) : target);
  return run;
}

const gateLevel = (gate) => level({ gates: [{ z: 10, ...gate }] });

test('crowd radius grows with √count and is capped at 0.9', () => {
  assert.equal(R.radius(0), 0);
  assert.ok(Math.abs(R.radius(25) - 0.4) < 1e-12);
  assert.ok(Math.abs(R.radius(100) - 0.8) < 1e-12);
  assert.equal(R.radius(127), 0.9);
  assert.equal(R.radius(5000), 0.9);
});

test('newRun starts at the line with the upgrades applied', () => {
  const plain = R.newRun(level(), {});
  assert.equal(plain.count, R.BASE_COUNT);
  assert.equal(plain.power, R.BASE_POWER);
  assert.equal(plain.shield, 1);
  assert.equal(plain.z, 0);
  assert.equal(plain.x, 0);
  assert.equal(plain.status, 'running');
  const up = R.newRun(level(), { start: 2, weapon: 3, shield: 5, income: 1 });
  assert.equal(up.count, R.BASE_COUNT + 6);
  assert.ok(Math.abs(up.power - 1.6) < 1e-12);
  assert.ok(Math.abs(up.shield - 0.7) < 1e-12);
});

test('cleanUpgrades drops junk and caps at the max level', () => {
  assert.deepEqual(R.cleanUpgrades(null), { start: 0, weapon: 0, shield: 0, income: 0 });
  assert.deepEqual(R.cleanUpgrades({ start: 'x', weapon: 2.5, shield: 99, income: -3, extra: 4 }),
    { start: 0, weapon: 0, shield: 10, income: 0 });
  assert.ok(Math.abs(R.shieldMul({ shield: 10 }) - 0.4) < 1e-12);
});

test('the crowd runs at 12 m/s and steers at up to 2.5 units/s', () => {
  const run = R.newRun(level(), {});
  for (let i = 0; i < HZ; i++) R.step(run, TICK, 1);
  assert.equal(run.z, SPEED);
  const r = R.radius(run.count);
  assert.ok(Math.abs(run.x - (1 - r)) < 1e-9, 'stops at the edge: the whole crowd stays on the track');
  const run2 = R.newRun(level(), {});
  for (let i = 0; i < 12; i++) R.step(run2, TICK, 1);
  assert.ok(Math.abs(run2.x - STEER * 0.2) < 1e-9);
  for (let i = 0; i < 60; i++) R.step(run2, TICK, -0.25);
  assert.ok(Math.abs(run2.x + 0.25) < 1e-9, 'eases to the target and stops there');
});

test('every gate op changes the crowd as in the rules', () => {
  const cases = [
    [{ op: 'add', n: 5 }, 15, 1],
    [{ op: 'sub', n: 3 }, 7, 1],
    [{ op: 'mul', n: 2 }, 20, 1],
    [{ op: 'mul', n: 3 }, 30, 1],
    [{ op: 'div', n: 2 }, 5, 1],
    [{ op: 'div', n: 3 }, 3, 1], // 10 / 3 rounds down
    [{ op: 'pow' }, 10, 2],
    [{ op: 'pow', n: 1 }, 10, 2],
  ];
  for (const [op, count, power] of cases) {
    const run = driveTo(runAt(gateLevel({ full: op })), 20);
    assert.equal(run.count, count, `${op.op} ${op.n}`);
    assert.equal(run.power, power, `${op.op} ${op.n}`);
    assert.equal(run.status, 'running');
  }
});

test('applyOp rounds division down and only pow touches the weapon', () => {
  assert.deepEqual(R.applyOp(7, 1.4, { op: 'div', n: 2 }), { count: 3, power: 1.4 });
  assert.deepEqual(R.applyOp(7, 1.4, { op: 'mul', n: 3 }), { count: 21, power: 1.4 });
  assert.deepEqual(R.applyOp(7, 1.4, { op: 'pow', n: 1 }), { count: 7, power: 2.4 });
  assert.equal(R.applyOp(R.MAX_COUNT - 1, 1, { op: 'mul', n: 3 }).count, R.MAX_COUNT);
});

test('the side is picked by the crowd centre', () => {
  const pair = { left: { op: 'add', n: 5 }, right: { op: 'mul', n: 3 } };
  assert.equal(driveTo(runAt(gateLevel(pair), -0.5), 20).count, 15);
  assert.equal(driveTo(runAt(gateLevel(pair), 0.5), 20).count, 30);
  assert.equal(driveTo(runAt(gateLevel(pair), -0.01), 20).count, 15, 'a crowd mostly over the line still takes its centre side');
  assert.equal(driveTo(runAt(gateLevel(pair), 0), 20).count, 30, 'the centre line belongs to the right gate');
  assert.equal(R.gateSide({ full: {} }, -0.9), 'full');
  // A full-width gate applies wherever the crowd is.
  for (const x of [-0.6, 0, 0.6]) assert.equal(driveTo(runAt(gateLevel({ full: { op: 'add', n: 4 } }), x), 20).count, 14);
});

test('a gate pair is crossed only once, however the steps are cut', () => {
  const def = level({ gates: [{ z: 10, left: { op: 'add', n: 5 }, right: { op: 'add', n: 5 } }] });
  const run = runAt(def, 0);
  // Tiny steps around the gate, then zig-zag across the line right after it.
  while (run.z < 9.9) R.step(run, TICK, 0);
  for (let i = 0; i < 400; i++) R.step(run, 0.001, i % 2 ? -0.8 : 0.8);
  driveTo(run, 60, -0.5);
  assert.equal(run.count, 15);
  const gates = run.events.filter((e) => e.type === 'gate');
  assert.equal(gates.length, 1);
  assert.deepEqual(gates[0], { type: 'gate', z: 10, side: 'right', op: 'add', n: 5, before: 10, after: 15, good: true });

  // Two gates crossed inside one long step are each applied once, in order of z.
  const two = runAt(level({ gates: [{ z: 2.1, full: { op: 'mul', n: 2 } }, { z: 2.05, full: { op: 'add', n: 1 } }] }));
  R.step(two, 0.25, 0);
  assert.equal(two.count, 22, '(10 + 1) · 2');
  assert.equal(two.gateIdx, 2);
});

test('gate events say whether the gate was good', () => {
  const ev = (op) => driveTo(runAt(gateLevel({ full: op })), 20).events[0];
  assert.equal(ev({ op: 'add', n: 1 }).good, true);
  assert.equal(ev({ op: 'mul', n: 2 }).good, true);
  assert.equal(ev({ op: 'pow' }).good, true);
  assert.equal(ev({ op: 'sub', n: 1 }).good, false);
  assert.equal(ev({ op: 'div', n: 2 }).good, false);
});

// ── Guards: an enemy squad in front of one side of a gate pair ──
const guarded = (guard, left = { op: 'add', n: 5 }, right = { op: 'mul', n: 2 }) => gateLevel({ left, right, guard });

test('a guard fights the crowd that takes its side, then the side op applies', () => {
  // 10 soldiers at weapon 1 beat 4 guards of power 1: lose 4, then ×2.
  const run = driveTo(runAt(guarded({ side: 'right', count: 4, power: 1 }), 0.5), 20);
  assert.equal(run.count, 12);
  assert.deepEqual(run.events.map((e) => e.type), ['guard', 'gate']);
  assert.deepEqual(run.events[0], { type: 'guard', z: 10, side: 'right', lost: 4, won: true });
  assert.equal(run.events[1].before, 6, 'the gate sees the crowd after the fight');
  assert.equal(run.events[1].after, 12);
});

test('the other side of a guarded gate is free', () => {
  const run = driveTo(runAt(guarded({ side: 'right', count: 4, power: 1 }), -0.5), 20);
  assert.equal(run.count, 15);
  assert.deepEqual(run.events.map((e) => e.type), ['gate']);
});

test('the fight costs guard strength over our weapon level, rounded up; the shield does not help', () => {
  const gd = { side: 'left', count: 6, power: 1.5 }; // strength 9
  assert.equal(R.guardLoss(gd, 1), 9);
  assert.equal(R.guardLoss(gd, 2), 5, '4.5 rounds up');
  assert.equal(R.guardLoss(gd, 3), 3, 'a whole result is not rounded up by float noise');
  const shielded = R.newRun(guarded(gd), { shield: 10 });
  shielded.count = 20;
  shielded.x = shielded.target = -0.5;
  driveTo(shielded, 20);
  assert.equal(shielded.count, 20 - 9 + 5);
});

test('a guard as strong as the crowd or stronger wipes it out', () => {
  for (const count of [10, 11, 50]) {
    const run = driveTo(runAt(guarded({ side: 'left', count, power: 1 }), -0.5), 20);
    assert.equal(run.status, 'lost', `guard ${count}`);
    assert.equal(run.reason, 'crowd');
    assert.equal(run.count, 0);
    assert.deepEqual(run.events, [{ type: 'guard', z: 10, side: 'left', lost: 10, won: false }]);
  }
  const close = driveTo(runAt(guarded({ side: 'left', count: 9, power: 1 }), -0.5), 20);
  assert.equal(close.count, 1 + 5, 'one survivor still takes the op');
});

test('sideOutcome agrees with the crossing and does not touch its crowd', () => {
  const lv = R.parseLevel(guarded({ side: 'left', count: 3, power: 2 }, { op: 'mul', n: 3 }, { op: 'pow' }));
  const g = lv.gates[0];
  const crowd = { count: 12, power: 2 };
  assert.deepEqual(R.sideOutcome(crowd, g, 'left'), { count: 27, power: 2, fight: 3 });
  assert.deepEqual(R.sideOutcome(crowd, g, 'right'), { count: 12, power: 3, fight: 0 });
  assert.deepEqual(crowd, { count: 12, power: 2 });
  assert.deepEqual(R.sideOutcome({ count: 3, power: 1 }, g, 'left'), { count: 0, power: 1, fight: 3 });
  // A gate without a guard is plain applyOp.
  const plain = { left: { op: 'sub', n: 4 }, right: { op: 'add', n: 1 } };
  assert.deepEqual(R.sideOutcome(crowd, plain, 'left'), { count: 8, power: 2, fight: 0 });
});

test('parseLevel keeps a valid guard and rejects bad ones', () => {
  const lv = R.parseLevel(guarded({ side: 'left', count: 3, power: 1.2 }));
  assert.deepEqual(lv.gates[0].guard, { side: 'left', count: 3, power: 1.2 });
  assert.equal('guard' in R.parseLevel(gateLevel({ left: { op: 'add', n: 1 }, right: { op: 'add', n: 2 } })).gates[0], false);
  const bad = [
    { side: 'middle', count: 3, power: 1 },
    { side: 'left', count: 0, power: 1 },
    { side: 'left', count: 2.5, power: 1 },
    { side: 'left', count: 3, power: 0 },
    { side: 'left', count: 3, power: NaN },
    { side: 'left', count: 3 },
    null,
    'left',
  ];
  for (const gd of bad) assert.throws(() => R.parseLevel(guarded(gd)), /guard/, JSON.stringify(gd));
  assert.throws(() => R.parseLevel(gateLevel({ full: { op: 'add', n: 1 }, guard: { side: 'left', count: 1, power: 1 } })), /no guard/);
});

// ── Counters: a side whose number counts up while the crowd runs on it ──
// Gate at z 60, run-up from z 24 (3 s at 12 m/s), +2 a second on the left: a full charge adds 6.
const counted = (extra = {}) => level({
  gates: [{ z: 60, left: { op: 'add', n: 5 }, right: { op: 'add', n: 8 }, counter: { side: 'left', rate: 2, from: 24, ...extra } }],
});

test('a counter adds rate · seconds on its side in the run-up', () => {
  const full = driveTo(runAt(counted(), -0.5), 70);
  assert.equal(full.count, 10 + 5 + 6);
  const ev = full.events.filter((e) => e.type === 'gate')[0];
  assert.equal(ev.n, 11, 'the gate event reports the counted number');
  assert.equal(full.charge, 0, 'the charge is spent at the gate');
  const charges = full.events.filter((e) => e.type === 'charge');
  assert.deepEqual(charges.map((e) => e.n), [6, 7, 8, 9, 10, 11], 'one event per whole step');
});

test('the counter grows only on its side and keeps what it counted', () => {
  // Right of the line for the first half of the run-up, then left: half a charge.
  const half = runAt(counted(), 0.5);
  driveTo(half, 42, 0.5);
  assert.equal(half.charge, 0, 'nothing counted on the other side');
  driveTo(half, 70, -0.5);
  assert.ok(half.count >= 10 + 5 + 2 && half.count <= 10 + 5 + 3, `${half.count}`);
  // Left for the first half, then over to the right: the right side (+8) applies, the counted left is lost.
  const away = runAt(counted(), -0.5);
  driveTo(away, 42, -0.5);
  driveTo(away, 48, 0.5); // the crowd needs 0.2 s to reach the line, and still counts until then
  const kept = away.charge;
  assert.ok(kept > 3 && kept < 4, `${kept}`);
  assert.ok(away.x >= 0);
  driveTo(away, 59, 0.5);
  assert.equal(away.charge, kept, 'leaving the side freezes the count, it does not drain');
  driveTo(away, 70, 0.5);
  assert.equal(away.count, 18);
  // Before the run-up nothing counts.
  const early = driveTo(runAt(counted(), -0.5), 23);
  assert.equal(early.charge, 0);
});

test('chargeOf shows the counted number on the next gate only; opOf leaves other sides alone', () => {
  const run = runAt(counted(), -0.5);
  const g = run.level.gates[0];
  assert.equal(R.chargeOf(run, g, 'left'), 5);
  driveTo(run, 48);
  assert.equal(R.chargeOf(run, g, 'left'), 5 + 4);
  assert.equal(R.chargeOf(run, g, 'right'), 8);
  assert.deepEqual(R.opOf(g, 'right', 4), { op: 'add', n: 8 });
  assert.deepEqual(R.opOf(g, 'left', 4.999999999999), { op: 'add', n: 10 }, 'float noise does not lose a soldier');
  assert.deepEqual(R.opOf(g, 'left', 0), g.left);
  // sideOutcome takes the charge from the crowd it is given.
  assert.equal(R.sideOutcome({ count: 10, power: 1, charge: 6 }, g, 'left').count, 21);
  assert.equal(R.sideOutcome({ count: 10, power: 1 }, g, 'left').count, 15);
});

test('a counter and a guard on one side: the fight first, then the counted number', () => {
  const def = counted();
  def.gates[0].guard = { side: 'left', count: 4, power: 1 };
  const run = driveTo(runAt(def, -0.5), 70);
  assert.equal(run.count, 10 - 4 + 5 + 6);
});

test('the counted number is capped at MAX_COUNT', () => {
  const def = level({ length: 200, gates: [{ z: 150, left: { op: 'add', n: R.MAX_COUNT - 3 }, right: { op: 'add', n: 1 }, counter: { side: 'left', rate: 50, from: 10 } }] });
  const run = driveTo(runAt(def, -0.5), 140);
  assert.equal(R.chargeOf(run, run.level.gates[0], 'left'), R.MAX_COUNT);
  assert.equal(driveTo(run, 160).count, R.MAX_COUNT);
});

test('parseLevel keeps a valid counter and rejects bad ones', () => {
  assert.deepEqual(R.parseLevel(counted()).gates[0].counter, { side: 'left', rate: 2, from: 24 });
  for (const extra of [{ side: 'up' }, { rate: 0 }, { rate: -1 }, { rate: NaN }, { from: 0 }, { from: 60 }, { from: 61 }, { from: undefined }]) {
    assert.throws(() => R.parseLevel(counted(extra)), /counter/, JSON.stringify(extra));
  }
  const mul = counted();
  mul.gates[0].left = { op: 'mul', n: 2 };
  assert.throws(() => R.parseLevel(mul), /only an add side/);
  assert.throws(() => R.parseLevel(gateLevel({ full: { op: 'add', n: 1 }, counter: { side: 'left', rate: 1, from: 5 } })), /no counter/);
  // No other gate inside the run-up, wherever it is listed.
  const crowded = counted();
  crowded.gates.unshift({ z: 30, full: { op: 'add', n: 1 } });
  assert.throws(() => R.parseLevel(crowded), /run-up/);
  const before = counted();
  before.gates.push({ z: 24, full: { op: 'add', n: 1 } });
  assert.throws(() => R.parseLevel(before), /run-up/, 'a gate right at from is inside');
  const ok = counted();
  ok.gates.push({ z: 20, full: { op: 'add', n: 1 } });
  assert.equal(R.parseLevel(ok).gates.length, 2);
});

// ── Cannons: shots at where the crowd's centre is in its free room ──
// A zone of 24 m (2 s) from z 12: a shot every 0.5 s (30 ticks) that lands 0.5 s later, hitting within 0.4 of u.
const cannonLevel = (extra = {}) => level({ cannons: [{ z0: 12, z1: 36, side: 1, every: 0.5, delay: 0.5, w: 0.8, ...extra }] });
const shots = (run) => run.events.filter((e) => e.type === 'shot');
const blasts = (run) => run.events.filter((e) => e.type === 'blast');

test('a crowd that stands still is hit by every shell', () => {
  const run = runAt(cannonLevel(), 0, 100);
  driveTo(run, 60);
  assert.equal(shots(run).length, 4, 'one shot on entering, then every 0.5 s while in the zone');
  assert.equal(blasts(run).length, 4, 'every shell comes down, the last ones after the zone');
  assert.ok(blasts(run).every((e) => e.hit));
  // 100 · 0.035 = 3.5 a shell, whole soldiers with the fractions carried over: 3, 4, 3, 3 → 13 in all
  // (96.5·.035 = 3.38 → 3.88, …); whatever the split, it is CANNON_SHARE of what is left, four times.
  const lost = blasts(run).reduce((k, e) => k + e.lost, 0);
  assert.equal(run.count, 100 - lost);
  assert.ok(Math.abs(lost - 100 * (1 - (1 - R.CANNON_SHARE) ** 4)) < 1.5, `${lost}`);
  assert.equal(run.shells.length, 0);
  // The first shot comes on the tick the crowd enters the zone and lands delay later.
  assert.equal(shots(run)[0].land - (Math.ceil(12 * R.HZ / R.SPEED)), 30);
});

test('a crowd that moves away from the mark takes no damage', () => {
  const run = runAt(cannonLevel(), 0, 100);
  // Dodge like the autopilot: when a shell is in the air, run to the side farther from its mark.
  while (run.status === 'running' && run.z < 60) {
    const next = run.shells.slice().sort((a, b) => a.land - b.land)[0];
    const room = 1 - R.radius(run.count);
    const to = next ? (next.u > 0 ? -room : room) : run.target;
    R.step(run, TICK, to);
  }
  assert.equal(blasts(run).length, 4);
  assert.ok(blasts(run).every((e) => !e.hit && e.lost === 0));
  assert.equal(run.count, 100);
});

test('the hit is judged by the centre in the free room: a big crowd can dodge too', () => {
  // 400 soldiers: radius 0.9, the centre moves only ±0.1, yet ±0.1 is the whole room (u = ±1).
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  near(R.roomU(0.1, 400), 1);
  near(R.roomU(-0.05, 400), -0.5);
  const run = runAt(cannonLevel({ w: 0.8 }), -0.1, 400);
  run.x = -0.1;
  driveTo(run, 14, -0.1); // the first shell is aimed at u = −1
  near(shots(run)[0].u, -1);
  driveTo(run, 60, 0.1); // a 0.2 move takes 0.08 s
  assert.equal(blasts(run)[0].hit, false);
});

test('the shield cuts what a shell takes; a lone soldier is lost in the end', () => {
  const plain = driveTo(runAt(cannonLevel(), 0, 200), 60);
  const shielded = R.newRun(cannonLevel(), { shield: 10 });
  shielded.count = 200;
  driveTo(shielded, 60);
  assert.ok(200 - shielded.count < (200 - plain.count) * 0.5, `${200 - shielded.count} vs ${200 - plain.count}`);
  // Long zone, shells every tick: a single soldier survives a while on the carried fractions, then falls.
  const long = level({ length: 400, cannons: [{ z0: 10, z1: 390, side: -1, every: 1 / 60, delay: 0.1, w: 1 }] });
  const lone = driveTo(runAt(long, 0, 1), 395);
  assert.equal(lone.status, 'lost');
  assert.equal(lone.reason, 'crowd');
});

test('cannons are deterministic however the steps are cut', () => {
  const a = runAt(cannonLevel(), 0, 77);
  const b = runAt(cannonLevel(), 0, 77);
  while (a.z < 60) R.step(a, TICK, 0.3);
  let i = 0;
  while (b.z < 60) R.step(b, [0.001, 0.05, 0.2, 0.013][i++ % 4], 0.3);
  assert.equal(a.count, b.count);
  assert.deepEqual(blasts(a), blasts(b));
});

test('parseLevel fills in missing cannons, keeps valid ones and rejects bad ones', () => {
  assert.deepEqual(R.parseLevel(level()).cannons, []);
  assert.deepEqual(R.parseLevel(cannonLevel()).cannons, [{ z0: 12, z1: 36, side: 1, every: 0.5, delay: 0.5, w: 0.8 }]);
  assert.equal(R.cannonAt(R.parseLevel(cannonLevel()), 20).z0, 12);
  assert.equal(R.cannonAt(R.parseLevel(cannonLevel()), 36), null);
  const bad = [
    { z0: 36, z1: 12 }, { z0: 0 }, { z1: 100 }, { side: 0 }, { side: 'left' }, { every: 0 }, { delay: -1 },
    { w: 0 }, { w: 1.5 }, { every: NaN },
  ];
  for (const extra of bad) assert.throws(() => R.parseLevel(cannonLevel(extra)), /cannon/, JSON.stringify(extra));
  assert.throws(() => R.parseLevel(level({ cannons: {} })), /cannons/);
  // A cannon zone may not overlap a platform or another cannon.
  const over = cannonLevel();
  over.platforms = [{ z0: 30, z1: 40, w: 1, A: 0, omega: 0, phi: 0 }];
  assert.throws(() => R.parseLevel(over), /zones overlap/);
  const two = cannonLevel();
  two.cannons.push({ z0: 20, z1: 50, side: -1, every: 1, delay: 1, w: 0.5 });
  assert.throws(() => R.parseLevel(two), /zones overlap/);
  const after = cannonLevel();
  after.platforms = [{ z0: 36, z1: 40, w: 1, A: 0, omega: 0, phi: 0 }];
  assert.equal(R.parseLevel(after).platforms.length, 1, 'touching is fine');
});

// ── Forks: the crowd keeps to the lane it entered, every gate inside goes by that lane ──
// A fork on [20, 50) with two gate pairs inside: left ×2 then +1, right +10 then +1.
const forkLevel = (extra = {}) => level({
  gates: [
    { z: 30, left: { op: 'mul', n: 2 }, right: { op: 'add', n: 10 } },
    { z: 40, left: { op: 'add', n: 1 }, right: { op: 'add', n: 1 } },
  ],
  forks: [{ z0: 20, z1: 50 }],
  ...extra,
});

test('a crowd keeps to the lane its centre was in at the fork', () => {
  const run = runAt(forkLevel(), -0.3, 20);
  driveTo(run, 25, 0.8); // asked to cross to the right: before the fork it gets past 0
  assert.ok(run.x > 0, `${run.x}`);
  assert.equal(run.lane, 'right');
  const left = runAt(forkLevel(), -0.5, 20);
  driveTo(left, 21, -0.5);
  assert.equal(left.lane, 'left');
  // Inside, it cannot cross 0 however hard it steers; the gates go by the lane.
  let max = -Infinity;
  driveTo(left, 49.5, (r) => { max = Math.max(max, r.x); return 0.9; });
  assert.equal(max, 0, 'pressed against the divider, never past it');
  const gates = left.events.filter((e) => e.type === 'gate');
  assert.deepEqual(gates.map((e) => e.side), ['left', 'left'], 'x = 0 on the left lane is still the left');
  assert.equal(left.count, 20 * 2 + 1);
  const fork = left.events.find((e) => e.type === 'fork');
  assert.deepEqual(fork, { type: 'fork', z: 20, lane: 'left' });
});

test('past the fork the crowd moves freely from where it was, with no jump', () => {
  const run = runAt(forkLevel(), -0.5, 20);
  driveTo(run, 49.5, (r) => (r.z < 20 ? -0.5 : 0.9));
  assert.equal(run.lane, 'left');
  assert.equal(run.x, 0);
  let prev = run.x;
  let jump = 0;
  driveTo(run, 60, (r) => { jump = Math.max(jump, Math.abs(r.x - prev)); prev = r.x; return 0.9; });
  assert.ok(jump <= STEER * TICK + 1e-12, `${jump}`);
  assert.equal(run.x, 1 - R.radius(run.count), 'free to cross after z1, up to the edge');
  assert.equal(run.lane, null);
  assert.equal(run.fork, null);
  assert.equal(run.events.filter((e) => e.type === 'merge').length, 1);
});

test('a centre on 0 at the fork takes the right lane; the right lane holds x ≥ 0', () => {
  const run = runAt(forkLevel(), 0, 20);
  let min = Infinity;
  driveTo(run, 49.5, (r) => { if (r.z >= 20) min = Math.min(min, r.x); return r.z < 20 ? 0 : -0.9; });
  assert.equal(run.lane, 'right');
  assert.equal(min, 0);
  assert.equal(run.count, 20 + 10 + 1);
});

test('forks are deterministic however the steps are cut', () => {
  const a = runAt(forkLevel(), 0.05, 30);
  const b = runAt(forkLevel(), 0.05, 30);
  while (a.z < 60) R.step(a, TICK, -0.6);
  let i = 0;
  while (b.z < 60) R.step(b, [0.001, 0.05, 0.2, 0.013][i++ % 4], -0.6);
  assert.equal(a.count, b.count);
  assert.equal(a.x, b.x);
});

test('parseLevel fills in missing forks, keeps valid ones and rejects bad ones', () => {
  assert.deepEqual(R.parseLevel(level()).forks, []);
  const L = R.parseLevel(forkLevel());
  assert.deepEqual(L.forks, [{ z0: 20, z1: 50 }]);
  assert.equal(R.forkAt(L, 20).z0, 20);
  assert.equal(R.forkAt(L, 49.9).z0, 20);
  assert.equal(R.forkAt(L, 50), null);
  assert.equal(R.forkAt(L, 19.9), null);
  for (const f of [{ z0: 50, z1: 20 }, { z0: 0, z1: 20 }, { z0: 20, z1: 100 }, { z0: 20, z1: 20.5 }, { z0: 'a', z1: 30 }]) {
    assert.throws(() => R.parseLevel(forkLevel({ forks: [f] })), /fork 0/, JSON.stringify(f));
  }
  assert.throws(() => R.parseLevel(level({ forks: {} })), /forks/);
  // Only plain gate pairs inside.
  const inside = (gate) => forkLevel({ gates: [{ z: 30, left: { op: 'add', n: 1 }, right: { op: 'add', n: 2 }, ...gate }] });
  assert.throws(() => R.parseLevel(inside({ guard: { side: 'left', count: 3, power: 1 } })), /only plain gate pairs/);
  assert.throws(() => R.parseLevel(inside({ counter: { side: 'left', rate: 5, from: 22 } })), /only plain gate pairs/);
  assert.throws(() => R.parseLevel(forkLevel({ gates: [{ z: 30, full: { op: 'add', n: 1 } }] })), /only plain gate pairs/);
  assert.throws(() => R.parseLevel(forkLevel({ obstacles: [{ z: 25, x0: -0.2, x1: 0.2, kind: 'wall' }] })), /obstacle inside/);
  assert.throws(() => R.parseLevel(forkLevel({ recruits: [{ z: 25, x: 0.5, n: 3 }] })), /recruits inside/);
  // Just outside is fine.
  assert.equal(R.parseLevel(forkLevel({ obstacles: [{ z: 50, x0: -0.2, x1: 0.2, kind: 'wall' }] })).obstacles.length, 1);
  // No overlap with a platform, a cannon or another fork.
  assert.throws(() => R.parseLevel(forkLevel({ platforms: [{ z0: 45, z1: 55, w: 1, A: 0, omega: 0, phi: 0 }] })), /zones overlap/);
  assert.throws(() => R.parseLevel(forkLevel({ cannons: [{ z0: 10, z1: 21, side: 1, every: 0.5, delay: 0.5, w: 0.8 }] })), /zones overlap/);
  assert.throws(() => R.parseLevel(forkLevel({ forks: [{ z0: 20, z1: 50 }, { z0: 49, z1: 60 }] })), /zones overlap/);
});

test('runSide: the lane inside the fork, the centre elsewhere', () => {
  const run = runAt(forkLevel({ gates: [{ z: 60, left: { op: 'add', n: 1 }, right: { op: 'add', n: 2 } }] }), -0.5, 20);
  driveTo(run, 21, -0.5);
  const g = { z: 30, left: {}, right: {} };
  assert.equal(R.runSide(run, g), 'left');
  run.x = 0.3; // not reachable in play, but the lane still decides
  assert.equal(R.runSide(run, g), 'left');
  assert.equal(R.runSide(run, { z: 60, left: {}, right: {} }), 'right', 'a gate past the fork goes by the centre');
});

test('the autopilot picks a fork by the whole lane, not by its first gate', () => {
  // Left: −5 then ×3 (20 → 45); right: +10 then +1 (20 → 31). The first row favours the right: a trap.
  const def = forkLevel({
    gates: [
      { z: 30, left: { op: 'sub', n: 5 }, right: { op: 'add', n: 10 } },
      { z: 40, left: { op: 'mul', n: 3 }, right: { op: 'add', n: 1 } },
    ],
  });
  const L = R.parseLevel(def);
  const crowd = { count: 20, power: 1 };
  assert.equal(R.laneStrength(crowd, L, L.forks[0], 'left'), 45);
  assert.equal(R.laneStrength(crowd, L, L.forks[0], 'right'), 31);
  assert.equal(R.laneStrength({ count: 4, power: 1 }, L, L.forks[0], 'left'), 0, 'a lane that wipes the crowd out');
  for (const [mode, lane, count] of [['best', 'left', 45], ['worst', 'right', 31]]) {
    const run = runAt(def, 0.5, 20);
    while (run.status === 'running' && run.z < 60) R.step(run, TICK, R.pilotTarget(run, mode));
    assert.equal(run.count, count, mode);
    const fork = R.newRun(def, {});
    fork.count = 20;
    assert.equal(R.forkLane(fork, fork.level.forks[0], mode), lane, mode);
  }
});

test('dodgeTarget keeps the way to the next thing clear of a shell still in the air', () => {
  // 537 soldiers: radius 0.9, the centre has ±0.1. A shell aimed at u = 1 (reach 0.38 + margin) lands in 0.5 s.
  const run = runAt(level(), -0.1, 537);
  run.shells = [{ u: 1, x: 0.1, w: 0.76, fired: 0, land: 30 }];
  assert.equal(R.dodgeTarget(run), null, 'clear of it at u = −1');
  assert.equal(R.dodgeTarget(run, -0.05), null, 'going somewhere clear of it too');
  const stop = R.dodgeTarget(run, 0.06); // u = 0.6 is within reach
  assert.ok(stop !== null && 1 - R.roomU(stop, 537) > 0.38 + 0.05, `${stop}`);
  // Heading for x = 0.06 the whole time, it stops at the edge and is not hit.
  let hit = null;
  while (run.ticks < 31) {
    const d = R.dodgeTarget(run, 0.06);
    R.step(run, TICK, d === null ? 0.06 : d);
    for (const e of run.events) if (e.type === 'blast') hit = e.hit;
    run.events.length = 0;
  }
  assert.equal(hit, false);
  // Inside the reach it runs for the far side.
  run.shells = [{ u: 0.1, x: 0, w: 0.8, fired: 0, land: run.ticks + 30 }];
  run.x = 0.01;
  assert.equal(R.dodgeTarget(run, 0.05), -(1 - R.radius(537)));
});

test('a shell still in the air when the crowd reaches the finish never lands: the battle goes on as usual', () => {
  // The zone runs to 2 m short of the 40 m finish; shells take a whole second to come down.
  const def = level({ length: 40, cannons: [{ z0: 20, z1: 38, side: 1, every: 0.25, delay: 1, w: 1 }] });
  const run = driveTo(runAt(def, 0, 100), 100);
  assert.equal(run.status, 'battle');
  assert.ok(run.shells.length > 0, 'shells were in the air at the finish');
  const landed = run.events.filter((e) => e.type === 'blast').length;
  const count = run.count;
  R.step(run, 1, 0); // nothing moves once the run is at the finish
  assert.equal(run.count, count);
  assert.equal(run.events.filter((e) => e.type === 'blast').length, landed);
  assert.equal(R.finishBattle(run).won, true);
});

test('overlap is the covered share of the span', () => {
  assert.equal(R.overlap(-1, 1, -1, 1), 1);
  assert.equal(R.overlap(-1, 1, 0, 5), 0.5);
  assert.equal(R.overlap(0, 1, 2, 3), 0);
  assert.equal(R.overlap(0, 1, 1, 2), 0, 'touching is not overlapping');
  assert.equal(R.overlap(1, 1, 0, 2), 0, 'an empty span overlaps nothing');
  assert.ok(Math.abs(R.spanOverlap(0, 100, 0.4, 1) - 0.25) < 1e-12); // span [-0.8, 0.8]
});

test('saws and walls take a share of the crowd by overlap: full, partial, none', () => {
  // 100 soldiers: r = 0.8, the crowd at x = 0 spans [-0.8, 0.8].
  const hit = (o, upgrades = {}) => {
    const run = R.newRun(level({ obstacles: [{ z: 10, ...o }] }), upgrades);
    run.count = 100;
    return driveTo(run, 20, 0);
  };
  assert.equal(hit({ kind: 'wall', x0: -1, x1: 1 }).status, 'lost', 'a full-width wall takes everyone');
  assert.equal(hit({ kind: 'saw', x0: -1, x1: 1 }).count, 50, 'a full-width saw takes half');
  assert.equal(hit({ kind: 'wall', x0: 0, x1: 1 }).count, 50);
  assert.equal(hit({ kind: 'saw', x0: 0, x1: 1 }).count, 75);
  assert.equal(hit({ kind: 'saw', x0: 0.4, x1: 1 }).count, 87, 'ceil(100 · 0.25 · 0.5) = 13');
  const miss = hit({ kind: 'wall', x0: 0.85, x1: 1 });
  assert.equal(miss.count, 100);
  assert.equal(miss.events.length, 0, 'a dodge makes no hit event');
  const ev = hit({ kind: 'wall', x0: 0, x1: 1 }).events[0];
  assert.deepEqual(ev, { type: 'hit', z: 10, kind: 'wall', lost: 50 });
});

test('a crowd can dodge an obstacle by steering away', () => {
  const def = level({ obstacles: [{ z: 30, kind: 'wall', x0: 0, x1: 1 }] });
  const stay = driveTo(runAt(def, 0.3), 40);
  const dodge = driveTo(runAt(def, 0.3), 40, -1);
  assert.ok(stay.count < 10);
  assert.equal(dodge.count, 10);
});

test('the Щит upgrade scales obstacle losses down by 6% a level', () => {
  const hit = (shield) => {
    const run = R.newRun(level({ obstacles: [{ z: 10, kind: 'wall', x0: 0, x1: 1 }] }), { shield });
    run.count = 100;
    return 100 - driveTo(run, 20, 0).count;
  };
  assert.equal(hit(0), 50);
  assert.equal(hit(5), 35);
  assert.equal(hit(10), 20);
});

test('platforms: soldiers off the platform fall, depending on its phase', () => {
  // A still platform (omega = 0) at x = A·sin(phi), 0.8 wide; 50 soldiers at x = 0 span ±0.566.
  const cross = (phi, count = 50, shield = 0) => {
    const def = level({ platforms: [{ z0: 20, z1: 40, w: 0.8, A: 0.6, omega: 0, phi }] });
    const run = R.newRun(def, { shield });
    run.count = count;
    return driveTo(run, 60, 0);
  };
  const under = cross(0, 16); // r = 0.32 fits on [-0.4, 0.4]
  assert.equal(under.count, 16);
  assert.equal(under.events.length, 0);

  const partial = cross(0); // span wider than the platform: the edges fall until the crowd fits
  assert.ok(partial.status === 'running' && partial.count < 50 && partial.count >= 20, `count ${partial.count}`);
  assert.ok(R.radius(partial.count) <= 0.4 + 0.08, 'what is left is about the platform width');
  assert.ok(partial.events.every((e) => e.type === 'fall' && e.lost > 0));

  const away = cross(Math.PI / 2); // the platform sits at x = 0.6: [0.2, 1.0], the crowd is off it
  assert.equal(away.status, 'lost');
  assert.equal(away.reason, 'crowd');
  assert.ok(away.z >= 20 && away.z < 40, 'falls inside the gap');

  const shielded = cross(0, 50, 10);
  assert.ok(shielded.count >= partial.count, 'the shield slows the fall');

  // After the gap nothing more falls.
  const after = cross(0);
  const n = after.count;
  driveTo(after, 90, 0);
  assert.equal(after.count, n);
});

test('a moving platform: following it saves the crowd, standing still does not', () => {
  const p = { z0: 20, z1: 60, w: 0.6, A: 0.5, omega: 1.5, phi: 0.3 };
  const def = level({ platforms: [p] });
  const follow = driveTo(runAt(def, 0), 80, (run) => R.platformX(p, (run.ticks + 1) / HZ));
  const still = driveTo(runAt(def, 0), 80, 0);
  assert.equal(follow.count, 10);
  assert.ok(still.count < follow.count);
  assert.equal(R.platformX(p, 0), 0.5 * Math.sin(0.3));
  const lv = R.parseLevel(def);
  assert.equal(R.platformAt(lv, 20), lv.platforms[0]);
  assert.equal(R.platformAt(lv, 19.9), null);
  assert.equal(R.platformAt(lv, 60), null);
  assert.equal(R.uncovered(0, 4, { w: 2, A: 0, omega: 0, phi: 0 }, 0), 0);
});

test('losing at zero: the run stops and stays lost', () => {
  const sub = driveTo(runAt(gateLevel({ full: { op: 'sub', n: 10 } })), 20);
  assert.equal(sub.status, 'lost');
  assert.equal(sub.reason, 'crowd');
  assert.equal(sub.count, 0);
  const z = sub.z;
  R.step(sub, 1, 0.5);
  assert.equal(sub.z, z, 'a lost run does not move');

  const over = driveTo(runAt(gateLevel({ full: { op: 'sub', n: 50 } })), 20);
  assert.equal(over.count, 0, 'never negative');
  assert.equal(over.events[0].after, 0);

  const run = runAt(gateLevel({ full: { op: 'div', n: 3 } }));
  run.count = 2;
  assert.equal(driveTo(run, 20).status, 'lost', '2 / 3 rounds down to 0');

  // A gate behind a losing gate in the same step is not applied.
  const two = runAt(level({ gates: [{ z: 2, full: { op: 'sub', n: 10 } }, { z: 2.1, full: { op: 'add', n: 50 } }] }));
  R.step(two, 0.25, 0);
  assert.equal(two.status, 'lost');
  assert.equal(two.count, 0);
});

test('reaching the end of the track starts the battle', () => {
  const run = driveTo(R.newRun(level({ length: 30 }), {}), 1000);
  assert.equal(run.status, 'battle');
  assert.equal(run.z, 30);
  assert.equal(R.progress(run), 1);
  assert.equal(R.strength(run), run.count * run.power);
  R.step(run, TICK, 0);
  assert.equal(run.ticks, 30 * HZ / SPEED, 'stops moving');
});

test('determinism: the same steering gives the same run, however dt is cut', () => {
  const def = level({
    length: 200,
    gates: [{ z: 30, left: { op: 'mul', n: 3 }, right: { op: 'add', n: 20 } }, { z: 90, full: { op: 'pow' } },
      { z: 150, left: { op: 'sub', n: 4 }, right: { op: 'mul', n: 2 } }],
    obstacles: [{ z: 60, kind: 'saw', x0: -0.3, x1: 0.4 }, { z: 120, kind: 'wall', x0: 0.2, x1: 1 }],
    platforms: [{ z0: 160, z1: 190, w: 1.8, A: 0.2, omega: 2, phi: 1 }],
  });
  const play = (cut) => {
    const run = R.newRun(def, { start: 2, shield: 3 });
    let i = 0;
    while (run.status === 'running') {
      const target = Math.sin(run.ticks / 40);
      R.step(run, cut(i++), target);
    }
    return run;
  };
  const a = play(() => TICK);
  const b = play(() => TICK);
  assert.deepEqual(a, b);
  assert.equal(a.status, 'battle');
  assert.deepEqual(a.events.filter((e) => e.type !== 'fall').map((e) => e.type), ['gate', 'hit', 'gate', 'hit', 'gate']);
  // Coarser and mixed steps (the target changes only between calls) still tick the same simulation clock.
  const mixed = (i) => (i % 3 === 0 ? 2 * TICK : TICK / 2);
  const c = play(mixed);
  assert.equal(c.ticks, a.ticks);
  assert.equal(c.status, a.status);
  // With a steady finger the run is the same whatever the steps: count, power and every event.
  const steady = (cut) => {
    const run = R.newRun(def, { start: 2, shield: 3 });
    let i = 0;
    while (run.status === 'running') R.step(run, cut(i++), 0.35);
    return run;
  };
  const p = steady(() => TICK);
  for (const cut of [mixed, () => 3 * TICK, () => R.MAX_DT]) {
    const q = steady(cut);
    assert.equal(q.ticks, p.ticks);
    assert.equal(q.status, p.status);
    assert.equal(q.count, p.count);
    assert.equal(q.power, p.power);
    assert.deepEqual(q.events, p.events);
  }
  assert.ok(p.events.some((e) => e.type === 'gate') && p.events.some((e) => e.type === 'hit'), 'the steady run meets gates and hits');
});

test('step ignores dt ≤ 0, NaN and infinite dt, and caps a long dt', () => {
  const run = R.newRun(level(), {});
  R.step(run, TICK * 3, 0.5);
  const snap = JSON.parse(JSON.stringify(run));
  for (const dt of [0, -1, NaN, Infinity, -Infinity, undefined, '0.1', null]) R.step(run, dt, -1);
  assert.deepEqual(run, snap);
  // A non-finite target keeps the previous one.
  R.step(run, TICK, NaN);
  assert.equal(run.target, 0.5);
  // A long pause doesn't fast-forward the run.
  const long = R.newRun(level(), {});
  R.step(long, 5, 0);
  assert.equal(long.z, R.MAX_DT * SPEED);
  assert.equal(R.step(null, TICK, 0), null);
});

test('invalid levels throw', () => {
  const bad = [
    null,
    level({ length: 0 }),
    level({ length: NaN }),
    level({ gates: [{ z: 10, full: { op: 'mod', n: 2 } }] }),
    level({ gates: [{ z: 10, left: { op: 'add', n: 2 }, right: { op: 'xor', n: 1 } }] }),
    level({ gates: [{ z: 10, left: { op: 'add', n: 2 } }] }),
    level({ gates: [{ z: 10, full: { op: 'add', n: 0 } }] }),
    level({ gates: [{ z: 10, full: { op: 'add', n: 1.5 } }] }),
    level({ gates: [{ z: 10, full: { op: 'mul', n: 4 } }] }),
    level({ gates: [{ z: 10, full: { op: 'div', n: 1 } }] }),
    level({ gates: [{ z: 10, full: { op: 'pow', n: 2 } }] }),
    level({ gates: [{ z: 10, full: { op: 'add', n: 1 }, left: { op: 'add', n: 1 } }] }),
    level({ gates: [{ z: 150, full: { op: 'add', n: 1 } }] }),
    level({ gates: [{ z: 0, full: { op: 'add', n: 1 } }] }),
    level({ gates: {} }),
    level({ obstacles: [{ z: 10, kind: 'lava', x0: 0, x1: 1 }] }),
    level({ obstacles: [{ z: 10, kind: 'saw', x0: 0.5, x1: 0.2 }] }),
    level({ obstacles: [{ z: 10, kind: 'saw', x0: -2, x1: 0.2 }] }),
    level({ obstacles: [{ z: 10, kind: 'wall', x0: -0.2, x1: 0.2, A: 0.3, omega: 1, phi: 0 }] }),
    level({ obstacles: [{ z: 10, kind: 'saw', x0: -0.2, x1: 0.2, A: 0.9, omega: 1, phi: 0 }] }),
    level({ obstacles: [{ z: 10, kind: 'saw', x0: -0.2, x1: 0.2, A: -0.1, omega: 1, phi: 0 }] }),
    level({ obstacles: [{ z: 10, kind: 'saw', x0: -0.2, x1: 0.2, A: 0.3, phi: 0 }] }),
    level({ recruits: [{ z: 0, x: 0, n: 5 }] }),
    level({ recruits: [{ z: 10, x: 1.5, n: 5 }] }),
    level({ recruits: [{ z: 10, x: 0, n: 0 }] }),
    level({ recruits: [{ z: 10, x: 0, n: 2.5 }] }),
    level({ recruits: {} }),
    level({ platforms: [{ z0: 30, z1: 20, w: 0.5, A: 0.2, omega: 1, phi: 0 }] }),
    level({ platforms: [{ z0: 20, z1: 30, w: 0, A: 0.2, omega: 1, phi: 0 }] }),
    level({ platforms: [{ z0: 20, z1: 30, w: 0.5, A: -1, omega: 1, phi: 0 }] }),
    level({ platforms: [{ z0: 20, z1: 30, w: 0.5, A: 0.2, phi: 0 }] }),
    level({ platforms: [{ z0: 20, z1: 40, w: 0.5, A: 0.2, omega: 1, phi: 0 }, { z0: 30, z1: 50, w: 0.5, A: 0, omega: 0, phi: 0 }] }),
    level({ enemy: undefined }),
    level({ enemy: { count: -1, power: 1 } }),
    level({ enemy: { count: 5, power: 0 } }),
    level({ boss: { hp: 0 } }),
    level({ num: 0 }),
    level({ num: 2.5 }),
    level({ num: '3' }),
  ];
  for (const def of bad) assert.throws(() => R.newRun(def, {}), Error, JSON.stringify(def));
});

test('parseLevel sorts by z and keeps a boss', () => {
  const lv = R.parseLevel(level({
    gates: [{ z: 50, full: { op: 'add', n: 1 } }, { z: 20, full: { op: 'pow' } }],
    obstacles: [{ z: 70, kind: 'saw', x0: -1, x1: 0 }, { z: 30, kind: 'wall', x0: 0, x1: 1 }],
    boss: { hp: 300 },
  }));
  assert.deepEqual(lv.gates.map((g) => g.z), [20, 50]);
  assert.deepEqual(lv.obstacles.map((o) => o.z), [30, 70]);
  assert.deepEqual(lv.boss, { hp: 300 });
  assert.equal(R.parseLevel(level({ boss: null })).boss, null);
  assert.deepEqual(R.parseLevel({ length: 50, enemy: { count: 0, power: 1 } }).gates, [], 'lists are optional');
});

test('parseLevel keeps the level number, 1 by default', () => {
  assert.equal(R.parseLevel(level()).num, 1);
  assert.equal(R.parseLevel(level({ num: 17 })).num, 17);
  const run = R.newRun(level({ num: 6 }), {});
  assert.equal(run.level.num, 6);
  assert.equal(run.result, null);
});

test('obstacleLoss: the overlapped share of the crowd times the kind rate and the shield, rounded up', () => {
  const run = runAt(level(), 0, 20);
  assert.equal(R.obstacleLoss(run, { kind: 'wall', x0: -1, x1: 1 }), 20, 'a wall across the track takes everyone');
  assert.equal(R.obstacleLoss(run, { kind: 'saw', x0: -1, x1: 1 }), 10, 'a saw takes half');
  assert.equal(R.obstacleLoss(run, { kind: 'wall', x0: 0.8, x1: 1 }) + 0, 0, 'an obstacle off the crowd takes nobody');
  const half = R.obstacleLoss(run, { kind: 'wall', x0: 0, x1: 1 });
  assert.ok(half >= 9 && half <= 11, `half the span takes about half (${half})`);
  const shielded = R.newRun(level(), { shield: 5 });
  shielded.count = 20;
  assert.ok(R.obstacleLoss(shielded, { kind: 'wall', x0: -1, x1: 1 }) < 20, 'the shield upgrade softens the hit');
});

test('rng is a seeded deterministic stream in [0, 1)', () => {
  const a = R.rng(7919);
  const b = R.rng(7919);
  const xs = Array.from({ length: 200 }, () => a());
  assert.deepEqual(xs, Array.from({ length: 200 }, () => b()));
  assert.ok(xs.every((x) => x >= 0 && x < 1));
  assert.notDeepEqual(xs.slice(0, 5), Array.from({ length: 5 }, R.rng(7920)));
  assert.ok(new Set(xs).size > 190, 'no short cycles');
});

test('pilotTarget: the better (or worse) gate side, around obstacles, onto platforms', () => {
  const pair = { left: { op: 'add', n: 5 }, right: { op: 'mul', n: 3 } };
  assert.equal(R.pilotTarget(runAt(gateLevel(pair)), 'best'), 1, '×3 beats +5 for 10 soldiers');
  assert.equal(R.pilotTarget(runAt(gateLevel(pair)), 'worst'), -1);
  const pow = { left: { op: 'pow' }, right: { op: 'sub', n: 2 } };
  assert.equal(R.pilotTarget(runAt(gateLevel(pow)), 'best'), -1, 'weapon +1 doubles the strength of 10 soldiers');

  const free = runAt(level(), 0.3);
  assert.equal(R.pilotTarget(free, 'best'), 0.3, 'nothing ahead: keep the current target');

  const blockLeft = level({ obstacles: [{ z: 10, kind: 'wall', x0: -1, x1: 0 }] });
  assert.ok(R.pilotTarget(runAt(blockLeft), 'best') > 0, 'dodges a wall on the left to the right');
  const blockRight = level({ obstacles: [{ z: 10, kind: 'wall', x0: 0, x1: 1 }] });
  assert.ok(R.pilotTarget(runAt(blockRight), 'best') < 0, 'and a wall on the right to the left');

  const plat = { z0: 20, z1: 40, w: 0.8, A: 0.6, omega: 1, phi: 0.5 };
  const on = runAt(level({ platforms: [plat] }));
  const before = R.pilotTarget(on, 'best');
  const meet = plat.A * Math.sin(plat.omega * (on.ticks / HZ + (plat.z0 - on.z) / SPEED) + plat.phi);
  assert.ok(Math.abs(before - meet) < 1e-12, 'heads to where the platform will be when the crowd gets there');
  on.z = 30;
  const want = plat.A * Math.sin(plat.omega * (on.ticks / HZ + TICK) + plat.phi);
  assert.ok(Math.abs(R.pilotTarget(on, 'best') - want) < 1e-12, 'rides the platform where it will be next tick');
});

test('recruits join when the crowd comes close enough and are left behind otherwise', () => {
  const def = level({ recruits: [{ z: 20, x: 0.7, n: 8 }] });
  const near = driveTo(runAt(def, 0.7), 21);
  assert.equal(near.count, 18);
  assert.deepEqual(near.events.filter((e) => e.type === 'recruit'), [{ type: 'recruit', z: 20, x: 0.7, n: 8, taken: true }]);
  const reach = R.radius(10) + R.RECRUIT_REACH;
  assert.equal(driveTo(runAt(def, 0.7 - reach + 0.01), 21).count, 18, 'the edge of the crowd is enough');
  const far = driveTo(runAt(def, 0.7 - reach - 0.01), 21);
  assert.equal(far.count, 10, 'just out of reach: nobody joins');
  assert.equal(far.events.find((e) => e.type === 'recruit').taken, false);
  assert.equal(driveTo(runAt(def, -0.7), 60).count, 10, 'they are passed once');
  const big = runAt(def, 0.7, R.MAX_COUNT - 3);
  assert.equal(driveTo(big, 21).count, R.MAX_COUNT, 'capped like a gate');
});

test('at one z a gate comes first, then an obstacle, then the recruits', () => {
  const def = level({
    gates: [{ z: 20, full: { op: 'mul', n: 2 } }],
    obstacles: [{ z: 20, kind: 'saw', x0: -1, x1: 1 }],
    recruits: [{ z: 20, x: 0, n: 5 }],
  });
  const run = driveTo(runAt(def, 0), 21);
  assert.deepEqual(run.events.map((e) => e.type), ['gate', 'hit', 'recruit']);
  assert.equal(run.count, 20 - 10 + 5);
});

test('a moving saw slides across the track; where it is when the crowd crosses decides the loss', () => {
  const saw = { z: 30, kind: 'saw', x0: -0.25, x1: 0.25, A: 0.6, omega: 2, phi: 0 };
  const t = R.crossTime(30);
  assert.equal(t, 150 / HZ, 'the crowd crosses 30 m on tick 150');
  const [x0, x1] = R.obstacleSpan(saw, t);
  const shift = 0.6 * Math.sin(2 * t);
  assert.ok(Math.abs(x0 + 0.25 - shift) < 1e-12 && Math.abs(x1 - 0.25 - shift) < 1e-12);
  assert.deepEqual(R.obstacleSpan({ x0: -1, x1: 0 }, 5), [-1, 0], 'a fixed obstacle stays put');
  const def = level({ obstacles: [saw] });
  const centre = (x0 + x1) / 2;
  const under = driveTo(runAt(def, centre), 31);
  assert.ok(under.count < 10, 'right under the saw: soldiers are lost');
  const away = driveTo(runAt(def, centre > 0 ? -0.6 : 0.6), 31);
  assert.equal(away.count, 10, 'where the saw is not: nobody is lost');
  assert.equal(R.parseLevel(def).obstacles[0].A, 0.6, 'parseLevel keeps the motion');
});

test('pilotTarget: dodges a moving saw where it will be, and picks up recruits (or leaves them for the worst)', () => {
  const saw = { z: 30, kind: 'saw', x0: -0.25, x1: 0.25, A: 0.6, omega: 2, phi: 0 };
  const run = runAt(level({ obstacles: [saw] }));
  const [x0, x1] = R.obstacleSpan(saw, R.crossTime(30));
  const goal = R.pilotTarget(run, 'best');
  assert.equal(R.spanOverlap(goal, run.count, x0, x1), 0, 'the crowd will clear the saw');
  const rec = runAt(level({ recruits: [{ z: 20, x: -0.6, n: 5 }] }));
  assert.equal(R.pilotTarget(rec, 'best'), -0.6);
  assert.equal(R.pilotTarget(rec, 'worst'), 1);
});

test('generated levels bring recruits from level 4 and moving saws from level 8, never before', () => {
  const has = (n, f) => f(R.levelDef(n));
  const recruits = (d) => d.recruits.length > 0;
  const moving = (d) => d.obstacles.some((o) => o.A > 0);
  for (let n = 1; n <= 3; n++) assert.ok(!has(n, recruits) && !has(n, moving), `level ${n}`);
  for (let n = 4; n <= 7; n++) assert.ok(!has(n, moving), `level ${n}`);
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  assert.ok(range(4, 10).filter((n) => has(n, recruits)).length >= 3);
  assert.ok(range(8, 30).filter((n) => has(n, moving)).length >= 15);
  for (const n of range(8, 45)) {
    for (const o of R.levelDef(n).obstacles.filter((x) => x.A)) {
      assert.ok(o.x0 - o.A >= -1 - 1e-9 && o.x1 + o.A <= 1 + 1e-9, `level ${n}: a saw stays on the track`);
    }
  }
});

test('enemyPower grows 8% a level from 1 and is capped at 9.9; levels use it', () => {
  assert.equal(R.enemyPower(1), 1);
  assert.equal(R.enemyPower(6), 1.4);
  assert.equal(R.enemyPower(500), 9.9);
  for (let n = 2; n < 120; n++) assert.ok(R.enemyPower(n) >= R.enemyPower(n - 1));
  assert.equal(R.levelDef(3).enemy.power, R.enemyPower(3));
});
