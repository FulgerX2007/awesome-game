'use strict';
// Rules of «Дальний поезд» without DOM: where the train is, what the light is like, what stands in the wagon.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story.js'));
  else root.TrainCore = factory(root.TrainStory);
})(typeof self !== 'undefined' ? self : this, (Story) => {
  // ---- numbers and colours ----
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function hash(i, seed = 0) {
    let h = (Math.imul(i | 0, 374761393) + Math.imul(seed | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, seed) {
    const i = Math.floor(x), t = x - i, s = t * t * (3 - 2 * t);
    return lerp(hash(i, seed), hash(i + 1, seed), s);
  }
  const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const mul = (a, b) => [a[0] * b[0] / 255, a[1] * b[1] / 255, a[2] * b[2] / 255];
  const css = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;

  // ---- the road ----
  // One wagon-unit is about 3 cm. The position is computed from the clock, nothing has to tick.
  const SPEED = 150;
  const LEG = 13000;
  // mount/hill: how high the horizon is; mid/near: 1 is land, -1 is water there; wood: how thick the trees are.
  // The object lists are weighted by repetition.
  const LANDS = [
    { id: 'fields', name: 'Поля', mount: 0, hill: 0.5, coast: 1, mid: 1, near: 1, wood: 0.55, grass: '#a9bd57', soil: '#d9c06a', far: '#93b184',
      hillObj: ['grove', 'grove', 'cottage'], midObj: ['oak', 'poplar', 'poplar', 'cottage', 'mill', 'hay'], nearObj: ['oak', 'hay', 'hay', 'poplar', 'house'], sideObj: ['flowers', 'sunflowers', 'tuft', 'tuft', 'bush', 'fence'] },
    { id: 'forest', name: 'Лес', mount: 0.15, hill: 0.9, coast: 1, mid: 1, near: 1, wood: 1, grass: '#6f9a55', soil: '#8aa862', far: '#6d9a7c',
      hillObj: ['grove'], midObj: ['fir', 'fir', 'birch', 'oak'], nearObj: ['fir', 'birch', 'fir', 'oak', 'birch'], sideObj: ['bush', 'tuft', 'tuft', 'fir', 'birch', 'rock'] },
    { id: 'lake', name: 'Озеро', mount: 0.25, hill: 0.8, coast: 1, mid: -1, near: -1, wood: 0.6, grass: '#8db25f', soil: '#a9bf6e', far: '#7ca68c',
      hillObj: ['grove', 'grove', 'cottage'], midObj: ['birch'], nearObj: ['birch', 'reeds'], sideObj: ['reeds', 'reeds', 'tuft', 'flowers', 'birch'] },
    { id: 'hills', name: 'Виноградники', mount: 0.3, hill: 1.1, coast: 1, mid: 1, near: 1, wood: 0.7, grass: '#9ab356', soil: '#c9b466', far: '#8bac7f',
      hillObj: ['grove', 'cottage', 'cottage'], midObj: ['vines', 'vines', 'cottage', 'church', 'oak', 'poplar'], nearObj: ['vines', 'vines', 'house', 'oak'], sideObj: ['tuft', 'flowers', 'fence', 'bush', 'sheep'] },
    { id: 'mountains', name: 'Горы', mount: 1, hill: 1.5, coast: 1, mid: 1, near: 1, wood: 0.8, grass: '#7fa05c', soil: '#9aa676', far: '#7795a0',
      hillObj: ['grove'], midObj: ['fir', 'fir', 'rock', 'cottage'], nearObj: ['fir', 'fir', 'rock', 'sheep'], sideObj: ['rock', 'tuft', 'tuft', 'flowers', 'fir', 'sheep'] },
    { id: 'sea', name: 'Море', mount: 0, hill: 0.4, coast: -1, mid: -1, near: -1, wood: 0.35, grass: '#b3bd72', soil: '#e2cf98', far: '#93b7a8',
      hillObj: ['grove'], midObj: ['lighthouse'], nearObj: ['rock', 'bush'], sideObj: ['tuft', 'rock', 'tuft', 'flowers', 'reeds'] },
    { id: 'town', name: 'Городок', mount: 0.1, hill: 0.6, coast: 1, mid: 1, near: 1, wood: 0.9, grass: '#94b064', soil: '#c2b684', far: '#8fae95',
      hillObj: ['grove', 'cottage', 'cottage'], midObj: ['townhouse', 'townhouse', 'house', 'church', 'oak', 'townhouse'], nearObj: ['house', 'house', 'oak', 'poplar'], sideObj: ['fence', 'bush', 'flowers', 'tuft', 'lamp'] },
  ];
  for (const l of LANDS) for (const k of ['grass', 'soil', 'far']) l[k] = rgb(l[k]);

  // One halt in the middle of every land. The whole timetable is a formula: stand, gather speed, roll, slow down.
  const STOP = 30, RAMP = 9, FIRST = LEG * 0.45;
  const PERIOD = STOP + LEG / SPEED + RAMP;
  const STATIONS = { fields: 'Полевая', forest: 'Лесная', lake: 'Озёрная', hills: 'Виноградная', mountains: 'Горная', sea: 'Морская', town: 'Городская' };
  // D: where the train is; speed: 0…1; halt: number of the halt it stands at, or null; next: the nearest halt by number.
  function ride(state, now) {
    const all = Math.max(0, now - state.departed) / 1000, n = Math.floor(all / PERIOD), t = all - n * PERIOD;
    const a = SPEED / RAMP, left = PERIOD - t;
    let x, speed = 1;
    if (t < STOP) { x = 0; speed = 0; } else if (t < STOP + RAMP) { const q = t - STOP; x = a * q * q / 2; speed = q / RAMP; } else if (left < RAMP) { x = LEG - a * left * left / 2; speed = left / RAMP; } else x = SPEED * RAMP / 2 + SPEED * (t - STOP - RAMP);
    return { D: FIRST + n * LEG + x, speed, halt: t < STOP ? n : null, next: x > LEG / 2 ? n + 1 : n };
  }
  const distance = (state, now) => ride(state, now).D;
  const haltAt = (n) => FIRST + n * LEG;
  const haltName = (n, pace = 1) => STATIONS[landId(haltAt(n) * pace)];

  // The land at distance x: the current one, the next one and how far the change has gone.
  function land(x) {
    const leg = Math.floor(x / LEG), n = LANDS.length;
    const a = LANDS[((leg % n) + n) % n], b = LANDS[(((leg + 1) % n) + n) % n];
    return { a, b, t: smooth(0.68, 1, x / LEG - leg) };
  }
  function landValue(x, key) {
    const l = land(x);
    return Array.isArray(l.a[key]) ? mix(l.a[key], l.b[key], l.t) : lerp(l.a[key], l.b[key], l.t);
  }
  const landId = (x) => { const l = land(x); return l.t > 0.5 ? l.b.id : l.a.id; };
  function landName(x) { const l = land(x); return l.t > 0.5 ? l.b.name : l.a.name; }

  // ---- the light ----
  // hour, sky top, sky middle, horizon, light on things, haze
  const SKY = [
    [0, '#0c1433', '#1a2752', '#33457a', '#4a5b96', '#27365f'],
    [4.4, '#141c44', '#2e3468', '#6a5f8e', '#56619a', '#4a4b7c'],
    [5.6, '#35488a', '#a07a9e', '#f3a98c', '#a893b0', '#b3929f'],
    [7, '#6d9fd0', '#e9c7b4', '#ffe2ac', '#f6d8c0', '#efd2bb'],
    [9.5, '#68aede', '#aad8ea', '#eaf3e0', '#fff8ea', '#d3e7ea'],
    [13, '#539fdb', '#98cfec', '#e0f1ee', '#ffffff', '#cde4ed'],
    [16.5, '#639fd4', '#b9d5de', '#ffeac0', '#fff1d6', '#ecdfc6'],
    [19, '#5a72b4', '#e59d86', '#ffc06c', '#f9b98e', '#eeae8c'],
    [20.4, '#33407f', '#a8658c', '#f58a6c', '#b98aa0', '#a9758c'],
    [21.8, '#151d47', '#343a70', '#75608f', '#5f6399', '#4d4a7c'],
    [24, '#0c1433', '#1a2752', '#33457a', '#4a5b96', '#27365f'],
  ].map((k) => [k[0], ...k.slice(1).map(rgb)]);

  function light(hour, wet = 0) {
    const h = ((hour % 24) + 24) % 24;
    let i = 0;
    while (SKY[i + 1][0] <= h && i < SKY.length - 2) i++;
    const a = SKY[i], b = SKY[i + 1], t = (h - a[0]) / (b[0] - a[0]);
    const c = [1, 2, 3, 4, 5].map((k) => mix(a[k], b[k], t));
    // Rain pulls the sky towards one soft grey of the same brightness.
    if (wet > 0) {
      for (let k = 0; k < 5; k++) {
        const y = c[k][0] * 0.3 + c[k][1] * 0.55 + c[k][2] * 0.15;
        c[k] = mix(c[k], [y * 0.84, y * 0.9, y * 0.96], wet * (k === 3 ? 0.55 : 0.75));
      }
    }
    const day = clamp((c[3][0] * 0.3 + c[3][1] * 0.6 + c[3][2] * 0.1 - 90) / 150, 0, 1);
    return { hour: h, top: c[0], mid: c[1], low: c[2], ambient: c[3], haze: c[4], day, night: 1 - day,
      sun: (h - 5.2) / (20.8 - 5.2), moon: (((h + 24 - 20.2) % 24) / 9.6) };
  }

  // ---- the wagon ----
  // x grows to the right, 0…W. y grows down: the floor edge is 0, the ceiling is -H, the wall meets the floor at -DEPTH.
  const WAGON = { W: 400, H: 122, DEPTH: 13, WINDOWS: [58, 153, 247, 342], WIN_W: 58, WIN_TOP: -104, WIN_H: 52 };
  const MAX_ITEMS = 40;
  // floor: stands on the floor; top: stands on a table or on the floor; wall: hangs where you put it;
  // ceil: hangs from the ceiling; flat: lies on the floor. surface: [height, width] of a top other things can stand on.
  const CATALOG = {
    armchair: { name: 'Кресло', kind: 'floor', w: 46, h: 46, cosy: 1.4, seats: [0] },
    sofa: { name: 'Диван', kind: 'floor', w: 88, h: 44, cosy: 1.6, seats: [-18, 18] },
    table: { name: 'Столик', kind: 'floor', w: 52, h: 28, surface: [28, 50] },
    shelf: { name: 'Книжный шкаф', kind: 'floor', w: 48, h: 82, surface: [82, 46] },
    stove: { name: 'Печка', kind: 'floor', w: 34, h: 52, light: [0, -20, 120], cosy: 3.2, on: true },
    floorlamp: { name: 'Торшер', kind: 'floor', w: 26, h: 76, light: [0, -62, 150], cosy: 0.8, on: true },
    ficus: { name: 'Фикус', kind: 'floor', w: 40, h: 72 },
    piano: { name: 'Пианино', kind: 'floor', w: 74, h: 54, surface: [54, 72] },
    cases: { name: 'Чемоданы', kind: 'floor', w: 40, h: 34, surface: [34, 32] },
    rug: { name: 'Ковёр', kind: 'flat', w: 120, h: 10, cosy: 2.2 },
    samovar: { name: 'Самовар', kind: 'top', w: 20, h: 27, on: true },
    desklamp: { name: 'Лампа', kind: 'top', w: 20, h: 25, light: [2, -18, 110], cosy: 0.7, on: true },
    radio: { name: 'Радио', kind: 'top', w: 28, h: 18, on: false },
    books: { name: 'Книги и чашка', kind: 'top', w: 24, h: 11 },
    vase: { name: 'Букет', kind: 'top', w: 18, h: 27 },
    picture: { name: 'Картина', kind: 'wall', w: 28, h: 24 },
    clock: { name: 'Часы', kind: 'wall', w: 20, h: 20 },
    garland: { name: 'Гирлянда', kind: 'wall', w: 130, h: 16, light: [0, 4, 110], cosy: 0.6, on: true },
    hangplant: { name: 'Висячий цветок', kind: 'ceil', w: 28, h: 42 },
    lantern: { name: 'Фонарь', kind: 'ceil', w: 18, h: 38, light: [0, 28, 140], cosy: 0.6, on: true },
    // Keepsakes: they appear in the chest only after their meeting.
    drawing: { name: 'Рисунок Майи', kind: 'wall', w: 30, h: 24, gift: true },
    fork: { name: 'Камертон', kind: 'top', w: 12, h: 20, gift: true },
    shell: { name: 'Ракушка', kind: 'top', w: 18, h: 13, gift: true },
    jar: { name: 'Банка варенья', kind: 'top', w: 13, h: 17, gift: true },
    bell: { name: 'Судовой колокол', kind: 'wall', w: 20, h: 26, gift: true },
  };
  const COLORS = 4;
  const WALLS = 4;

  const kindOf = (it) => CATALOG[it.type].kind;
  const find = (state, id) => state.items.find((it) => it.id === id) || null;

  // Where a thing comes to rest when it is let go at x, y (y is its base; for wall things, its middle).
  // Nothing is ever refused: a wrong place just turns into the nearest right one.
  function settle(state, type, x, y, selfId) {
    const c = CATALOG[type], half = c.w / 2;
    const px = clamp(x, half + 6, WAGON.W - half - 6);
    if (c.kind === 'flat') return { x: px, y: -5, on: null };
    if (c.kind === 'ceil') return { x: px, y: -WAGON.H, on: null };
    if (c.kind === 'wall') return { x: px, y: clamp(y, -WAGON.H + c.h / 2 + 3, -WAGON.DEPTH - c.h / 2 - 4), on: null };
    if (c.kind === 'top') {
      let best = null;
      for (const s of state.items) {
        const surf = CATALOG[s.type].surface;
        if (!surf || s.id === selfId || Math.abs(x - s.x) > surf[1] / 2) continue;
        const top = s.y - surf[0];
        if (top < y - 12) continue; // that surface is above the hand
        if (!best || top < best.y) best = { x: clamp(px, s.x - surf[1] / 2 + 5, s.x + surf[1] / 2 - 5), y: top, on: s.id };
      }
      if (best) return best;
    }
    return { x: px, y: clamp(y, -WAGON.DEPTH + 3, -1), on: null };
  }

  function add(state, type, x, y) {
    if (!CATALOG[type] || state.items.length >= MAX_ITEMS) return null;
    const it = { id: state.nextId++, type, color: 0, flip: false, on: null, lit: !!CATALOG[type].on, x: 0, y: 0 };
    Object.assign(it, settle(state, type, x, y, it.id));
    state.items.push(it);
    return it;
  }
  function move(state, id, x, y) {
    const it = find(state, id);
    if (!it) return null;
    const to = settle(state, it.type, x, y, id);
    const dx = to.x - it.x, dy = to.y - it.y;
    Object.assign(it, to);
    // What stands on it rides along.
    for (const c of state.items) if (c.on === id) { c.x += dx; c.y += dy; }
    // The thing touched last is drawn in front of its equals.
    state.items.push(state.items.splice(state.items.indexOf(it), 1)[0]);
    return it;
  }
  function remove(state, id) {
    const i = state.items.findIndex((it) => it.id === id);
    if (i < 0) return false;
    state.items.splice(i, 1);
    for (const c of state.items) if (c.on === id) Object.assign(c, settle(state, c.type, c.x, c.y, c.id));
    return true;
  }
  const flip = (state, id) => { const it = find(state, id); if (it) it.flip = !it.flip; return it; };
  const recolor = (state, id) => { const it = find(state, id); if (it) it.color = (it.color + 1) % COLORS; return it; };
  function toggle(state, id) {
    const it = find(state, id);
    if (!it || CATALOG[it.type].on === undefined) return false;
    it.lit = !it.lit;
    return true;
  }

  // Back to front: rug, wall, then the floor by depth with everything that stands on each piece.
  function drawOrder(state) {
    const by = (k) => state.items.filter((it) => kindOf(it) === k);
    const out = [...by('flat'), ...by('wall'), ...by('ceil')];
    const floor = state.items.filter((it) => (kindOf(it) === 'floor' || kindOf(it) === 'top') && it.on === null);
    floor.map((it, i) => [it, i]).sort((p, q) => p[0].y - q[0].y || p[1] - q[1]).forEach(([it]) => {
      out.push(it, ...state.items.filter((c) => c.on === it.id));
    });
    return out;
  }

  // The dog goes to sleep where it is cosiest: by a lit stove, on a rug, near a lamp or somebody's chair.
  function dogSpot(state) {
    let best = { x: WAGON.W / 2, score: -1 };
    for (let x = 26; x <= WAGON.W - 26; x += 6) {
      let score = 0;
      for (const it of state.items) {
        const c = CATALOG[it.type];
        if (!c.cosy || (c.on !== undefined && !it.lit)) continue;
        const reach = c.w / 2 + 34;
        score += c.cosy * Math.max(0, 1 - Math.abs(x - it.x) / reach);
      }
      if (score > best.score + 1e-9) best = { x, score };
    }
    return best;
  }

  // ---- three wagons; everything above works on one of them ----
  const CARS = ['Гостиная', 'Спальный вагон', 'Оранжерея'];
  const CAR_STEP = 414;
  const newCar = (wall) => ({ items: [], nextId: 1, wall });
  function newState(now) {
    const s = { v: 2, departed: now, cars: [newCar(0), newCar(3), newCar(1)], people: {}, seen: [], boarded: -1, hour: null, rain: false };
    const [a, b, c] = s.cars;
    add(a, 'rug', 150, 0); add(a, 'shelf', 38, -10); add(a, 'armchair', 100, -8);
    const t = add(a, 'table', 158, -6);
    add(a, 'samovar', t.x - 10, t.y - 34); add(a, 'books', t.x + 13, t.y - 34);
    add(a, 'floorlamp', 74, -10); add(a, 'stove', 286, -9); add(a, 'garland', 200, -112); add(a, 'picture', 105, -76); add(a, 'hangplant', 200, 0);
    add(b, 'sofa', 70, -8); add(b, 'sofa', 326, -8);
    const u = add(b, 'cases', 200, -8);
    add(b, 'desklamp', u.x, u.y - 40); add(b, 'lantern', 200, 0);
    add(c, 'ficus', 34, -9); add(c, 'ficus', 366, -9).color = 2; add(c, 'hangplant', 110, 0); add(c, 'hangplant', 290, 0).color = 1;
    const w = add(c, 'table', 200, -7); add(c, 'vase', w.x, w.y - 34); add(c, 'armchair', 140, -8).color = 1;
    seat(s, 'captain', 0, 100, -30);
    return s;
  }

  // ---- passengers ----
  // people[id] = { car, x, y, on, k }: on is the piece they sit on and k the place on it; on is null when they stand.
  function seat(state, id, car, x, y) {
    let best = null;
    for (const it of state.cars[car].items) for (const [k, dx] of (CATALOG[it.type].seats || []).entries()) {
      const sx = it.x + dx, d = Math.abs(x - sx);
      const taken = Object.entries(state.people).some(([o, p]) => o !== id && p.car === car && p.on === it.id && p.k === k);
      if (!taken && d < 24 && (!best || d < best.d)) best = { d, at: { car, x: sx, y: it.y, on: it.id, k } };
    }
    state.people[id] = best ? best.at : { car, x: clamp(x, 24, WAGON.W - 24), y: -4, on: null, k: 0 };
    return state.people[id];
  }
  // After furniture has moved: those who sat ride along, those who lost the chair stand up.
  function reseat(state, car) {
    for (const p of Object.values(state.people)) {
      if (p.car !== car || p.on === null) continue;
      const it = find(state.cars[car], p.on);
      if (it) { p.x = it.x + CATALOG[it.type].seats[p.k]; p.y = it.y; } else { p.on = null; p.k = 0; p.y = -4; p.x = clamp(p.x, 24, WAGON.W - 24); }
    }
  }
  const HUMANS = Object.keys(Story.PEOPLE).filter((id) => id !== 'dog');
  const waiting = (state) => HUMANS.filter((id) => !state.people[id]);
  // One passenger gets on at each halt; whoever is not called today stands at the next one too.
  function board(state, id, halt, car, x) {
    if (halt === null || state.boarded === halt || !HUMANS.includes(id) || state.people[id]) return false;
    state.boarded = halt; seat(state, id, car, x, -30);
    return true;
  }

  // The dog picks the cosiest place of the whole train.
  function dogBed(state) {
    return state.cars.map((c, car) => ({ car, ...dogSpot(c) })).reduce((a, b) => (b.score > a.score + 0.05 ? b : a));
  }

  // ---- meetings ----
  const CLOSE = 125;
  const has = (car, need) => need.split('|').some((type) => car.items.some((it) => it.type === type && (CATALOG[type].on === undefined || it.lit)));
  // Are they together in the right wagon? places: id → { car, x }, the dog included.
  function together(m, places) {
    const at = m.who.map((id) => places[id]);
    if (at.some((p) => !p || p.car !== at[0].car) || (m.car !== undefined && at[0].car !== m.car)) return false;
    return m.near === false || Math.max(...at.map((p) => p.x)) - Math.min(...at.map((p) => p.x)) <= CLOSE;
  }
  const open = (state, m) => !state.seen.includes(m.id) && (m.after || []).every((id) => state.seen.includes(id));
  function ready(state, places, env) {
    return Story.MEETINGS.find((m) => open(state, m) && together(m, places)
      && (m.need || []).every((n) => has(state.cars[places[m.who[0]].car], n))
      && (!m.land || m.land === env.land) && (!m.night || env.night) && (!m.rain || env.rain) && (!m.stop || env.stop)) || null;
  }
  function finish(state, id) {
    if (!state.seen.includes(id)) state.seen.push(id);
    return Story.MEETINGS.find((m) => m.id === id).gift || null;
  }
  const gifts = (state) => Story.MEETINGS.filter((m) => m.gift && state.seen.includes(m.id)).map((m) => m.gift);
  // What is on somebody's mind: the next meeting they can have.
  const thought = (state, id) => Story.MEETINGS.find((m) => m.who.includes(id) && open(state, m) && m.who.every((w) => w === 'dog' || state.people[w])) || null;

  // Whatever comes from storage turns into a valid state; anything unknown is dropped, not trusted.
  function normalize(raw, now) {
    if (!raw || typeof raw !== 'object') return newState(now);
    const fresh = newState(now), num = (v, d) => (Number.isFinite(v) ? v : d);
    // The first sketch had one wagon and kept its things at the top level.
    const cars = Array.isArray(raw.cars) ? raw.cars : Array.isArray(raw.items) ? [raw] : null;
    if (!cars) return fresh;
    const s = { v: 2, departed: Math.min(num(raw.departed, now), now), cars: [], people: {}, seen: [], boarded: num(raw.boarded, -1),
      hour: raw.hour !== null && Number.isFinite(raw.hour) ? clamp(raw.hour, 0, 24) : null, rain: !!raw.rain };
    if (Array.isArray(raw.seen)) s.seen = Story.MEETINGS.map((m) => m.id).filter((id) => raw.seen.includes(id));
    const mine = gifts(s), maps = [];
    s.cars = CARS.map((_, i) => {
      const from = cars[i], ids = new Map(); maps.push(ids);
      if (!from || !Array.isArray(from.items)) { for (const it of fresh.cars[i].items) ids.set(it.id, it.id); return fresh.cars[i]; }
      const car = newCar(clamp(Math.floor(num(from.wall, 0)), 0, WALLS - 1));
      // Supports first, so that what stands on them finds them again.
      const list = from.items.filter((it) => it && Object.prototype.hasOwnProperty.call(CATALOG, it.type) && (!CATALOG[it.type].gift || mine.includes(it.type))).slice(0, MAX_ITEMS);
      const isTop = (it) => CATALOG[it.type].kind === 'top';
      for (const it of [...list.filter((q) => !isTop(q)), ...list.filter(isTop)]) {
        const n = add(car, it.type, num(it.x, WAGON.W / 2), num(it.y, 0));
        n.color = clamp(Math.floor(num(it.color, 0)), 0, COLORS - 1);
        n.flip = !!it.flip;
        if (CATALOG[it.type].on !== undefined) n.lit = !!it.lit;
        ids.set(it.id, n.id);
      }
      return car;
    });
    const people = raw.people && typeof raw.people === 'object' ? raw.people : {};
    for (const id of HUMANS) {
      const p = Object.prototype.hasOwnProperty.call(people, id) ? people[id] : null;
      if (!p || !s.cars[p.car]) continue;
      const it = p.on === null || p.on === undefined ? null : find(s.cars[p.car], maps[p.car].get(p.on));
      const k = p.k === 1 ? 1 : 0;
      if (it && CATALOG[it.type].seats && CATALOG[it.type].seats[k] !== undefined) seat(s, id, p.car, it.x + CATALOG[it.type].seats[k], -30);
      else s.people[id] = { car: p.car, x: clamp(num(p.x, 200), 24, WAGON.W - 24), y: -4, on: null, k: 0 };
    }
    if (!s.people.captain) seat(s, 'captain', 0, 100, -30);
    return s;
  }

  return { clamp, lerp, smooth, hash, noise, rgb, mix, mul, css, SPEED, LEG, LANDS, STOP, PERIOD, ride, distance, haltAt, haltName, land, landId, landValue, landName, light,
    WAGON, CATALOG, COLORS, WALLS, MAX_ITEMS, kindOf, find, settle, add, move, remove, flip, recolor, toggle, drawOrder, dogSpot, dogBed,
    CARS, CAR_STEP, HUMANS, newCar, seat, reseat, waiting, board, together, ready, finish, gifts, thought, newState, normalize };
});
