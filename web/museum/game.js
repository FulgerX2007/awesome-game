'use strict';
// The picture, the hands and the saves of «Музей чудес».
(function () {
  const C = MuseumCore, A = MuseumArt, { R, O, S, P } = A, t = I18n.t, $ = (id) => document.getElementById(id), KEY = 'museum.v1';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let s; try { s = C.normalize(JSON.parse(localStorage.getItem(KEY)), Date.now()); } catch { s = C.newState(Date.now()); }
  const store = () => { s.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };

  // ---- sound: a few soft notes ----
  let ac = null, sound = true; try { sound = localStorage.getItem('museum.audio') !== '0'; } catch { /* default */ }
  function note(f, at = 0, len = 0.16, v = 0.07, type = 'triangle') {
    if (!sound) return; ac = ac || new (self.AudioContext || self.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), T = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, T + len); o.connect(g).connect(ac.destination); o.start(T); o.stop(T + len + 0.02);
  }
  const chord = (list) => list.forEach((f, i) => note(f, i * 0.09, 0.4, 0.07));

  // ---- the building, in units: 480 wide, from the roof down to the dig ----
  const W = 480, TOP = 52, HALL = 142, STREET = TOP + HALL * 2 + 104, H = STREET + 96, floor = (h) => TOP + HALL * (2 - h);
  const AT = { ammonite: [36, 0], egg: [78, 0], trilobite: [120, 0], amber: [163, 0], claw: [206, 0], pteranodon: [116, -130], rex: [306, 0], triceratops: [426, 0], ankh: [36, 0], scarab: [80, 0], canopic: [124, 0], cat: [168, 0], papyrus: [384, -94], mask: [252, 0], sarcophagus: [384, 0] };
  const stand = (id) => (A.ART[id].hang || A.ART[id].flat ? 0 : ['rex', 'triceratops', 'sarcophagus'].includes(id) ? 7 : 24);
  const cv = $('view'), g = cv.getContext('2d'), base = document.createElement('canvas'), b = base.getContext('2d');
  let vw = 0, vh = 0, dpr = 1, z = 1, ox = 0, oy = 0, dirty = true;
  function resize() { const r = cv.parentNode.getBoundingClientRect(); vw = r.width; vh = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = base.width = Math.round(vw * dpr); cv.height = base.height = Math.round(vh * dpr); z = Math.min(vw / (W + 12), vh / (H + 4)); ox = (vw - W * z) / 2; oy = vh - H * z; dirty = true; }
  const world = (q) => q.setTransform(z * dpr, 0, 0, z * dpr, ox * dpr, oy * dpr);

  function text(q, str, x, y, size, color, align = 'center') { q.fillStyle = color; q.textAlign = align; q.font = `800 ${size}px "Trebuchet MS", system-ui, sans-serif`; q.fillText(str, x, y); }
  function paintHall(h) {
    const y = floor(h), top = y - HALL, on = s.halls > h, wall = h ? ['#e9c98a', '#dcb36a'] : ['#7fb0a6', '#6a9c93'];
    R(b, wall[0], 8, top, W - 16, HALL); for (let x = 8; x < W - 8; x += 40) R(b, wall[1], x, top, 20, HALL); R(b, '#fff3d8', 8, top + 8, W - 16, 3);
    R(b, h ? '#8a5a34' : '#4f7a72', 8, y - 26, W - 16, 20); R(b, '#caa06a', 8, y - 8, W - 16, 8); R(b, '#6d4a34', 0, y, W, 6);
    for (const x of h ? [208, 300, 440] : [212, 392]) { b.fillStyle = '#fff2c61f'; b.beginPath(); b.moveTo(x - 8, top); b.lineTo(x + 8, top); b.lineTo(x + 58, y - 8); b.lineTo(x - 58, y - 8); b.fill(); O(b, '#fff2c6', x, top + 3, 8, 3); }
    const lx = h ? 104 : 396; R(b, '#33262acc', lx - 68, top + 13, 136, 18, 9); text(b, t(C.HALLS[h].name), lx, top + 26, 12, '#ffe6a8');
    for (const id of C.hallIds(h)) {
      const [x, dy] = AT[id], a = A.ART[id], n = C.parts(s, id), up = stand(id);
      if (up) { const w = Math.max(28, a.w * 0.9); R(b, '#5b4038', x - w / 2, y - 5 - up, w, up); R(b, '#8a6750', x - w / 2 - 2, y - 7 - up, w + 4, 4, 1); } else if (a.hang) S(b, '#fff8', 1, `M${x} ${y + dy - 10}V${y + dy + 20}`); else R(b, '#8a5a34', x - 27, y + dy - 23, 54, 46, 2);
      b.save(); b.translate(x, y + dy - (up ? up + 7 : 0)); A.exhibit(b, id, n); b.restore();
      if (up > 10 && n) { R(b, C.whole(s, id) ? '#f2b632' : '#e9dcc3', x - 8, y - 19, 16, 8, 1.5); if (C.whole(s, id)) text(b, String(s.finds[id].lvl), x, y - 12.6, 7.5, '#33262a'); }
      const st = C.stars(s, id); for (let i = 0; i < st; i++) star(b, x + (i - (st - 1) / 2) * 7, y + dy - (a.hang ? -52 : a.flat ? 27 : up + a.h + 12), 3.6);
    }
    if (!on) { b.fillStyle = 'rgba(44,30,40,.66)'; b.fillRect(8, top, W - 16, HALL); R(b, '#f2b632', W / 2 - 84, top + 50, 168, 44, 12); text(b, fillT('Открыть за {n}', C.short(C.HALLS[h].cost)), W / 2, top + 78, 17, '#33262a'); }
  }
  const fillT = (k, n) => I18n.t(k, { n });
  function star(q, x, y, r) { q.fillStyle = '#ffd23f'; q.strokeStyle = '#a8701a'; q.lineWidth = 0.8; q.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.45 : r; q.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } q.closePath(); q.fill(); q.stroke(); }
  function paint() {
    dirty = false; b.setTransform(dpr, 0, 0, dpr, 0, 0); const sky = b.createLinearGradient(0, 0, 0, vh); sky.addColorStop(0, '#8ecbe3'); sky.addColorStop(1, '#fbe9c4'); b.fillStyle = sky; b.fillRect(0, 0, vw, vh); world(b);
    const l = -ox / z, r = (vw - ox) / z;
    for (let i = Math.floor(l / 46); i * 46 < r; i++) { const h = 60 + ((i * 7919) % 90 + 90) % 90; R(b, '#a9cfd6', i * 46, STREET - h - 40, 40, h + 40); for (let k = 0; k < h / 18; k++) { R(b, '#d3e8e6', i * 46 + 7, STREET - h - 30 + k * 18, 8, 9); R(b, '#d3e8e6', i * 46 + 24, STREET - h - 30 + k * 18, 8, 9); } }
    for (let x = Math.floor(l / 90) * 90 + 30; x < r; x += 90) if (x < -24 || x > W + 24) { R(b, '#7a5236', x - 3, STREET - 40, 6, 40); O(b, '#5f9e58', x, STREET - 56, 24, 27); O(b, '#7fbb68', x - 6, STREET - 63, 14); }
    // earth and the dig
    R(b, '#8d6444', l, STREET, r - l, H - STREET + 50); R(b, '#6fa653', l, STREET, r - l, 7); R(b, '#a67a52', l, STREET + 34, r - l, 24); R(b, '#75503a', l, STREET + 74, r - l, 60);
    for (let i = 0; i < 46; i++) { const x = l + ((i * 97.3) % (r - l)), y = STREET + 14 + (i * 37) % 80; O(b, i % 3 ? '#6d4a34' : '#c49a6c', x, y, 2 + i % 3); }
    P(b, '#4d3529', `M60 ${STREET + 18}H440Q456 ${STREET + 20} 454 ${STREET + 50}V${H - 6}H40V${STREET + 44}Q42 ${STREET + 20} 60 ${STREET + 18}Z`); P(b, '#c79c69', `M40 ${H - 12}Q240 ${H - 20} 454 ${H - 10}V${H}H40Z`);
    for (const x of [120, 250, 400]) { R(b, '#8a5a34', x, STREET + 20, 6, 68); R(b, '#8a5a34', x - 12, STREET + 18, 30, 6, 1); }
    b.save(); b.translate(330, H - 16); b.rotate(-0.25); b.globalAlpha = 0.85; b.scale(0.5, 0.5); A.exhibit(b, 'triceratops', 3); b.restore();
    // ground floor
    const y = STREET; R(b, '#f3dcae', 8, y - 104, W - 16, 104); R(b, '#e7c98f', 8, y - 30, W - 16, 30); R(b, '#6d4a34', 0, y - 2, W, 6); R(b, '#6d4a34', 206, y - 104, 5, 104);
    R(b, '#5b3a30', 12, y - 76, 40, 74, 20); R(b, '#bfe3ea', 17, y - 70, 30, 68, 15); R(b, '#c9472f', 112, y - 34, 62, 32, 3); R(b, '#f2b632', 108, y - 38, 70, 5, 2); text(b, '★', 143, y - 13, 15, '#ffd566');
    R(b, '#8a5a34', 268, y - 27, 82, 5, 2); R(b, '#6d4a34', 274, y - 23, 5, 21); R(b, '#6d4a34', 338, y - 23, 5, 21); R(b, '#8a5a34', 372, y - 6, 98, 4);
    for (let h = 0; h < 2; h++) paintHall(h);
    // walls and roof
    for (const x of [0, W - 8]) R(b, '#b5553f', x, TOP, 8, STREET - TOP); P(b, '#8e3b2e', `M-10 ${TOP}H${W + 10}L${W - 46} 16H46Z`); R(b, '#f3dcae', -12, TOP - 3, W + 24, 7, 2);
    R(b, '#33262a', W / 2 - 112, 6, 224, 34, 8); R(b, '#f2b632', W / 2 - 109, 9, 218, 28, 6); text(b, t('Музей чудес').toUpperCase(), W / 2, 30, 18, '#33262a');
  }

  // ---- those who move ----
  const guests = [], coins = []; let clock = 0, tap = 0, chips = [], flash = {};
  const crowd = () => Math.min(18, Math.round(2 + C.visitors(s) * 1.6));
  const seen = (h) => C.hallIds(h).filter((id) => C.whole(s, id));
  function arrive(i) { const open = [0, 1].filter((h) => s.halls > h && seen(h).length); if (!open.length) return null; const h = open[Math.floor(Math.random() * open.length)]; return { i, h, x: -10, kid: Math.random() < 0.25, v: 20 + Math.random() * 14, wait: 0, goal: null, left: 2 + Math.floor(Math.random() * 3) }; }
  let count = 0, lastIn = 0;
  function people(dt) {
    if (guests.length < crowd() && clock - lastIn > 0.7) { lastIn = clock; const q = arrive(count++); if (q) guests.push(q); }
    for (let i = guests.length - 1; i >= 0; i--) {
      const q = guests[i]; if (q.wait > 0) { q.wait -= dt; continue; }
      if (!q.goal) { const list = seen(q.h); q.goal = q.left-- > 0 && list.length ? { id: list[Math.floor(Math.random() * list.length)] } : { out: true }; q.goal.x = q.goal.out ? W + 12 : AT[q.goal.id][0] + (Math.random() - 0.5) * 34; }
      const d = q.goal.x - q.x; if (Math.abs(d) < 2) { if (q.goal.out) { guests.splice(i, 1); continue; } q.wait = 1.2 + Math.random() * 2; if (coins.length < 24) coins.push({ x: q.x, y: floor(q.h) - 46, a: 1, n: C.value(s, q.goal.id) }); q.goal = null; } else { q.dir = Math.sign(d); q.x += q.dir * Math.min(Math.abs(d), q.v * dt); }
    }
  }
  function bar(x, y, w, k, c) { R(g, '#33262a99', x, y, w, 6, 3); if (k > 0.03) R(g, c, x, y, w * Math.min(1, k), 6, 3); }
  function draw(dt) {
    if (dirty) paint(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0); world(g); g.lineCap = g.lineJoin = 'round';
    const y = STREET;
    // the dig
    g.save(); g.translate(180 + Math.min(40, 0), H - 14); const hit = A.digger(g, calm.matches ? 0 : clock + tap); g.restore(); if (hit && Math.random() < 0.4) chips.push({ x: 208, y: H - 20, vx: 20 + Math.random() * 40, vy: -50 - Math.random() * 40, a: 1 });
    P(g, '#a67a52', `M196 ${H - 10}Q216 ${H - 46} 240 ${H - 10}Z`); for (let i = chips.length - 1; i >= 0; i--) { const c = chips[i]; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 200 * dt; c.a -= dt * 1.6; if (c.a <= 0) { chips.splice(i, 1); continue; } g.globalAlpha = c.a; O(g, '#c49a6c', c.x, c.y, 2.4); } g.globalAlpha = 1;
    bar(150, H - 74, 70, s.raw >= C.RAW_MAX ? 1 : 1 - s.digLeft / C.digTime(s), s.raw >= C.RAW_MAX ? '#e4572e' : '#ffd566');
    // raw crates, the restorer, the shelf
    for (let i = 0; i < s.raw; i++) { g.save(); g.translate(226 + (i % 2) * 19, y - 2 - Math.floor(i / 2) * 15); A.crate(g, 18); g.restore(); }
    if (s.raw > 0) { g.save(); g.translate(316, y - 27); A.crate(g, 22); g.restore(); } g.save(); g.translate(292, y - 2); A.keeper(g, s.raw > 0 && s.ready < C.storeMax(s) ? clock : 0); g.restore(); R(g, '#8a5a34', 268, y - 27, 82, 5, 2);
    bar(276, y - 70, 66, s.ready >= C.storeMax(s) ? 1 : 1 - s.shopLeft / C.shopTime(s), s.ready >= C.storeMax(s) ? '#e4572e' : '#6fd3a4');
    const show = Math.min(9, s.ready); for (let i = 0; i < show; i++) { const jump = calm.matches ? 0 : Math.max(0, Math.sin(clock * 3 - i * 0.7)) ** 6 * 4; g.save(); g.translate(390 + (i % 3) * 30, y - 7 - Math.floor(i / 3) * 25 - jump); A.crate(g, 27, true); g.restore(); }
    // the ticket seller and the crowd
    g.save(); g.translate(143, y - 30); g.beginPath(); g.rect(-20, -40, 40, 32); g.clip(); g.translate(0, 10); A.guest(g, 10, clock, false); g.restore();
    for (const q of guests) { g.save(); g.beginPath(); g.rect(8, floor(q.h) - HALL, W - 16, HALL + 2); g.clip(); g.translate(q.x, floor(q.h) - 1 + (q.i % 3)); g.scale(q.dir < 0 ? -1 : 1, 1); A.guest(g, q.i, clock, q.wait <= 0, q.kid); g.restore(); }
    for (let i = coins.length - 1; i >= 0; i--) { const c = coins[i]; c.a -= dt * 0.8; c.y -= dt * 24; if (c.a <= 0) { coins.splice(i, 1); continue; } g.globalAlpha = Math.min(1, c.a * 2); O(g, '#c78a1e', c.x - 8, c.y, 5); O(g, '#ffd566', c.x - 8, c.y, 3.8); g.lineWidth = 3; g.strokeStyle = '#33262a'; g.font = '800 12px "Trebuchet MS", system-ui'; g.textAlign = 'left'; g.strokeText(`+${C.short(c.n)}`, c.x, c.y + 4); g.fillStyle = '#ffe9a8'; g.fillText(`+${C.short(c.n)}`, c.x, c.y + 4); } g.globalAlpha = 1;
    // a ring on what has just been improved
    for (const id of Object.keys(flash)) { const k = (flash[id] -= dt * 1.8); if (k <= 0) { delete flash[id]; continue; } const [x, dy] = AT[id], a = A.ART[id]; g.globalAlpha = k; g.strokeStyle = '#ffe27a'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, floor(C.FINDS[id].hall) + dy - (a.hang ? -24 : a.flat ? 0 : stand(id) + a.h / 2), (a.w / 2 + 6) * (1.5 - k * 0.5), (a.h / 2 + 6) * (1.5 - k * 0.5), 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
  }
  cv.addEventListener('click', (e) => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left - ox) / z, y = (e.clientY - r.top - oy) / z;
    if (y > STREET) { if (C.help(s)) { tap += 0.35; note(170 + Math.random() * 40, 0, 0.07, 0.09, 'square'); for (let i = 0; i < 4; i++) chips.push({ x: 212, y: H - 24, vx: Math.random() * 90 - 20, vy: -70 - Math.random() * 40, a: 1 }); } return; }
    if (y > STREET - 104) { if (x > 366) openCrate(); return; }
    for (let h = 0; h < 2; h++) if (y > floor(h) - HALL && y <= floor(h)) {
      if (s.halls <= h) { buyHall(); return; }
      let best = null; for (const id of C.hallIds(h)) { const a = A.ART[id], [ax, dy] = AT[id], cy = floor(h) + dy - (a.hang ? -24 : a.flat ? 0 : stand(id) + a.h / 2), d = Math.hypot(Math.max(0, Math.abs(x - ax) - a.w / 2), Math.max(0, Math.abs(y - cy) - a.h / 2)); if (d < 26 && (!best || d < best.d)) best = { d, id }; }
      if (best) { pick(best.id); tab(true); }
    }
  });

  // ---- the panel ----
  const UPS = Object.keys(C.UPGRADES), rows = {}, cells = {}; let chosen = null;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
  function row(id, name, act) { const d = el('div', 'up'), l = el('div'), n = el('b', '', name), lv = el('span'), jam = el('em'), sm = el('small'), bt = el('button', 'buy'); bt.type = 'button'; bt.onclick = act; bt.dataset.buy = id; l.append(n, ' ', lv, ' ', jam, sm); d.append(l, bt); $('ups').append(d); return { d, n, lv, jam, sm, bt }; }
  const bought = () => { note(520, 0, 0.1); note(780, 0.06, 0.16); dirty = true; update(); store(); };
  // The cheapest exhibit to improve stands first, so that the main thing to do is always at hand.
  const cheap = () => C.IDS.filter((id) => C.whole(s, id)).sort((a, q) => C.lvlCost(s, a) - C.lvlCost(s, q))[0];
  const showRow = row('exhibit', '', () => { const id = cheap(); if (id && C.improve(s, id)) { flash[id] = 1; bought(); } });
  for (const k of UPS) rows[k] = row(k, t(C.UPGRADES[k].name), () => { if (C.upgrade(s, k)) bought(); });
  const hallRow = row('hall', t('Новый зал'), buyHall);
  function buyHall() { if (C.openHall(s)) { chord([392, 523, 659, 784]); dirty = true; update(); store(); } }
  for (let h = 0; h < C.HALLS.length; h++) { $('grid').append(el('h3', '', t(C.HALLS[h].name))); const box = el('div', 'cells'); for (const id of C.hallIds(h)) { const bt = el('button'), c = el('canvas'), l = el('span'); bt.type = 'button'; bt.dataset.id = id; c.width = 144; c.height = 104; bt.append(c, l); bt.onclick = () => pick(id); cells[id] = { bt, c, l, n: -1 }; box.append(bt); } $('grid').append(box); }
  const cardName = el('b'), cardText = el('p'), cardBuy = el('button', 'buy'); cardBuy.type = 'button'; $('card').append(cardName, cardText, cardBuy);
  cardBuy.onclick = () => { if (chosen && C.improve(s, chosen)) { flash[chosen] = 1; bought(); } };
  function pick(id) { chosen = id; update(); $('card').scrollIntoView({ block: 'nearest' }); }
  function tab(col) { $('ups').hidden = col; $('col').hidden = !col; $('tab-up').setAttribute('aria-pressed', String(!col)); $('tab-col').setAttribute('aria-pressed', String(col)); }
  $('tab-up').onclick = () => tab(false); $('tab-col').onclick = () => tab(true);
  const put = (e, v) => { if (e.textContent !== v) e.textContent = v; };
  function update() {
    put($('coins'), C.short(Math.floor(s.coins))); put($('rate'), fillT('{n} в секунду', C.short(C.income(s))));
    const sec = (n) => n.toFixed(1), jam = C.jam(s), about = { dig: fillT('Ящик раз в {n} с', sec(C.digTime(s))), shop: fillT('Чистит ящик за {n} с', sec(C.shopTime(s))), ads: fillT('Посетителей ×{n}', sec(C.visitors(s))), store: fillT('Места для ящиков: {n}', C.storeMax(s)) };
    for (const k of UPS) { const r = rows[k]; put(r.lv, fillT('ур. {n}', s.up[k])); put(r.sm, about[k]); put(r.jam, jam === k && s.opened > 3 ? t('затор') : ''); put(r.bt, C.short(C.upCost(s, k))); r.bt.disabled = s.coins < C.upCost(s, k); }
    const ex = cheap(); showRow.d.hidden = !ex; if (ex) { put(showRow.n, t(C.FINDS[ex].name)); put(showRow.lv, fillT('ур. {n}', s.finds[ex].lvl)); put(showRow.sm, fillT('{n} в секунду', C.short(C.value(s, ex) * C.visitors(s)))); put(showRow.bt, C.short(C.lvlCost(s, ex))); showRow.bt.disabled = s.coins < C.lvlCost(s, ex); }
    const hall = C.HALLS[s.halls]; hallRow.d.hidden = !hall; if (hall) { put(hallRow.sm, t(hall.name)); put(hallRow.bt, C.short(hall.cost)); hallRow.bt.disabled = s.coins < hall.cost; }
    const done = C.IDS.filter((id) => C.whole(s, id)).length; put($('tab-col'), `${t('Коллекция')} ${done}/${C.IDS.length}`);
    for (const id of C.IDS) { const c = cells[id], n = C.parts(s, id); if (c.n !== n) { c.n = n; const q = c.c.getContext('2d'); q.clearRect(0, 0, 144, 104); q.save(); q.translate(6, 6); A.fit(q, id, 132, 92, () => A.exhibit(q, id, n)); q.restore(); c.bt.setAttribute('aria-label', t(C.FINDS[id].name)); } put(c.l, C.whole(s, id) ? `${fillT('ур. {n}', s.finds[id].lvl)}${'★'.repeat(C.stars(s, id))}` : `${n}/${C.FINDS[id].parts}`); c.bt.setAttribute('aria-current', String(chosen === id)); }
    $('card').hidden = !chosen;
    if (chosen) {
      const whole = C.whole(s, chosen), left = C.FINDS[chosen].parts - C.parts(s, chosen), next = whole && [10, 25, 50, 100, 200].find((n) => n > s.finds[chosen].lvl);
      put(cardName, t(C.FINDS[chosen].name)); put(cardText, `${whole ? t(C.FINDS[chosen].fact) : left === C.FINDS[chosen].parts ? t('Не найдено') : fillT('Не хватает частей: {n}', left)}${next ? ` ${fillT('На {n} уровне доход ×2', next)}.` : ''}`);
      cardBuy.hidden = !whole; if (whole) { put(cardBuy, fillT('Улучшить за {n}', C.short(C.lvlCost(s, chosen)))); cardBuy.disabled = s.coins < C.lvlCost(s, chosen); }
    }
    const goal = C.GOALS[s.goal], k = goal ? Math.min(1, goal.now(s) / goal.need) : 1; put($('goal-text'), goal ? `${t('Цель')}: ${t(goal.text)} (${Math.min(goal.need, goal.now(s))}/${goal.need})` : t('Все цели выполнены!')); $('goal-bar').style.width = `${k * 100}%`;
    $('goal-pay').hidden = !goal || k < 1; if (goal) put($('goal-pay'), fillT('Забрать {n}', C.short(Math.max(goal.pay, C.income(s) * 30))));
    $('btn-open').disabled = s.ready < 1; put($('crates'), s.ready ? fillT('Ящиков: {n}', s.ready) : fillT('Новый ящик через {n} с', Math.ceil(s.shopLeft + (s.raw ? 0 : s.digLeft))));
    if (shown) { $('find-more').hidden = s.ready < 1; put($('find-more'), fillT('Ещё ящик ({n})', s.ready)); }
  }
  $('goal-pay').onclick = () => { if (C.claim(s)) { chord([523, 659, 784]); update(); store(); } };

  // ---- opening a crate ----
  let shown = null; const fc = $('find-view'), fg = fc.getContext('2d');
  function openCrate() {
    const r = C.open(s); if (!r) return; dirty = true; store();
    shown = { ...r, at: performance.now(), said: false }; put($('find-title'), '…'); put($('find-name'), ''); put($('find-note'), ''); if (!$('find').open) $('find').showModal(); update(); for (let i = 0; i < 3; i++) note(130 + i * 25, i * 0.13, 0.08, 0.1, 'square');
  }
  function reveal() {
    const r = shown, f = C.FINDS[r.id]; r.said = true;
    put($('find-title'), r.done ? t('Экспонат готов!') : r.star ? t('Новая звезда!') : r.part === null ? t('Запасная часть') : t('Новая находка!'));
    put($('find-name'), `${t(f.name)}${f.parts > 1 && r.part !== null ? `. ${t('Часть {a} из {b}', { a: r.part + 1, b: f.parts })}` : ''}`);
    const next = C.nextStar(s, r.id); put($('find-note'), r.hall ? t('Зал собран: доход зала ×2!') : r.done ? t(f.fact) : r.star ? t('Доход +50%') : r.part !== null ? '' : next ? fillT('До звезды осталось: {n}', next - C.spare(s, r.id)) : t('Все звёзды собраны'));
    chord(r.done ? [392, 523, 659, 784, 1047] : r.part === null && !r.star ? [392, 440] : [440, 587, 740]); if (r.done) flash[r.id] = 1;
  }
  function drawFind(now) {
    if (!shown) return; const q = fg, k = (now - shown.at) / 1000, open = calm.matches ? 0.05 : 0.5; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, 560, 440);
    if (k < open) { q.translate(280 + Math.sin(k * 60) * 9 * k * 2, 330); q.scale(1 + k * 0.2, 1 + k * 0.2); A.crate(q, 210, true); return; }
    if (!shown.said) reveal(); const e = Math.min(1, (k - open) / 0.45), pop = 1 - (1 - e) ** 3, over = 1 + Math.sin(e * Math.PI) * 0.12, n = C.FINDS[shown.id].parts;
    q.save(); q.translate(280, 220); q.rotate(calm.matches ? 0 : now / 4000); q.fillStyle = shown.done ? '#ffe08a' : shown.part === null ? '#f3e3bd' : '#ffeab0'; for (let i = 0; i < 12; i++) { q.rotate(Math.PI / 6); q.beginPath(); q.moveTo(0, 0); q.lineTo(-34 * pop, -330 * pop); q.lineTo(34 * pop, -330 * pop); q.fill(); } q.restore();
    q.save(); q.translate(60, 50); const have = shown.part === null ? n : shown.part;
    A.fit(q, shown.id, 440, 340, () => { A.exhibit(q, shown.id, have); if (shown.part !== null) { q.translate(0, (1 - pop) * -60); q.scale(over, over); q.globalAlpha = pop; A.part(q, shown.id, shown.part); } }); q.restore();
    if (e < 1 || k < 1.6) for (let i = 0; i < 26; i++) { const a = i * 2.4, d = (k - open) * (170 + (i % 5) * 50); q.globalAlpha = Math.max(0, 1 - (k - open)); O(q, ['#e4572e', '#f2b632', '#38a59b', '#2f6fa8'][i % 4], 280 + Math.cos(a) * d, 230 + Math.sin(a) * d + d * d / 900, 7); } q.globalAlpha = 1;
  }
  const close = () => { shown = null; if ($('find').open) $('find').close(); };
  $('btn-open').onclick = openCrate; $('find-more').onclick = openCrate; $('find-ok').onclick = close; $('find').addEventListener('close', () => { shown = null; }); fc.onclick = () => { if (shown && shown.said) { if (s.ready) openCrate(); else close(); } };

  // ---- time ----
  let last = performance.now(), slow = 0, kept = 0;
  function welcome(min) { const r = C.away(s, Date.now()); if (r.dt > min) { put($('back-text'), `${fillT('Музей заработал {n} монет.', C.short(r.coins))} ${fillT('Новых ящиков: {n}', r.crates)}`); if (!$('back').open && !$('find').open) $('back').showModal(); } dirty = true; }
  $('back-ok').onclick = () => { $('back').close(); chord([523, 659]); };
  function tick(now) {
    requestAnimationFrame(tick); const dt = Math.min(0.1, (now - last) / 1000); last = now;
    // The clock, not the frames, moves the museum: a sleeping tab catches up when it wakes.
    if (Date.now() - s.at > 60000) welcome(60); else { const ready = s.ready; C.away(s, Date.now()); if (s.ready > ready) note(660, 0, 0.12, 0.03); }
    clock += dt; if (!calm.matches) tap = Math.max(0, tap); people(dt); draw(dt); drawFind(now);
    if (now - slow > 200) { slow = now; update(); } if (now - kept > 5000) { kept = now; store(); }
  }
  addEventListener('pagehide', store); document.addEventListener('visibilitychange', () => { if (document.hidden) store(); }); addEventListener('resize', resize);
  const mute = () => $('btn-sound').setAttribute('aria-pressed', String(sound)); $('btn-sound').onclick = () => { sound = !sound; try { localStorage.setItem('museum.audio', sound ? '1' : '0'); } catch { /* private mode */ } mute(); note(660); };
  I18n.translateDOM(); $('tools').append(I18n.toggle('tool'), GameNav.home('tool')); mute(); resize(); welcome(60); update(); requestAnimationFrame(tick);
})();
