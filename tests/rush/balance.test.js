'use strict';
// Level balance of «Числовой забег»: the bots (tests/rush/bot.js) play every campaign level through the core API
// with the upgrades a player is expected to have by then.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../web/rush/core.js');
const { play } = require('./bot.js');

const CAMPAIGN = Array.from({ length: 30 }, (_, i) => i + 1);
const smart = new Map();
const smartRun = (n) => {
  if (!smart.has(n)) smart.set(n, play(n, R.expectedUpgrades(n), 'smart'));
  return smart.get(n);
};

test('levelDef is deterministic, returns fresh copies and rejects bad numbers', () => {
  const a = R.levelDef(7);
  const b = R.levelDef(7);
  assert.deepEqual(a, b);
  assert.notEqual(a, b);
  a.gates.length = 0;
  assert.ok(R.levelDef(7).gates.length > 0, 'changing a copy changes nothing');
  assert.notDeepEqual(R.levelDef(8), R.levelDef(9));
  for (const bad of [0, -1, 1.5, NaN, '3', null, undefined, R.MAX_LEVEL + 1]) {
    assert.throws(() => R.levelDef(bad), /bad level/, String(bad));
  }
  assert.throws(() => R.newRun(0, {}), /bad level/);
});

// Golden levels: the track content added from level 11 on (guards, counters, cannons, forks) must not touch the
// levels before it. The snapshot is updated only by a deliberate decision to change those levels, never to make a
// red run green.
test('levels 1–10 are unchanged by new track content', () => {
  const golden = require('./fixtures/levels-1-10.json');
  for (let n = 1; n <= 10; n++) assert.deepEqual(R.levelDef(n), golden[n], `level ${n}`);
});

test('levelDef builds every level 1–100 (the generator always finds a fair layout)', () => {
  for (let n = 1; n <= 100; n++) {
    const lv = R.parseLevel(R.levelDef(n));
    assert.equal(lv.num, n);
  }
});

test('newRun takes a level number', () => {
  const run = R.newRun(12, {});
  assert.equal(run.level.num, 12);
  assert.deepEqual(run.level, R.parseLevel(R.levelDef(12)));
});

test('every campaign level is valid: 300–700 m, growing, numbered, a boss exactly on every 5th', () => {
  let prev = 0;
  for (const n of CAMPAIGN) {
    const def = R.levelDef(n);
    const lv = R.parseLevel(def);
    assert.equal(lv.num, n);
    assert.ok(lv.length >= 300 && lv.length <= 700, `level ${n}: ${lv.length} m`);
    assert.ok(lv.length >= prev, `level ${n} is not shorter than the one before`);
    prev = lv.length;
    assert.ok(lv.gates.length >= 3, `level ${n}: ${lv.gates.length} gates`);
    assert.equal(lv.boss !== null, n % 5 === 0, `level ${n}: boss`);
    assert.equal(R.isBossLevel(n), n % 5 === 0);
    assert.ok(lv.enemy.count >= 1);
    // Things on the track are far enough apart to steer from one to the next (zones: where they start and end).
    const zs = [
      ...lv.gates.map((g) => g.z), ...lv.obstacles.map((o) => o.z), ...lv.recruits.map((rc) => rc.z),
      ...[...lv.platforms, ...lv.cannons, ...lv.forks].flatMap((p) => [p.z0, p.z1]),
    ].sort((x, y) => x - y);
    for (let i = 1; i < zs.length; i++) assert.ok(zs[i] - zs[i - 1] >= 8, `level ${n}: crowded at z=${zs[i]}`);
  }
});

test('levels 1–3 teach: number gates, then obstacles, then the weapon gate and a platform', () => {
  const [l1, l2, l3] = [1, 2, 3].map((n) => R.parseLevel(R.levelDef(n)));
  assert.equal(l1.obstacles.length + l1.platforms.length, 0);
  assert.ok(l1.gates.every((g) => (g.full ? [g.full] : [g.left, g.right]).every((o) => o.op !== 'pow')));
  assert.ok(l2.obstacles.length >= 2);
  assert.deepEqual(new Set(l2.obstacles.map((o) => o.kind)), new Set(['saw', 'wall']));
  assert.equal(l2.platforms.length, 0);
  assert.ok(l3.gates.some((g) => g.left.op === 'pow' || g.right.op === 'pow'));
  assert.equal(l3.platforms.length, 1);
});

test('the smart bot with the expected upgrades wins levels 1–30 with a margin of 15–40%', () => {
  for (const n of CAMPAIGN) {
    const { result, margin } = smartRun(n);
    assert.ok(result.won, `level ${n}: lost (${result.reason})`);
    assert.ok(margin >= 0.15 && margin <= 0.4, `level ${n}: margin ${(margin * 100).toFixed(1)}%`);
  }
});

test('the dumb bot (always the worse side) loses on at least 80% of levels 1–30', () => {
  const lost = CAMPAIGN.filter((n) => !play(n, R.expectedUpgrades(n), 'dumb').result.won);
  assert.ok(lost.length >= 24, `the dumb bot lost only ${lost.length} of 30`);
});

test('boss levels are winnable: the rest after the army covers the boss', () => {
  for (const n of CAMPAIGN.filter((i) => i % 5 === 0)) {
    const { result } = smartRun(n);
    assert.ok(result.boss > 0, `level ${n}: a boss`);
    assert.ok(result.won, `level ${n}: lost to the boss (rest ${result.rest} vs HP ${result.boss})`);
    // the boss is a real fight: it takes a good share of what the army left, and the survivors are what remains
    assert.ok(result.boss >= result.rest * 0.4, `level ${n}: the boss (${result.boss}) is a pushover after ${result.rest}`);
    const { power } = smartRun(n).run;
    assert.equal(result.survivors, Math.max(0, Math.ceil((result.rest - result.boss) / power - 1e-9)), `level ${n}: survivors`);
  }
});

// A player profile the generator knows nothing about (bot.js 'casual': reaction lag, jitter, coarse dodging, no
// platform lead). If the levels were tuned only to the generator's own autopilot, this would show it.
test('an imperfect casual player with the expected upgrades still wins nearly every level 1–30', () => {
  for (const seed of [1, 2, 3]) {
    const runs = CAMPAIGN.map((n) => ({ n, ...play(n, R.expectedUpgrades(n), 'casual', seed) }));
    const won = runs.filter((r) => r.result.won);
    assert.ok(won.length >= 27, `seed ${seed}: the casual bot won only ${won.length} of 30`);
    for (const r of won) assert.ok(r.margin <= 0.4, `level ${r.n}: margin ${(r.margin * 100).toFixed(1)}% — too easy`);
  }
});

test('the levels are not trivial: without upgrades even the smart bot loses most of levels 11–30', () => {
  const late = CAMPAIGN.filter((n) => n > 10);
  const lost = late.filter((n) => !play(n, {}, 'smart').result.won);
  assert.ok(lost.length >= 15, `won ${late.length - lost.length} of ${late.length} with no upgrades at all`);
});

test('the smart bot meets every kind of gate, obstacle and recruits along the campaign', () => {
  const seen = new Set();
  for (const n of CAMPAIGN) {
    for (const e of smartRun(n).events) seen.add(e.type === 'gate' ? `${e.op}` : e.type === 'hit' ? e.kind : e.type);
  }
  for (const k of ['add', 'sub', 'mul', 'pow', 'saw', 'wall', 'fall', 'recruit', 'guard', 'charge', 'shot', 'blast', 'fork', 'merge']) assert.ok(seen.has(k), `no ${k} met`);
  // Recruits in a counter's run-up are the price of holding the counter's side: those are a choice, the rest the
  // smart bot always picks up.
  const inRunUp = (n, z) => R.levelDef(n).gates.some((g) => g.counter && z >= g.counter.from && z < g.z);
  const taken = CAMPAIGN.flatMap((n) => smartRun(n).events.filter((e) => e.type === 'recruit' && !inRunUp(n, e.z)));
  assert.ok(taken.length >= 20 && taken.every((e) => e.taken), 'the smart bot picks up every band of recruits');
});

test('guards: none before FIRST_SQUAD, several later, and the smart bot both fights and goes around them', () => {
  const guardsOn = (n) => R.levelDef(n).gates.filter((g) => g.guard);
  for (let n = 1; n < R.FIRST_SQUAD; n++) assert.equal(guardsOn(n).length, 0, `level ${n}`);
  assert.ok(guardsOn(R.FIRST_SQUAD).length > 0, 'the first guard level has a guard (its tip is shown there)');
  const later = CAMPAIGN.filter((n) => n >= R.FIRST_SQUAD);
  const guards = later.reduce((k, n) => k + guardsOn(n).length, 0);
  assert.ok(guards >= 12, `${guards} guards on levels ${R.FIRST_SQUAD}–30`);
  // Every guard stands on the side with the better op and sits on a real choice: the bot fights some, skips others.
  let fought = 0;
  for (const n of later) {
    fought += smartRun(n).events.filter((e) => e.type === 'guard').length;
    for (const g of guardsOn(n)) {
      assert.ok(g.guard.count >= 1 && g.guard.power === R.enemyPower(n), `level ${n} guard`);
    }
  }
  assert.ok(fought >= guards * 0.3 && fought <= guards * 0.7, `the smart bot fought ${fought} of ${guards} guards`);
  for (const n of later) {
    for (const e of smartRun(n).events.filter((x) => x.type === 'guard')) assert.ok(e.won, `level ${n}: the smart bot wins its fights`);
  }
});

test('the worst choice at a guard really is worse: going in against a guard the smart bot skips costs strength', () => {
  // On each guarded gate the smart bot crossed, the side it did not take is at least TIE weaker for its crowd.
  for (const n of CAMPAIGN.filter((k) => k >= R.FIRST_SQUAD)) {
    const L = R.parseLevel(R.levelDef(n));
    const run = R.newRun(L, R.expectedUpgrades(n));
    while (run.status === 'running') {
      const gi = run.gateIdx;
      const crowd = { count: run.count, power: run.power };
      R.step(run, R.TICK, R.pilotTarget(run, 'best'));
      for (let i = gi; i < run.gateIdx; i++) {
        const g = L.gates[i];
        if (!g.guard) continue;
        const s = (side) => { const r = R.sideOutcome(crowd, g, side); return r.count * r.power; };
        const hi = Math.max(s('left'), s('right'));
        const lo = Math.min(s('left'), s('right'));
        assert.ok(hi >= R.TIE * lo - 1e-9, `level ${n} gate ${i}: ${hi} vs ${lo}`);
      }
      run.events.length = 0;
    }
  }
});

test('counters: none before FIRST_COUNTER, several later, and holding the side is a real choice', () => {
  const countersOn = (n) => R.levelDef(n).gates.filter((g) => g.counter);
  for (let n = 1; n < R.FIRST_COUNTER; n++) assert.equal(countersOn(n).length, 0, `level ${n}`);
  const later = CAMPAIGN.filter((n) => n >= R.FIRST_COUNTER);
  let total = 0;
  let held = 0;
  for (const n of later) {
    const L = R.levelDef(n);
    for (const g of countersOn(n)) {
      total++;
      // The run-up is long enough to cross over and to count: at least 2 s, and no other gate stands in it.
      assert.ok((g.z - g.counter.from) / R.SPEED >= 2, `level ${n}: a run-up of ${g.z - g.counter.from} m`);
      assert.ok(L.gates.every((x) => x.z === g.z || x.z < g.counter.from || x.z > g.z), `level ${n}: a gate in the run-up`);
      const e = smartRun(n).events.find((x) => x.type === 'gate' && x.z === g.z);
      if (e.side === g.counter.side) held++;
    }
  }
  assert.ok(total >= 10, `${total} counters on levels ${R.FIRST_COUNTER}–30`);
  assert.ok(held >= total * 0.3 && held <= total * 0.85, `the smart bot held the counter's side at ${held} of ${total}`);
});

test('a counter is worth holding: the smart bot ends stronger than a bot that never stays on the counter', () => {
  // The smart bot, but at counter gates it always takes the other side.
  const never = (n) => {
    const run = R.newRun(n, R.expectedUpgrades(n));
    while (run.status === 'running') {
      const g = run.level.gates.find((x) => x.z > run.z && !x.full);
      const plain = g && g.counter && run.level.obstacles.every((o) => o.z <= run.z || o.z > g.z)
        && run.level.platforms.every((p) => p.z0 <= run.z || p.z0 > g.z);
      R.step(run, R.TICK, plain ? (g.counter.side === 'left' ? 1 : -1) : R.pilotTarget(run, 'best'));
      run.events.length = 0;
    }
    return run.status === 'battle' ? R.strength(run) : 0;
  };
  let better = 0;
  let levels = 0;
  for (const n of CAMPAIGN.filter((k) => R.levelDef(k).gates.some((g) => g.counter))) {
    const held = R.levelDef(n).gates.some((g) => g.counter && smartRun(n).events.find((e) => e.type === 'gate' && e.z === g.z).side === g.counter.side);
    if (!held) continue;
    levels++;
    if (smartRun(n).result.strength > never(n)) better++;
  }
  assert.ok(levels >= 5 && better === levels, `holding paid off on ${better} of ${levels} levels`);
});

test('the generator\'s chances stay sane on every level: the roll\'s thresholds sum under 1, zones get at most 15%', () => {
  for (let n = 1; n <= R.MAX_LEVEL; n += n < 100 ? 1 : 97) {
    const p = R.layoutShares(n);
    assert.ok(p.plat + p.obst + p.recruit < 1, `level ${n}: ${p.plat + p.obst + p.recruit}`);
    assert.ok(p.zone <= 0.15 && p.guard <= 0.3 && p.counter <= 0.2, `level ${n}`);
    if (n < R.FIRST_CANNON) assert.equal(p.zone, 0);
    if (n < R.FIRST_SQUAD) assert.equal(p.guard, 0);
    if (n < R.FIRST_COUNTER) assert.equal(p.counter, 0);
  }
});

test('cannons: none before FIRST_CANNON, several later; standing still costs, the smart bot gets away', () => {
  for (let n = 1; n < R.FIRST_CANNON; n++) assert.equal(R.parseLevel(R.levelDef(n)).cannons.length, 0, `level ${n}`);
  const later = CAMPAIGN.filter((n) => n >= R.FIRST_CANNON);
  const zones = later.reduce((k, n) => k + R.parseLevel(R.levelDef(n)).cannons.length, 0);
  assert.ok(zones >= 8, `${zones} cannon zones on levels ${R.FIRST_CANNON}–30`);
  let standLost = 0;
  let smartLost = 0;
  let costly = 0;
  for (const n of later) {
    const L = R.parseLevel(R.levelDef(n));
    smartLost += smartRun(n).events.filter((e) => e.type === 'blast').reduce((k, e) => k + e.lost, 0);
    for (const c of L.cannons) {
      // The smart bot up to the zone, then a crowd that stands still through it.
      const run = R.newRun(L, R.expectedUpgrades(n));
      while (run.status === 'running' && run.z < c.z0 - 1) R.step(run, R.TICK, R.pilotTarget(run, 'best'));
      const before = run.count;
      let lost = 0;
      while (run.status === 'running' && run.z < c.z1 + 12) {
        R.step(run, R.TICK, run.x);
        for (const e of run.events) if (e.type === 'blast') lost += e.lost;
        run.events.length = 0;
      }
      standLost += lost;
      if (lost >= before * 0.08) costly++;
    }
  }
  assert.ok(costly >= zones * 0.8, `standing still cost at least 8% on ${costly} of ${zones} zones`);
  assert.ok(smartLost * 20 < standLost, `the smart bot lost ${smartLost}, standing still ${standLost}`);
});

// Every fork on levels a..b with the crowd the smart autopilot brings to it: lane strengths and the lane a greedy
// player takes, judging by the first row of gates only (null when that row can't tell).
function forksOn(a, b) {
  const out = [];
  for (let n = a; n <= b; n++) {
    const L = R.parseLevel(R.levelDef(n));
    for (const f of L.forks) {
      const run = R.newRun(L, R.expectedUpgrades(n));
      while (run.status === 'running' && run.z < f.z0 - 1) R.step(run, R.TICK, R.pilotTarget(run, 'best'));
      const lane = { left: R.laneStrength(run, L, f, 'left'), right: R.laneStrength(run, L, f, 'right') };
      const g0 = L.gates.find((g) => g.z >= f.z0);
      const s0 = (side) => { const o = R.sideOutcome(run, g0, side); return o.count * o.power; };
      const greedy = s0('left') === s0('right') ? null : s0('left') > s0('right') ? 'left' : 'right';
      const best = lane.left >= lane.right ? 'left' : 'right';
      out.push({ n, f, lane, best, greedy, rows: L.gates.filter((g) => g.z >= f.z0 && g.z < f.z1).length });
    }
  }
  return out;
}

test('forks: none before FIRST_FORK, several in 21–30; the lanes are a close call, the smart bot takes the better one', () => {
  for (let n = 1; n < R.FIRST_FORK; n++) assert.equal(R.parseLevel(R.levelDef(n)).forks.length, 0, `level ${n}`);
  const campaign = forksOn(R.FIRST_FORK, 30);
  assert.ok(campaign.length >= 3, `${campaign.length} forks on levels ${R.FIRST_FORK}–30`);
  for (const k of forksOn(R.FIRST_FORK, 40)) {
    const what = `level ${k.n} fork at ${k.f.z0}`;
    assert.ok(k.rows >= 2 && k.rows <= 3, `${what}: ${k.rows} rows`);
    const hi = Math.max(k.lane.left, k.lane.right);
    const lo = Math.min(k.lane.left, k.lane.right);
    assert.ok(hi >= R.TIE * lo, `${what}: lanes ${k.lane.left} / ${k.lane.right} are a near tie`);
    if (k.n <= 30) assert.ok(hi <= (R.FORK_MAX + 0.05) * lo, `${what}: lanes ${k.lane.left} / ${k.lane.right} are no contest`);
    const took = smartRun(k.n).events.find((e) => e.type === 'fork' && e.z === k.f.z0);
    assert.equal(took && took.lane, k.best, `${what}: the smart bot's lane`);
  }
});

test('a fork can be a trap: the lane with the better first gate is the worse lane, one trap a level at most', () => {
  const all = forksOn(R.FIRST_FORK, 60);
  const traps = all.filter((k) => k.greedy && k.greedy !== k.best);
  assert.ok(traps.length >= 2, `${traps.length} traps among ${all.length} forks`);
  assert.ok(traps.length <= all.length * 0.6, `${traps.length} traps among ${all.length} forks`);
  assert.ok(traps.some((k) => k.n <= 30), 'a trap in the campaign');
  for (const k of traps) {
    const greedy = k.lane[k.greedy];
    assert.ok(k.lane[k.best] >= R.TIE * greedy, `level ${k.n}: greed costs ${k.lane[k.best]} → ${greedy}`);
  }
  const perLevel = new Map();
  for (const k of traps) perLevel.set(k.n, (perLevel.get(k.n) || 0) + 1);
  for (const [n, k] of perLevel) assert.ok(k <= 1, `level ${n}: ${k} traps`);
  // Away from the traps the first row points the right way.
  for (const k of all.filter((x) => !traps.includes(x) && x.n <= 30)) assert.equal(k.greedy, k.best, `level ${k.n} fork at ${k.f.z0}`);
});

test('difficulty grows: more on the track and a stronger enemy weapon', () => {
  // Gates, obstacles and platforms; a guard, a counter, a cannon zone and a fork each count as one more thing.
  const things = (n) => {
    const L = R.parseLevel(R.levelDef(n));
    const extra = L.gates.filter((g) => g.guard || g.counter).length + L.cannons.length + L.forks.length;
    return L.gates.length + L.obstacles.length + L.platforms.length + extra;
  };
  const avg = (ns) => ns.reduce((s, n) => s + things(n), 0) / ns.length;
  assert.ok(avg([21, 22, 23, 24, 25, 26, 27, 28, 29, 30]) > avg([4, 5, 6, 7, 8, 9, 10, 11, 12, 13]));
  for (let n = 2; n <= 40; n++) assert.ok(R.levelDef(n).enemy.power >= R.levelDef(n - 1).enemy.power, `level ${n}`);
});

test('expected upgrades start at zero, never go down and stay within the cap', () => {
  assert.deepEqual(R.expectedUpgrades(1), { start: 0, weapon: 0, shield: 0, income: 0 });
  let prev = R.expectedUpgrades(1);
  for (let n = 2; n <= 40; n++) {
    const u = R.expectedUpgrades(n);
    for (const id of R.UPGRADES) {
      assert.ok(u[id] >= prev[id] && u[id] <= R.MAX_UPGRADE, `level ${n}: ${id}`);
    }
    prev = u;
  }
  assert.throws(() => R.expectedUpgrades(0), /bad level/);
});

test('endless mode: levels past 30 keep coming and stay winnable with smaller margins', () => {
  for (let n = 31; n <= 45; n++) {
    const def = R.levelDef(n);
    assert.equal(def.length, 700);
    const { result, margin } = play(n, R.expectedUpgrades(n), 'smart');
    assert.ok(result.won, `level ${n}: lost (${result.reason})`);
    assert.ok(margin > 0.05 && margin <= 0.4, `level ${n}: margin ${(margin * 100).toFixed(1)}%`);
  }
  assert.ok(R.levelDef(500).enemy.count >= 1);
});

test('the generator autopilot agrees with the bot', () => {
  for (const n of [4, 13, 27, R.FIRST_SQUAD, 16, 21, 22, 30]) {
    const u = R.expectedUpgrades(n);
    const auto = R.autoplay(R.levelDef(n), u, 'best').run;
    assert.equal(R.strength(auto), smartRun(n).result.strength, `level ${n}`);
  }
});

test('stars: the smart bot earns three on every level; the casual one mostly does, but not always', () => {
  for (const n of CAMPAIGN) assert.equal(R.starsFor(smartRun(n).run), 3, `level ${n}`);
  const casual = CAMPAIGN.flatMap((n) => [1, 2, 3].map((seed) => R.starsFor(play(n, R.expectedUpgrades(n), 'casual', seed).run)));
  const three = casual.filter((s) => s === 3).length;
  assert.ok(three >= casual.length * 0.5 && three < casual.length, `casual: ${three} of ${casual.length} with three stars`);
});

test('a moving saw is a real hazard: standing still in the middle loses soldiers on most of them', () => {
  let hits = 0;
  let total = 0;
  for (let n = 8; n <= 30; n++) {
    const L = R.parseLevel(R.levelDef(n));
    for (const o of L.obstacles.filter((x) => x.A > 0)) {
      total++;
      const [x0, x1] = R.obstacleSpan(o, R.crossTime(o.z));
      if (R.spanOverlap(0, 20, x0, x1) > 0) hits++;
    }
  }
  assert.ok(total >= 20 && hits >= total * 0.4, `${hits} of ${total} moving saws pass through the middle`);
});

test('zones end well before the finish: the crowd is out of a fork and a cannon zone 25 m before the line', () => {
  for (let n = 1; n <= 100; n++) {
    const L = R.parseLevel(R.levelDef(n));
    for (const z of [...L.cannons, ...L.forks]) assert.ok(z.z1 <= L.length - 25, `level ${n}: a zone ends at ${z.z1} of ${L.length}`);
  }
});
