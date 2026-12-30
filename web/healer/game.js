'use strict';
// The picture, the hands and the saves of «Лекарь».
(function () {
  const C = HealerCore, A = HealerArt, { P, S, O, R } = A, t = I18n.t, $ = (id) => document.getElementById(id), KEY = 'healer.v1', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let s; try { s = C.normalize(JSON.parse(localStorage.getItem(KEY))); } catch { s = C.newState(); }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(C.pack(s))); } catch { /* private mode */ } };

  // ---- sound ----
  let ac = null, sound = true; try { sound = localStorage.getItem('healer.audio') !== '0'; } catch { /* default */ }
  function note(f, at = 0, len = 0.16, v = 0.06, type = 'triangle') { if (!sound || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), T = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, T + len); o.connect(g).connect(ac.destination); o.start(T); o.stop(T + len + 0.02); }
  const unlock = () => { ac = ac || new (self.AudioContext || self.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); };
  let pitch = 0, payAt = 0;

  // ---- the ground: painted once, again when something is built ----
  const cv = $('view'), g = cv.getContext('2d'), base = document.createElement('canvas'), b = base.getContext('2d'), glow = document.createElement('canvas'), K = 1.5;
  glow.width = glow.height = 128; { const q = glow.getContext('2d'), r = q.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,100,.75)'); r.addColorStop(0.45, 'rgba(255,150,70,.25)'); r.addColorStop(1, 'rgba(255,140,60,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); }
  base.width = C.W * K; base.height = C.H * K; let vw = 0, vh = 0, dpr = 1, z = 1, cx = s.x, cy = s.y;
  function resize() { vw = innerWidth; vh = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = vw * dpr; cv.height = vh * dpr; z = Math.max(vw / C.W, vh / C.H, Math.min(1.35, Math.max(0.82, Math.min(vw / 560, vh / 560)))); }
  const rnd = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
  function floorOf(x, y, w, h, on) {
    R(b, 'rgba(8,10,24,.3)', x - 8, y - 4, w + 16, h + 18, 8); R(b, on ? '#8f8176' : '#4d4c5e', x, y, w, h, 4);
    for (let j = 0; j * 30 < h; j++) for (let i = 0; i * 45 < w; i++) R(b, on ? ['#a39486', '#998a7d', '#ab9d8f'][Math.floor(rnd(i * 7 + j * 13 + x) * 3)] : ['#55546a', '#4a495c', '#5d5b70'][Math.floor(rnd(i * 7 + j * 13 + x) * 3)], x + i * 45 + 1.5, y + j * 30 + 1.5, Math.min(42, w - i * 45 - 3), Math.min(27, h - j * 30 - 3), 3);
    R(b, on ? '#6f6880' : '#3f3f52', x - 8, y - 44, w + 16, 46, 5); R(b, on ? '#857e96' : '#4a4a5e', x - 8, y - 48, w + 16, 12, 4); for (let i = 0; i * 34 < w; i++) R(b, on ? '#787189' : '#454558', x + i * 34, y - 30 + (i % 2) * 12, 24, 9, 2);
    if (on) for (let i = 0; i < 2; i++) { const q = x + w * (0.33 + i * 0.34); R(b, '#3a3148', q - 9, y - 36, 18, 28, 9); R(b, '#ffcf7a', q - 6, y - 33, 12, 22, 6); }
  }
  function paint() {
    b.setTransform(K, 0, 0, K, 0, 0); R(b, '#3b5a50', 0, 0, C.W, C.H); for (let i = 0; i < 620; i++) { const x = rnd(i) * C.W, y = rnd(i + 900) * C.H; if (i % 3) O(b, i % 2 ? '#42655833' : '#33504a66', x, y, 20 + rnd(i + 5) * 26, 10 + rnd(i + 6) * 10); else S(b, '#527a62', 1.6, `M${x} ${y}l-3 -6M${x} ${y}l1 -8M${x} ${y}l4 -5`); }
    // paths
    b.lineCap = 'round'; b.lineJoin = 'round'; for (const [c, w] of [['#5d5a58', 66], ['#77706a', 56]]) S(b, c, w, 'M500 1200V640M500 660Q500 340 520 320H640M270 620H740M500 330H440'); for (let i = 0; i < 90; i++) { const y = 340 + rnd(i) * 850; O(b, i % 2 ? '#857d75' : '#6a645f', 480 + rnd(i + 40) * 40, y, 5 + rnd(i + 9) * 4, 3.6); }
    // the wall of the monastery with the gate
    for (const [x, w] of [[50, 390], [560, 390]]) { R(b, 'rgba(8,10,24,.35)', x, 905, w, 16, 4); R(b, '#565266', x, 868, w, 42, 4); R(b, '#6f6a80', x, 862, w, 12, 3); for (let i = 0; i * 30 < w - 20; i++) R(b, i % 2 ? '#625d74' : '#4f4b60', x + 6 + i * 30, 880 + (i % 2) * 12, 22, 9, 2); }
    for (const x of [50, 936]) { R(b, '#565266', x, 60, 14, 830); R(b, '#6f6a80', x, 60, 14, 820, 3); } R(b, '#565266', 50, 60, 900, 30, 4); R(b, '#6f6a80', 50, 54, 900, 14, 3); for (const x of [424, 540]) { R(b, '#5d586e', x, 830, 36, 86, 5); R(b, '#7d7890', x - 4, 822, 44, 14, 4); }
    floorOf(88, 385, 364, 190, true); floorOf(88, 125, 364, 190, C.has(s, 'ward2')); floorOf(88, 675, 364, 180, C.has(s, 'ward3')); floorOf(570, 150, 350, 150, true);
    for (let i = 0; i < 9; i++) if (!C.bedOpen(s, i)) { const q = C.BEDS[i]; b.save(); b.translate(q.x, q.y); A.rubble(b, i + 3); b.restore(); }
    for (const p of C.POTS) if (!C.kindOpen(s, p.t)) { b.save(); b.translate(p.x, p.y + 8); A.rubble(b, p.t + 11); b.restore(); }
    for (let i = 0; i < C.PATCHES.length; i++) { const p = C.PATCHES[i]; if (!C.kindOpen(s, p.t)) { b.save(); b.translate(p.x, p.y); R(b, '#3f4d48', -46, -20, 92, 38, 10); A.rubble(b, i + 5); b.restore(); } }
    // the street
    R(b, '#4a4a56', 0, 975, C.W, 66); for (let i = 0; i < 90; i++) R(b, i % 2 ? '#565662' : '#42424e', (i * 37) % C.W, 982 + ((i * 23) % 52), 24, 9, 3);
  }

  // ---- hands: drag anywhere is a stick, a tap is a place to walk to, keys work too ----
  let stick = null, goal = null, stuck = 0; const keys = new Set(), dir = { x: 0, y: 0 };
  const world = (px, py) => ({ x: (px - vw / 2) / z + cx, y: (py - vh / 2) / z + cy });
  cv.addEventListener('pointerdown', (e) => { if (stick) return; unlock(); try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ } stick = { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, on: false }; });
  cv.addEventListener('pointermove', (e) => { if (!stick || e.pointerId !== stick.id) return; stick.px = e.clientX; stick.py = e.clientY; const d = Math.hypot(stick.px - stick.x, stick.py - stick.y); if (d > 10) { stick.on = true; goal = null; } if (d > 58) { const k = 1 - 58 / d; stick.x += (stick.px - stick.x) * k; stick.y += (stick.py - stick.y) * k; } });
  const up = (e) => { if (!stick || e.pointerId !== stick.id) return; if (!stick.on && e.type === 'pointerup') { goal = world(e.clientX, e.clientY); stuck = 0; } stick = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const MOVE = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  addEventListener('keydown', (e) => { if (MOVE[e.code] && !e.ctrlKey && !e.metaKey) { unlock(); keys.add(e.code); goal = null; e.preventDefault(); } }); addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); stick = null; });
  function steer(dt) {
    dir.x = dir.y = 0; if (stick && stick.on) { const dx = stick.px - stick.x, dy = stick.py - stick.y, d = Math.hypot(dx, dy); if (d > 6) { const k = Math.min(1, d / 34) / d; dir.x = dx * k; dir.y = dy * k; } return; }
    for (const k of keys) { dir.x += MOVE[k][0]; dir.y += MOVE[k][1]; } if (keys.size) return;
    if (goal) { const dx = goal.x - s.x, dy = goal.y - s.y, d = Math.hypot(dx, dy); if (d < 7 || stuck > 0.5) goal = null; else { dir.x = dx / d; dir.y = dy / d; if (goal.d !== undefined && goal.d - d < 20 * dt) stuck += dt; goal.d = d; } }
  }

  // ---- what happens on the screen ----
  const pops = [], sparks = []; let clock = 0, ring = 0, toastAt = 0, litAt = C.STREETS.map((_, i) => (i < C.streets(s) ? 1 : 0));
  const pop = (x, y, text, color) => pops.push({ x, y, text, color, a: 1 });
  const burst = (x, y, color, n) => { if (!calm) for (let i = 0; i < n; i++) sparks.push({ x, y: y - 20, vx: (Math.random() - 0.5) * 150, vy: -60 - Math.random() * 90, a: 1, color }); };
  function toast(text) { $('toast').textContent = text; $('toast').hidden = false; toastAt = clock + 6; }
  function react(list) {
    for (const e of list) {
      if (e.e === 'pick') { note(420 + (pitch = (pitch + 1) % 4) * 60, 0, 0.08); burst(e.x, e.y, A.HERB[e.t], 3); } else if (e.e === 'drop') { note(210, 0, 0.12, 0.08); burst(e.x, e.y, A.HERB[e.t], 4); } else if (e.e === 'take') note(620, 0, 0.1); else if (e.e === 'give') { note(520, 0, 0.14); note(780, 0.08, 0.2); burst(e.x, e.y, A.HERB[e.t], 10); } else if (e.e === 'healed') { note(659, 0, 0.2, 0.04); note(880, 0.1, 0.3, 0.04); pop(e.x, e.y - 40, '♥', '#ff9c8a'); } else if (e.e === 'tidy') { note(330, 0, 0.1, 0.05); burst(e.x, e.y, '#fff', 6); } else if (e.e === 'coins') { note(990, 0, 0.09); note(1320, 0.05, 0.14); pop(e.x, e.y - 30, `+${e.n}`, '#ffe08a'); } else if (e.e === 'pay') { if (clock - payAt > 0.07) { payAt = clock; note(700 + Math.random() * 120, 0, 0.05, 0.03); } } else if (e.e === 'built') {
        [392, 523, 659, 784].forEach((f, i) => note(f, i * 0.09, 0.35)); burst(e.x, e.y, '#ffe08a', 26); paint(); store(); const p = C.PLOTS[e.id]; toast(p.who ? t(p.who) : e.id === 'bell' ? t('Колокол зазвонил. Город здоров! Можно остаться и лечить дальше.') : `${t('Готово')}: ${t(p.name)}`); if (e.id === 'bell') { ring = 12; for (let i = 0; i < 6; i++) note(262, i * 1.6, 2.4, 0.1, 'sine'); }
      } else if (e.e === 'street') { [330, 415, 494, 659].forEach((f, i) => note(f, i * 0.16, 0.6)); toast(t('Туман отступил: ещё одна улица ожила.')); }
    }
  }

  function draw(dt) {
    cx += (s.x - cx) * Math.min(1, dt * 7); cy += (s.y - 20 - cy) * Math.min(1, dt * 7); const hw = vw / 2 / z, hh = vh / 2 / z; cx = Math.max(hw, Math.min(C.W - hw, cx)); cy = Math.max(hh - 60 / z, Math.min(C.H - hh + (vw < 700 ? 70 / z : 0), cy)); if (hw * 2 > C.W) cx = C.W / 2;
    const k = z * dpr; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1f2a33'; g.fillRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, (vw / 2 - cx * z) * dpr, (vh / 2 - cy * z) * dpr); g.drawImage(base, 0, 0, C.W, C.H); g.lineCap = g.lineJoin = 'round';
    const at = (x, y, f, o = {}) => { list.push({ y: o.sort ?? y, f: () => { g.save(); g.translate(x, y); if (o.flip < 0) g.scale(-1, 1); f(); g.restore(); } }); }, list = [];
    for (const id of C.offered(s)) plot(id);
    C.PATCHES.forEach((p, i) => { if (C.kindOpen(s, p.t)) { g.save(); g.translate(p.x, p.y); A.patch(g, p.t, s.patches[i].n); g.restore(); } });
    C.POTS.forEach((p, i) => { if (C.kindOpen(s, p.t)) at(p.x, p.y, () => A.pot(g, p.t, s.pots[i].brew > 0, s.pots[i].ready, clock)); });
    C.BEDS.forEach((q, i) => { if (!C.bedOpen(s, i)) return; const p = s.sick.find((r) => r.bed === i && (r.at === 'bed' || r.at === 'heal')); at(q.x, q.y, () => { A.bed(g, s.beds[i].dirty > 0, p, clock, p && p.at === 'heal' ? 1 : 0); const n = Math.min(6, Math.ceil(s.beds[i].coins / 5)); for (let j = 0; j < n; j++) A.coin(g, -14 + (j % 3) * 14, 46 - Math.floor(j / 3) * 7); }, { sort: q.y + 22 }); });
    for (const p of s.sick) if (p.at !== 'bed' && p.at !== 'heal') at(p.x, p.y, () => A.person(g, p.look, clock + p.id, p.walk, p.at !== 'home', p.t), { flip: p.dir });
    for (const id of Object.keys(s.helpers)) { const q = s.helpers[id]; at(q.x, q.y, () => A.helper(g, id, clock, q.walk, q.bag), { flip: q.dir }); }
    at(500, 735, () => A.well(g)); at(500, 118, () => A.tower(g, C.has(s, 'bell') ? ring > 0 : null, clock)); at(s.x, s.y, () => A.healer(g, clock, s.walk, s.bag), { flip: s.dir || 1 });
    const n = C.streets(s); litAt = litAt.map((v, i) => Math.min(1, v + (i < n ? dt * 0.5 : 0))); for (let i = 0; i < 12; i++) { const j = Math.floor(i / 2), x = 500 + (i % 2 ? 1 : -1) * (95 + (j % 3) * 150), y = j < 3 ? 968 : 1120; at(x, y, () => A.house(g, i, litAt[j] > 0.5)); }
    for (const [x, y] of [[572, 500], [905, 660], [610, 830], [905, 390]]) at(x, y, () => A.tree(g, false)); for (const [x, y] of [[20, 1175], [980, 1180], [20, 300], [982, 520]]) at(x, y, () => A.tree(g, n < 6));
    list.sort((a, q) => a.y - q.y); for (const q of list) q.f();

    // dusk, lamps, fog
    const light = C.has(s, 'bell') ? 0.08 : 0.3 - n * 0.02; g.fillStyle = `rgba(18,22,64,${light})`; g.fillRect(-200, -200, C.W + 400, C.H + 400); g.globalCompositeOperation = 'lighter'; const lamp = (x, y, r, a = 0.6) => { g.globalAlpha = a * (calm ? 1 : 0.94 + Math.sin(clock * 6 + x) * 0.06); g.drawImage(glow, x - r, y - r, r * 2, r * 2); };
    for (const [y, on] of [[365, true], [105, C.has(s, 'ward2')], [655, C.has(s, 'ward3')]]) if (on) for (const x of [208, 332]) lamp(x, y + 6, 105); for (const x of [686, 805]) lamp(x, 135, 100); for (const x of [442, 558]) lamp(x, 826, 90, 0.75); C.POTS.forEach((p, i) => { if (s.pots[i].brew > 0) lamp(p.x, p.y + 10, 75, 0.8); }); litAt.forEach((v, j) => { if (v > 0) for (const q of [-1, 1]) lamp(500 + q * (95 + (j % 3) * 150), (j < 3 ? 968 : 1120) - 28, 85, v * 0.7); }); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    for (let j = 0; j < 6; j++) if (litAt[j] < 1) for (const q of [-1, 1]) for (let i = 0; i < 3; i++) { const x = 500 + q * (95 + (j % 3) * 150) + Math.sin(clock * 0.3 + i * 2 + j) * 26 + (i - 1) * 46, y = (j < 3 ? 965 : 1118) - 12 - (i % 2) * 24; g.fillStyle = `rgba(140,150,176,${0.24 * (1 - litAt[j])})`; g.beginPath(); g.ellipse(x, y, 76, 32, 0, 0, 7); g.fill(); }

    // over everything: what the sick ask for, progress, the way
    C.BEDS.forEach((q, i) => { const w = C.wants(s, i); if (w >= 0) { const y = q.y - 58 + (calm ? 0 : Math.sin(clock * 3 + i) * 2); g.save(); g.translate(q.x, y); R(g, '#fff7e2', -17, -29, 34, 32, 11); P(g, '#fff7e2', 'M-5 2H5L0 9Z'); g.translate(0, -1); g.scale(1.15, 1.15); A.potion(g, w); g.restore(); } if (s.beds[i].dirty > 0 && s.beds[i].dirty < C.TIDY) bar(q.x, q.y - 54, 1 - s.beds[i].dirty / C.TIDY, '#fff'); const p = s.sick.find((r) => r.bed === i && r.at === 'heal'); if (p) bar(q.x, q.y - 54, 1 - p.left / C.HEAL, '#7fe0a0'); });
    C.POTS.forEach((p, i) => { if (s.pots[i].brew > 0) bar(p.x, p.y - 42, 1 - s.pots[i].brew / C.BREW, A.HERB[p.t]); });
    for (let i = sparks.length - 1; i >= 0; i--) { const q = sparks[i]; q.a -= dt * 1.7; if (q.a <= 0) { sparks.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 260 * dt; g.globalAlpha = q.a; O(g, q.color, q.x, q.y, 3); }
    for (let i = pops.length - 1; i >= 0; i--) { const q = pops[i]; q.a -= dt * 0.8; q.y -= dt * 34; if (q.a <= 0) { pops.splice(i, 1); continue; } g.globalAlpha = Math.min(1, q.a * 2); label(q.text, q.x, q.y, 20, q.color); } g.globalAlpha = 1;
    const h = C.hint(s); if (h && Math.hypot(h.x - s.x, h.y - s.y) > 30) { const y = h.y - 74 + (calm ? 0 : Math.sin(clock * 5) * 6); g.save(); g.translate(h.x, y - (h.why === 'give' ? 26 : 0)); P(g, '#33262a', 'M-15 -19H15L0 9Z'); P(g, '#ffd566', 'M-10 -16H10L0 4Z'); g.restore(); const dx = h.x - s.x, dy = h.y - s.y, d = Math.hypot(dx, dy); if (d > 150) { g.save(); g.translate(s.x + dx / d * 48, s.y - 18 + dy / d * 48); g.rotate(Math.atan2(dy, dx)); P(g, '#33262a', 'M-7 -11L15 0L-7 11Z'); P(g, '#ffd566', 'M-4 -7L10 0L-4 7Z'); g.restore(); } }
    if (stick && stick.on) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 0.35; O(g, '#fff', stick.x, stick.y, 46); g.globalAlpha = 0.8; O(g, '#fff', stick.px, stick.py, 21); g.globalAlpha = 1; }
    return h;
  }
  function label(text, x, y, size, color) { g.font = `800 ${size}px "Trebuchet MS", system-ui, sans-serif`; g.textAlign = 'center'; g.lineWidth = size / 4; g.strokeStyle = '#261c2a'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y); }
  function bar(x, y, k, c) { R(g, '#261c2acc', x - 23, y, 46, 8, 4); if (k > 0.06) R(g, c, x - 21, y + 2, 42 * Math.min(1, k), 4, 2); }
  function plot(id) {
    const p = C.PLOTS[id], full = C.cost(s, id), paid = s.paid[id] || 0, ok = s.coins >= full - paid; g.save(); g.translate(p.x, p.y); g.globalAlpha = 0.9; O(g, ok ? '#ffd56640' : '#1f1a2a66', 0, 0, 38, 24); g.lineWidth = 3; g.setLineDash([9, 7]); g.strokeStyle = ok ? '#ffd566' : '#cfc3e0'; g.beginPath(); g.ellipse(0, 0, 38, 24, 0, 0, 7); g.stroke(); g.setLineDash([]);
    if (paid) { g.lineWidth = 5; g.strokeStyle = '#7fe0a0'; g.beginPath(); g.ellipse(0, 0, 38, 24, 0, -Math.PI / 2, -Math.PI / 2 + paid / full * 6.283); g.stroke(); } g.globalAlpha = 1; A.coin(g, -17, -1, 6.5); label(String(full - paid), 8, 6, 17, ok ? '#ffe9a8' : '#e6dff0'); label(t(p.name), 0, 42, 13, '#f3ecff'); g.restore();
  }

  // ---- the words ----
  const WHY = { build: 'Встань на круг, чтобы построить', coins: 'Забери монеты у кровати', give: 'Отнеси отвар больному', tidy: 'Подойди к кровати и перестели её', take: 'Возьми отвар у котла', drop: 'Отнеси травы к котлу', pick: 'Нарви трав на грядке' };
  const put = (e, v) => { if (e.textContent !== v) e.textContent = v; };
  let slow = 0, kept = 0, last = performance.now(), moved = false;
  function words(h) {
    put($('coins'), String(s.coins)); const n = C.streets(s), next = C.STREETS[n]; put($('town'), n >= C.STREETS.length ? t('Город здоров') : t('Вылечено {a}, следующая улица на {b}', { a: s.healed, b: next }));
    put($('hint'), !moved ? t('Тяни пальцем или мышью, чтобы идти. Остальное лекарь делает сам.') : h ? t(WHY[h.why]) : t('Всё сделано. Подожди следующего больного.')); if (clock > toastAt) $('toast').hidden = true;
  }
  function tick(now) {
    requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (document.hidden) return; clock += dt; ring = Math.max(0, ring - dt); steer(dt); if (dir.x || dir.y) moved = true;
    react(C.step(s, dir, dt)); const h = draw(dt); if (now - slow > 120) { slow = now; words(h); } if (now - kept > 3000) { kept = now; store(); }
  }
  addEventListener('pagehide', store); addEventListener('resize', resize); const mute = () => $('btn-sound').setAttribute('aria-pressed', String(sound)); $('btn-sound').onclick = () => { sound = !sound; try { localStorage.setItem('healer.audio', sound ? '1' : '0'); } catch { /* private mode */ } unlock(); mute(); note(660); };
  if (s.healed) moved = true; I18n.translateDOM(); $('tools').append(I18n.toggle('tool'), GameNav.home('tool')); mute(); resize(); paint();
  // For the smoke test: where things are on the screen and what the arrow points at.
  self.HealerGame = { hint: () => { const h = C.hint(s); return h && { x: (h.x - cx) * z + vw / 2, y: (h.y - cy) * z + vh / 2, why: h.why }; }, me: () => ({ x: (s.x - cx) * z + vw / 2, y: (s.y - cy) * z + vh / 2 }), stick: () => stick || { x: 0, y: 0 } };
  requestAnimationFrame(tick);
})();
