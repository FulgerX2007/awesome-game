'use strict';
// The loop, the hands and the saves of «Дальний поезд».
(function () {
  const C = TrainCore, Snd = TrainAudio, t = I18n.t;
  const KEY = 'train.sketch.v1';
  const $ = (id) => document.getElementById(id);
  const canvas = $('view'), scene = TrainScene.create(canvas);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // ---- state ----
  function load() { try { return C.normalize(JSON.parse(localStorage.getItem(KEY)), Date.now()); } catch { return C.newState(Date.now()); } }
  const state = load();
  let saveTimer = 0;
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: the wagon lives until the tab closes */ } };
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(store, 300); }
  addEventListener('pagehide', store);

  // ---- the view ----
  let W = 0, H = 0, inside = 0, wantIn = false, panIn = 0, panOut = 0, wet = state.rain ? 1 : 0, fast = false, selected = null;
  let clock = 0, last = 0, lastInput = 0, tray = 150;
  function resize() { W = innerWidth; H = innerHeight; scene.resize(W, H, Math.min(2, devicePixelRatio || 1)); measure(); wake(); }
  function measure() { const el = $('inside'); if (!el.hidden) tray = el.offsetHeight + 34; }
  const nowHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
  const hour = () => (state.hour === null ? nowHour() : state.hour);

  function enter(v) {
    if (v === wantIn) return;
    wantIn = v; select(null); if (v) panIn = 0;
    $('outside').hidden = v; $('inside').hidden = !v; $('time').hidden = true; $('btn-time').setAttribute('aria-expanded', 'false');
    canvas.dataset.place = v ? 'inside' : 'outside'; measure();
  }

  // ---- things in motion: a thing in the hand, and things falling into place ----
  let drag = null; // { id, gx, gy, x, y, fresh, moved }
  const falls = new Map(); // id → { dx, dy, at }
  const NONE = { dx: 0, dy: 0, s: 1 };
  function lift(it) {
    const root = it.on !== null && drag && it.on === drag.id ? C.find(state, it.on) : it;
    if (drag && drag.moved && root && root.id === drag.id) return { dx: drag.x - root.x, dy: drag.y - root.y, s: 1.03 };
    const f = falls.get(it.id) || falls.get(it.on);
    if (!f) return NONE;
    const p = (clock - f.at) / 0.42;
    if (p >= 1) return NONE;
    const k = p < 0.5 ? 1 - (p / 0.5) ** 2 : Math.sin((p - 0.5) * 2 * Math.PI) * 0.06;
    return { dx: f.dx * (1 - Math.min(1, p * 2)), dy: f.dy * k, s: p > 0.5 ? 1 + Math.sin((p - 0.5) * 2 * Math.PI) * 0.045 : 1 };
  }

  // ---- the dog ----
  const dog = { x: 170, dir: 1, pose: 'sleep', happy: 0, target: C.dogSpot(state).x, wait: 0 };
  dog.x = dog.target;
  const hearts = [];
  function think() { dog.target = C.dogSpot(state).x; if (Math.abs(dog.target - dog.x) > 14) dog.wait = Math.max(dog.wait, 1.4); }
  function moveDog(dt) {
    if (dog.happy > 0) { dog.happy -= dt; dog.pose = 'sit'; return; }
    const d = dog.target - dog.x;
    if (Math.abs(d) < 3) { if (dog.pose === 'walk') { dog.pose = 'sit'; dog.wait = 1.6; } else if ((dog.wait -= dt) <= 0) dog.pose = 'sleep'; return; }
    if (dog.wait > 0) { dog.wait -= dt; dog.pose = 'sit'; return; }
    dog.pose = 'walk'; dog.dir = Math.sign(d); dog.x += Math.sign(d) * Math.min(Math.abs(d), 27 * dt);
  }
  function pet() { dog.happy = 2.6; dog.wait = 1.5; for (let i = 0; i < 3; i++) hearts.push({ x: dog.x + dog.dir * 8 + (i - 1) * 7, y: -30 - i * 3, s: 0.8 + i * 0.12, a: 1 + i * 0.25 }); Snd.note(3); }

  // ---- lamps ----
  const HALO = { stove: 30, floorlamp: 30, desklamp: 20, lantern: 26, garland: 0 };
  function lamps() {
    const out = [];
    for (const it of state.items) {
      const l = C.CATALOG[it.type].light; if (!l || !it.lit) continue;
      const m = lift(it), x = it.x + m.dx, y = it.y + m.dy;
      if (it.type === 'garland') { for (const d of [-45, 0, 45]) out.push({ x: x + d, y: y + l[1], r: 74, k: 0.5, halo: 24 }); continue; }
      const k = it.type === 'stove' ? 0.92 + Math.sin(clock * 9) * 0.035 + Math.sin(clock * 13.7) * 0.03 : 0.9;
      out.push({ x: x + l[0] * (it.flip ? -1 : 1), y: y + l[1], r: l[2], k, halo: HALO[it.type] });
    }
    return out;
  }

  // ---- the loop ----
  function tick(ms) {
    requestAnimationFrame(tick);
    // Left alone, the picture runs at half rate: it is meant to stay open all day.
    if (document.hidden || (ms - last < 28 && performance.now() - lastInput > 20000 && Math.abs(inside - (wantIn ? 1 : 0)) < 0.001)) return;
    const dt = Math.min(0.1, (ms - last) / 1000 || 0.016); last = ms; clock += dt;
    if (fast) { state.hour = ((state.hour === null ? nowHour() : state.hour) + dt * 24 / 180) % 24; }
    const goal = wantIn ? 1 : 0; inside += Math.sign(goal - inside) * Math.min(Math.abs(goal - inside), dt / (calm.matches ? 0.01 : 1.15));
    wet += ((state.rain ? 1 : 0) - wet) * Math.min(1, dt * 0.9);
    moveDog(dt);
    for (let i = hearts.length - 1; i >= 0; i--) { const p = hearts[i]; p.y -= dt * 11; p.a -= dt * 0.6; if (p.a <= 0) hearts.splice(i, 1); }
    const stove = state.items.find((it) => it.type === 'stove' && it.lit), radio = state.items.some((it) => it.type === 'radio' && it.lit);
    const pace = calm.matches ? 0.3 : 1;
    scene.frame(state, {
      D: C.distance(state, Date.now()) * pace, light: C.light(hour(), wet), wet, t: clock, dt, inside, panOut, panIn, tray,
      lamps: lamps(), lift, held: drag && drag.moved ? C.find(state, drag.id) : null, dog: { ...dog, happy: dog.happy > 0 }, hearts, stove,
      name: t('ДАЛЬНИЙ'), sleeper: t('СПАЛЬНЫЙ'), sway: calm.matches ? 0 : 1, pace,
    });
    Snd.mood({ rain: wet, fire: !!stove, radio, inside });
    placeMenu(); panel(ms);
    document.body.classList.toggle('idle', !wantIn && $('time').hidden && performance.now() - lastInput > 7000);
  }
  let panelAt = 0;
  function panel(ms) {
    if (ms - panelAt < 250) return; panelAt = ms;
    const h = hour(), text = `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
    $('status').textContent = `${t(C.landName(scene.view.D))}, ${text}`; $('hour-text').textContent = text;
    if (document.activeElement !== $('hour') || state.hour === null || fast) $('hour').value = h;
    $('btn-now').setAttribute('aria-pressed', String(state.hour === null)); $('btn-fast').setAttribute('aria-pressed', String(fast)); $('btn-rain').setAttribute('aria-pressed', String(state.rain));
  }
  const wake = () => { lastInput = performance.now(); };

  // ---- hands ----
  function hit(px, py) {
    const p = scene.toWagon(px, py), z = scene.view.z;
    if (Math.abs(p.x - dog.x) < 17 && p.y > -26 && p.y < 5) return 'dog';
    const list = C.drawOrder(state).reverse();
    for (const it of list) {
      const c = C.CATALOG[it.type], px2 = Math.max(0, (34 / z - c.w) / 2), py2 = Math.max(0, (34 / z - c.h) / 2);
      const [y0, y1] = c.kind === 'wall' ? [it.y - c.h / 2, it.y + c.h / 2] : c.kind === 'ceil' ? [it.y, it.y + c.h] : c.kind === 'flat' ? [it.y - 7, it.y + 6] : [it.y - c.h, it.y];
      if (Math.abs(p.x - it.x) <= c.w / 2 + px2 && p.y >= y0 - py2 && p.y <= y1 + py2) return it;
    }
    return null;
  }
  let press = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || press) return; wake(); Snd.unlock();
    canvas.setPointerCapture(e.pointerId);
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, pan: wantIn ? panIn : panOut, what: wantIn ? hit(e.clientX, e.clientY) : null, moved: false };
    if (press.what && press.what !== 'dog') { const p = scene.toWagon(e.clientX, e.clientY), it = press.what; drag = { id: it.id, gx: p.x - it.x, gy: p.y - it.y, x: it.x, y: it.y, moved: false }; }
  });
  canvas.addEventListener('pointermove', (e) => {
    wake();
    if (!press) { if (e.pointerType === 'mouse') document.body.classList.toggle('over', wantIn ? !!hit(e.clientX, e.clientY) : overWagon(e.clientX, e.clientY)); return; }
    if (e.pointerId !== press.id) return;
    if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) return;
    press.moved = true;
    if (drag) carry(e.clientX, e.clientY);
    else pan(press.pan - (e.clientX - press.x) / scene.view.z);
  });
  function pan(v) { if (wantIn) { const [a, b] = scene.view.panLimit; panIn = C.clamp(v, Math.min(0, -b), Math.max(0, -a, b)); } else panOut = C.clamp(v, -950, 260); }
  function carry(px, py) {
    if (!drag.moved) { drag.moved = true; select(null); document.body.classList.add('dragging'); }
    const p = scene.toWagon(px, py), it = C.find(state, drag.id), kind = C.kindOf(it);
    drag.x = p.x - drag.gx; drag.y = p.y - drag.gy; if (kind === 'ceil') drag.y = Math.max(drag.y, -C.WAGON.H);
    drag.out = p.y > 38; document.body.classList.toggle('drop', drag.out);
    // Carrying along the edge of a phone screen moves the view.
    if (px < 30) pan(panIn - 3 / scene.view.z * 2); else if (px > W - 30) pan(panIn + 3 / scene.view.z * 2);
  }
  function letGo() {
    const d = drag; drag = null; document.body.classList.remove('dragging', 'drop');
    if (!d || !d.moved) return;
    if (d.out) { C.remove(state, d.id); Snd.thud(true); } else {
      const it = C.move(state, d.id, d.x, d.y); falls.set(it.id, { dx: d.x - it.x, dy: d.y - it.y, at: clock });
      setTimeout(() => Snd.thud(['wall', 'ceil', 'flat'].includes(C.kindOf(it))), 200);
    }
    think(); save();
  }
  function end(e) {
    if (!press || e.pointerId !== press.id) return;
    const p = press; press = null;
    if (drag && drag.moved) { if (e.type === 'pointercancel') { drag = null; document.body.classList.remove('dragging', 'drop'); } else letGo(); return; }
    drag = null; if (p.moved || e.type === 'pointercancel') return;
    if (!wantIn) { if (overLoco(p.x, p.y)) Snd.whistle(); else if (overWagon(p.x, p.y)) enter(true); return; }
    if (p.what === 'dog') { pet(); select(null); return; }
    if (!p.what) { select(null); return; }
    use(p.what);
  }
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  const overWagon = (x, y) => { const p = scene.toWagon(x, y); return p.x > 0 && p.x < C.WAGON.W && p.y > -140 && p.y < 34; };
  const overLoco = (x, y) => { const p = scene.toWagon(x, y); return p.x > 520 && p.x < 760 && p.y > -130 && p.y < 34; };

  function use(it) {
    if (C.toggle(state, it.id)) {
      Snd.click(); think(); save();
      if (it.type === 'radio' && it.lit && !Snd.on) setSound(true);
    }
    if (it.type === 'piano') Snd.note(Math.floor(Math.random() * 6));
    select(it.id);
  }
  function select(id) { selected = id; $('menu').hidden = id === null; }
  function placeMenu() {
    const it = selected === null ? null : C.find(state, selected);
    if (!it) { if (selected !== null) select(null); return; }
    const m = $('menu'), c = C.CATALOG[it.type], bottom = c.kind === 'wall' ? it.y + c.h / 2 : c.kind === 'ceil' ? it.y + c.h : it.y;
    const p = scene.toScreen(it.x, Math.min(bottom, 0)), half = m.offsetWidth / 2 + 6;
    m.style.left = `${C.clamp(p.x, half, W - half)}px`; m.style.top = `${Math.min(p.y + 12, H - tray + 34 - m.offsetHeight - 4)}px`;
  }
  $('m-color').onclick = () => { C.recolor(state, selected); save(); };
  $('m-flip').onclick = () => { C.flip(state, selected); save(); };
  $('m-back').onclick = () => { C.remove(state, selected); select(null); Snd.thud(true); think(); save(); };

  // ---- the chest ----
  function thumb(type) {
    const cv = document.createElement('canvas'), c = C.CATALOG[type]; cv.width = 160; cv.height = 108;
    const g = cv.getContext('2d'), k = Math.min(146 / c.w, 98 / c.h, 3.2); g.lineCap = 'round'; g.lineJoin = 'round';
    g.translate(80, c.kind === 'wall' ? 54 : c.kind === 'ceil' ? 54 - c.h * k / 2 : 54 + Math.min(98, c.h * k) / 2); g.scale(k, k);
    if (type === 'stove') { g.beginPath(); g.rect(-30, -74, 70, 80); g.clip(); }
    TrainArt.ITEMS[type](g, { type, color: 0, lit: !!c.on }, 1, { swing: 0, hour: 10.15 }); return cv;
  }
  function full() { if (state.items.length < C.MAX_ITEMS) return false; $('hint').textContent = t('В вагоне больше нет места: убери что-нибудь.'); return true; }
  for (const [type, c] of Object.entries(C.CATALOG)) {
    const b = document.createElement('button'), s = document.createElement('span'); b.type = 'button'; b.dataset.type = type; s.textContent = t(c.name); b.append(thumb(type), s);
    let from = null;
    b.addEventListener('pointerdown', (e) => { wake(); Snd.unlock(); if (!e.button) from = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    b.addEventListener('pointermove', (e) => {
      wake(); if (!from || e.pointerId !== from.id) return;
      if (!drag) {
        const dx = Math.abs(e.clientX - from.x), dy = from.y - e.clientY;
        if (dy < 9 || dy < dx * 0.6 || full()) return;
        b.setPointerCapture(e.pointerId);
        const it = C.add(state, type, 200, 0); drag = { id: it.id, gx: 0, gy: c.kind === 'ceil' ? c.h / 2 : c.kind === 'wall' ? 0 : -c.h / 2, x: 0, y: 0, moved: false, fresh: true };
      }
      carry(e.clientX, e.clientY);
    });
    const up = (e) => { if (drag && drag.fresh) { if (e.type === 'pointercancel') drag.out = true; letGo(); b.dataset.dragged = '1'; } from = null; };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    // A plain tap (or Enter) puts the thing in the middle of what is on the screen.
    b.addEventListener('click', () => {
      if (b.dataset.dragged) { delete b.dataset.dragged; return; } if (full()) return;
      const mid = scene.toWagon(W / 2, 0).x, it = C.add(state, type, mid + (Math.random() - 0.5) * 60, c.kind === 'wall' ? -78 : -40);
      falls.set(it.id, { dx: 0, dy: -46, at: clock }); setTimeout(() => Snd.thud(), 200); select(it.id); think(); save();
    });
    $('things').append(b);
  }

  // ---- buttons ----
  $('btn-in').onclick = () => enter(true); $('btn-out').onclick = () => enter(false);
  $('btn-wall').onclick = () => { state.wall = (state.wall + 1) % C.WALLS; save(); };
  $('btn-time').onclick = () => { const p = $('time'); p.hidden = !p.hidden; $('btn-time').setAttribute('aria-expanded', String(!p.hidden)); };
  $('hour').oninput = () => { fast = false; state.hour = Number($('hour').value) % 24; panelAt = 0; save(); };
  $('btn-now').onclick = () => { fast = false; state.hour = null; panelAt = 0; save(); };
  $('btn-fast').onclick = () => { fast = !fast; panelAt = 0; save(); };
  $('btn-rain').onclick = () => { state.rain = !state.rain; panelAt = 0; save(); };
  function setSound(v) { Snd.set(v); $('btn-sound').setAttribute('aria-pressed', String(v)); }
  $('btn-sound').onclick = () => setSound(!Snd.on);
  $('btn-sound').setAttribute('aria-pressed', String(Snd.on));
  $('tools').append(I18n.toggle('tool'), GameNav.home('tool'));

  addEventListener('keydown', (e) => {
    wake(); const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
    if (e.key === 'Escape') { if (selected !== null) select(null); else if (!$('time').hidden) $('btn-time').click(); else enter(false); return; }
    if (e.target.closest('input, .things')) return;
    const it = selected === null ? null : C.find(state, selected);
    if (it && step) { e.preventDefault(); C.move(state, it.id, it.x + step[0], it.y + step[1]); think(); save(); } else if (it && (e.key === 'Delete' || e.key === 'Backspace')) $('m-back').click();
    else if (step && step[0]) pan((wantIn ? panIn : panOut) + step[0] * 8);
  });
  for (const ev of ['pointermove', 'pointerdown', 'wheel', 'focusin']) addEventListener(ev, wake, { passive: true });
  canvas.addEventListener('wheel', (e) => pan((wantIn ? panIn : panOut) + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / scene.view.z * 0.7), { passive: true });
  addEventListener('resize', resize);

  canvas.dataset.place = 'outside'; I18n.translateDOM(); resize();
  // For the smoke test: where a wagon point is on the screen.
  self.TrainGame = { toScreen: (x, y) => scene.toScreen(x, y), view: scene.view };
  requestAnimationFrame(tick);
})();
