'use strict';
// Rules of «Лекарь», DOM-free. You walk; whatever you stand next to happens by itself: herbs are picked, the pot is filled,
// the sick get their brew, beds are made, coins gathered, plots built. The sick wait as long as it takes; nobody dies.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HealerCore = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const W = 1000, H = 1200, GATE = { x: 500, y: 905 };
  // Three illnesses, three herbs, three pots.
  const KINDS = [
    { name: 'Мята', need: null, pay: 10 },
    { name: 'Зверобой', need: 'red', pay: 18 },
    { name: 'Лаванда', need: 'violet', pay: 28 },
  ];
  const PATCHES = [{ t: 0, x: 665, y: 455 }, { t: 0, x: 815, y: 455 }, { t: 1, x: 665, y: 560 }, { t: 1, x: 815, y: 560 }, { t: 2, x: 665, y: 745 }, { t: 2, x: 815, y: 745 }];
  const POTS = [{ t: 0, x: 630, y: 235 }, { t: 1, x: 745, y: 235 }, { t: 2, x: 860, y: 235 }];
  const BEDS = [
    { x: 150, y: 455, need: null }, { x: 270, y: 455, need: 'bed2' }, { x: 390, y: 455, need: 'bed3' },
    { x: 150, y: 195, need: 'ward2' }, { x: 270, y: 195, need: 'bed5' }, { x: 390, y: 195, need: 'bed6' },
    { x: 150, y: 745, need: 'ward3' }, { x: 270, y: 745, need: 'bed8' }, { x: 390, y: 745, need: 'bed9' },
  ];
  // Everything that can be built, in the order it is offered. times: how often it can be bought.
  const PLOTS = {
    bed2: { name: 'Кровать', x: 270, y: 470, cost: 12 },
    bed3: { name: 'Кровать', x: 390, y: 470, cost: 30, after: ['bed2'] },
    bag: { name: 'Сумка побольше', x: 600, y: 660, cost: 50, times: 3, grow: 2.6, after: ['bed2'] },
    herbalist: { name: 'Травница Марта', x: 740, y: 640, cost: 45, after: ['bed3'], who: 'Марта выздоровела и осталась: она будет носить травы к котлам.' },
    ward2: { name: 'Расчистить северную палату', x: 270, y: 300, cost: 90, after: ['herbalist'] },
    boots: { name: 'Крепкие сапоги', x: 340, y: 600, cost: 70, times: 3, grow: 2.6, after: ['herbalist'] },
    red: { name: 'Грядка и котёл: зверобой', x: 745, y: 330, cost: 110, after: ['ward2'] },
    bed5: { name: 'Кровать', x: 270, y: 210, cost: 90, after: ['ward2'] },
    maid: { name: 'Сиделка Анна', x: 480, y: 330, cost: 140, after: ['red'], who: 'Анна выздоровела и осталась: она будет перестилать кровати.' },
    bed6: { name: 'Кровать', x: 390, y: 210, cost: 130, after: ['bed5'] },
    nurse: { name: 'Брат Лука', x: 520, y: 560, cost: 240, after: ['maid', 'bed6'], who: 'Лука выздоровел и остался: он будет разносить отвары.' },
    ward3: { name: 'Расчистить южную палату', x: 270, y: 850, cost: 300, after: ['nurse'] },
    violet: { name: 'Грядка и котёл: лаванда', x: 740, y: 850, cost: 340, after: ['ward3'] },
    bed8: { name: 'Кровать', x: 270, y: 760, cost: 180, after: ['ward3'] },
    keeper: { name: 'Привратник Фома', x: 560, y: 810, cost: 360, after: ['violet'], who: 'Фома выздоровел и остался: он будет собирать монеты.' },
    bed9: { name: 'Кровать', x: 390, y: 760, cost: 260, after: ['bed8'] },
    bell: { name: 'Поднять колокол', x: 500, y: 130, cost: 1000, after: ['keeper', 'bed9'] },
  };
  const STREETS = [3, 10, 22, 40, 65, 95]; // healed people that bring a street back to life
  const HELPERS = { herbalist: { x: 740, y: 400 }, maid: { x: 440, y: 560 }, nurse: { x: 520, y: 300 }, keeper: { x: 470, y: 640 } };
  const HEAL = 2.6, BREW = 2.2, GROW = 3.4, PLANTS = 4, REACH = 64, TIDY = 0.9;

  const has = (s, id) => !!s.built[id];
  const kindOpen = (s, t) => !KINDS[t].need || has(s, KINDS[t].need);
  const bedOpen = (s, i) => !BEDS[i].need || has(s, BEDS[i].need);
  const bagMax = (s) => 3 + (s.built.bag || 0);
  const speed = (s) => 175 * (1 + 0.13 * (s.built.boots || 0));
  const cost = (s, id) => Math.round(PLOTS[id].cost * (PLOTS[id].grow || 1) ** (s.built[id] || 0));
  const offered = (s) => Object.keys(PLOTS).filter((id) => (s.built[id] || 0) < (PLOTS[id].times || 1) && (PLOTS[id].after || []).every((q) => has(s, q)));
  const streets = (s) => (has(s, 'bell') ? STREETS.length : STREETS.filter((n) => s.healed >= n).length);
  const near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r;

  function newState() {
    return { v: 1, x: 520, y: 640, coins: 0, healed: 0, seed: 12345, built: {}, paid: {}, bag: [], act: 0, came: 0, spawn: 0.5,
      patches: PATCHES.map(() => ({ n: PLANTS, grow: 0 })), pots: POTS.map(() => ({ herbs: 0, brew: 0, ready: 0 })),
      beds: BEDS.map(() => ({ dirty: 0, coins: 0, who: null })), sick: [], helpers: {} };
  }
  function random(s) { s.seed = (s.seed * 48271) % 2147483647; return s.seed / 2147483647; }

  // ---- what is needed ----
  const wants = (s, i) => { const p = s.sick.find((q) => q.bed === i); return p && p.at === 'bed' ? p.t : -1; };
  const demand = (s, t) => s.sick.filter((p) => p.at === 'bed' && p.t === t).length;
  const count = (bag, k, t) => bag.filter((q) => q.k === k && q.t === t).length;
  const stock = (s, t) => s.pots[t].herbs + (s.pots[t].brew > 0 ? 1 : 0) + s.pots[t].ready;
  const spot = (i) => ({ x: BEDS[i].x, y: BEDS[i].y + 46 });
  const potSpot = (t) => ({ x: POTS[t].x, y: POTS[t].y + 46 });

  // One small action for whoever stands here. can: which kinds of work they do.
  function work(s, who, bag, max, can, out) {
    if (can.give) for (let i = 0; i < BEDS.length; i++) { const t = wants(s, i), j = t < 0 ? -1 : bag.findIndex((q) => q.k === 'potion' && q.t === t); if (j >= 0 && near(who, spot(i), REACH)) { bag.splice(j, 1); const p = s.sick.find((q) => q.bed === i); p.at = 'heal'; p.left = HEAL; out.push({ e: 'give', x: p.x, y: p.y, t }); return true; } }
    if (can.herbs || can.give) for (const pot of POTS) {
      if (!kindOpen(s, pot.t) || !near(who, potSpot(pot.t), REACH)) continue;
      const t = pot.t, h = bag.findIndex((q) => q.k === 'herb' && q.t === t); if (h >= 0) { bag.splice(h, 1); s.pots[t].herbs++; out.push({ e: 'drop', x: pot.x, y: pot.y, t }); return true; }
      if (!can.give) continue;
      // Only as many brews as there are people asking; a spare one goes back on the shelf, so the bag never clogs.
      const held = count(bag, 'potion', t), d = demand(s, t);
      if (held > d) { bag.splice(bag.findIndex((q) => q.k === 'potion' && q.t === t), 1); s.pots[t].ready++; return true; }
      if (held < d && s.pots[t].ready > 0 && bag.length < max) { s.pots[t].ready--; bag.push({ k: 'potion', t }); out.push({ e: 'take', x: pot.x, y: pot.y, t }); return true; }
    }
    if (can.herbs && bag.length < max) for (let i = 0; i < PATCHES.length; i++) { const { t } = PATCHES[i]; if (kindOpen(s, t) && s.patches[i].n > 0 && near(who, PATCHES[i], REACH) && count(bag, 'herb', t) + stock(s, t) < 5) { s.patches[i].n--; bag.push({ k: 'herb', t }); out.push({ e: 'pick', x: PATCHES[i].x, y: PATCHES[i].y, t }); return true; } }
    return false;
  }
  function tidy(s, who, dt, out) { for (let i = 0; i < BEDS.length; i++) if (s.beds[i].dirty > 0 && near(who, spot(i), REACH)) { s.beds[i].dirty -= dt; if (s.beds[i].dirty <= 0) { s.beds[i].dirty = 0; out.push({ e: 'tidy', x: BEDS[i].x, y: BEDS[i].y }); } return; } }
  function gather(s, who, r, out) { for (let i = 0; i < BEDS.length; i++) if (s.beds[i].coins && near(who, spot(i), r)) { s.coins += s.beds[i].coins; out.push({ e: 'coins', x: BEDS[i].x, y: BEDS[i].y + 40, n: s.beds[i].coins }); s.beds[i].coins = 0; } }

  // ---- where to go next: the hint for the player, the plan for the helpers ----
  function closest(who, list) { let b = null; for (const q of list) { const d = Math.hypot(q.x - who.x, q.y - who.y); if (!b || d < b.d) b = { ...q, d }; } return b; }
  function next(s, who, bag, max, can) {
    const beds = BEDS.map((b, i) => ({ ...spot(i), i })).filter((b) => bedOpen(s, b.i));
    if (can.build) { const p = offered(s).filter((id) => s.coins >= cost(s, id) - (s.paid[id] || 0)).sort((a, b) => cost(s, a) - cost(s, b)).map((id) => ({ x: PLOTS[id].x, y: PLOTS[id].y, id })); if (p.length) return { ...p[0], why: 'build' }; }
    if (can.coins) { const c = closest(who, beds.filter((b) => s.beds[b.i].coins)); if (c) return { ...c, why: 'coins' }; }
    if (can.give) { const c = closest(who, beds.filter((b) => wants(s, b.i) >= 0 && count(bag, 'potion', wants(s, b.i)))); if (c) return { ...c, why: 'give' }; }
    if (can.tidy) { const c = closest(who, beds.filter((b) => s.beds[b.i].dirty)); if (c) return { ...c, why: 'tidy' }; }
    if (can.give) {
      const c = closest(who, POTS.filter((p) => kindOpen(s, p.t) && s.pots[p.t].ready && bag.length < max && count(bag, 'potion', p.t) < demand(s, p.t)).map((p) => potSpot(p.t))); if (c) return { ...c, why: 'take' };
      const over = closest(who, POTS.filter((p) => count(bag, 'potion', p.t) > demand(s, p.t)).map((p) => potSpot(p.t))); if (over && bag.length >= max) return { ...over, why: 'take' };
    }
    if (can.herbs) {
      const drop = closest(who, POTS.filter((p) => count(bag, 'herb', p.t)).map((p) => potSpot(p.t)));
      const pick = bag.length < max ? closest(who, PATCHES.map((p, i) => ({ ...p, i })).filter((p) => kindOpen(s, p.t) && s.patches[p.i].n && stock(s, p.t) + count(bag, 'herb', p.t) < Math.max(2, demand(s, p.t) + 1))) : null;
      if (drop && (!pick || pick.d > 170)) return { ...drop, why: 'drop' };
      if (pick) return { ...pick, why: 'pick' };
    }
    return null;
  }
  const ALL = { give: true, herbs: true, tidy: true, coins: true, build: true };
  const hint = (s) => next(s, s, s.bag, bagMax(s), ALL);
  const CAN = { herbalist: { herbs: true }, maid: { tidy: true }, nurse: { give: true }, keeper: { coins: true } };

  function toward(who, to, step) { const d = Math.hypot(to.x - who.x, to.y - who.y); who.walk = d > 3; if (d <= step) { who.x = to.x; who.y = to.y; return true; } if (Math.abs(to.x - who.x) > 2) who.dir = Math.sign(to.x - who.x); who.x += (to.x - who.x) / d * step; who.y += (to.y - who.y) / d * step; return false; }

  const SOLID = (s) => [...BEDS.filter((_, i) => bedOpen(s, i)).map((b) => ({ x: b.x, y: b.y, r: 25 })), ...POTS.filter((p) => kindOpen(s, p.t)).map((p) => ({ x: p.x, y: p.y, r: 25 })), { x: 500, y: 735, r: 30 }];

  // ---- one step of the world; dir: where the player is pushed, length up to 1. Returns what happened, for sound and picture. ----
  function step(s, dir, dt) {
    const out = [];
    const l = Math.hypot(dir.x, dir.y); s.walk = l > 0.05;
    if (s.walk) { const k = speed(s) * dt / Math.max(1, l); s.x += dir.x * k; s.y += dir.y * k; if (Math.abs(dir.x) > 0.1) s.dir = Math.sign(dir.x); }
    for (const c of SOLID(s)) { const d = Math.hypot(s.x - c.x, s.y - c.y), r = c.r + 11; if (d < r) { const nx = d ? (s.x - c.x) / d : 0, ny = d ? (s.y - c.y) / d : 1; s.x = c.x + nx * r; s.y = c.y + ny * r; } }
    s.x = Math.max(85, Math.min(W - 85, s.x)); s.y = Math.max(100, Math.min(890, s.y));

    s.act -= dt; if (s.act <= 0 && work(s, s, s.bag, bagMax(s), ALL, out)) s.act = 0.17;
    tidy(s, s, dt, out); gather(s, s, 72, out);
    for (const id of offered(s)) if (near(s, PLOTS[id], 40) && s.coins > 0) {
      const full = cost(s, id), n = Math.min(s.coins, full - (s.paid[id] || 0), Math.max(1, Math.ceil(full * dt / 0.9))); s.coins -= n; s.paid[id] = (s.paid[id] || 0) + n; out.push({ e: 'pay', id });
      if (s.paid[id] >= full) { delete s.paid[id]; s.built[id] = (s.built[id] || 0) + 1; out.push({ e: 'built', id, x: PLOTS[id].x, y: PLOTS[id].y }); }
      break;
    }

    PATCHES.forEach((p, i) => { const q = s.patches[i]; if (kindOpen(s, p.t) && q.n < PLANTS && (q.grow += dt) >= GROW) { q.grow = 0; q.n++; } });
    for (const p of s.pots) { if (p.brew > 0 && (p.brew -= dt) <= 0) { p.brew = 0; p.ready++; out.push({ e: 'brewed' }); } if (p.brew <= 0 && p.herbs > 0) { p.herbs--; p.brew = BREW; } }

    // the sick
    const line = s.sick.filter((p) => p.at === 'line'); s.spawn -= dt;
    if (s.spawn <= 0 && line.length < 4) { s.spawn = 2; const open = [0, 1, 2].filter((t) => kindOpen(s, t)); s.sick.push({ id: s.came, look: s.came++, t: open[Math.floor(random(s) * open.length)], at: 'line', x: GATE.x + (random(s) - 0.5) * 200, y: H + 20, bed: -1, dir: 1 }); }
    s.sick.filter((p) => p.at === 'line').forEach((p, i) => {
      const bed = BEDS.findIndex((_, q) => bedOpen(s, q) && !s.beds[q].dirty && !s.sick.some((z) => z.bed === q));
      if (bed >= 0 && p.y < 1080) { p.bed = bed; p.at = 'go'; return; } toward(p, { x: GATE.x, y: GATE.y + 25 + i * 42 }, 150 * dt);
    });
    for (let i = s.sick.length - 1; i >= 0; i--) {
      const p = s.sick[i];
      if (p.at === 'go') { const to = p.y > 890 ? { x: GATE.x, y: 885 } : spot(p.bed); if (toward(p, to, 165 * dt) && p.y < 886) { p.at = 'bed'; p.x = BEDS[p.bed].x; p.y = BEDS[p.bed].y; p.walk = false; out.push({ e: 'ask', t: p.t }); } } else if (p.at === 'heal' && (p.left -= dt) <= 0) {
        s.healed++; const b = s.beds[p.bed]; b.coins += KINDS[p.t].pay + (has(s, 'bell') ? 10 : 0); b.dirty = TIDY; out.push({ e: 'healed', x: p.x, y: p.y }); const lit = STREETS.indexOf(s.healed); if (lit >= 0 && !has(s, 'bell')) out.push({ e: 'street', i: lit }); Object.assign(p, spot(p.bed), { bed: -1, at: 'home' });
      } else if (p.at === 'home') { const to = p.y < 880 ? { x: GATE.x, y: 885 } : { x: GATE.x + (p.id % 2 ? 380 : -380), y: 1010 }; if (toward(p, to, 170 * dt) && p.y > 900) s.sick.splice(i, 1); }
    }

    // helpers
    for (const id of Object.keys(HELPERS)) if (has(s, id)) {
      const q = s.helpers[id] || (s.helpers[id] = { ...HELPERS[id], bag: [], act: 0, dir: 1 }), to = next(s, q, q.bag, 3, CAN[id]) || HELPERS[id];
      const there = toward(q, to, 190 * dt); q.act -= dt;
      if (there && q.act <= 0 && (CAN[id].herbs || CAN[id].give)) { if (work(s, q, q.bag, 3, CAN[id], [])) q.act = 0.4; }
      if (CAN[id].tidy) tidy(s, q, dt, []); if (CAN[id].coins) gather(s, q, 40, out);
    }
    return out;
  }

  // People are not saved: after a reload they come to the gate anew. Numbers are checked, the unknown is dropped.
  const pack = (s) => ({ v: 1, x: s.x, y: s.y, coins: s.coins, healed: s.healed, built: s.built, paid: s.paid, piles: s.beds.map((b) => b.coins), seed: s.seed });
  function normalize(raw) {
    const s = newState(); if (!raw || typeof raw !== 'object') return s; const num = (v, d, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d), int = (v, b) => Math.floor(num(v, 0, 0, b));
    s.x = num(raw.x, s.x, 85, W - 85); s.y = num(raw.y, s.y, 100, 890); s.healed = int(raw.healed, 1e9); s.seed = Math.max(1, int(raw.seed, 2147483646)) || 1; s.coins = int(raw.coins, 1e9);
    const b = raw.built && typeof raw.built === 'object' ? raw.built : {}, p = raw.paid && typeof raw.paid === 'object' ? raw.paid : {};
    for (const id of Object.keys(PLOTS)) { const n = int(b[id], PLOTS[id].times || 1); if (n && (PLOTS[id].after || []).every((q) => has(s, q))) s.built[id] = n; }
    for (const id of offered(s)) { const n = int(p[id], cost(s, id) - 1); if (n) s.paid[id] = n; }
    if (Array.isArray(raw.piles)) s.beds.forEach((q, i) => { q.coins = bedOpen(s, i) ? int(raw.piles[i], 1e6) : 0; });
    return s;
  }
  return { W, H, GATE, KINDS, PATCHES, POTS, BEDS, PLOTS, STREETS, HELPERS, PLANTS, HEAL, BREW, TIDY, has, kindOpen, bedOpen, bagMax, cost, offered, streets, wants, demand, hint, step, newState, pack, normalize };
});
