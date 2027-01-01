'use strict';
// Rules of «Лекарь», DOM-free. You walk; whatever you stand next to happens by itself: herbs are picked, the pot is filled,
// the sick get their brew, beds are made, coins gathered, plots built. The sick wait as long as it takes; nobody dies.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story.js'));
  else root.HealerCore = factory(root.HealerStory);
})(typeof self !== 'undefined' ? self : this, (Story) => {
  // The monastery and the city are EAST wide; the crafts quarter lies behind the arch in the eastern wall of the city.
  // South of the river, over the bridge, lie the forest, the bog and the mountains; LANDS says where each of them ends.
  const EAST = 1000, W = 1800, H = 2060, SOUTH = 3700, LANDS = [2640, 3110, SOUTH], CITY = 900, GATE = { x: 500, y: 905 };
  // Herbs and illnesses share their numbers: brew t is made in pot t from the herbs of its recipe.
  // The last two live in the city: fever wants willow, sleeplessness wants willow and wormwood together.
  const HERBS = ['Мята', 'Зверобой', 'Лаванда', 'Ива', 'Полынь', 'Малина', 'Кувшинка', 'Эдельвейс'];
  const KINDS = [
    { need: null, pay: 10, herbs: [0] },
    { need: 'red', pay: 18, herbs: [1] },
    { need: 'violet', pay: 28, herbs: [2] },
    { need: 'fever', pay: 34, herbs: [3], city: true },
    { need: 'worm', pay: 50, herbs: [3, 4], city: true },
    { need: 'forest', pay: 160, herbs: [5] },
    { need: 'swamp', pay: 110, herbs: [6] },
    { need: 'mountain', pay: 260, herbs: [5, 7] },
  ];
  const PATCHES = [{ t: 0, x: 665, y: 455 }, { t: 0, x: 815, y: 455 }, { t: 1, x: 665, y: 560 }, { t: 1, x: 815, y: 560 }, { t: 2, x: 665, y: 745 }, { t: 2, x: 815, y: 745 }, { t: 3, x: 180, y: 1800 }, { t: 3, x: 330, y: 1800 }, { t: 4, x: 670, y: 1800 }, { t: 4, x: 820, y: 1800 },
    { t: 5, x: 690, y: 2440, need: 'forest' }, { t: 5, x: 840, y: 2380, need: 'forest' }, { t: 5, x: 880, y: 2510, need: 'forest' }, { t: 6, x: 180, y: 2980, need: 'swamp' }, { t: 6, x: 350, y: 2980, need: 'swamp' }, { t: 6, x: 690, y: 2980, need: 'swamp' }, { t: 6, x: 860, y: 2980, need: 'swamp' },
    { t: 5, x: 830, y: 3315, need: 'mountain' }, { t: 7, x: 690, y: 3490, need: 'mountain' }, { t: 7, x: 850, y: 3430, need: 'mountain' }];
  const POTS = [{ t: 0, x: 630, y: 235 }, { t: 1, x: 745, y: 235 }, { t: 2, x: 860, y: 235 }, { t: 3, x: 700, y: 1400 }, { t: 4, x: 835, y: 1400 }, { t: 5, x: 660, y: 2270 }, { t: 6, x: 660, y: 2690 }, { t: 7, x: 680, y: 3320 }];
  const BEDS = [
    { x: 150, y: 455, need: null }, { x: 270, y: 455, need: 'bed2' }, { x: 390, y: 455, need: 'bed3' },
    { x: 150, y: 195, need: 'ward2' }, { x: 270, y: 195, need: 'bed5' }, { x: 390, y: 195, need: 'bed6' },
    { x: 150, y: 745, need: 'ward3' }, { x: 270, y: 745, need: 'bed8' }, { x: 390, y: 745, need: 'bed9' },
    { x: 150, y: 1420, need: 'clinic' }, { x: 270, y: 1420, need: 'cbed2' }, { x: 390, y: 1420, need: 'cbed3' },
    { x: 150, y: 2300, need: 'forest' }, { x: 270, y: 2300, need: 'forest' }, { x: 390, y: 2300, need: 'fbed3' },
    { x: 150, y: 3360, need: 'mountain' }, { x: 270, y: 3360, need: 'mountain' }, { x: 390, y: 3360, need: 'mbed3' },
  ];
  // Houses of the city; x, y is the middle of the doorstep. From time to time somebody inside is too ill to walk.
  const HOUSES = [];
  for (let i = 0; i < 12; i++) HOUSES.push({ x: 500 + (i % 2 ? 1 : -1) * (95 + (Math.floor(i / 2) % 3) * 150), y: i < 6 ? 968 : 1120, street: Math.floor(i / 2), need: 'gate' });
  for (const [y, need] of [[1290, 'market'], [1700, 'quay']]) for (const x of [110, 250, 750, 890]) HOUSES.push({ x, y, street: -1, need });
  for (const x of [140, 300, 700, 860]) HOUSES.push({ x, y: 2824, street: -1, need: 'swamp' }); // huts on piles
  // Where people lose their way in the forest. Whoever is found there follows the healer to the shelter.
  const LOST = [{ x: 120, y: 2520 }, { x: 890, y: 2190 }, { x: 760, y: 2580 }, { x: 320, y: 2560 }, { x: 930, y: 2300 }, { x: 110, y: 2150 }];
  // The bog can be crossed only on planks: x, y, width, height.
  const PLANKS = [[458, 2630, 84, 490], [60, 2850, 880, 60], [60, 3028, 880, 60], [458, 2660, 310, 90]];
  function plank(x, y) { let b = null; for (const [a, c, w, h] of PLANKS) { const px = Math.max(a, Math.min(a + w, x)), py = Math.max(c, Math.min(c + h, y)), d = Math.hypot(px - x, py - y); if (!b || d < b.d) b = { x: px, y: py, d }; } return b; }

  // The crafts quarter: goods go from the fields through the workshops to the stall. in: what a workshop needs, one of each
  // for n pieces of out. Bread and soup are for sale, and soup also for the sick.
  const GOODS = ['Пшеница', 'Мука', 'Хлеб', 'Овощи', 'Похлёбка'], PRICE = [0, 8, 16, 0, 38], SOUP = 4;
  const FIELDS = [{ t: 0, x: 1120, y: 1480 }, { t: 0, x: 1250, y: 1480 }, { t: 0, x: 1120, y: 1600 }, { t: 0, x: 1250, y: 1600 }, { t: 3, x: 1430, y: 1650 }, { t: 3, x: 1550, y: 1650 }];
  const SHOPS = [{ id: 'mill', x: 1150, y: 1150, in: [0], out: 1, n: 1, time: 1.6 }, { id: 'bakery', x: 1380, y: 1150, in: [1], out: 2, n: 2, time: 2.4 }, { id: 'kitchen', x: 1610, y: 1150, in: [1, 3], out: SOUP, n: 2, time: 3 }];
  const STALL = { x: 1690, y: 1450 }, COUNTER = { x: 1615, y: 1475 }, ARCH = { x: EAST, y: 1330 };
  const BLOCKS = [...SHOPS, STALL, { x: 1640, y: 1800 }]; // what cannot be walked through there; the last is the greenhouse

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
    ward3: { name: 'Расчистить южную палату', x: 270, y: 838, cost: 300, after: ['nurse'] },
    violet: { name: 'Грядка и котёл: лаванда', x: 740, y: 838, cost: 340, after: ['ward3'] },
    bed8: { name: 'Кровать', x: 270, y: 760, cost: 180, after: ['ward3'] },
    keeper: { name: 'Привратник Фома', x: 620, y: 805, cost: 360, after: ['violet'], who: 'Фома выздоровел и остался: он будет собирать монеты.' },
    bed9: { name: 'Кровать', x: 390, y: 760, cost: 260, after: ['bed8'] },
    gate: { name: 'Открыть ворота в город', x: 500, y: 845, cost: 80, after: ['ward2'], who: 'Ворота открыты. В домах есть больные, которым не дойти: отнеси им отвар.' },
    market: { name: 'Разобрать завал к площади', x: 500, y: 1172, cost: 220, after: ['gate', 'maid'] },
    shop: { name: 'Аптечная лавка: монет +25%', x: 610, y: 1360, cost: 260, after: ['market'] },
    quay: { name: 'Разобрать завал к набережной', x: 500, y: 1575, cost: 300, after: ['market', 'nurse'] },
    clinic: { name: 'Городская лечебница', x: 270, y: 1440, cost: 340, after: ['quay'] },
    fever: { name: 'Котёл для ивовой коры', x: 700, y: 1480, cost: 280, after: ['clinic'], who: 'Новая болезнь: лихорадка. Её лечит ива, она растёт на набережной.' },
    cbed2: { name: 'Кровать', x: 270, y: 1435, cost: 220, after: ['fever'] },
    till: { name: 'Травник Тиль', x: 400, y: 1640, cost: 420, after: ['cbed2'], who: 'Тиль выздоровел и остался: он будет носить травы в городе.' },
    cbed3: { name: 'Кровать', x: 390, y: 1435, cost: 300, after: ['cbed2'] },
    worm: { name: 'Котёл для двух трав', x: 835, y: 1480, cost: 460, after: ['till'], who: 'Новая болезнь: бессонница. В котёл нужны две травы: ива и полынь.' },
    agata: { name: 'Аптекарша Агата', x: 440, y: 1290, cost: 620, after: ['worm'], who: 'Агата выздоровела и осталась: лечебница в городе теперь на ней.' },
    crafts: { name: 'Ремесленная слобода', x: 890, y: 1338, cost: 180, after: ['market'], who: 'За аркой слобода: поле, мельница, пекарня. Город может кормить себя сам.' },
    mill: { name: 'Поле и мельница', x: 1150, y: 1200, cost: 90, after: ['crafts'], who: 'Мельница крутится. Собери пшеницу на поле и отнеси к мельнице.' },
    stall: { name: 'Прилавок', x: 1615, y: 1475, cost: 70, after: ['mill'], who: 'Прилавок открыт. С востока идут покупатели: им нужна мука.' },
    bakery: { name: 'Пекарня', x: 1380, y: 1200, cost: 240, after: ['stall'], who: 'Печь горячая. Из мешка муки выходят два хлеба.' },
    miller: { name: 'Мельник Отто', x: 1270, y: 1262, cost: 260, after: ['bakery'], who: 'Отто взялся за мельницу: он жнёт и носит муку.' },
    kitchen: { name: 'Огород и кухня', x: 1610, y: 1200, cost: 380, after: ['bakery'], who: 'Из муки и овощей варится похлёбка. Продай её или отнеси больным: они поправятся быстрее и заплатят больше.' },
    baker: { name: 'Пекарь Берта', x: 1490, y: 1290, cost: 420, after: ['kitchen', 'miller'], who: 'Берта взялась за печь: она носит хлеб на прилавок и овощи на кухню.' },
    trader: { name: 'Торговец Яков', x: 1500, y: 1470, cost: 520, after: ['baker'], who: 'Яков встал за прилавок: он носит похлёбку и собирает выручку.' },
    fair: { name: 'Ярмарка: цены в полтора раза выше', x: 1410, y: 1400, cost: 1200, after: ['trader'], who: 'Ярмарка! Из соседних деревень идут за хлебом, а не от болезни.' },
    bell: { name: 'Поднять колокол', x: 500, y: 130, cost: 1000, after: ['keeper', 'bed9'] },
    bridge: { name: 'Починить мост', x: 500, y: 1850, cost: 2600, after: ['bell', 'agata', 'cbed3'], who: 'Мост починен! За рекой лес, и оттуда кто-то аукает.' },
    forest: { name: 'Лесной приют', x: 270, y: 2350, cost: 1000, after: ['bridge'], who: 'В лесу блуждают люди. Подойди к заблудившемуся, и он пойдёт за тобой в приют.' },
    fbed3: { name: 'Кровать', x: 390, y: 2315, cost: 900, after: ['forest'] },
    ranger: { name: 'Лесник Вит', x: 570, y: 2440, cost: 2000, after: ['forest'], who: 'Вит выздоровел и остался: лесной приют теперь на нём. Заблудившихся ищи сам.' },
    road: { name: 'Мощёная дорога: шаг быстрее', x: 500, y: 2150, cost: 1500, after: ['forest'] },
    swamp: { name: 'Гать через болото', x: 500, y: 2590, cost: 2600, after: ['ranger'], who: 'Доски держат. В домах на сваях ждут отвара: каждый зажжённый дом разгоняет туман.' },
    ruta: { name: 'Перевозчица Рута', x: 590, y: 2880, cost: 3400, after: ['swamp'], who: 'Рута выздоровела и осталась: она будет носить кувшинки к котлу.' },
    mountain: { name: 'Тропа в горы', x: 500, y: 3085, cost: 5000, after: ['ruta'], who: 'Горы! Для здешнего отвара нужны эдельвейс и малина, она растёт за котлом.' },
    mbed3: { name: 'Кровать', x: 390, y: 3375, cost: 2200, after: ['mountain'] },
    berg: { name: 'Старейшина Берг', x: 570, y: 3440, cost: 7000, after: ['mountain'], who: 'Берг выздоровел и остался: горный приют теперь на нём.' },
    fire: { name: 'Огонь на перевале', x: 500, y: 3570, cost: 16000, after: ['berg', 'mbed3'], who: 'Огонь на перевале горит! Его видно от самого монастыря, и теперь никто не собьётся с пути.' },
  };
  const STREETS = [3, 10, 22, 40, 65, 95]; // healed people that bring a street back to life
  const HELPERS = { herbalist: { x: 740, y: 400 }, maid: { x: 440, y: 560 }, nurse: { x: 520, y: 300 }, keeper: { x: 470, y: 640 }, till: { x: 560, y: 1660 }, agata: { x: 480, y: 1400 }, ranger: { x: 570, y: 2360 }, ruta: { x: 600, y: 2725 }, berg: { x: 570, y: 3400 } };
  const CREW = { miller: { x: 1210, y: 1250, goods: [0, 1] }, baker: { x: 1460, y: 1230, goods: [2, 3] }, trader: { x: 1640, y: 1480, goods: [SOUP], till: true } };
  const HEAL = 2.6, BREW = 2.2, GROW = 3.4, PLANTS = 4, REACH = 64, TIDY = 0.9, STAND = 1;

  const has = (s, id) => !!s.built[id];
  const kindOpen = (s, t) => !KINDS[t].need || has(s, KINDS[t].need);
  const bedOpen = (s, i) => !BEDS[i].need || has(s, BEDS[i].need);
  const bagMax = (s) => 3 + (s.built.bag || 0);
  const speed = (s) => 175 * (1 + 0.13 * (s.built.boots || 0)) * (has(s, 'road') && s.y > 1880 && Math.abs(s.x - 500) < 42 ? 1.5 : 1);
  const cost = (s, id) => Math.round(PLOTS[id].cost * (PLOTS[id].grow || 1) ** (s.built[id] || 0));
  const offered = (s) => Object.keys(PLOTS).filter((id) => (s.built[id] || 0) < (PLOTS[id].times || 1) && (PLOTS[id].after || []).every((q) => has(s, q)));
  const streets = (s) => (has(s, 'bell') ? STREETS.length : STREETS.filter((n) => s.healed >= n).length);
  // 0 the monastery, 1 the city, 2 the crafts quarter, 3 the forest, 4 the bog, 5 the mountains
  const zone = (y) => (y > H ? 3 + LANDS.findIndex((q) => y <= q) : y > CITY ? 1 : 0), part = (q) => (q.x > EAST && q.y <= H ? 2 : zone(q.y));
  const pay = (s, t) => Math.round((KINDS[t].pay + (has(s, 'bell') ? 10 : 0)) * (has(s, 'shop') ? 1.25 : 1) * (perk(s, 'keeper', 1) ? 1.15 : 1) * (t === 7 && perk(s, 'berg', 1) ? 1.5 : 1));

  // ---- the helpers as people: two wishes each, one at a time ----
  // bond[id]: wishes fulfilled; quest[id]: the wish being fulfilled, with the counters as they were when it was made.
  const perk = (s, id, n) => (s.bond[id] || 0) >= n;
  const wish = (s, id) => (has(s, id) && Story.QUESTS[id][s.bond[id] || 0]) || null;
  function progress(s, id) {
    const q = wish(s, id), a = s.quest[id]; if (!q || !a) return null; const n = q.need;
    if (n.find) return { n: a.found ? 1 : 0, of: 1 }; if (n.build) return { n: has(s, n.build) ? 1 : 0, of: 1 };
    const now = n.kind !== undefined ? s.stats.kinds[n.kind] : n.calls ? s.stats.calls : s.healed, of = n.n || n.calls || n.healed; return { n: Math.min(of, now - a.base), of };
  }
  // 'ask': has something to ask; 'done': waits to be told; null: nothing to talk about now.
  function mood(s, id) { const q = wish(s, id); if (!q) return null; if (q.need.build && has(s, q.need.build)) return 'done'; if (!s.quest[id]) return has(s, q.after) ? 'ask' : null; const p = progress(s, id); return p.n >= p.of ? 'done' : null; }
  function agree(s, id) { if (mood(s, id) !== 'ask') return false; const n = wish(s, id).need; s.quest[id] = { base: n.kind !== undefined ? s.stats.kinds[n.kind] : n.calls ? s.stats.calls : s.healed, found: 0 }; return true; }
  function thank(s, id) { if (mood(s, id) !== 'done') return false; delete s.quest[id]; s.bond[id] = (s.bond[id] || 0) + 1; return true; }
  // Where the current wish leads: the lost thing, or the helper who waits for the news.
  function errand(s) {
    for (const id of Object.keys(s.quest)) { const at = s.helpers[id], q = wish(s, id); if (mood(s, id) === 'done') { if (at) return { id, x: at.x, y: at.y, done: true }; } else if (q.need.find) return { id, x: q.need.find[0], y: q.need.find[1], find: true }; }
    return null;
  }
  const near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r;

  function newState() {
    return { v: 1, x: 520, y: 640, coins: 0, healed: 0, seed: 12345, built: {}, paid: {}, bag: [], act: 0, came: 0, spawn: 0.5,
      patches: PATCHES.map(() => ({ n: PLANTS, grow: 0 })), pots: POTS.map(() => ({ in: {}, brew: 0, ready: 0 })),
      beds: BEDS.map(() => ({ dirty: 0, coins: 0, who: null })), sick: [], helpers: {}, calls: [], callIn: 3, spawnCity: 1, lit: HOUSES.map(() => 0), bond: {}, quest: {}, stats: { kinds: KINDS.map(() => 0), calls: 0, sold: 0 },
      fields: FIELDS.map(() => ({ n: PLANTS, grow: 0 })), shops: Object.fromEntries(SHOPS.map((q) => [q.id, { in: {}, busy: 0, ready: 0 }])), shelf: {}, till: 0, buyers: [], buyIn: 1, crew: {}, lostIn: 0.5, hutIn: 1, passIn: 1 };
  }
  function random(s) { s.seed = (s.seed * 48271) % 2147483647; return s.seed / 2147483647; }

  // ---- what is needed ----
  const wants = (s, i) => { const p = s.sick.find((q) => q.bed === i); return p && p.at === 'bed' ? p.t : -1; };
  // who asks for brew t; a helper sees only the beds of their own part (z), the healer also the calls from houses.
  const demand = (s, t, z) => s.sick.filter((p) => p.at === 'bed' && p.t === t && (z === undefined || zone(p.y) === z)).length + (z === undefined || z === 4 ? s.calls.filter((c) => c.t === t).length : 0);
  const count = (bag, k, t) => bag.filter((q) => q.k === k && q.t === t).length;
  // How many brews are covered in pot t as far as herb h goes.
  const stock = (s, t, h) => (s.pots[t].in[h] || 0) + (s.pots[t].brew > 0 ? 1 : 0) + s.pots[t].ready;
  const potsFor = (s, h) => POTS.filter((p) => kindOpen(s, p.t) && KINDS[p.t].herbs.includes(h)).map((p) => p.t);
  const herbOpen = (s, h) => potsFor(s, h).length > 0;
  const patchOpen = (s, i) => herbOpen(s, PATCHES[i].t) && (!PATCHES[i].need || has(s, PATCHES[i].need));
  // z: only the pots of that part of the world, for herbs are not carried from land to land.
  const room = (s, h, cap, z) => potsFor(s, h).filter((t) => zone(POTS[t].y) === z).reduce((a, t) => a + Math.max(0, cap(t) - stock(s, t, h)), 0);
  const door = (i) => ({ x: HOUSES[i].x, y: HOUSES[i].y + 26 });
  const inside = (s, p) => ((s.x - p.x) / 38) ** 2 + ((s.y - p.y) / 24) ** 2 <= 1; // the circle as it is drawn
  const spot = (i) => ({ x: BEDS[i].x, y: BEDS[i].y + 46 });
  const potSpot = (t) => ({ x: POTS[t].x, y: POTS[t].y + 46 });

  // Herbs that no pot of this part of the world takes give way when the healer's bag is full: they grow again anyway.
  const spare = (s, z) => (q) => q.k === 'herb' && !potsFor(s, q.t).some((t) => zone(POTS[t].y) === z);
  const load = (s, bag, z, can) => (can.zoned ? bag.length : bag.filter((q) => !spare(s, z)(q)).length);
  function put(s, bag, max, z, can, item) { if (load(s, bag, z, can) >= max) return false; if (bag.length >= max) bag.splice(bag.findIndex(spare(s, z)), 1); bag.push(item); return true; }

  // One small action for whoever stands here. can: which kinds of work they do.
  function work(s, who, bag, max, can, out) {
    if (can.give) for (let i = 0; i < BEDS.length; i++) { const t = wants(s, i), j = t < 0 ? -1 : bag.findIndex((q) => q.k === 'potion' && q.t === t); if (j >= 0 && near(who, spot(i), REACH)) { bag.splice(j, 1); const p = s.sick.find((q) => q.bed === i); p.at = 'heal'; p.left = p.full = HEAL * (perk(s, 'maid', 2) ? 0.65 : 1) * (p.fed ? 0.5 : 1); out.push({ e: 'give', x: p.x, y: p.y, t }); return true; } }
    if (can.calls) for (const c of s.calls) { const j = bag.findIndex((q) => q.k === 'potion' && q.t === c.t); if (j >= 0 && near(who, door(c.house), 52)) { bag.splice(j, 1); s.calls.splice(s.calls.indexOf(c), 1); s.stats.calls++; s.stats.kinds[c.t]++; const n = pay(s, c.t) * (perk(s, 'keeper', 2) ? 4 : 3), h = HOUSES[c.house]; s.coins += n; s.lit[c.house] = 1; out.push({ e: 'call', x: h.x, y: h.y, n }); heal(s, out, h); return true; } }
    if (can.herbs || can.give) for (const pot of POTS) {
      if (!kindOpen(s, pot.t) || !near(who, potSpot(pot.t), REACH)) continue;
      const t = pot.t, h = can.herbs || !can.zoned ? bag.findIndex((q) => q.k === 'herb' && KINDS[t].herbs.includes(q.t) && stock(s, t, q.t) < 7) : -1;
      if (h >= 0) { const q = bag.splice(h, 1)[0]; s.pots[t].in[q.t] = (s.pots[t].in[q.t] || 0) + 1; out.push({ e: 'drop', x: pot.x, y: pot.y, t: q.t }); return true; }
      if (!can.give) continue;
      // Only as many brews as there are people asking; a spare one goes back on the shelf, so the bag never clogs.
      const held = count(bag, 'potion', t), d = demand(s, t, can.zoned ? zone(who.y) : undefined);
      if (held > d) { bag.splice(bag.findIndex((q) => q.k === 'potion' && q.t === t), 1); s.pots[t].ready++; return true; }
      if (held < d && s.pots[t].ready > 0 && put(s, bag, max, zone(pot.y), can, { k: 'potion', t })) { s.pots[t].ready--; out.push({ e: 'take', x: pot.x, y: pot.y, t }); return true; }
    }
    if (can.herbs) for (let i = 0; i < PATCHES.length; i++) { const { t } = PATCHES[i]; if (patchOpen(s, i) && s.patches[i].n > 0 && near(who, PATCHES[i], REACH) && count(bag, 'herb', t) < room(s, t, () => 5, zone(PATCHES[i].y)) && put(s, bag, max, zone(PATCHES[i].y), can, { k: 'herb', t })) { s.patches[i].n--; out.push({ e: 'pick', x: PATCHES[i].x, y: PATCHES[i].y, t }); return true; } }
    return false;
  }
  function heal(s, out, at) { s.healed++; out.push({ e: 'healed', x: at.x, y: at.y }); const lit = STREETS.indexOf(s.healed); if (lit >= 0 && !has(s, 'bell')) out.push({ e: 'street', i: lit }); }
  function tidy(s, who, dt, out) { for (let i = 0; i < BEDS.length; i++) if (s.beds[i].dirty > 0 && near(who, spot(i), REACH)) { s.beds[i].dirty -= dt; if (s.beds[i].dirty <= 0) { s.beds[i].dirty = 0; out.push({ e: 'tidy', x: BEDS[i].x, y: BEDS[i].y }); } return; } }
  function gather(s, who, r, out) { for (let i = 0; i < BEDS.length; i++) if (s.beds[i].coins && near(who, spot(i), r)) { s.coins += s.beds[i].coins; out.push({ e: 'coins', x: BEDS[i].x, y: BEDS[i].y + 40, n: s.beds[i].coins }); s.beds[i].coins = 0; } }

  // ---- the crafts: every good has places that take it and places that give it ----
  const goods = (bag, t) => count(bag, 'good', t), shopAt = (q) => ({ x: q.x, y: q.y + 46 }), fieldOpen = (s, t) => has(s, t ? 'kitchen' : 'mill');
  const onSale = (s) => (has(s, 'kitchen') ? [2, SOUP] : has(s, 'bakery') ? [2] : [1]);
  function sinks(s, t, low) {
    const l = SHOPS.filter((q) => has(s, q.id) && q.in.includes(t)).map((q) => ({ ...shopAt(q), box: s.shops[q.id].in, cap: low ? 3 : 6, why: 'load' }));
    if (has(s, 'stall') && onSale(s).includes(t)) l.push({ ...COUNTER, box: s.shelf, cap: low ? 4 : 8, why: 'shelf' }); return l;
  }
  const space = (s, t, low) => sinks(s, t, low).reduce((a, q) => a + Math.max(0, q.cap - (q.box[t] || 0)), 0);
  const sources = (s) => [...FIELDS.map((f, i) => ({ x: f.x, y: f.y, t: f.t, from: s.fields[i], key: 'n', why: 'reap' })).filter((q) => fieldOpen(s, q.t)), ...SHOPS.filter((q) => has(s, q.id)).map((q) => ({ ...shopAt(q), t: q.out, from: s.shops[q.id], key: 'ready', why: 'fetch' }))].filter((q) => q.from[q.key] > 0);
  function craft(s, who, bag, max, can, out) {
    if (can.feed && goods(bag, SOUP)) { const p = s.sick.find((q) => q.bed >= 0 && !q.fed && (q.at === 'bed' || q.at === 'heal') && near(who, spot(q.bed), REACH)); if (p) { bag.splice(bag.findIndex((q) => q.k === 'good' && q.t === SOUP), 1); p.fed = 1; if (p.at === 'heal') p.left *= 0.5; out.push({ e: 'feed', x: p.x, y: p.y }); return true; } }
    for (const t of can.goods) if (goods(bag, t)) for (const q of sinks(s, t)) if (near(who, q, REACH) && ((q.box[t] || 0) < q.cap || !space(s, t))) { bag.splice(bag.findIndex((g) => g.k === 'good' && g.t === t), 1); q.box[t] = (q.box[t] || 0) + 1; out.push({ e: 'load', x: q.x, y: q.y, t }); return true; }
    for (const q of sources(s)) if (can.goods.includes(q.t) && near(who, q, REACH) && goods(bag, q.t) < space(s, q.t) && put(s, bag, max, 2, can, { k: 'good', t: q.t })) { q.from[q.key]--; out.push({ e: 'reap', x: q.x, y: q.y, t: q.t }); return true; }
    return false;
  }
  function takings(s, who, r, out) { if (s.till && near(who, COUNTER, r)) { s.coins += s.till; out.push({ e: 'coins', x: COUNTER.x, y: COUNTER.y, n: s.till }); s.till = 0; } }
  // low: the player's hint is content with a few of each and leaves alone what the crew carries, so that the hospital is not forgotten.
  const crewed = (s, t) => Object.keys(CREW).some((id) => has(s, id) && CREW[id].goods.includes(t));
  function nextCraft(s, who, bag, max, can, low) {
    if (can.till && s.till) return { ...COUNTER, why: 'till' };
    const held = can.goods.filter((t) => goods(bag, t)), drop = closest(who, held.flatMap((t) => { const all = sinks(s, t), open = all.filter((q) => (q.box[t] || 0) < q.cap); return open.length ? open : all; }));
    const pick = load(s, bag, 2, can) < max ? closest(who, sources(s).filter((q) => can.goods.includes(q.t) && !(low && crewed(s, q.t)) && goods(bag, q.t) < space(s, q.t, low))) : null;
    return drop && (!pick || pick.d > 170) ? drop : pick;
  }

  // ---- where to go next: the hint for the player, the plan for the helpers ----
  function closest(who, list) { let b = null; for (const q of list) { const d = Math.hypot(q.x - who.x, q.y - who.y); if (!b || d < b.d) b = { ...q, d }; } return b; }
  // z: the part of the world to look at, 0 the monastery, 1 the city.
  function next(s, who, bag, max, can, z) {
    const full = load(s, bag, z, can) >= max;
    const here = (q) => zone(q.y) === z, asks = (t) => demand(s, t, can.zoned ? z : undefined);
    const beds = BEDS.map((b, i) => ({ ...spot(i), i })).filter((b) => here(b) && bedOpen(s, b.i)), pots = POTS.filter((p) => here(p) && kindOpen(s, p.t));
    if (can.coins) { const c = closest(who, beds.filter((b) => s.beds[b.i].coins)); if (c) return { ...c, why: 'coins' }; }
    if (can.give) { const c = closest(who, beds.filter((b) => wants(s, b.i) >= 0 && count(bag, 'potion', wants(s, b.i)))); if (c) return { ...c, why: 'give' }; }
    if (can.calls && can.zoned) { const c = closest(who, s.calls.filter((q) => zone(HOUSES[q.house].y) === z && count(bag, 'potion', q.t)).map((q) => door(q.house))); if (c) return { ...c, why: 'call' }; }
    if (can.tidy) { const c = closest(who, beds.filter((b) => s.beds[b.i].dirty)); if (c) return { ...c, why: 'tidy' }; }
    if (can.give) {
      const c = closest(who, pots.filter((p) => s.pots[p.t].ready && !full && count(bag, 'potion', p.t) < asks(p.t)).map((p) => potSpot(p.t))); if (c) return { ...c, why: 'take' };
      const over = closest(who, pots.filter((p) => count(bag, 'potion', p.t) > asks(p.t)).map((p) => potSpot(p.t))); if (over && full) return { ...over, why: 'take' };
    }
    if (can.herbs) {
      const target = (t) => Math.max(2, asks(t) + 1);
      const drop = closest(who, [...new Set(bag.filter((q) => q.k === 'herb').map((q) => q.t))].flatMap((h) => { const t = potsFor(s, h).filter((q) => here(POTS[q])).sort((a, b) => stock(s, a, h) - stock(s, b, h))[0]; return t === undefined ? [] : [potSpot(t)]; }));
      const pick = !full ? closest(who, PATCHES.map((p, i) => ({ ...p, i })).filter((p) => here(p) && patchOpen(s, p.i) && s.patches[p.i].n && count(bag, 'herb', p.t) < room(s, p.t, target, z))) : null;
      if (drop && (!pick || pick.d > 170)) return { ...drop, why: 'drop' };
      if (pick) return { ...pick, why: 'pick' };
    }
    return null;
  }
  const ALL = { give: true, herbs: true, tidy: true, coins: true, build: true, calls: true, goods: [0, 1, 2, 3, SOUP], feed: true, till: true };
  // The healer: build what can be paid, answer a call with the right brew in the bag, then the work at hand, then the other part.
  function hint(s) {
    const p = offered(s).filter((id) => s.coins >= cost(s, id) - (s.paid[id] || 0)).sort((a, b) => cost(s, a) - cost(s, b))[0]; if (p) return { x: PLOTS[p].x, y: PLOTS[p].y, id: p, why: 'build' };
    const c = closest(s, s.calls.filter((q) => count(s.bag, 'potion', q.t)).map((q) => door(q.house))); if (c && !(!has(s, 'nurse') && zone(s.y) === 0 && s.sick.some((q) => q.at === 'bed' && zone(q.y) === 0 && count(s.bag, 'potion', q.t)))) return { ...c, why: 'call' };
    const z = part(s), max = bagMax(s), at = (q) => next(s, s, s.bag, max, ALL, q); if (!has(s, 'gate')) return at(z);
    const held = s.bag.filter((q) => q.k === 'good').length, go = has(s, 'mill') && (z === 2 || held >= max - 1 || s.till >= 60) ? nextCraft(s, s, s.bag, max, ALL, true) : null; if (go) return go;
    // Someone found in the forest is led to a free bed; the lost are looked for once the shelter has nothing else urgent.
    if (z === 3 && has(s, 'forest') && freeBed(s, 3) >= 0) {
      if (s.sick.some((p) => p.at === 'follow')) return { ...spot(freeBed(s, 3)), why: 'lead' };
      const a = at(3), c = closest(s, s.sick.filter((p) => p.at === 'lost').map((p) => ({ x: p.x, y: p.y }))); if (c && !(a && ['give', 'coins', 'tidy', 'take'].includes(a.why)) && !perk(s, 'ranger', 1)) return { ...c, why: 'seek' };
    }
    // The nearest part of the world with work to do; once the bridge stands, those that manage by themselves come last.
    // A land manages by itself only when its helper has got what they asked for.
    const busy = (q) => has(s, 'bridge') && (CREWED[q] || []).every((id) => has(s, id) && (q < 3 || perk(s, id, 1))) ? 10 : 0, open = [0, 1, ...(has(s, 'forest') ? [3] : []), ...(has(s, 'swamp') ? [4] : []), ...(has(s, 'mountain') ? [5] : [])];
    for (const q of open.sort((a, c) => busy(a) + Math.abs(a - z) - busy(c) - Math.abs(c - z))) { const a = at(q); if (a) return a; if (q === 3 && z !== 3 && freeBed(s, 3) >= 0 && !perk(s, 'ranger', 1)) { const c = s.sick.find((p) => p.at === 'lost'); if (c) return { x: c.x, y: c.y, why: 'seek' }; } }
    return (has(s, 'mill') ? nextCraft(s, s, s.bag, max, ALL, true) : null);
  }
  const CAN = { herbalist: { herbs: true, zoned: true }, maid: { tidy: true, zoned: true }, nurse: { give: true, zoned: true }, keeper: { coins: true, zoned: true }, till: { herbs: true, zoned: true }, agata: { give: true, tidy: true, coins: true, zoned: true }, ranger: { herbs: true, give: true, tidy: true, coins: true, zoned: true }, ruta: { herbs: true, zoned: true }, berg: { herbs: true, give: true, tidy: true, coins: true, zoned: true } };
  const CREWED = { 0: ['herbalist', 'maid', 'nurse', 'keeper'], 1: ['till', 'agata'], 3: ['ranger'], 4: ['ruta'], 5: ['berg'] };
  const able = (s, id) => (id === 'ruta' && perk(s, id, 1) ? { ...CAN[id], give: true, calls: true } : CAN[id]);
  const freeBed = (s, z, who = s) => closest(who, BEDS.map((b, i) => ({ ...b, i })).filter((b) => zone(b.y) === z && bedOpen(s, b.i) && !s.beds[b.i].dirty && !s.sick.some((p) => p.bed === b.i)))?.i ?? -1;

  const CARRY = { herbalist: 2, nurse: 1, till: 2 }; // which wish lets them carry six

  // The way round walls and houses: through the gate, then along the middle street.
  function route(s, to) {
    // Between the city and the quarter there is only the arch, and the street that leads to it.
    if (part(s) === 2) { if (part(to) === 2) return to; if (Math.abs(s.y - ARCH.y) < 24) return { x: 930, y: ARCH.y }; return s.x > 1580 && s.y > 1400 ? { x: 1540, y: s.y } : { x: s.x, y: ARCH.y }; }
    if (part(to) === 2 && zone(s.y)) { if (Math.abs(s.y - ARCH.y) < 24) return { x: 1070, y: ARCH.y }; to = { x: 930, y: ARCH.y }; if (Math.abs(s.y - ARCH.y) < 60) return { x: s.x, y: ARCH.y }; }
    const z = zone(s.y), across = !z !== !zone(to.y);
    if (z === 0) { if (!across && s.y > 846) return { x: s.x, y: 830 }; if (!across) return s.y > 785 && to.y < 735 && Math.abs(to.x - 500) < 90 ? { x: 560, y: 775 } : to; if (s.y < 770) return { x: 562, y: 790 }; return Math.abs(s.x - 500) > 22 ? { x: 500, y: 838 } : { x: 500, y: 945 }; }
    const y = across ? 850 : to.y; if (Math.abs(y - s.y) < 60 && !across) return to; return Math.abs(s.x - 500) > 22 ? { x: 500, y: s.y } : { x: 500, y };
  }

  function toward(who, to, step) { const d = Math.hypot(to.x - who.x, to.y - who.y); who.walk = d > 3; if (d <= step || !d) { who.x = to.x; who.y = to.y; return true; } if (Math.abs(to.x - who.x) > 2) who.dir = Math.sign(to.x - who.x); who.x += (to.x - who.x) / d * step; who.y += (to.y - who.y) / d * step; return false; }

  const SOLID = (s) => [...BEDS.filter((_, i) => bedOpen(s, i)).map((b) => ({ x: b.x, y: b.y, r: 25 })), ...POTS.filter((p) => kindOpen(s, p.t)).map((p) => ({ x: p.x, y: p.y, r: 25 })), { x: 500, y: 735, r: 30 }, { x: 600, y: 1520, r: 32 }];
  function bounds(s) { if (has(s, 'crafts') && s.x > EAST && s.y <= H) { s.x = Math.min(W - 40, s.x); s.y = Math.max(1168, Math.min(1850, s.y)); return; } const edge = s.y > CITY ? 40 : 85; s.x = Math.max(edge, Math.min(has(s, 'crafts') && s.y > CITY && s.y < 1888 ? EAST : EAST - edge, s.x)); s.y = Math.max(100, Math.min(lowest(s), s.y)); }
  const lowest = (s) => (has(s, 'mountain') ? 3630 : has(s, 'swamp') ? 3090 : has(s, 'bridge') ? 2600 : has(s, 'quay') ? 1880 : has(s, 'market') ? 1590 : has(s, 'gate') ? 1188 : 850);

  // Ruta keeps to the planks: along the middle ones to the right row, then along it.
  function dry(s, q, to) { const end = plank(to.x, to.y); if (Math.abs(q.y - end.y) < 24) return { x: end.x, y: Math.abs(q.x - end.x) < 40 ? end.y : plank(q.x, end.y).y }; return Math.abs(q.x - 500) > 12 ? { x: 500, y: q.y } : { x: 500, y: end.y }; }
  // The three lands: the lost in the forest, the calls from the huts, the sick who come down from the pass.
  function lands(s, dt, out) {
    if (has(s, 'forest')) {
      const lost = s.sick.filter((p) => p.at === 'lost' || p.at === 'follow');
      if ((s.lostIn -= dt) <= 0 && lost.length < 2) { const free = LOST.filter((q) => !lost.some((p) => near(p, q, 90)) && !near(s, q, 200)); s.lostIn = 5; if (free.length) { const q = free[Math.floor(random(s) * free.length)]; s.sick.push({ id: s.came, look: s.came++, t: 5, at: 'lost', land: 3, city: true, x: q.x, y: q.y, bed: -1, dir: 1 }); } }
      const by = zone(s.y) === 3; let k = 0;
      for (const p of lost) {
        const bed = freeBed(s, 3, p); p.walk = false;
        if (bed >= 0 && (perk(s, 'ranger', 1) || (p.at === 'follow' && near(p, spot(bed), 120)))) { p.at = 'go'; p.bed = bed; continue; }
        if (p.at === 'lost') { if (by && near(s, p, 70)) { p.at = 'follow'; out.push({ e: 'join', x: p.x, y: p.y }); } } else if (!by) p.at = 'lost'; else if (!near(s, p, 46 + k++ * 34)) toward(p, s, speed(s) * 1.1 * dt);
      }
    }
    if (has(s, 'swamp') && (s.hutIn -= dt) <= 0) { const ask = s.calls.filter((c) => HOUSES[c.house].need === 'swamp'), free = HOUSES.map((h, i) => i).filter((i) => HOUSES[i].need === 'swamp' && !ask.some((c) => c.house === i)), dark = free.filter((i) => !s.lit[i]), list = dark.length ? dark : free; s.hutIn = 7; if (ask.length < 2) { s.calls.push({ house: list[Math.floor(random(s) * list.length)], t: 6 }); out.push({ e: 'ask' }); } }
    if (has(s, 'mountain')) {
      const line = s.sick.filter((p) => p.at === 'line' && p.land === 5);
      if ((s.passIn -= dt) <= 0 && line.length < 3) { s.passIn = 4; s.sick.push({ id: s.came, look: s.came++, t: 7, at: 'line', land: 5, city: true, x: 440, y: SOUTH + 30, bed: -1, dir: 1 }); }
      line.forEach((p, i) => { const bed = freeBed(s, 5, p); if (bed >= 0 && p.y < 3560) { p.at = 'go'; p.bed = bed; } else toward(p, { x: 430 - i * 42, y: 3530 }, 150 * dt); });
    }
  }

  // ---- one step of the world; dir: where the player is pushed, length up to 1. Returns what happened, for sound and picture. ----
  function step(s, dir, dt) {
    const out = []; if (!(dt > 0)) return out; // time never runs backwards
    const l = Math.hypot(dir.x, dir.y), was = s.y, wasX = s.x; s.walk = l > 0.05;
    if (s.walk) { const k = speed(s) * dt / Math.max(1, l); s.x += dir.x * k; s.y += dir.y * k; if (Math.abs(dir.x) > 0.1) s.dir = Math.sign(dir.x); }
    for (const c of SOLID(s)) { const d = Math.hypot(s.x - c.x, s.y - c.y), r = c.r + 11; if (d < r) { const nx = d ? (s.x - c.x) / d : 0, ny = d ? (s.y - c.y) / d : 1; s.x = c.x + nx * r; s.y = c.y + ny * r; } }
    for (const h of s.x > EAST ? BLOCKS : HOUSES) if (Math.abs(s.x - h.x) < 49 && s.y > h.y - 44 && s.y < h.y + 12) { const dx = 49 - Math.abs(s.x - h.x), up = s.y - h.y + 44, down = h.y + 12 - s.y; if (dx < up && dx < down) s.x += Math.sign(s.x - h.x || 1) * dx; else if (down < up) s.y = h.y + 12; else s.y = h.y - 44; }
    // The wall has one opening, the gate.
    if (s.y > 850 && s.y < 918 && Math.abs(s.x - 500) > 36) { if (was <= 850) s.y = 850; else if (was >= 918) s.y = 918; else s.x = 500 + Math.sign(s.x - 500) * 36; }
    // The river is crossed on the bridge, the bog on planks.
    if (s.y > 1888 && s.y < 2084 && Math.abs(s.x - 500) > 42 && has(s, 'bridge')) { if (was <= 1888) s.y = 1888; else if (was >= 2084) s.y = 2084; else s.x = 500 + Math.sign(s.x - 500) * 42; }
    if (zone(s.y) === 4) { const q = plank(s.x, s.y); s.x = q.x; s.y = q.y; }
    // So has the eastern wall: the arch.
    if (has(s, 'crafts') && s.x > EAST - 40 && s.x < EAST + 40 && Math.abs(s.y - ARCH.y) > 34) { if (wasX <= EAST - 40) s.x = EAST - 40; else if (wasX >= EAST + 40) s.x = EAST + 40; else s.y = ARCH.y + Math.sign(s.y - ARCH.y) * 34; }
    bounds(s);

    s.act -= dt; if (s.act <= 0 && (work(s, s, s.bag, bagMax(s), ALL, out) || craft(s, s, s.bag, bagMax(s), ALL, out))) s.act = 0.17;
    tidy(s, s, dt, out); gather(s, s, 72, out); takings(s, s, 72, out);
    // Coins leave only after a second inside the circle, so walking across one costs nothing.
    const on = offered(s).find((id) => inside(s, PLOTS[id])); if (!on) s.stand = null; else if (!s.stand || s.stand.id !== on) s.stand = { id: on, t: 0 }; else s.stand.t += dt;
    if (on && s.stand.t >= STAND && s.coins > 0) { const id = on;
      const full = cost(s, id), n = Math.min(s.coins, full - (s.paid[id] || 0), Math.max(1, Math.ceil(full * dt / 0.9))); s.coins -= n; s.paid[id] = (s.paid[id] || 0) + n; out.push({ e: 'pay', id });
      if (s.paid[id] >= full) { delete s.paid[id]; s.built[id] = (s.built[id] || 0) + 1; s.stand = null; out.push({ e: 'built', id, x: PLOTS[id].x, y: PLOTS[id].y }); }
    }

    PATCHES.forEach((p, i) => { const q = s.patches[i]; if (patchOpen(s, i) && q.n < PLANTS && (q.grow += dt * (perk(s, ['herbalist', 'till'][zone(p.y)], 1) ? 1.7 : 1)) >= GROW) { q.grow = 0; q.n++; } });
    s.pots.forEach((p, t) => { if (p.brew > 0 && (p.brew -= dt * (perk(s, 'nurse', 2) ? 1.6 : 1)) <= 0) { p.brew = 0; p.ready++; out.push({ e: 'brewed' }); } if (p.brew <= 0 && KINDS[t].herbs.every((h) => p.in[h] > 0)) { for (const h of KINDS[t].herbs) p.in[h]--; p.brew = BREW; } });
    for (const id of Object.keys(s.quest)) { const f = wish(s, id).need.find; if (f && !s.quest[id].found && near(s, { x: f[0], y: f[1] }, 46)) { s.quest[id].found = 1; out.push({ e: 'found', id, x: f[0], y: f[1] }); } }

    // the sick
    if (has(s, 'gate') && (s.callIn -= dt) <= 0 && s.calls.filter((c) => HOUSES[c.house].need !== 'swamp').length < 1 + (has(s, 'market') ? 1 : 0) + (has(s, 'quay') ? 1 : 0)) {
      const free = HOUSES.map((h, i) => i).filter((i) => HOUSES[i].need !== 'swamp' && has(s, HOUSES[i].need) && !s.calls.some((c) => c.house === i)), dark = free.filter((i) => !s.lit[i]), list = dark.length ? dark : free, open = [0, 1, 2, 3, 4].filter((t) => kindOpen(s, t));
      s.callIn = 14; s.calls.push({ house: list[Math.floor(random(s) * list.length)], t: open[Math.floor(random(s) * open.length)] }); out.push({ e: 'ask' });
    }
    if (has(s, 'fever') && (s.spawnCity -= dt) <= 0 && s.sick.filter((p) => p.at === 'line' && p.city && !p.land).length < 3) { s.spawnCity = 3; const open = [3, 4].filter((t) => kindOpen(s, t)), left = random(s) < 0.5 || has(s, 'crafts'); s.sick.push({ id: s.came, look: s.came++, t: open[Math.floor(random(s) * open.length)], at: 'line', city: true, x: left ? -30 : EAST + 30, y: 1560, bed: -1, dir: 1 }); }
    const line = s.sick.filter((p) => p.at === 'line' && !p.city); s.spawn -= dt;
    if (s.spawn <= 0 && line.length < 4) { s.spawn = 2; const open = [0, 1, 2].filter((t) => kindOpen(s, t)); s.sick.push({ id: s.came, look: s.came++, t: open[Math.floor(random(s) * open.length)], at: 'line', x: GATE.x + (random(s) - 0.5) * 200, y: 1220, bed: -1, dir: 1 }); }
    for (const city of [false, true]) s.sick.filter((p) => p.at === 'line' && !p.land && !!p.city === city).forEach((p, i) => {
      const bed = BEDS.findIndex((b, q) => zone(b.y) === (city ? 1 : 0) && bedOpen(s, q) && !s.beds[q].dirty && !s.sick.some((z) => z.bed === q));
      if (bed >= 0 && (city ? p.x > 20 && p.x < EAST - 20 : p.y < 1080)) { p.bed = bed; p.at = 'go'; return; } toward(p, city ? { x: 420 - i * 42, y: 1560 } : { x: GATE.x, y: GATE.y + 25 + i * 42 }, 150 * dt);
    });
    lands(s, dt, out);
    for (let i = s.sick.length - 1; i >= 0; i--) {
      const p = s.sick[i];
      if (p.at === 'go') { const to = p.y > 890 && !p.city ? { x: GATE.x, y: 885 } : spot(p.bed); if (toward(p, to, 165 * dt) && (p.city || p.y < 886)) { p.at = 'bed'; p.x = BEDS[p.bed].x; p.y = BEDS[p.bed].y; p.walk = false; out.push({ e: 'ask', t: p.t }); } } else if (p.at === 'heal' && (p.left -= dt) <= 0) {
        const b = s.beds[p.bed]; b.coins += Math.round(pay(s, p.t) * (p.fed ? 1.5 : 1)); b.dirty = TIDY; s.stats.kinds[p.t]++; heal(s, out, p); Object.assign(p, spot(p.bed), { bed: -1, at: 'home' });
      } else if (p.at === 'home') { const to = p.land ? { x: p.land === 3 ? -40 : p.x, y: p.land === 3 ? p.y : SOUTH + 40 } : p.city ? { x: p.id % 2 && !has(s, 'crafts') ? EAST + 40 : -40, y: 1560 } : p.y < 880 ? { x: GATE.x, y: 885 } : { x: GATE.x + (p.id % 2 ? 380 : -380), y: 1010 }; if (toward(p, to, 170 * dt) && (p.city || p.y > 900)) s.sick.splice(i, 1); }
    }

    // the crafts quarter: what grows, what is made, who buys
    if (has(s, 'mill')) {
      FIELDS.forEach((f, i) => { const q = s.fields[i]; if (fieldOpen(s, f.t) && q.n < PLANTS && (q.grow += dt) >= GROW) { q.grow = 0; q.n++; } });
      for (const q of SHOPS) { const w = s.shops[q.id]; if (w.busy > 0 && (w.busy -= dt) <= 0) { w.busy = 0; w.ready += q.n; out.push({ e: 'brewed' }); } if (has(s, q.id) && w.busy <= 0 && w.ready < 8 && q.in.every((t) => w.in[t] > 0)) { for (const t of q.in) w.in[t]--; w.busy = q.time; } }
    }
    if (has(s, 'stall')) {
      const sale = onSale(s), line = s.buyers.filter((p) => p.at === 'line');
      if ((s.buyIn -= dt) <= 0 && line.length < 4) { s.buyIn = has(s, 'fair') ? 3.4 : 5; const lie = sale.filter((t) => s.shelf[t] > 0), from = lie.length ? lie : sale; s.buyers.push({ id: s.came, look: s.came++, t: from[Math.floor(random(s) * from.length)], at: 'line', x: W + 30, y: 1512, wait: 0, dir: -1 }); }
      line.forEach((p, i) => {
        if (!toward(p, { x: 1650 + i * 38, y: 1512 }, 150 * dt)) return; p.dir = -1; p.wait += dt;
        // Nobody leaves without a purchase: after a while they take what there is.
        if (!s.shelf[p.t] && (p.wait > 8 || !sale.includes(p.t))) p.t = sale.find((t) => s.shelf[t] > 0) ?? sale[p.id % sale.length];
        if (p.wait > 0.6 && s.shelf[p.t] > 0) { s.shelf[p.t]--; s.stats.sold++; s.till += Math.round(PRICE[p.t] * (has(s, 'fair') ? 1.5 : 1)); p.at = 'home'; out.push({ e: 'sold', x: p.x, y: p.y }); }
      });
      s.buyers = s.buyers.filter((p) => p.at === 'line' || !toward(p, { x: W + 40, y: 1540 }, 160 * dt));
    }
    for (const id of Object.keys(CREW)) if (has(s, id)) {
      const can = CREW[id], q = s.crew[id] || (s.crew[id] = { x: can.x, y: can.y, bag: [], act: 0, dir: 1 }), there = toward(q, nextCraft(s, q, q.bag, 4, can) || can, 175 * dt); q.act -= dt;
      if (there && q.act <= 0 && craft(s, q, q.bag, 4, can, [])) q.act = 0.4; if (can.till) takings(s, q, 40, out);
    }

    // helpers
    for (const id of Object.keys(HELPERS)) if (has(s, id)) {
      const q = s.helpers[id] || (s.helpers[id] = { ...HELPERS[id], bag: [], act: 0, dir: 1 }), max = perk(s, id, CARRY[id] || 9) ? 6 : 3; q.act -= dt;
      // Someone who has something to say stops when the healer comes close.
      if (mood(s, id) && near(s, q, 100)) { q.walk = false; q.dir = Math.sign(s.x - q.x) || 1; continue; }
      const can = able(s, id), goal = next(s, q, q.bag, max, can, zone(HELPERS[id].y)) || HELPERS[id], wet = id === 'ruta', to = wet ? dry(s, q, goal) : goal, there = toward(q, to, 190 * (perk(s, 'agata', 2) ? 1.25 : 1) * (id === 'agata' && perk(s, id, 1) ? 1.4 : 1) * dt);
      if ((there || wet) && q.act <= 0 && (can.herbs || can.give)) { if (work(s, q, q.bag, max, can, wet ? out : [])) q.act = 0.4; }
      if (CAN[id].tidy) tidy(s, q, id === 'maid' && perk(s, id, 1) ? dt * 2 : dt, []); if (CAN[id].coins) gather(s, q, 40, out);
    }
    return out;
  }

  // People are not saved: after a reload they come to the gate anew. Numbers are checked, the unknown is dropped.
  const pack = (s) => ({ v: 1, x: s.x, y: s.y, coins: s.coins, healed: s.healed, built: s.built, paid: s.paid, piles: s.beds.map((b) => b.coins), lit: s.lit, bond: s.bond, quest: s.quest, stats: s.stats, seed: s.seed, shops: Object.fromEntries(SHOPS.map((q) => [q.id, { in: s.shops[q.id].in, ready: s.shops[q.id].ready }])), shelf: s.shelf, till: s.till });
  function normalize(raw) {
    const s = newState(); if (!raw || typeof raw !== 'object') return s; const num = (v, d, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d), int = (v, b) => Math.floor(num(v, 0, 0, b));
    s.healed = int(raw.healed, 1e9); s.seed = Math.max(1, int(raw.seed, 2147483646)) || 1; s.coins = int(raw.coins, 1e9);
    const b = raw.built && typeof raw.built === 'object' ? raw.built : {}, p = raw.paid && typeof raw.paid === 'object' ? raw.paid : {};
    for (const id of Object.keys(PLOTS)) { const n = int(b[id], PLOTS[id].times || 1); if (n && (PLOTS[id].after || []).every((q) => has(s, q))) s.built[id] = n; }
    s.x = num(raw.x, s.x, 0, W); s.y = num(raw.y, s.y, 0, SOUTH); bounds(s); if (zone(s.y) === 4) Object.assign(s, { x: plank(s.x, s.y).x, y: plank(s.x, s.y).y }); if (Array.isArray(raw.lit)) s.lit = s.lit.map((_, i) => (raw.lit[i] && has(s, HOUSES[i].need) ? 1 : 0));
    const st = raw.stats && typeof raw.stats === 'object' ? raw.stats : {}; s.stats.calls = int(st.calls, 1e9); s.stats.sold = int(st.sold, 1e9); if (Array.isArray(st.kinds)) s.stats.kinds = s.stats.kinds.map((_, i) => int(st.kinds[i], 1e9));
    for (const id of Object.keys(HELPERS)) if (has(s, id)) { s.bond[id] = int(raw.bond && raw.bond[id], Story.QUESTS[id].length); const q = raw.quest && raw.quest[id]; if (q && typeof q === 'object' && agree(s, id)) { s.quest[id].base = Math.min(s.quest[id].base, int(q.base, 1e9)); s.quest[id].found = q.found ? 1 : 0; } }
    for (const id of offered(s)) { const n = int(p[id], cost(s, id) - 1); if (n) s.paid[id] = n; }
    if (Array.isArray(raw.piles)) s.beds.forEach((q, i) => { q.coins = bedOpen(s, i) ? int(raw.piles[i], 1e6) : 0; });
    const box = (v, to) => { if (v && typeof v === 'object') GOODS.forEach((_, t) => { const n = int(v[t], 20); if (n) to[t] = n; }); };
    for (const q of SHOPS) { const w = raw.shops && raw.shops[q.id]; if (w && typeof w === 'object' && has(s, q.id)) { box(w.in, s.shops[q.id].in); s.shops[q.id].ready = int(w.ready, 20); } }
    if (has(s, 'stall')) { box(raw.shelf, s.shelf); s.till = int(raw.till, 1e6); }
    return s;
  }
  return { SOUTH, LANDS, LOST, PLANKS, patchOpen, EAST, GOODS, FIELDS, SHOPS, STALL, COUNTER, ARCH, CREW, PRICE, fieldOpen, onSale, part, W, H, CITY, GATE, HERBS, HOUSES, KINDS, PATCHES, POTS, BEDS, PLOTS, STREETS, HELPERS, PLANTS, HEAL, BREW, TIDY, has, kindOpen, bedOpen, bagMax, cost, offered, streets, STAND, wants, demand, herbOpen, hint, route, zone, perk, wish, progress, mood, agree, thank, errand, step, newState, pack, normalize };
});
