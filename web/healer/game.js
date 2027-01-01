'use strict';
// The picture, the hands and the saves of «Лекарь».
(function () {
  const C = HealerCore, Story = HealerStory, A = HealerArt, { P, S, O, R } = A, t = I18n.t, $ = (id) => document.getElementById(id), KEY = 'healer.v1', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let s; try { s = C.normalize(JSON.parse(localStorage.getItem(KEY))); } catch { s = C.newState(); }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(C.pack(s))); } catch { /* private mode */ } };

  // ---- sound ----
  let ac = null, sound = true; try { sound = localStorage.getItem('healer.audio') !== '0'; } catch { /* default */ }
  function note(f, at = 0, len = 0.16, v = 0.06, type = 'triangle') { if (!sound || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), T = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, T + len); o.connect(g).connect(ac.destination); o.start(T); o.stop(T + len + 0.02); }
  const unlock = () => { ac = ac || new (self.AudioContext || self.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); };
  let pitch = 0, payAt = 0;

  // ---- the ground: painted once, again when something is built ----
  let b;
  const cv = $('view'), g = cv.getContext('2d'), base = document.createElement('canvas'), glow = document.createElement('canvas'), K = 2; b = base.getContext('2d');
  glow.width = glow.height = 128; { const q = glow.getContext('2d'), r = q.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,100,.75)'); r.addColorStop(0.45, 'rgba(255,150,70,.25)'); r.addColorStop(1, 'rgba(255,140,60,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); }
  base.width = C.EAST * K; base.height = C.H * K; const yard = document.createElement('canvas'), NORTH = 400, land = document.createElement('canvas'), SHORE = 2050; // the crafts quarter has a canvas of its own, made when the arch opens
  let vw = 0, vh = 0, dpr = 1, z = 1, cx = s.x, cy = s.y;
  function resize() { vw = innerWidth; vh = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = vw * dpr; cv.height = vh * dpr; z = Math.max(vw / C.EAST, vh / C.H, Math.min(1.35, Math.max(0.82, Math.min(vw / 560, vh / 560)))); }
  const rnd = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
  function floorOf(x, y, w, h, on) {
    R(b, 'rgba(8,10,24,.3)', x - 8, y - 4, w + 16, h + 18, 8); R(b, A.ground(b, on ? 'warm' : 'cold'), x, y, w, h, 4);
    R(b, on ? '#6f6880' : '#3f3f52', x - 8, y - 44, w + 16, 46, 5); R(b, on ? '#857e96' : '#4a4a5e', x - 8, y - 48, w + 16, 12, 4); for (let i = 0; i * 34 < w; i++) R(b, on ? '#787189' : '#454558', x + i * 34, y - 30 + (i % 2) * 12, 24, 9, 2);
    if (on) for (let i = 0; i < 2; i++) { const q = x + w * (0.33 + i * 0.34); R(b, '#3a3148', q - 9, y - 36, 18, 28, 9); R(b, '#ffcf7a', q - 6, y - 33, 12, 22, 6); }
  }
  function paintYard() {
    const X = C.EAST, w = C.W - X; if (!yard.width || yard.width < w * K) { yard.width = w * K; yard.height = (C.H - NORTH) * K; } const old = b; b = yard.getContext('2d'); const grass = A.ground(b, 'grass'), path = A.ground(b, 'path');
    b.setTransform(K, 0, 0, K, -X * K, -NORTH * K); b.lineCap = b.lineJoin = 'round'; R(b, grass, X, NORTH, w, C.H - NORTH);
    for (const [c, k] of [['#4d4b4e', 66], [path, 58]]) S(b, c, k, 'M980 1330H1840M1150 1200H1610M1150 1200V1330M1380 1200V1330M1610 1200V1330M1560 1330V1512H1840M1185 1330V1660M1185 1540H1560V1512');
    R(b, '#2c4640', 1582, 1417, 216, 124, 24); R(b, A.ground(b, 'cobbles'), 1585, 1420, 210, 118, 22);
    R(b, '#565266', X, 1893, w, 20); R(b, '#6f6a80', X, 1888, w, 9, 2); R(b, A.ground(b, 'water'), X, 1913, w, 160); R(b, 'rgba(10,14,34,.3)', X, 1913, w, 9);
    for (const [y, h] of [[925, 365], [1372, 518]]) { R(b, 'rgba(8,10,24,.3)', X, y, 16, h); R(b, '#565266', X, y, 9, h); R(b, '#6f6a80', X, y, 6, h, 2); }
    if (!C.has(s, 'mill')) for (const f of C.FIELDS.slice(0, 4)) { b.save(); b.translate(f.x, f.y); R(b, '#3f4d48', -48, -20, 96, 40, 12); A.rubble(b, f.x + f.y); b.restore(); } if (!C.has(s, 'kitchen')) for (const f of C.FIELDS.slice(4)) { b.save(); b.translate(f.x, f.y); R(b, '#3f4d48', -48, -20, 96, 40, 12); A.rubble(b, f.x); b.restore(); }
    b = old;
  }
  // The far bank: forest, bog and mountains; what is not open yet lies in fog.
  function paintLands() {
    const h = C.SOUTH - SHORE; if (land.height < h * K) { land.width = C.EAST * K; land.height = h * K; } const old = b; b = land.getContext('2d'); b.setTransform(K, 0, 0, K, 0, -SHORE * K); b.lineCap = b.lineJoin = 'round'; const [bog, hill] = C.LANDS, wood = A.ground(b, 'forest'), wet = A.ground(b, 'bog'), snow = A.ground(b, 'snow'), path = A.ground(b, 'path');
    R(b, wood, 0, SHORE, C.EAST, bog - SHORE); R(b, '#24362f', 0, SHORE, C.EAST, 24); R(b, A.ground(b, 'water'), 0, SHORE, C.EAST, 20);
    // uneven edges between the lands
    const edge = (y, k) => { let d = `M0 ${y}`; for (let x = 0; x <= C.EAST; x += 50) d += `Q${x + 25} ${y - 24 - rnd(x + k) * 26} ${x + 50} ${y + (rnd(x + k + 9) - 0.5) * 16}`; return d + `V${C.SOUTH}H0Z`; };
    P(b, '#2c4a44', edge(bog - 6, 3)); P(b, wet, edge(bog + 4, 3)); P(b, '#7f93a8', edge(hill - 8, 5)); P(b, snow, edge(hill + 6, 5));
    for (const [c, w] of [['#3a3f3a', 60], [path, 52]]) S(b, c, w, `M500 2070V${bog + 20}M100 2370H640M500 2370L880 2440`); for (const [c, w] of [['#8b98ae', 58], [path, 50]]) S(b, c, w, `M500 ${hill - 8}V${C.SOUTH}M60 3530H500M280 3440H760`);
    if (C.has(s, 'road')) for (let y = 2100; y < C.SOUTH; y += 17) if (y < bog - 20 || y > hill + 20) for (let i = 0; i < 3; i++) R(b, ['#8d8796', '#9a94a3', '#827c8d'][(i + y) % 3], 477 + i * 16 + (y % 2) * 3, y, 14, 14, 4);
    // planks over the bog
    if (C.has(s, 'swamp')) for (const [x, y, w, q] of C.PLANKS) { const up = q > w; R(b, 'rgba(6,20,26,.4)', x - 14, y - 2, w + 28, q + 16, 6); const n = Math.floor((up ? q : w) / 15); for (let i = 0; i < n; i++) { const c = ['#7a5236', '#86603f', '#6f4a31'][Math.floor(rnd(i + x + y) * 3)]; if (up) R(b, c, x - 10 + rnd(i) * 4, y + i * 15, w + 16, 13, 2); else R(b, c, x + i * 15, y - 10 + rnd(i) * 4, 13, q + 16, 2); } }
    if (!C.has(s, 'swamp')) for (let i = 0; i < 5; i++) { b.save(); b.translate(450 + i * 26, 2640 + (i % 2) * 8); A.rubble(b, i + 4); b.restore(); }
    floorOf(88, 2230, 364, 190, C.has(s, 'forest')); floorOf(88, 3290, 364, 190, C.has(s, 'mountain')); if (!C.has(s, 'forest')) { b.save(); b.translate(660, 2278); A.rubble(b, 5); b.restore(); }
    for (let i = 12; i < C.BEDS.length; i++) if (!C.bedOpen(s, i)) { const q = C.BEDS[i]; b.save(); b.translate(q.x, q.y); A.rubble(b, i + 3); b.restore(); }
    b = old;
  }
  function paint() {
    if (C.has(s, 'bridge')) paintLands();
    if (C.has(s, 'crafts')) paintYard();
    const grass = A.ground(b, 'grass'); b.setTransform(K, 0, 0, K, 0, 0); R(b, grass, 0, 0, C.EAST, 930);
    // the city lies on cobbles, the river closes it
    R(b, A.ground(b, 'cobbles'), 0, 925, C.EAST, 1000); for (let i = 0; i < 60; i++) S(b, '#5b7a63', 1.8, `M${rnd(i + 70) * C.EAST} ${940 + rnd(i + 170) * 960}l-3 -6m3 6l1 -8m-1 8l5 -5`);
    R(b, '#2c4640', 57, 1742, 396, 131, 28); R(b, '#2c4640', 547, 1742, 396, 131, 28); R(b, grass, 60, 1745, 390, 125, 26); R(b, grass, 550, 1745, 390, 125, 26);
    R(b, '#565266', 0, 1893, C.EAST, 20); R(b, '#6f6a80', 0, 1888, C.EAST, 9, 2); R(b, A.ground(b, 'water'), 0, 1913, C.EAST, 160); R(b, 'rgba(10,14,34,.3)', 0, 1913, C.EAST, 9);
    for (let i = 0; i < 9; i++) if (C.has(s, 'bridge') || i < 2 || i === 7) { R(b, '#4a3022', 446, 1886 + i * 20, 108, 17, 2); R(b, i % 2 ? '#8a5f3e' : '#7a5236', 448, 1886 + i * 20, 104, 14, 2); } if (C.has(s, 'bridge')) for (const x of [440, 552]) R(b, '#5b3d2a', x, 1872, 8, 200, 2);
    // paths
    b.lineCap = 'round'; b.lineJoin = 'round'; for (const [c, w] of [['#4d4b4e', 66], [A.ground(b, 'path'), 58]]) { S(b, c, w, 'M500 930V640M500 660Q500 340 520 320H640M270 620H740M500 330H440'); S(b, c, w, 'M500 930V1890M70 1008H930M70 1164H930M100 1330H1000M100 1736H900'); }
    // the wall of the monastery with the gate
    for (const [x, w] of [[50, 390], [560, 390]]) { R(b, 'rgba(8,10,24,.35)', x, 905, w, 16, 4); R(b, '#565266', x, 868, w, 42, 4); R(b, '#6f6a80', x, 862, w, 12, 3); for (let i = 0; i * 30 < w - 20; i++) R(b, i % 2 ? '#625d74' : '#4f4b60', x + 6 + i * 30, 880 + (i % 2) * 12, 22, 9, 2); }
    for (const x of [50, 936]) { R(b, '#565266', x, 60, 14, 830); R(b, '#6f6a80', x, 60, 14, 820, 3); } R(b, '#565266', 50, 60, 900, 30, 4); R(b, '#6f6a80', 50, 54, 900, 14, 3); 
    for (const [y, h] of [[925, 365], [1372, 518]]) { R(b, 'rgba(8,10,24,.3)', 986, y, 5, h); R(b, '#565266', 991, y, 9, h); R(b, '#6f6a80', 994, y, 6, h, 2); } if (!C.has(s, 'crafts')) for (let i = 0; i < 4; i++) { b.save(); b.translate(980, 1296 + i * 22); A.rubble(b, i + 2); b.restore(); }
    if (!C.has(s, 'gate')) { R(b, '#4a3022', 458, 836, 84, 76, 4); R(b, '#77706a', 484, 834, 32, 82); for (const i of [0, 1, 4, 5]) R(b, i % 2 ? '#7a5236' : '#6b4730', 461 + i * 13.2, 840, 12, 70, 2); for (const y of [854, 890]) for (const x of [458, 516]) R(b, '#3a3946', x, y, 26, 6); } else for (const x of [452, 536]) R(b, '#6b4730', x, 836, 12, 84, 2);
    floorOf(88, 385, 364, 190, true); floorOf(88, 125, 364, 190, C.has(s, 'ward2')); floorOf(88, 675, 364, 180, C.has(s, 'ward3')); floorOf(570, 150, 350, 150, true); floorOf(88, 1350, 364, 180, C.has(s, 'clinic')); floorOf(632, 1345, 272, 112, C.has(s, 'fever'));
    for (const [id, y] of [['market', 1212], ['quay', 1612]]) if (!C.has(s, id)) for (let i = 0; i < 9; i++) { b.save(); b.translate(400 + i * 25, y + (i % 2) * 10); b.scale(1.3, 1.3); A.rubble(b, i + 21); b.restore(); }
    for (let i = 0; i < 12; i++) if (!C.bedOpen(s, i)) { const q = C.BEDS[i]; b.save(); b.translate(q.x, q.y); A.rubble(b, i + 3); b.restore(); }
    for (const p of C.POTS) if (p.y < C.H && !C.kindOpen(s, p.t)) { b.save(); b.translate(p.x, p.y + 8); A.rubble(b, p.t + 11); b.restore(); }
    for (let i = 0; i < C.PATCHES.length; i++) { const p = C.PATCHES[i]; if (p.y < C.H && !C.herbOpen(s, p.t)) { b.save(); b.translate(p.x, p.y); R(b, '#3f4d48', -46, -20, 92, 38, 10); A.rubble(b, i + 5); b.restore(); } }
  }

  // ---- hands: drag anywhere is a stick, a tap is a place to walk to, keys work too ----
  let stick = null, goal = null, stuck = 0; const keys = new Set(), dir = { x: 0, y: 0 };
  const world = (px, py) => ({ x: (px - vw / 2) / z + cx, y: (py - vh / 2) / z + cy });
  cv.addEventListener('pointerdown', (e) => { if (stick || scene) return; unlock(); try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ } stick = { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, on: false }; });
  cv.addEventListener('pointermove', (e) => { if (!stick || e.pointerId !== stick.id) return; stick.px = e.clientX; stick.py = e.clientY; const d = Math.hypot(stick.px - stick.x, stick.py - stick.y); if (d > 10) { stick.on = true; goal = null; } if (d > 58) { const k = 1 - 58 / d; stick.x += (stick.px - stick.x) * k; stick.y += (stick.py - stick.y) * k; } });
  const up = (e) => { if (!stick || e.pointerId !== stick.id) return; if (!stick.on && e.type === 'pointerup') { goal = world(e.clientX, e.clientY); stuck = 0; } stick = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const MOVE = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  addEventListener('keydown', (e) => { if (MOVE[e.code] && !scene && !e.ctrlKey && !e.metaKey) { unlock(); keys.add(e.code); goal = null; e.preventDefault(); } }); addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); stick = null; });
  function steer(dt) {
    dir.x = dir.y = 0; if (stick && stick.on) { const dx = stick.px - stick.x, dy = stick.py - stick.y, d = Math.hypot(dx, dy); if (d > 6) { const k = Math.min(1, d / 34) / d; dir.x = dx * k; dir.y = dy * k; } return; }
    for (const k of keys) { dir.x += MOVE[k][0]; dir.y += MOVE[k][1]; } if (keys.size) return;
    if (goal) { const to = C.route(s, goal), dx = to.x - s.x, dy = to.y - s.y, d = Math.hypot(dx, dy); if (Math.hypot(goal.x - s.x, goal.y - s.y) < 7 || stuck > 0.5) goal = null; else { dir.x = d ? dx / d : 0; dir.y = d ? dy / d : 0; const run = Math.hypot(s.x - (goal.px ?? 1e9), s.y - goal.py); if (run < 25 * dt) stuck += dt; else stuck = 0; goal.px = s.x; goal.py = s.y; } }
  }

  // ---- what happens on the screen ----
  const pops = [], sparks = []; let clock = 0, ring = 0, toastAt = 0, litAt = C.STREETS.map((_, i) => (i < C.streets(s) ? 1 : 0));
  const pop = (x, y, text, color) => pops.push({ x, y, text, color, a: 1 });
  const burst = (x, y, color, n) => { if (!calm) for (let i = 0; i < n; i++) sparks.push({ x, y: y - 20, vx: (Math.random() - 0.5) * 150, vy: -60 - Math.random() * 90, a: 1, color }); };
  function toast(text) { $('toast').textContent = text; $('toast').hidden = false; toastAt = clock + 6; }
  function react(list) {
    for (const e of list) {
      if (e.e === 'pick') { note(420 + (pitch = (pitch + 1) % 4) * 60, 0, 0.08); burst(e.x, e.y, A.HERB[e.t], 3); } else if (e.e === 'drop') { note(210, 0, 0.12, 0.08); burst(e.x, e.y, A.HERB[e.t], 4); } else if (e.e === 'take') note(620, 0, 0.1); else if (e.e === 'give') { note(520, 0, 0.14); note(780, 0.08, 0.2); burst(e.x, e.y, A.HERB[e.t], 10); } else if (e.e === 'healed') { note(659, 0, 0.2, 0.04); note(880, 0.1, 0.3, 0.04); pop(e.x, e.y - 40, '♥', '#ff9c8a'); } else if (e.e === 'call') { [523, 659, 988].forEach((f, i) => note(f, i * 0.08, 0.25)); pop(e.x, e.y - 60, `+${e.n}`, '#ffe08a'); burst(e.x, e.y, '#ffd98a', 16); } else if (e.e === 'tidy') { note(330, 0, 0.1, 0.05); burst(e.x, e.y, '#fff', 6); } else if (e.e === 'coins') { note(990, 0, 0.09); note(1320, 0.05, 0.14); pop(e.x, e.y - 30, `+${e.n}`, '#ffe08a'); } else if (e.e === 'reap') { note(400 + (pitch = (pitch + 1) % 4) * 50, 0, 0.08); burst(e.x, e.y, '#f2c04c', 3); } else if (e.e === 'load') { note(196, 0, 0.12, 0.08); burst(e.x, e.y, '#f2c04c', 3); } else if (e.e === 'feed') { note(440, 0, 0.14); note(660, 0.08, 0.22); burst(e.x, e.y, '#ffb45e', 10); } else if (e.e === 'join') { note(523, 0, 0.12); note(698, 0.1, 0.24); pop(e.x, e.y - 70, '!', '#ffe08a'); } else if (e.e === 'sold') { if (Math.abs(e.x - cx) < 700) note(880, 0, 0.08, 0.025); } else if (e.e === 'pay') { if (clock - payAt > 0.07) { payAt = clock; note(700 + Math.random() * 120, 0, 0.05, 0.03); } } else if (e.e === 'built') {
        [392, 523, 659, 784].forEach((f, i) => note(f, i * 0.09, 0.35)); burst(e.x, e.y, '#ffe08a', 26); paint(); store(); const p = C.PLOTS[e.id]; toast(p.who ? t(p.who) : e.id === 'bell' ? t('Колокол зазвонил на весь город!')  : `${t('Готово')}: ${t(p.name)}`); if (e.id === 'bell' || e.id === 'fire') { ring = 12; for (let i = 0; i < 6; i++) note(262, i * 1.6, 2.4, 0.1, 'sine'); }
      } else if (e.e === 'found') { [659, 784, 1047].forEach((f, i) => note(f, i * 0.09, 0.3)); burst(e.x, e.y, '#f58fb0', 18); toast(t('Нашлось! Отнеси: {name}', { name: t(Story.NAMES[e.id]) })); store(); } else if (e.e === 'street') { [330, 415, 494, 659].forEach((f, i) => note(f, i * 0.16, 0.6)); toast(t('Туман отступил: ещё одна улица ожила.')); }
    }
  }

  let cat = null, view = 'side', right = C.has(s, 'crafts') && s.y > C.CITY && s.y < C.H ? C.W : C.EAST, low = C.has(s, 'bridge') && s.x < C.EAST ? C.SOUTH : C.H;
  const DECOR = [[443, 918, 'pillar_left'], [557, 918, 'pillar_right'], [687, 186, 'bookcase', 20], [802, 186, 'cabinet', 20], [452, 1052, 'lamp', 9], [548, 1204, 'lamp', 9], [452, 1640, 'lamp', 9], [548, 1784, 'lamp', 9],
    [548, 1056, 'signpost', 10], [925, 1500, 'barrels', 34], [66, 1640, 'bush_violet', 20], [930, 1620, 'bush_green', 20], [585, 880, 'bush_violet', 20], [905, 850, 'bush_green', 20], [915, 520, 'rock_large', 24], [40, 1215, 'rock_small', 18]];
  const YARD = [[1000, 1300, 'pillar_right'], [1000, 1392, 'pillar_right'], [1450, 1302, 'lamp', 9], [1215, 1400, 'lamp', 9], [1545, 1600, 'lamp', 9], [1065, 1660, 'fence'], [1310, 1690, 'fence'], [1130, 1720, 'bush_violet', 20], [1390, 1760, 'bush_green', 20], [1770, 1400, 'barrels', 34], [1720, 1640, 'rock_large', 24]];
  // Trees and houses beyond the river: pines keep off the places where people get lost and where one walks.
  const FAR = [[190, 2174, 'cottage_moss', 54], [600, 3190, 'cottage_snow', 54], [760, 3210, 'townhouse_snow', 54], [900, 3230, 'barn_snow', 54], [930, 3330, 'lamp', 9], [452, 2470, 'lamp', 9], [548, 2210, 'lamp', 9], [452, 3260, 'lamp', 9], [548, 3500, 'lamp', 9], [560, 2130, 'signpost', 10], [420, 3140, 'rock_large', 24], [930, 3620, 'rock_large', 24], [610, 3620, 'rock_small', 18], [400, 3630, 'rock_small', 18]];
  for (let i = 0; i < 520; i++) {
    const x = 20 + rnd(i + 400) * 960, y = 2110 + rnd(i + 900) * 1580, n = y < 2620 ? (rnd(i) < 0.72 ? 'pine' : rnd(i) < 0.9 ? 'tree_autumn' : 'tree_green') : y > 3250 ? (rnd(i) < 0.7 ? 'pine_snow' : 'tree_snow') : null, clear = [...C.LOST, ...C.PATCHES, ...C.POTS, ...Object.values(C.PLOTS)];
    if (n && Math.abs(x - 500) > 75 && !(x < 480 && ((y > 2170 && y < 2460) || (y > 3230 && y < 3600))) && !(x > 540 && ((y > 3130 && y < 3560 && x < 900) || (y > 2190 && y < 2400 && x < 760))) && !clear.some((q) => Math.abs(q.x - x) < 70 && q.y - y < 90 && y - q.y < 150) && !FAR.some((q) => Math.abs(q[0] - x) < 62 && Math.abs(q[1] - y) < 44)) FAR.push([x, y, n, 22]);
  }
  const homeLit = (i) => Math.max(s.lit[i], i === 13 && C.has(s, 'clinic') ? 1 : 0, C.HOUSES[i].need === 'swamp' ? 0 : C.HOUSES[i].street >= 0 ? litAt[C.HOUSES[i].street] : C.has(s, 'bridge') ? 1 : 0);
  function draw(dt) {
    cx += (s.x - cx) * Math.min(1, dt * 7); cy += (s.y - 20 - cy) * Math.min(1, dt * 7); const hw = vw / 2 / z, hh = vh / 2 / z; right += ((C.has(s, 'crafts') && s.y > C.CITY && s.y < C.H ? C.W : C.EAST) - right) * Math.min(1, dt * 3); cx = Math.max(hw, Math.min(right - hw, cx)); low += ((C.has(s, 'bridge') && s.x < C.EAST ? C.SOUTH : C.H) - low) * Math.min(1, dt * 3); cy = Math.max(hh - 60 / z, Math.min(low - hh + (vw < 700 ? 70 / z : 0), cy)); if (hw * 2 > C.EAST) cx = Math.max(cx, C.EAST / 2);
    const k = z * dpr; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1f2a33'; g.fillRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, (vw / 2 - cx * z) * dpr, (vh / 2 - cy * z) * dpr); g.drawImage(base, 0, 0, C.EAST, C.H); const east = C.has(s, 'crafts'); if (east && cx + hw > C.EAST) g.drawImage(yard, C.EAST, NORTH, C.W - C.EAST, C.H - NORTH); const south = C.has(s, 'bridge') && cy + hh > SHORE; if (south) { R(g, '#2d4238', -200, SHORE, C.W + 400, C.SOUTH - SHORE); g.drawImage(land, 0, SHORE, C.EAST, C.SOUTH - SHORE); for (let i = 7; i < 10; i++) { R(g, '#4a3022', 446, 1886 + i * 20, 108, 17, 2); R(g, i % 2 ? '#8a5f3e' : '#7a5236', 448, 1886 + i * 20, 104, 14, 2); } } g.lineCap = g.lineJoin = 'round';
    const at = (x, y, f, o = {}) => { if (Math.abs(x - cx) > hw + 130 || y < cy - hh - 60 || y > cy + hh + 170) return; list.push({ y: o.sort ?? y, f: () => { g.save(); g.translate(x, y); if (o.flip < 0) g.scale(-1, 1); f(); g.restore(); } }); }, list = [];
    for (const id of C.offered(s)) plot(id);
    C.PATCHES.forEach((p, i) => { if (C.patchOpen(s, i)) { g.save(); g.translate(p.x, p.y); A.patch(g, p.t, s.patches[i].n); g.restore(); } });
    C.POTS.forEach((p, i) => { if (C.kindOpen(s, p.t)) at(p.x, p.y, () => A.pot(g, p.t, s.pots[i].brew > 0, s.pots[i].ready, clock)); });
    C.BEDS.forEach((q, i) => { if (!C.bedOpen(s, i)) return; const p = s.sick.find((r) => r.bed === i && (r.at === 'bed' || r.at === 'heal')); at(q.x, q.y, () => { A.bed(g, s.beds[i].dirty > 0, p, p && p.at === 'heal'); const n = Math.min(6, Math.ceil(s.beds[i].coins / 5)); for (let j = 0; j < n; j++) A.coin(g, -14 + (j % 3) * 14, 50 - Math.floor(j / 3) * 7); }, { sort: q.y + 22 }); });
    for (const p of s.sick) if (p.at !== 'bed' && p.at !== 'heal') at(p.x, p.y, () => A.person(g, p.look, clock + p.id, p.walk, p.at !== 'home'), { flip: p.dir });
    for (const id of Object.keys(s.helpers)) { const q = s.helpers[id]; at(q.x, q.y, () => A.helper(g, id, clock, q.walk, q.bag), { flip: q.dir }); }
    // what they have lost lies where it was dropped; the cat follows Till; the table waits in the yard
    for (const id of Object.keys(s.quest)) { const f = C.wish(s, id).need.find; if (f && !s.quest[id].found) at(f[0], f[1], () => { const k = calm ? 0.5 : 0.5 + Math.sin(clock * 3) * 0.5; O(g, `rgba(255,214,102,${0.16 + k * 0.16})`, 0, -6, 26 + k * 6, 20 + k * 4); A.thing(g, id); }); }
    if (C.perk(s, 'till', 2) && s.helpers.till) { const q = s.helpers.till; cat = cat || { x: q.x - 40, y: q.y, dir: 1 }; const dx = q.x - cat.x, dy = q.y + 6 - cat.y, d = Math.hypot(dx, dy), go = d > 44; if (go) { const v = Math.min(d - 40, 165 * dt); cat.x += dx / d * v; cat.y += dy / d * v; cat.dir = Math.sign(dx) || 1; } cat.rest = go ? 0 : (cat.rest || 0) + dt; at(cat.x, cat.y, () => A.cat(g, clock, go, cat.rest), { flip: cat.dir }); }
    if (C.perk(s, 'agata', 2)) at(745, 688, () => A.supper(g));
    at(500, 750, () => A.thingOf(g, 'well', 38), { sort: 735 }); at(500, 120, () => A.chapel(g, C.has(s, 'bell'), ring > 0 && !calm, clock));
    for (const [x, y, name, r] of DECOR) at(x, y, () => A.thingOf(g, name, r));
    if (s.walk) view = Math.abs(dir.x) > Math.abs(dir.y) * 0.7 ? 'side' : dir.y < 0 ? 'back' : 'front'; at(s.x, s.y, () => A.healer(g, clock, s.walk, s.bag, view), { flip: view === 'side' ? s.dir || 1 : 1 });
    const n = C.streets(s); litAt = litAt.map((v, i) => Math.min(1, v + (i < n ? dt * 0.5 : 0))); C.HOUSES.forEach((h, i) => { if (h.y < C.H || south) at(h.x, h.y, () => A.house(g, i, homeLit(i) > 0.5)); });
    for (const [x, y] of [[572, 500], [905, 660], [610, 830], [905, 390]]) at(x, y, () => A.tree(g, false)); for (const [x, y] of [[20, 300], [982, 520], [30, 1560], [965, 1250], [20, 1250]]) at(x, y, () => A.tree(g, n < 6)); for (const x of [78, 430, 590, 745, 905]) at(x, x % 2 ? 1868 : 1874, () => A.tree(g, false, x < 500 ? 'blossom' : 'green'));
    at(600, 1536, () => A.thingOf(g, 'fountain', 54), { sort: 1520 }); if (C.has(s, 'shop')) at(590, 1334, () => A.thingOf(g, 'stall_potions', 52));
    if (east) {
      C.FIELDS.forEach((f, i) => { if (C.fieldOpen(s, f.t)) at(f.x, f.y, () => A.field(g, f.t, s.fields[i].n), { sort: f.y - 4 }); });
      for (const q of C.SHOPS) at(q.x, q.y, () => { A.shop(g, q.id, C.has(s, q.id)); if (C.has(s, q.id)) for (let i = 0; i < Math.min(6, s.shops[q.id].ready); i++) { g.save(); g.translate(-40 + i * 16, 20 + (i % 2) * 5); A.good(g, q.out); g.restore(); } });
      at(C.STALL.x, C.STALL.y, () => { A.thingOf(g, C.has(s, 'stall') ? 'market_stall' : 'market_stall_ruin', 58); const n = Math.min(6, Math.ceil(s.till / 12)); for (let j = 0; j < n; j++) A.coin(g, -72 + (j % 3) * 14, 20 - Math.floor(j / 3) * 7); }); at(1640, 1800, () => A.shop(g, 'garden', C.has(s, 'kitchen')));
      for (const p of s.buyers) at(p.x, p.y, () => A.person(g, p.look, clock + p.id, p.walk, false), { flip: p.dir }); for (const id of Object.keys(s.crew)) { const q = s.crew[id]; at(q.x, q.y, () => A.helper(g, id, clock, q.walk, q.bag), { flip: q.dir }); }
      for (const [x, y, name, r] of YARD) at(x, y, () => A.thingOf(g, name, r)); if (C.has(s, 'fair')) for (const x of [1080, 1265, 1495, 1740]) at(x, 1296, () => A.thingOf(g, 'banner', 16));
      for (const [x, y, kind] of [[1060, 1060], [1265, 1090], [1495, 1080], [1740, 1100], [1330, 1010], [1100, 960], [1600, 980], [1330, 1840, 1], [1480, 1850], [1760, 1700], [1060, 1800, 1], [1750, 1868]]) at(x, y, () => A.tree(g, false, kind ? 'blossom' : 'green'));
    }
    if (south) {
      for (const [x, y, name, r] of FAR) at(x, y, () => A.thingOf(g, name, r)); at(500, 3650, () => A.thingOf(g, C.has(s, 'fire') ? 'beacon_lit' : 'beacon', 40));
      if (s.sick.some((p) => p.at === 'lost')) for (const p of s.sick) if (p.at === 'lost') { const k = calm ? 0.5 : (clock * 0.6 + p.id * 0.3) % 1; g.strokeStyle = `rgba(255,224,138,${0.7 * (1 - k)})`; g.lineWidth = 2.5; g.beginPath(); g.ellipse(p.x, p.y, 20 + k * 34, 10 + k * 16, 0, 0, 7); g.stroke(); }
    }
    // the healed walk about the streets that have come back to life
    for (let i = 0; i < Math.min(n, 6); i++) { const [y, from, to] = [[1012, 100, 440], [1168, 560, 900], [1172, 120, 440], [1016, 570, 890], [1168, 640, 930], [1012, 60, 380]][i], len = to - from, k = (clock * 34 + i * 97) % (len * 2), back = k > len; at(from + (back ? len * 2 - k : k), y, () => A.person(g, i + 1, clock + i, !calm, false), { flip: back ? -1 : 1 }); }
    list.sort((a, q) => a.y - q.y); for (const q of list) q.f();

    // dusk, lamps, fog
    const flakes = south && !calm ? 60 : 0;
    const light = C.has(s, 'bell') ? 0.08 : 0.3 - n * 0.02; g.fillStyle = `rgba(18,22,64,${light})`; g.fillRect(-200, -200, C.W + 400, C.SOUTH + 400); g.globalCompositeOperation = 'lighter'; const lamp = (x, y, r, a = 0.6) => { g.globalAlpha = a * (calm ? 1 : 0.94 + Math.sin(clock * 6 + x) * 0.06); g.drawImage(glow, x - r, y - r, r * 2, r * 2); };
    for (const [y, on] of [[365, true], [105, C.has(s, 'ward2')], [655, C.has(s, 'ward3')]]) if (on) for (const x of [208, 332]) lamp(x, y + 6, 105); for (const x of [686, 805]) lamp(x, 135, 100); for (const x of [437, 563]) lamp(x, 874, 85, 0.6); for (const [x, y] of [[452, 980], [548, 1132], [452, 1568], [548, 1712]]) lamp(x, y, 80, 0.7); C.POTS.forEach((p, i) => { if (s.pots[i].brew > 0) lamp(p.x, p.y + 10, 75, 0.8); }); C.HOUSES.forEach((h, i) => { const v = homeLit(i); if (v > 0) lamp(h.x, h.y - 34, 85, v * 0.45); }); if (C.has(s, 'clinic')) for (const x of [208, 332]) lamp(x, 1336, 105); if (C.has(s, 'fever')) for (const x of [724, 812]) lamp(x, 1331, 95); if (C.has(s, 'shop')) lamp(590, 1290, 90); if (east) { for (const [x, y] of [[1450, 1230], [1215, 1328], [1545, 1528], [1000, 1262], [1000, 1354]]) lamp(x, y, 80, 0.7); for (const q of C.SHOPS) if (C.has(s, q.id)) lamp(q.x, q.y - 30, 95, s.shops[q.id].busy > 0 ? 0.75 : 0.4); if (C.has(s, 'stall')) lamp(1735, 1405, 80, 0.7); } if (south) { for (const [x, y, name] of FAR) if (name === 'lamp') lamp(x, y - 72, 80, 0.7); else if (name.endsWith('_snow') && name[0] !== 'p' && name[1] !== 'r') lamp(x, y - 30, 85, 0.45); if (C.has(s, 'forest')) for (const x of [208, 332]) lamp(x, 2216, 105); if (C.has(s, 'mountain')) for (const x of [208, 332]) lamp(x, 3276, 105); if (C.has(s, 'fire')) { lamp(500, 3610, 230, 0.4); } } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    C.HOUSES.forEach((h, i) => { const v = homeLit(i); if (v < 1) for (let k = 0; k < 3; k++) cloud(h.x + Math.sin(clock * 0.3 + k * 2 + i) * 26 + (k - 1) * 46, h.y - 14 - (k % 2) * 24, 76, 32, 0.24 * (1 - v)); });
    // the parts of the city that are still closed lie in deep fog
    const deep = !C.has(s, 'gate') ? 1060 : !C.has(s, 'market') ? 1225 : !C.has(s, 'quay') ? 1625 : 0; if (deep) { const gr = g.createLinearGradient(0, deep, 0, deep + 170); gr.addColorStop(0, 'rgba(92,100,128,0)'); gr.addColorStop(1, 'rgba(78,86,114,1)'); g.fillStyle = gr; g.fillRect(-200, deep, C.EAST + 200, C.H - deep + 300); for (let k = 0; k < 9; k++) cloud(k * 125 + Math.sin(clock * 0.25 + k) * 40, deep + 60 + (k % 3) * 30, 130, 46, 0.3); }

    if (south) {
      // each hut that has light again drives away some of the fog of the bog; closed lands lie in deep fog
      const huts = C.HOUSES.map((h, i) => i).filter((i) => C.HOUSES[i].need === 'swamp'), dim = C.has(s, 'swamp') ? 1 - huts.reduce((a, i) => a + s.lit[i], 0) / huts.length : 0; if (dim > 0) for (let k = 0; k < 16; k++) cloud((k * 173 % 1000) + Math.sin(clock * 0.2 + k) * 50, 2700 + (k * 97 % 380), 150, 46, 0.2 * dim);
      const shut = !C.has(s, 'forest') ? 2460 : !C.has(s, 'swamp') ? 2650 : !C.has(s, 'mountain') ? 3130 : 0; if (shut) { const gr = g.createLinearGradient(0, shut, 0, shut + 170); gr.addColorStop(0, 'rgba(92,100,128,0)'); gr.addColorStop(1, 'rgba(78,86,114,1)'); g.fillStyle = gr; g.fillRect(-200, shut, C.W + 400, C.SOUTH - shut + 300); for (let k = 0; k < 9; k++) cloud(k * 125 + Math.sin(clock * 0.25 + k) * 40, shut + 60 + (k % 3) * 30, 130, 46, 0.3); }
      if (C.has(s, 'mountain')) for (let i = 0; i < flakes; i++) { const y = 3130 + ((rnd(i) * 560 + clock * (22 + rnd(i + 5) * 20)) % 560); O(g, 'rgba(255,255,255,.75)', rnd(i + 50) * 1000 + Math.sin(clock + i) * 14, y, 1.4 + rnd(i + 9) * 1.6); }
      if (C.has(s, 'swamp')) for (let i = 0; i < flakes / 3; i++) { g.globalAlpha = 0.35 + Math.sin(clock * 2 + i * 1.7) * 0.35; O(g, '#e9f59a', rnd(i + 80) * 1000 + Math.sin(clock * 0.5 + i) * 30, 2680 + rnd(i + 120) * 400 + Math.cos(clock * 0.7 + i) * 18, 2.4); } g.globalAlpha = 1;
    }

    // over everything: what the sick ask for, progress, the way
    for (const id of C.offered(s)) price(id);
    C.BEDS.forEach((q, i) => { const w = C.wants(s, i); if (w >= 0) ask(q.x, q.y - 52, i, w); if (s.beds[i].dirty > 0 && s.beds[i].dirty < C.TIDY) bar(q.x, q.y - 54, 1 - s.beds[i].dirty / C.TIDY, '#fff'); const p = s.sick.find((r) => r.bed === i && r.at === 'heal'); if (p) bar(q.x, q.y - 54, 1 - p.left / (p.full || C.HEAL), '#7fe0a0'); });
    for (const c of s.calls) { const h = C.HOUSES[c.house]; ask(h.x, h.y - 112, c.house, c.t); }
    if (east) {
      const box = (x, y, list) => list.forEach(([t, n], k) => { const q = x + (k - (list.length - 1) / 2) * 38; R(g, '#261c2acc', q - 17, y - 17, 34, 32, 9); g.save(); g.translate(q - 2, y + 12); g.globalAlpha = n ? 1 : 0.4; A.good(g, t); g.restore(); label(String(n), q + 11, y + 13, 12, '#fff'); });
      for (const q of C.SHOPS) if (C.has(s, q.id)) { const w = s.shops[q.id]; box(q.x, q.y - 128, q.in.map((t) => [t, w.in[t] || 0])); if (w.busy > 0) bar(q.x, q.y - 108, 1 - w.busy / q.time, '#ffd98a'); }
      if (C.has(s, 'stall')) box(C.STALL.x, C.STALL.y - 112, C.onSale(s).map((t) => [t, s.shelf[t] || 0]));
      for (const p of s.buyers) if (p.at === 'line' && !p.walk) { const y = p.y - 78; g.save(); g.translate(p.x, y); R(g, '#fff7e2', -16, -27, 32, 30, 11); P(g, '#fff7e2', 'M-5 2H5L0 9Z'); A.good(g, p.t); g.restore(); }
    }
    for (const p of s.sick) if (p.fed && p.bed >= 0) { const q = C.BEDS[p.bed]; g.save(); g.translate(q.x + 24, q.y + 6); A.good(g, 4); g.restore(); }
    // a pot for two herbs shows which one it lacks
    C.POTS.forEach((p, i) => { const need = C.KINDS[i].herbs; if (need.length > 1 && C.kindOpen(s, i)) need.forEach((h, k) => { const x = p.x - 18 + k * 36; R(g, '#261c2acc', x - 15, p.y - 98, 30, 28, 8); g.save(); g.translate(x, p.y - 74); g.globalAlpha = s.pots[i].in[h] ? 1 : 0.4; A.herb(g, h); g.restore(); label(String(s.pots[i].in[h] || 0), x + 11, p.y - 73, 11, '#fff'); }); });
    C.POTS.forEach((p, i) => { if (s.pots[i].brew > 0) bar(p.x, p.y - 58, 1 - s.pots[i].brew / C.BREW, A.HERB[p.t]); });
    for (let i = sparks.length - 1; i >= 0; i--) { const q = sparks[i]; q.a -= dt * 1.7; if (q.a <= 0) { sparks.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 260 * dt; g.globalAlpha = q.a; O(g, q.color, q.x, q.y, 3); }
    for (let i = pops.length - 1; i >= 0; i--) { const q = pops[i]; q.a -= dt * 0.8; q.y -= dt * 34; if (q.a <= 0) { pops.splice(i, 1); continue; } g.globalAlpha = Math.min(1, q.a * 2); label(q.text, q.x, q.y, 20, q.color); } g.globalAlpha = 1;
    for (const id of Object.keys(s.helpers)) { const m = C.mood(s, id), q = s.helpers[id]; if (m) heart(q.x, q.y - 86 + (calm ? 0 : Math.sin(clock * 3) * 3), m === 'done'); }
    const e = scene ? null : C.errand(s); if (e) { const to = C.route(s, e), dx = to.x - s.x, dy = to.y - s.y, d = Math.hypot(dx, dy); if (Math.hypot(e.x - s.x, e.y - s.y) > 150 && d > 8) { g.save(); g.translate(s.x + dx / d * 88, s.y - 24 + dy / d * 88); g.rotate(Math.atan2(dy, dx) - Math.PI / 2); g.scale(0.85, 0.85); P(g, '#33262a', 'M-15 -10H15L0 18Z'); P(g, '#f58fb0', 'M-10 -7H10L0 12Z'); g.restore(); } }
    const h = C.hint(s); if (h && Math.hypot(h.x - s.x, h.y - s.y) > 30) { const y = h.y - 74 + (calm ? 0 : Math.sin(clock * 5) * 6); g.save(); g.translate(h.x, y - (h.why === 'give' ? 26 : h.why === 'call' ? 90 : 0)); P(g, '#33262a', 'M-15 -19H15L0 9Z'); P(g, '#ffd566', 'M-10 -16H10L0 4Z'); g.restore(); const to = C.route(s, h), dx = to.x - s.x, dy = to.y - s.y, d = Math.hypot(dx, dy); if (Math.hypot(h.x - s.x, h.y - s.y) > 150 && d > 8) { g.save(); g.translate(s.x + dx / d * 48, s.y - 18 + dy / d * 48); g.rotate(Math.atan2(dy, dx)); P(g, '#33262a', 'M-7 -11L15 0L-7 11Z'); P(g, '#ffd566', 'M-4 -7L10 0L-4 7Z'); g.restore(); } }
    if (stick && stick.on) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 0.35; O(g, '#fff', stick.x, stick.y, 46); g.globalAlpha = 0.8; O(g, '#fff', stick.px, stick.py, 21); g.globalAlpha = 1; }
    return h;
  }
  function cloud(x, y, w, h, a) { g.fillStyle = `rgba(140,150,176,${a})`; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill(); }
  function ask(x, y, i, w) { y += calm ? 0 : Math.sin(clock * 3 + i) * 2; g.save(); g.translate(x, y); R(g, '#fff7e2', -17, -29, 34, 32, 11); P(g, '#fff7e2', 'M-5 2H5L0 9Z'); g.translate(0, -1); g.scale(1.15, 1.15); A.potion(g, w); g.restore(); }
  // somebody wants to talk: an empty heart asks, a full one waits for the news
  function heart(x, y, full) { g.save(); g.translate(x, y); R(g, '#fff7e2', -16, -16, 32, 29, 11); P(g, '#fff7e2', 'M-5 11H5L0 19Z'); const d = 'M0 8C-16 -3 -8 -14 0 -6C8 -14 16 -3 0 8Z'; if (full) P(g, '#e0527f', d); S(g, '#e0527f', 2.6, d); g.restore(); }
  function label(text, x, y, size, color) { g.font = `800 ${size}px "Trebuchet MS", system-ui, sans-serif`; g.textAlign = 'center'; g.lineWidth = size / 4; g.strokeStyle = '#261c2a'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y); }
  function bar(x, y, k, c) { R(g, '#261c2acc', x - 23, y, 46, 8, 4); if (k > 0.06) R(g, c, x - 21, y + 2, 42 * Math.min(1, k), 4, 2); }
  function plot(id) {
    const p = C.PLOTS[id], full = C.cost(s, id), paid = s.paid[id] || 0, ok = s.coins >= full - paid; g.save(); g.translate(p.x, p.y); g.globalAlpha = 0.9; O(g, ok ? '#ffd56640' : '#1f1a2a66', 0, 0, 38, 24); g.lineWidth = 3; g.setLineDash([9, 7]); g.strokeStyle = ok ? '#ffd566' : '#cfc3e0'; g.beginPath(); g.ellipse(0, 0, 38, 24, 0, 0, 7); g.stroke(); g.setLineDash([]);
    if (s.stand && s.stand.id === id && s.coins > 0 && s.stand.t < C.STAND) { g.lineWidth = 5; g.strokeStyle = '#fff7e2'; g.beginPath(); g.ellipse(0, 0, 30, 18, 0, -Math.PI / 2, -Math.PI / 2 + s.stand.t / C.STAND * 6.283); g.stroke(); }
    if (paid) { g.lineWidth = 5; g.strokeStyle = '#7fe0a0'; g.beginPath(); g.ellipse(0, 0, 38, 24, 0, -Math.PI / 2, -Math.PI / 2 + paid / full * 6.283); g.stroke(); } g.globalAlpha = 1; g.restore();
  }
  // The price and the name stay above houses and people.
  function price(id) { const p = C.PLOTS[id], left = C.cost(s, id) - (s.paid[id] || 0), ok = s.coins >= left; g.save(); g.translate(p.x, p.y); const wide = String(left).length * 4.8; A.coin(g, -wide - 4, -1, 6.5); label(String(left), 7, 6, 17, ok ? '#ffe9a8' : '#e6dff0'); label(t(p.name), 0, 42, 13, '#f3ecff'); g.restore(); }

  // ---- conversations: only when asked for; the hospital holds still meanwhile ----
  let scene = null, beside = null;
  const whoNear = () => Object.keys(s.helpers).filter((id) => C.mood(s, id) && Math.hypot(s.helpers[id].x - s.x, s.helpers[id].y - s.y) < 100).sort((a, q) => Math.hypot(s.helpers[a].x - s.x, s.helpers[a].y - s.y) - Math.hypot(s.helpers[q].x - s.x, s.helpers[q].y - s.y))[0] || null;
  function portrait(who) { const f = $('face').getContext('2d'); f.clearRect(0, 0, 192, 192); A.face(f, who, 192); }
  function speak() {
    const { id, how, q } = scene, lines = q[how], [who, text] = lines[scene.i], end = scene.i === lines.length - 1, w = who === 'me' ? 'me' : id; portrait(w); $('who').textContent = t(Story.NAMES[w]); $('line').textContent = t(text);
    $('gift').hidden = !end; if (end) $('gift').textContent = t(how === 'ask' ? q.task : q.perk); $('on').textContent = t(!end ? 'Дальше' : how === 'ask' ? 'Помогу' : 'Закрыть'); note(w === 'me' ? 247 : 330, 0, 0.12, 0.04);
  }
  function talk() { if (scene || !beside) return; unlock(); scene = { id: beside, how: C.mood(s, beside), q: C.wish(s, beside), i: 0 }; keys.clear(); stick = goal = null; $('talk').hidden = $('hint').hidden = $('toast').hidden = true; $('scene').hidden = false; speak(); $('on').focus({ preventScroll: true }); }
  function shut() { scene = null; $('scene').hidden = true; $('hint').hidden = false; last = performance.now(); cv.focus({ preventScroll: true }); }
  $('talk').onclick = talk;
  $('on').onclick = () => {
    if (!scene) return; if (++scene.i < scene.q[scene.how].length) return speak(); const { id, how } = scene, at = s.helpers[id];
    if (how === 'ask') C.agree(s, id); else if (C.thank(s, id)) { [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.1, 0.4)); burst(at.x, at.y, '#f58fb0', 26); } store(); shut();
  };
  addEventListener('keydown', (e) => { if (scene) { if (e.code === 'Escape') shut(); } else if ((e.code === 'KeyE' || (e.code === 'Enter' && document.activeElement === cv)) && beside && !e.repeat) { e.preventDefault(); talk(); } });
  function wishes() {
    const now = Object.keys(s.quest).map((id) => ({ id, p: C.progress(s, id), q: C.wish(s, id) })).sort((a, q) => (q.p.n >= q.p.of) - (a.p.n >= a.p.of)).slice(0, 3).map(({ id, p, q }) => (p.n >= p.of ? t('Вернись: {name}', { name: t(Story.NAMES[id]) }) : t(q.task) + (p.of > 1 ? ` ${p.n}/${p.of}` : '')));
    if (now.join('|') !== $('wishes').dataset.now) { $('wishes').dataset.now = now.join('|'); $('wishes').replaceChildren(...now.map((x) => { const li = document.createElement('li'); li.textContent = x; return li; })); }
    beside = scene ? null : whoNear(); $('talk').hidden = !beside; if (beside) put($('talk'), t('Поговорить: {name}', { name: t(Story.NAMES[beside]) }));
  }

  // ---- the words ----
  const WHY = { build: 'Встань на круг, чтобы построить', coins: 'Забери монеты у кровати', give: 'Отнеси отвар больному', call: 'Отнеси отвар в дом, где просят помощи', tidy: 'Подойди к кровати и перестели её', take: 'Возьми отвар у котла', drop: 'Отнеси травы к котлу', pick: 'Нарви трав', reap: 'Собери урожай', fetch: 'Забери готовое', load: 'Отнеси это в мастерскую', shelf: 'Отнеси товар на прилавок', till: 'Забери выручку у прилавка', seek: 'Подойди к заблудившемуся', lead: 'Веди его к свободной кровати в приюте' };
  const put = (e, v) => { if (e.textContent !== v) e.textContent = v; };
  let slow = 0, kept = 0, last = performance.now(), moved = false;
  function words(h) {
    put($('coins'), String(s.coins)); const n = C.streets(s), next = C.STREETS[n]; put($('town'), n >= C.STREETS.length ? t('Город здоров') : t('Вылечено {a}, следующая улица на {b}', { a: s.healed, b: next }));
    put($('hint'), !moved ? t('Тяни пальцем или мышью, чтобы идти. Остальное лекарь делает сам.') : h ? t(WHY[h.why]) : t('Всё сделано. Подожди следующего больного.')); if (clock > toastAt) $('toast').hidden = true;
  }
  function tick(now) {
    requestAnimationFrame(tick); const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; // a frame may be stamped earlier than the click that closed a conversation
    if (document.hidden) return; clock += dt; ring = Math.max(0, ring - dt); if (scene) { draw(0); return; } steer(dt); if (dir.x || dir.y) moved = true;
    react(C.step(s, dir, dt)); const h = draw(dt); if (now - slow > 120) { slow = now; words(h); wishes(); } if (now - kept > 3000) { kept = now; store(); }
  }
  addEventListener('pagehide', store); addEventListener('resize', resize); const mute = () => $('btn-sound').setAttribute('aria-pressed', String(sound)); $('btn-sound').onclick = () => { sound = !sound; try { localStorage.setItem('healer.audio', sound ? '1' : '0'); } catch { /* private mode */ } unlock(); mute(); note(660); };
  if (s.healed) moved = true; I18n.translateDOM(); $('tools').append(I18n.toggle('tool'), GameNav.home('tool')); mute(); resize();
  // For the smoke test: where things are on the screen and what the arrow points at.
  self.HealerGame = { lost: () => [s, ...s.sick, ...s.buyers, ...Object.values(s.helpers), ...Object.values(s.crew)].filter((q) => !Number.isFinite(q.x + q.y)).length, line: () => s.sick.filter((q) => q.at === 'line' && !q.walk).length, hint: () => { const q = C.hint(s), h = q && { ...C.route(s, q), why: q.why }; return h && { x: (h.x - cx) * z + vw / 2, y: (h.y - cy) * z + vh / 2, why: h.why }; }, me: () => ({ x: (s.x - cx) * z + vw / 2, y: (s.y - cy) * z + vh / 2 }), stick: () => stick || { x: 0, y: 0 } };
  A.load().then(() => { paint(); last = performance.now(); requestAnimationFrame(tick); }, () => { $('hint').textContent = t('Рисунки не загрузились. Обнови страницу.'); });
})();
