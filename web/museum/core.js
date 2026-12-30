'use strict';
// Rules of «Музей чудес», DOM-free. The chain: dig → workshop → a crate to open → a part of a find → an exhibit in a hall →
// visitors pay. Nothing is ever lost: a full store only makes the diggers wait.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MuseumCore = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const HALLS = [{ id: 'dino', name: 'Древние чудовища', cost: 0 }, { id: 'egypt', name: 'Тайны Египта', cost: 30000 }];
  // parts: how many pieces make the exhibit; value: coins from one visitor per second at level 1.
  const FINDS = {
    ammonite: { hall: 0, name: 'Аммонит', parts: 1, value: 1, fact: 'Родственник кальмара в спиральном домике.' },
    egg: { hall: 0, name: 'Яйцо динозавра', parts: 1, value: 1.5, fact: 'Из него так никто и не вылупился.' },
    trilobite: { hall: 0, name: 'Трилобит', parts: 1, value: 2, fact: 'Жил в море задолго до динозавров.' },
    amber: { hall: 0, name: 'Янтарь с мухой', parts: 2, value: 5, fact: 'Смола застыла вместе с гостьей.' },
    claw: { hall: 0, name: 'Коготь раптора', parts: 2, value: 7, fact: 'На бегу раптор держал его поднятым, чтобы не затупить.' },
    triceratops: { hall: 0, name: 'Череп трицератопса', parts: 3, value: 16, fact: 'Три рога и клюв, как у попугая.' },
    pteranodon: { hall: 0, name: 'Птеранодон', parts: 3, value: 20, fact: 'Летал, но динозавром не был.' },
    rex: { hall: 0, name: 'Тираннозавр', parts: 5, value: 60, fact: 'Зубы длиной с банан.' },
    ankh: { hall: 1, name: 'Анкх', parts: 1, value: 40, fact: 'Древний знак жизни.' },
    scarab: { hall: 1, name: 'Скарабей', parts: 1, value: 55, fact: 'Амулет: жук, который катит солнце.' },
    papyrus: { hall: 1, name: 'Папирус', parts: 2, value: 120, fact: 'На нём писали задолго до бумаги.' },
    canopic: { hall: 1, name: 'Канопа', parts: 2, value: 150, fact: 'В таких сосудах хранили то, что у мумии внутри.' },
    cat: { hall: 1, name: 'Кошка Бастет', parts: 3, value: 260, fact: 'Кошек в Египте почитали, и они это запомнили.' },
    mask: { hall: 1, name: 'Золотая маска', parts: 4, value: 600, fact: 'Лицо фараона на тысячи лет.' },
    sarcophagus: { hall: 1, name: 'Саркофаг', parts: 5, value: 1100, fact: 'Внутри ещё один. И ещё один.' },
  };
  const IDS = Object.keys(FINDS);
  const UPGRADES = {
    dig: { name: 'Раскопки', cost: 15, grow: 1.42 },
    shop: { name: 'Мастерская', cost: 20, grow: 1.42 },
    ads: { name: 'Афиши', cost: 40, grow: 1.55 },
    store: { name: 'Склад', cost: 80, grow: 2.1 },
  };
  const RAW_MAX = 5, AWAY_MAX = 8 * 3600;
  const digTime = (s) => 13 * 0.96 ** s.up.dig;
  const shopTime = (s) => 10 * 0.96 ** s.up.shop;
  const visitors = (s) => 1 + s.up.ads * 0.4;
  const storeMax = (s) => 4 + s.up.store * 2;

  function newState(now) {
    return { v: 1, at: now, coins: 0, total: 0, raw: 1, ready: 1, digLeft: 13, shopLeft: 10, up: { dig: 0, shop: 0, ads: 0, store: 0 }, halls: 1, finds: {}, opened: 0, dry: 0, goal: 0, seed: (Math.floor(now) % 2147483646) + 1 };
  }

  // ---- exhibits ----
  // finds[id] = { n: parts found in all, lvl }. Parts over the full set turn into stars.
  const STARS = [2, 5, 9, 14, 20];
  const parts = (s, id) => Math.min(FINDS[id].parts, s.finds[id] ? s.finds[id].n : 0);
  const whole = (s, id) => parts(s, id) === FINDS[id].parts;
  const spare = (s, id) => (s.finds[id] ? Math.max(0, s.finds[id].n - FINDS[id].parts) : 0);
  const stars = (s, id) => STARS.filter((n) => spare(s, id) >= n).length;
  const nextStar = (s, id) => STARS.find((n) => spare(s, id) < n) || null;
  const milestone = (lvl) => [10, 25, 50, 100, 200].filter((n) => lvl >= n).length;
  const hallIds = (h) => IDS.filter((id) => FINDS[id].hall === h);
  const hallFull = (s, h) => hallIds(h).every((id) => whole(s, id));
  const value = (s, id) => (whole(s, id) ? FINDS[id].value * s.finds[id].lvl * 2 ** milestone(s.finds[id].lvl) * (1 + stars(s, id) * 0.5) * (hallFull(s, FINDS[id].hall) ? 2 : 1) : 0);
  const income = (s) => visitors(s) * IDS.reduce((a, id) => a + value(s, id), 0);

  const upCost = (s, k) => Math.round(UPGRADES[k].cost * UPGRADES[k].grow ** s.up[k]);
  const lvlCost = (s, id) => Math.round(FINDS[id].value * 11 * 1.19 ** (s.finds[id].lvl - 1));
  const pay = (s, cost) => (s.coins >= cost ? ((s.coins -= cost), true) : false);
  function upgrade(s, k) { if (!pay(s, upCost(s, k))) return false; s.up[k]++; return true; }
  function improve(s, id) { if (!whole(s, id) || !pay(s, lvlCost(s, id))) return false; s.finds[id].lvl++; return true; }
  function openHall(s) { const h = HALLS[s.halls]; if (!h || !pay(s, h.cost)) return false; s.halls++; return true; }

  // ---- time ----
  // Runs in events, not in steps, so eight hours away cost no more than a second of play.
  function advance(s, dt) {
    const got = income(s) * dt; s.coins += got; s.total += got;
    let made = 0;
    for (let left = dt; left > 1e-9;) {
      const digging = s.raw < RAW_MAX, working = s.raw > 0 && s.ready < storeMax(s);
      if (!digging && !working) break;
      const step = Math.min(left, digging ? s.digLeft : Infinity, working ? s.shopLeft : Infinity);
      left -= step;
      if (digging) s.digLeft -= step;
      if (working) s.shopLeft -= step;
      if (working && s.shopLeft <= 1e-9) { s.raw--; s.ready++; made++; s.shopLeft = shopTime(s); }
      if (digging && s.digLeft <= 1e-9) { s.raw++; s.digLeft = digTime(s); }
    }
    return { coins: got, crates: made };
  }
  // A tap helps the diggers; it is never needed.
  function help(s) { if (s.raw >= RAW_MAX) return false; advanceDig(s, 0.7); return true; }
  function advanceDig(s, by) { s.digLeft -= by; if (s.digLeft <= 0) { s.raw++; s.digLeft = digTime(s); } }
  // What slows the crates down right now.
  const jam = (s) => (s.ready >= storeMax(s) ? 'store' : s.raw >= RAW_MAX ? 'shop' : s.raw === 0 ? 'dig' : null);

  function away(s, now) {
    const dt = Math.min(AWAY_MAX, Math.max(0, (now - s.at) / 1000)); s.at = now;
    return { dt, ...advance(s, dt) };
  }

  // ---- crates ----
  function random(s) { s.seed = (s.seed * 48271) % 2147483647; return s.seed / 2147483647; }
  function open(s) {
    if (s.ready < 1) return null;
    s.ready--; s.opened++;
    const pool = IDS.filter((id) => FINDS[id].hall < s.halls), missing = pool.filter((id) => !whole(s, id));
    // The first crates are simple whole things; after two spares in a row the next crate brings something missing.
    let from = s.dry >= 2 && missing.length ? missing : pool;
    if (s.opened <= 2) from = ['ammonite', 'egg'].slice(s.opened - 1, s.opened);
    const weight = (id) => (whole(s, id) ? 1 : 2.2) * (FINDS[id].hall === s.halls - 1 ? 1.6 : 1) / (whole(s, id) ? 1 : FINDS[id].parts ** 0.6);
    let r = random(s) * from.reduce((a, id) => a + weight(id), 0), id = from[from.length - 1];
    for (const q of from) { r -= weight(q); if (r <= 0) { id = q; break; } }
    const f = s.finds[id] || (s.finds[id] = { n: 0, lvl: 1 }), had = parts(s, id), st = stars(s, id); f.n++;
    const now = parts(s, id); s.dry = now > had ? 0 : s.dry + 1;
    return { id, part: now > had ? now - 1 : null, first: f.n === 1, done: now > had && whole(s, id), star: stars(s, id) > st, hall: now > had && hallFull(s, FINDS[id].hall) };
  }

  // ---- goals: one at a time, each pays ----
  const GOALS = [
    { text: 'Открой 2 ящика', now: (s) => s.opened, need: 2, pay: 15 },
    { text: 'Улучши любой экспонат до 5 уровня', now: (s) => Math.max(0, ...IDS.map((id) => (whole(s, id) ? s.finds[id].lvl : 0))), need: 5, pay: 30 },
    { text: 'Улучши раскопки и мастерскую до 3', now: (s) => Math.min(3, s.up.dig) + Math.min(3, s.up.shop), need: 6, pay: 80 },
    { text: 'Собери 5 экспонатов', now: (s) => IDS.filter((id) => whole(s, id)).length, need: 5, pay: 200 },
    { text: 'Собери тираннозавра', now: (s) => parts(s, 'rex'), need: 5, pay: 3000 },
    { text: 'Открой зал Египта', now: (s) => s.halls - 1, need: 1, pay: 9000 },
    { text: 'Собери весь зал чудовищ', now: (s) => hallIds(0).filter((id) => whole(s, id)).length, need: 8, pay: 5000 },
    { text: 'Собери золотую маску', now: (s) => parts(s, 'mask'), need: 4, pay: 20000 },
    { text: 'Собери весь Египет', now: (s) => hallIds(1).filter((id) => whole(s, id)).length, need: 7, pay: 100000 },
  ];
  function claim(s) {
    const g = GOALS[s.goal]; if (!g || g.now(s) < g.need) return 0;
    const sum = Math.round(Math.max(g.pay, income(s) * 30)); s.goal++; s.coins += sum; s.total += sum; return sum;
  }

  // Storage is not trusted: every number is checked, anything unknown is dropped.
  function normalize(raw, now) {
    const s = newState(now); if (!raw || typeof raw !== 'object') return s;
    const num = (v, d, max = 1e300) => (Number.isFinite(v) && v >= 0 ? Math.min(v, max) : d), int = (v, d, max) => Math.floor(num(v, d, max));
    s.at = Math.min(num(raw.at, now), now); s.coins = num(raw.coins, 0); s.total = num(raw.total, s.coins);
    s.halls = Math.max(1, int(raw.halls, 1, HALLS.length)); s.opened = int(raw.opened, 0, 1e9); s.dry = int(raw.dry, 0, 9); s.goal = int(raw.goal, 0, GOALS.length);
    s.seed = Math.max(1, int(raw.seed, s.seed, 2147483646));
    for (const k of Object.keys(s.up)) s.up[k] = int(raw.up && raw.up[k], 0, 500);
    for (const id of IDS) { const f = raw.finds && raw.finds[id]; if (f && int(f.n, 0, 1e6) > 0) s.finds[id] = { n: int(f.n, 0, 1e6), lvl: Math.max(1, int(f.lvl, 1, 2000)) }; }
    s.raw = int(raw.raw, 1, RAW_MAX); s.ready = int(raw.ready, 0, storeMax(s));
    s.digLeft = Math.max(0.01, num(raw.digLeft, 13, digTime(s))); s.shopLeft = Math.max(0.01, num(raw.shopLeft, 10, shopTime(s)));
    return s;
  }

  function short(n) {
    if (n < 10) return String(Math.floor(n * 10) / 10);
    const u = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi']; let i = 0; while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
    return i && n < 100 ? (Math.floor(n * 10) / 10) + u[i] : Math.floor(n).toLocaleString('en') + u[i];
  }

  return { HALLS, FINDS, IDS, UPGRADES, GOALS, RAW_MAX, AWAY_MAX, digTime, shopTime, visitors, storeMax, newState, parts, whole, spare, stars, nextStar, hallIds, hallFull, value, income, upCost, lvlCost, upgrade, improve, openHall, advance, help, jam, away, open, claim, normalize, short };
});
