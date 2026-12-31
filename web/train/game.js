'use strict';
// The loop, the hands and the saves of «Дальний поезд».
(function () {
  const C = TrainCore, Story = TrainStory, Snd = TrainAudio, t = I18n.t;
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

  // The wagon we are in; its neighbours stay closed.
  let active = 0, carPos = 0;
  const open = [1, 0, 0];
  const car = () => state.cars[active];
  const person = (id) => t(Story.PEOPLE[id].name);
  const fill = (text, o) => text.replace(/\{(\w+)\}/g, (_, k) => o[k]);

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
    $('outside').hidden = v; $('inside').hidden = !v; closePanels();
    canvas.dataset.place = v ? 'inside' : 'outside'; measure();
  }

  function goCar(i) {
    i = C.clamp(i, 0, C.CARS.length - 1);
    if (!wantIn) carPos = i;
    active = i; panIn = 0; select(null); showCar();
  }
  function showCar() {
    $('car-name').textContent = t(C.CARS[active]); $('btn-right').disabled = active === 0; $('btn-left').disabled = active === C.CARS.length - 1;
    refresh();
  }
  function closePanels(but) { for (const k of ['time', 'diary']) if (k !== but) { $(k).hidden = true; $(`btn-${k}`).setAttribute('aria-expanded', 'false'); } }

  // ---- things in motion: a thing in the hand, and things falling into place ----
  let drag = null; // { id or who, gx, gy, x, y, fresh, moved }
  const falls = new Map(); // id → { dx, dy, at }
  const NONE = { dx: 0, dy: 0, s: 1 };
  const fall = (f) => { const p = f ? (clock - f.at) / 0.42 : 1; return p < 1 ? { dx: f.dx * (1 - Math.min(1, p * 2)), dy: f.dy * (p < 0.5 ? 1 - (p / 0.5) ** 2 : 0) } : NONE; };
  const drop = (p) => fall(falls.get(p));
  function lift(it) {
    if (!car().items.includes(it)) return NONE;
    const root = it.on !== null && drag && it.on === drag.id ? C.find(car(), it.on) : it;
    if (drag && drag.moved && root && root.id === drag.id) return { dx: drag.x - root.x, dy: drag.y - root.y, s: 1.03 };
    const f = falls.get(it.id) || falls.get(it.on);
    if (!f) return NONE;
    const p = (clock - f.at) / 0.42;
    if (p >= 1) return NONE;
    const k = p < 0.5 ? 1 - (p / 0.5) ** 2 : Math.sin((p - 0.5) * 2 * Math.PI) * 0.06;
    return { dx: f.dx * (1 - Math.min(1, p * 2)), dy: f.dy * k, s: p > 0.5 ? 1 + Math.sin((p - 0.5) * 2 * Math.PI) * 0.045 : 1 };
  }

  // ---- the dog ----
  const dog = { car: 0, x: 170, dir: 1, pose: 'sleep', happy: 0, wait: 0 };
  let bed = C.dogBed(state); dog.car = bed.car; dog.x = bed.x;
  const hearts = [];
  function think() { bed = C.dogBed(state); if (bed.car !== dog.car || Math.abs(bed.x - dog.x) > 14) dog.wait = Math.max(dog.wait, 1.4); refresh(); }
  function moveDog(dt) {
    if (dog.happy > 0) { dog.happy -= dt; dog.pose = 'sit'; return; }
    // Wagon 1 is to the left of wagon 0, so he leaves through the left door to get to a higher number.
    const away = Math.sign(bed.car - dog.car), d = (away ? (away > 0 ? -8 : C.WAGON.W + 8) : bed.x) - dog.x;
    if (Math.abs(d) < 3) {
      if (away) { dog.car += away; dog.x = away > 0 ? C.WAGON.W + 8 : -8; return; }
      if (dog.pose === 'walk') { dog.pose = 'sit'; dog.wait = 1.6; } else if ((dog.wait -= dt) <= 0) dog.pose = 'sleep';
      return;
    }
    if (dog.wait > 0) { dog.wait -= dt; dog.pose = 'sit'; return; }
    dog.pose = 'walk'; dog.dir = Math.sign(d); dog.x += Math.sign(d) * Math.min(Math.abs(d), 27 * dt);
  }
  function pet() { dog.happy = 2.6; dog.wait = 1.5; for (let i = 0; i < 3; i++) hearts.push({ x: dog.x + dog.dir * 8 + (i - 1) * 7, y: -30 - i * 3, s: 0.8 + i * 0.12, a: 1 + i * 0.25 }); Snd.note(3); }

  // ---- lamps ----
  const HALO = { stove: 30, floorlamp: 30, desklamp: 20, lantern: 26, garland: 0 };
  function lamps(items) {
    const out = [];
    for (const it of items) {
      const l = C.CATALOG[it.type].light; if (!l || !it.lit) continue;
      const m = lift(it), x = it.x + m.dx, y = it.y + m.dy;
      if (it.type === 'garland') { for (const d of [-45, 0, 45]) out.push({ x: x + d, y: y + l[1], r: 74, k: 0.5, halo: 24 }); continue; }
      const k = it.type === 'stove' ? 0.92 + Math.sin(clock * 9) * 0.035 + Math.sin(clock * 13.7) * 0.03 : 0.9;
      out.push({ x: x + l[0] * (it.flip ? -1 : 1), y: y + l[1], r: l[2], k, halo: HALO[it.type] });
    }
    return out;
  }

  // ---- meetings ----
  let trip = C.ride(state, Date.now()), pace = 1, ready = null, talk = null, note = null;
  const where = (id) => (id === 'dog' ? (dog.pose === 'walk' ? null : dog) : state.people[id]);
  const middle = (who) => { const p = who.map(where).filter(Boolean); return p.reduce((a, q) => a + q.x, 0) / p.length; };
  function meet() {
    const places = {}; for (const id of Object.keys(Story.PEOPLE)) if (where(id)) places[id] = where(id);
    const env = { land: C.landId(trip.D * pace), night: C.light(hour(), 0).night > 0.6, rain: state.rain, stop: trip.halt !== null };
    ready = drag || talk ? null : C.ready(state, places, env);
    let text = '', act = null;
    if (ready) {
      const m = ready;
      text = m.who.length > 2 ? t('Все собрались') : fill(t('{a} и {b} разговорились'), { a: person(m.who[0]), b: person(m.who[1]) }); act = () => begin(m);
    } else if (note && clock < note.till) text = note.text;
    else if (!wantIn && !talk && trip.halt !== null && state.boarded !== trip.halt && C.waiting(state).length) text = t('Перрон. Кого позвать?');
    const el = $('note'); el.hidden = !text || !$('say').hidden; if (el.textContent !== text) el.textContent = text; el.onclick = act;
  }
  const tell = (text) => { note = { text, till: clock + 7 }; };
  function face(id) {
    const cv = $('say-face'), g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 160, 160); g.lineCap = 'round'; g.lineJoin = 'round';
    if (id === 'dog') { g.translate(66, 138); g.scale(4, 4); TrainArt.dog(g, 'sit', 1, false); } else { g.translate(80, 285 + (id === 'aglaya' ? -38 : id === 'maya' ? -12 : 0)); g.scale(4.1, 4.1); TrainArt.person(g, id, false, 1); }
  }
  // The card at the bottom: a line of a meeting, or a few words about a passenger.
  function say(id, text, ok, onOk, no) {
    face(id); $('say-name').textContent = person(id); $('say-text').textContent = text; $('say').hidden = false; document.body.classList.add('talking');
    $('say-ok').hidden = !ok; $('say-ok').textContent = ok || ''; $('say-ok').onclick = onOk; $('say-no').hidden = !no; select(null);
    (ok ? $('say-ok') : $('say-no')).focus({ preventScroll: true });
  }
  function hush() { $('say').hidden = true; document.body.classList.remove('talking'); talk = null; canvas.focus({ preventScroll: true }); }
  function begin(m) {
    const at = where(m.who[0]); closePanels(); talk = { m, i: 0 };
    if (at && active !== at.car) goCar(at.car);
    enter(true); pan(middle(m.who) - 200); line();
  }
  function line() {
    const { m, i } = talk, [id, text] = m.lines[i], end = i === m.lines.length - 1;
    Snd.note(Object.keys(Story.PEOPLE).indexOf(id));
    say(id, t(text), t(end ? 'Закрыть' : 'Дальше'), () => { if (!end) { talk.i++; line(); return; } const gift = C.finish(state, m.id); hush(); if (gift) tell(fill(t('На память: {name}'), { name: t(C.CATALOG[gift].name) })); refresh(); save(); }, false);
  }
  function about(id) {
    if (ready && ready.who.includes(id)) { begin(ready); return; }
    if (id === 'dog') { pet(); select(null); return; }
    const m = C.thought(state, id);
    say(id, t(Story.PEOPLE[id].about) + (m && state.people[id] ? `\n${t(m.hint)}` : ''), '', null, true);
  }
  function invite(id) {
    if (state.boarded === trip.halt || trip.halt === null) { about(id); return; }
    say(id, t(Story.PEOPLE[id].about), t('Позвать в поезд'), () => {
      hush(); const i = wantIn ? active : 0;
      if (C.board(state, id, C.ride(state, Date.now()).halt, i, 215 + Object.keys(state.people).length * 26)) { tell(fill(t('{name} теперь едет с нами.'), { name: person(id) })); Snd.note(2); refresh(); save(); } else tell(t('Поезд уже тронулся. Позовём на следующей станции.'));
    }, true);
  }
  $('say-no').onclick = hush;
  function look(id, p) { const m = talk ? talk.m : ready; if (!m || !m.who.includes(id)) return Math.sin(clock * 0.23 + p.x) * 0.6; const rest = m.who.filter((w) => w !== id && where(w)); return rest.length ? Math.sign(middle(rest) - p.x) : 0; }

  // ---- the diary ----
  function diary() {
    const list = $('diary-list'); list.replaceChildren();
    $('diary-count').textContent = fill(t('Встречи: {n} из {all}'), { n: state.seen.length, all: Story.MEETINGS.length });
    const p = (text, box) => { const e = document.createElement('p'); e.textContent = text; box.append(e); };
    const next = [...new Set(C.HUMANS.map((id) => C.thought(state, id)).filter(Boolean))];
    for (const m of next) { const d = document.createElement('div'); d.className = 'open'; p(t(m.hint), d); list.append(d); }
    if (C.waiting(state).length === C.HUMANS.length - 1) p(t('Пока едет один Капитан. Остальные ждут на станциях.'), list);
    if (state.seen.length === Story.MEETINGS.length) p(t('Все истории рассказаны. Поезд едет дальше.'), list);
    for (const m of Story.MEETINGS) if (state.seen.includes(m.id)) {
      const d = document.createElement('details'), h = document.createElement('summary'); h.textContent = t(m.title); d.append(h);
      for (const [id, text] of m.lines) p(`${person(id)}: ${t(text)}`, d); list.append(d);
    }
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
    const cars = state.cars.map((c) => ({ lamps: lamps(c.items), stove: c.items.find((it) => it.type === 'stove' && it.lit) }));
    carPos += (active - carPos) * Math.min(1, dt * (calm.matches ? 60 : 5)); if (Math.abs(active - carPos) < 0.002) carPos = active;
    for (let i = 0; i < open.length; i++) open[i] += ((i === active ? 1 : 0) - open[i]) * Math.min(1, dt * 5);
    pace = calm.matches ? 0.3 : 1; trip = C.ride(state, Date.now());
    const bubble = ready && where(ready.who[0]) ? { car: where(ready.who[0]).car, x: middle(ready.who), y: -74 } : null;
    scene.frame(state, {
      D: trip.D * pace, speed: trip.speed, light: C.light(hour(), wet), wet, t: clock, dt, inside, carPos, active, open, panOut, panIn, tray,
      cars, people: state.people, lift, drop, held: drag && drag.moved ? { car: active, it: drag.who ? null : C.find(car(), drag.id), who: drag.who, x: drag.x, y: drag.y } : null,
      dog: { ...dog, happy: dog.happy > 0 }, hearts, ready: bubble, talking: talk ? talk.m.lines[talk.i][0] : null, look,
      names: [t('ДАЛЬНИЙ'), t('СПАЛЬНЫЙ'), t('ОРАНЖЕРЕЯ')], haltX: C.haltAt(trip.next) * pace, haltName: t(C.haltName(trip.next, pace)), waiting: C.waiting(state),
      sway: calm.matches ? 0 : 1, pace,
    });
    Snd.mood({ rain: wet, fire: !!cars[active].stove, radio: car().items.some((it) => it.type === 'radio' && it.lit), inside, speed: trip.speed });
    placeMenu(); panel(ms);
    document.body.classList.toggle('idle', !wantIn && $('time').hidden && $('diary').hidden && $('say').hidden && performance.now() - lastInput > 7000);
  }
  let panelAt = 0;
  function panel(ms) {
    if (ms - panelAt < 250) return; panelAt = ms; meet();
    const h = hour(), text = `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
    $('status').textContent = `${trip.halt === null ? t(C.landName(scene.view.D)) : fill(t('Станция {name}'), { name: t(C.haltName(trip.halt, pace)) })}, ${text}`; $('hour-text').textContent = text;
    if (document.activeElement !== $('hour') || state.hour === null || fast) $('hour').value = h;
    $('btn-now').setAttribute('aria-pressed', String(state.hour === null)); $('btn-fast').setAttribute('aria-pressed', String(fast)); $('btn-rain').setAttribute('aria-pressed', String(state.rain));
  }
  const wake = () => { lastInput = performance.now(); };

  // ---- hands ----
  function hit(px, py) {
    const p = scene.toWagon(px, py, active), z = scene.view.z;
    if (ready && where(ready.who[0]) && where(ready.who[0]).car === active && Math.hypot(p.x - middle(ready.who), p.y + 82) < Math.max(15, 22 / z)) return 'bubble';
    if (dog.car === active && Math.abs(p.x - dog.x) < 17 && p.y > -26 && p.y < 5) return 'dog';
    // Below the knees it is the chair that is taken, not the one who sits in it.
    for (const [id, q] of Object.entries(state.people)) if (q.car === active && Math.abs(p.x - q.x) < Math.max(11, 17 / z) && p.y > q.y - (q.on === null ? 58 : 56) && p.y < q.y - (q.on === null ? -4 : 14)) return { who: id };
    const list = C.drawOrder(car()).reverse();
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
    if (press.what && typeof press.what === 'object') { const p = scene.toWagon(e.clientX, e.clientY, active), it = press.what.who ? state.people[press.what.who] : press.what; drag = { id: press.what.id, who: press.what.who, gx: p.x - it.x, gy: p.y - it.y, x: it.x, y: it.y, moved: false }; }
  });
  canvas.addEventListener('pointermove', (e) => {
    wake();
    if (!press) { if (e.pointerType === 'mouse') document.body.classList.toggle('over', wantIn ? !!hit(e.clientX, e.clientY) : overWagon(e.clientX, e.clientY) >= 0 || waiter(e.clientX, e.clientY) !== null); return; }
    if (e.pointerId !== press.id) return;
    if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) return;
    press.moved = true;
    if (drag) carry(e.clientX, e.clientY);
    else pan(press.pan - (e.clientX - press.x) / scene.view.z);
  });
  function pan(v) { if (wantIn) { const [a, b] = scene.view.panLimit; panIn = C.clamp(v, Math.min(0, -b), Math.max(0, -a, b)); } else panOut = C.clamp(v, -950, 260); }
  function carry(px, py) {
    if (!drag.moved) { drag.moved = true; select(null); document.body.classList.add('dragging'); }
    const p = scene.toWagon(px, py, active), kind = drag.who ? 'person' : C.kindOf(C.find(car(), drag.id));
    drag.x = p.x - drag.gx; drag.y = p.y - drag.gy; if (kind === 'ceil') drag.y = Math.max(drag.y, -C.WAGON.H);
    drag.out = p.y > 38; document.body.classList.toggle('drop', drag.out);
    // Carrying along the edge of a phone screen moves the view.
    if (px < 30) pan(panIn - 3 / scene.view.z * 2); else if (px > W - 30) pan(panIn + 3 / scene.view.z * 2);
  }
  function letGo() {
    const d = drag; drag = null; document.body.classList.remove('dragging', 'drop');
    if (!d || !d.moved) return;
    if (d.who) {
      // Nobody is put off the train: let go over the chest, they stay where they were.
      if (!d.out) { const p = C.seat(state, d.who, active, d.x, d.y); falls.set(p, { dx: d.x - p.x, dy: d.y - p.y, at: clock }); setTimeout(() => Snd.thud(true), 200); }
    } else if (d.out) { C.remove(car(), d.id); C.reseat(state, active); Snd.thud(true); } else {
      const it = C.move(car(), d.id, d.x, d.y); C.reseat(state, active); falls.set(it.id, { dx: d.x - it.x, dy: d.y - it.y, at: clock });
      setTimeout(() => Snd.thud(['wall', 'ceil', 'flat'].includes(C.kindOf(it))), 200);
    }
    think(); save();
  }
  function end(e) {
    if (!press || e.pointerId !== press.id) return;
    const p = press; press = null;
    if (drag && drag.moved) { if (e.type === 'pointercancel') { drag = null; document.body.classList.remove('dragging', 'drop'); } else letGo(); return; }
    drag = null; if (p.moved || e.type === 'pointercancel') return;
    if (!wantIn) {
      const id = waiter(p.x, p.y), i = overWagon(p.x, p.y);
      if (id) invite(id); else if (overLoco(p.x, p.y)) Snd.whistle(); else if (i >= 0) { goCar(i); enter(true); }
      return;
    }
    if (p.what === 'bubble') { if (ready) begin(ready); return; }
    if (p.what === 'dog') { about('dog'); return; }
    if (!p.what) { select(null); return; }
    if (p.what.who) about(p.what.who); else use(p.what);
  }
  // Without this the browser's late click lands on whatever has just appeared under the finger.
  canvas.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  const overWagon = (x, y) => C.CARS.findIndex((_, i) => { const p = scene.toWagon(x, y, i); return p.x > 0 && p.x < C.WAGON.W && p.y > -140 && p.y < 34; });
  const waiter = (x, y) => { const w = C.waiting(state), i = scene.onPlatform(x, y, C.haltAt(trip.next) * pace, w.length); return i < 0 ? null : w[i]; };
  const overLoco = (x, y) => { const p = scene.toWagon(x, y); return p.x > 520 && p.x < 760 && p.y > -130 && p.y < 34; };

  function use(it) {
    if (C.toggle(car(), it.id)) {
      Snd.click(); think(); save();
      if (it.type === 'radio' && it.lit && !Snd.on) setSound(true);
    }
    if (it.type === 'piano') Snd.note(Math.floor(Math.random() * 6));
    select(it.id);
  }
  function select(id) { selected = id; $('menu').hidden = id === null; }
  function placeMenu() {
    const it = selected === null ? null : C.find(car(), selected);
    if (!it) { if (selected !== null) select(null); return; }
    const m = $('menu'), c = C.CATALOG[it.type], bottom = c.kind === 'wall' ? it.y + c.h / 2 : c.kind === 'ceil' ? it.y + c.h : it.y;
    const p = scene.toScreen(it.x, Math.min(bottom, 0), active), half = m.offsetWidth / 2 + 6;
    m.style.left = `${C.clamp(p.x, half, W - half)}px`; m.style.top = `${Math.min(p.y + 12, H - tray + 34 - m.offsetHeight - 4)}px`;
  }
  $('m-color').onclick = () => { C.recolor(car(), selected); save(); };
  $('m-flip').onclick = () => { C.flip(car(), selected); save(); };
  $('m-back').onclick = () => { C.remove(car(), selected); C.reseat(state, active); select(null); Snd.thud(true); think(); save(); };

  // ---- the chest ----
  function thumb(type) {
    const cv = document.createElement('canvas'), c = C.CATALOG[type]; cv.width = 160; cv.height = 108;
    const g = cv.getContext('2d'), k = Math.min(146 / c.w, 98 / c.h, 3.2); g.lineCap = 'round'; g.lineJoin = 'round';
    g.translate(80, c.kind === 'wall' ? 54 : c.kind === 'ceil' ? 54 - c.h * k / 2 : 54 + Math.min(98, c.h * k) / 2); g.scale(k, k);
    if (type === 'stove') { g.beginPath(); g.rect(-30, -74, 70, 80); g.clip(); }
    TrainArt.ITEMS[type](g, { type, color: 0, lit: !!c.on }, 1, { swing: 0, hour: 10.15 }); return cv;
  }
  function full() { if (car().items.length < C.MAX_ITEMS) return false; $('hint').textContent = t('В вагоне больше нет места: убери что-нибудь.'); return true; }
  for (const [type, c] of Object.entries(C.CATALOG)) {
    const b = document.createElement('button'), s = document.createElement('span'); b.type = 'button'; b.dataset.type = type; s.textContent = t(c.name); b.append(thumb(type), s);
    let from = null;
    b.addEventListener('pointerdown', (e) => { wake(); delete b.dataset.dragged; Snd.unlock(); if (!e.button) from = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    b.addEventListener('pointermove', (e) => {
      wake(); if (!from || e.pointerId !== from.id) return;
      if (!drag) {
        const dx = Math.abs(e.clientX - from.x), dy = from.y - e.clientY;
        if (dy < 9 || dy < dx * 0.6 || full()) return;
        b.setPointerCapture(e.pointerId);
        const it = C.add(car(), type, 200, 0); drag = { id: it.id, gx: 0, gy: c.kind === 'ceil' ? c.h / 2 : c.kind === 'wall' ? 0 : -c.h / 2, x: 0, y: 0, moved: false, fresh: true };
      }
      carry(e.clientX, e.clientY);
    });
    const up = (e) => { if (drag && drag.fresh) { if (e.type === 'pointercancel') drag.out = true; letGo(); b.dataset.dragged = '1'; } from = null; };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    // A plain tap (or Enter) puts the thing in the middle of what is on the screen.
    b.addEventListener('click', () => {
      if (b.dataset.dragged) { delete b.dataset.dragged; return; } if (full()) return;
      const mid = scene.toWagon(W / 2, 0, active).x, it = C.add(car(), type, mid + (Math.random() - 0.5) * 60, c.kind === 'wall' ? -78 : -40);
      falls.set(it.id, { dx: 0, dy: -46, at: clock }); setTimeout(() => Snd.thud(), 200); select(it.id); think(); save();
    });
    $('things').append(b);
  }

  // Passengers in the second half of the chest: from here they are called into the wagon we are in.
  for (const id of C.HUMANS) {
    const b = document.createElement('button'), s = document.createElement('span'), cv = document.createElement('canvas'), g = cv.getContext('2d');
    b.type = 'button'; b.dataset.who = id; cv.width = 160; cv.height = 108; g.lineCap = 'round'; g.lineJoin = 'round'; g.translate(80, 158); g.scale(2.5, 2.5); TrainArt.person(g, id, false, 1); b.append(cv, s);
    let from = null;
    b.addEventListener('pointerdown', (e) => { wake(); delete b.dataset.dragged; if (!e.button && state.people[id]) from = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    b.addEventListener('pointermove', (e) => {
      if (!from || e.pointerId !== from.id) return;
      if (!drag) { const dx = Math.abs(e.clientX - from.x), dy = from.y - e.clientY; if (dy < 9 || dy < dx * 0.6) return; b.setPointerCapture(e.pointerId); drag = { who: id, gx: 0, gy: -28, x: 0, y: 0, moved: false, fresh: true }; }
      carry(e.clientX, e.clientY);
    });
    const up = (e) => { if (drag && drag.fresh) { if (e.type === 'pointercancel') drag.out = true; letGo(); b.dataset.dragged = '1'; } from = null; };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('click', () => {
      if (b.dataset.dragged) { delete b.dataset.dragged; return; }
      if (!state.people[id]) { invite(id); return; }
      if (state.people[id].car !== active) { C.seat(state, id, active, scene.toWagon(W / 2, 0, active).x + (Math.random() - 0.5) * 60, -30); Snd.thud(true); think(); save(); } else about(id);
    });
    $('people').append(b);
  }
  // What the chest shows depends on what has been earned, placed and who is on board.
  function refresh() {
    const mine = C.gifts(state), placed = (type) => state.cars.some((c) => c.items.some((it) => it.type === type));
    for (const b of $('things').children) { const type = b.dataset.type; b.hidden = !!C.CATALOG[type].gift && (!mine.includes(type) || placed(type)); }
    for (const b of $('people').children) { const p = state.people[b.dataset.who]; b.classList.toggle('away', !p); b.lastChild.textContent = p ? person(b.dataset.who) : `${person(b.dataset.who)}: ${t('Ждёт на станции').toLowerCase()}`; }
    if (!$('diary').hidden) diary();
  }
  function tab(people) {
    $('things').hidden = people; $('people').hidden = !people; $('btn-wall').hidden = people;
    $('tab-things').setAttribute('aria-pressed', String(!people)); $('tab-people').setAttribute('aria-pressed', String(people));
    $('hint').textContent = people ? t('Перетащи пассажира туда, где ему будет хорошо.') : t('Перетащи вещь в вагон. Ненужную верни в сундук.'); measure();
  }

  // ---- buttons ----
  $('tab-things').onclick = () => tab(false); $('tab-people').onclick = () => tab(true);
  $('btn-left').onclick = () => goCar(active + 1); $('btn-right').onclick = () => goCar(active - 1);
  $('btn-diary').onclick = () => { const p = $('diary'); closePanels('diary'); p.hidden = !p.hidden; $('btn-diary').setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) diary(); };
  $('btn-in').onclick = () => enter(true); $('btn-out').onclick = () => enter(false);
  $('btn-wall').onclick = () => { car().wall = (car().wall + 1) % C.WALLS; save(); };
  $('btn-time').onclick = () => { const p = $('time'); closePanels('time'); p.hidden = !p.hidden; $('btn-time').setAttribute('aria-expanded', String(!p.hidden)); };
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
    if (e.key === 'Escape') { if (!$('say').hidden) hush(); else if (selected !== null) select(null); else if (!$('time').hidden || !$('diary').hidden) closePanels(); else enter(false); return; }
    if (e.target.closest('input, .things, .say, .diary')) return;
    const it = selected === null ? null : C.find(car(), selected);
    if (it && step) { e.preventDefault(); C.move(car(), it.id, it.x + step[0], it.y + step[1]); C.reseat(state, active); think(); save(); } else if (it && (e.key === 'Delete' || e.key === 'Backspace')) $('m-back').click();
    else if (step && step[0]) pan((wantIn ? panIn : panOut) + step[0] * 8);
  });
  for (const ev of ['pointermove', 'pointerdown', 'wheel', 'focusin']) addEventListener(ev, wake, { passive: true });
  canvas.addEventListener('wheel', (e) => pan((wantIn ? panIn : panOut) + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / scene.view.z * 0.7), { passive: true });
  addEventListener('resize', resize);

  canvas.dataset.place = 'outside'; I18n.translateDOM(); showCar(); resize();
  // For the smoke test: where a wagon point is on the screen.
  self.TrainGame = { toScreen: (x, y, i = active) => scene.toScreen(x, y, i), view: scene.view };
  requestAnimationFrame(tick);
})();
