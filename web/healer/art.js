'use strict';
// Everything drawn in «Лекарь»: a monastery at dusk, seen from above and a little from the front.
// People, houses and things are sprites from atlas.webp; light, steam and signs are drawn by code.
(function (root) {
  const TAU = Math.PI * 2;
  const P = (g, c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); };
  const S = (g, c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(d)); };
  const O = (g, c, x, y, r, q = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, q, 0, 0, TAU); g.fill(); };
  const R = (g, c, x, y, w, h, r = 0) => { g.fillStyle = c; g.beginPath(); if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); };
  const HERB = ['#6fcf7a', '#f0a63a', '#b48be8', '#62bdf0', '#f0869f', '#f0506e', '#5fd6e0', '#efe2a4'], DARK = ['#2f7d46', '#b5651d', '#6e48a8', '#27699a', '#a8405c', '#9c1f3c', '#23808c', '#a08a3e'];

  // ---- the drawn sprites: one picture, cut from the sheets by tools/healer ----
  const F = root.HealerAtlas, sheet = new Image();
  const get = (img, src) => new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error(src)); img.src = src; });
  // Textures of the ground, each on its own canvas so that it can repeat; the number is how many units one copy covers.
  const SPAN = { warm: 240, cold: 240, grass: 340, cobbles: 300, path: 230, water: 380, forest: 360, bog: 380, snow: 400 }, tiles = {};
  async function load() {
    const soil = new Image(); await Promise.all([get(sheet, 'atlas.webp'), get(soil, 'ground.webp')]);
    Object.keys(SPAN).forEach((n, i) => { const c = tiles[n] = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(soil, i % 3 * 544 + 16, Math.floor(i / 3) * 544 + 16, 512, 512, 0, 0, 512, 512); });
  }
  function ground(g, n) { const p = g.createPattern(tiles[n], 'repeat'); p.setTransform(new DOMMatrix().scale(SPAN[n] / 512)); return p; }
  // Stands a sprite with its foot on (0, 0).
  function put(g, name, k = 1) { const [x, y, w, h, fx, fy, u] = F[name]; g.drawImage(sheet, x, y, w, h, -fx * u * k, -fy * u * k, w * u * k, h * u * k); }
  const herb = (g, t) => put(g, 'herb_0' + (t + 1)), potion = (g, t) => put(g, 'potion_0' + (t + 1));
  const GOOD = ['wheat', 'flour', 'bread', 'veg', 'soup'], good = (g, t) => put(g, 'good_' + GOOD[t]);
  const item = (g, q) => (q.k === 'good' ? good : q.k === 'herb' ? herb : potion)(g, q.t);
  const shade = (g, r = 17) => O(g, 'rgba(8,10,24,.35)', 0, 0, r, r * 0.34);
  // One pose is drawn for each; walking is a hop and a sway.
  function stand(g, name, t, walk, bag = []) {
    shade(g); g.save(); g.translate(0, walk ? -Math.abs(Math.sin(t * 11)) * 3 : 0); g.rotate(walk ? Math.sin(t * 11) * 0.05 : 0); g.scale(1, walk ? 1 : 1 + Math.sin(t * 2) * 0.008);
    bag.forEach((q, i) => { g.save(); g.translate(-22 - (i % 2) * 3, -10 - i * 13); item(g, q); g.restore(); }); put(g, name); g.restore();
  }
  const healer = (g, t, walk, bag, view = 'side') => stand(g, 'healer_' + view, t, walk, bag);
  const NEW = ['miller', 'baker', 'trader', 'ranger', 'ruta', 'berg'], WHO = { ...Object.fromEntries(NEW.map((n) => [n, n])), herbalist: 'marta', maid: 'ana', nurse: 'luca', keeper: 'toma', till: 'til', agata: 'agata', me: 'healer' };
  const helper = (g, id, t, walk, bag) => stand(g, (NEW.includes(id) ? 'folk_' : 'helper_') + WHO[id], t, walk, bag);
  const guest = (look, ill) => `person_0${look % 4 + 1}_${ill ? 'sick' : 'well'}`;
  const person = (g, look, t, walk, ill) => stand(g, guest(look, ill), t, walk);
  function face(g, id, size) { const [x, y, w, h] = F['face_' + WHO[id]]; g.drawImage(sheet, x, y, w, h, 0, 0, size, size); }

  // A bed seen from its foot; the one who lies in it is tucked in up to the chin.
  function bed(g, dirty, p, k) {
    g.save(); g.translate(0, 31); shade(g, 34); put(g, dirty ? 'bed_unmade' : 'bed_made'); g.restore();
    if (p) { g.save(); g.beginPath(); g.rect(-24, -60, 48, 53); g.clip(); g.translate(-2, 23); put(g, guest(p.look, !k)); g.restore(); }
  }
  function pot(g, t, brew, ready, time) {
    g.save(); g.translate(0, 20); shade(g, 34); put(g, 'cauldron'); g.restore(); O(g, DARK[t], 0, -32, 26, 6.6); O(g, HERB[t], 0, -31, 22.5, 4.8);
    for (let i = 0; i < 3; i++) { const k = (time * (brew ? 1.3 : 0.25) + i / 3) % 1; O(g, '#ffffff88', Math.sin(i * 9) * 12, -33 - k * (brew ? 5 : 1), 2.6 * (1 - k) + 0.6); }
    if (brew) for (let i = 0; i < 4; i++) { const k = (time * 0.45 + i / 4) % 1; g.globalAlpha = 0.45 * (1 - k) * Math.min(1, k * 5); O(g, HERB[t], Math.sin(time * 1.6 + i * 2) * 7 * k, -38 - k * 34, 5 + k * 7); } g.globalAlpha = 1;
    for (let i = 0; i < Math.min(5, ready); i++) { g.save(); g.translate(-28 + i * 14, 38); potion(g, t); g.restore(); }
  }
  function patch(g, t, n) { const name = 'garden_0' + (t + 1); g.save(); g.translate(0, 26); shade(g, 50); put(g, n > 2 ? name : n ? name + '_half' : t > 4 ? name + '_empty' : 'garden_empty'); g.restore(); }
  function field(g, t, n) { g.save(); g.translate(0, 26); if (t) shade(g, 50); put(g, 'field_' + GOOD[t] + (n > 2 ? '' : n ? '_half' : '_empty')); g.restore(); }
  function coin(g, x, y, r = 6) { O(g, '#a8701a', x, y + 1, r, r * 0.9); O(g, '#f7c948', x, y, r, r * 0.86); O(g, '#ffe695', x - r * 0.2, y - r * 0.2, r * 0.45, r * 0.35); }
  // Each house has its own look, in ruins until somebody there is well again.
  const HOMES = ['cottage', 'townhouse', 'townhouse', 'cottage', 'bakery', 'barn', 'cottage', 'cottage', 'barn', 'townhouse', 'townhouse', 'cottage', 'greenhouse', 'infirmary', 'bakery', 'townhouse', 'mill', 'cottage', 'townhouse', 'barn', 'hut', 'hut', 'hut', 'hut'];
  const SHOP = { mill: 'mill', bakery: 'bakery', kitchen: 'townhouse', garden: 'greenhouse' };
  function shop(g, id, open) { shade(g, 58); put(g, SHOP[id] + (open ? '' : '_ruin')); }
  function house(g, i, lit) { g.save(); if (HOMES[i] === 'hut') for (const x of [-44, -16, 14, 42]) { R(g, '#4a3022', x - 4, -6, 8, 30, 2); O(g, 'rgba(190,225,220,.25)', x, 24, 11, 3); } else if (i % 5 > 2 && HOMES[i] !== 'infirmary') g.scale(-1, 1); shade(g, 54); put(g, HOMES[i] + (lit ? '' : '_ruin')); g.restore(); }
  function tree(g, dead, kind = 'green') { shade(g, 24); put(g, dead ? 'tree_bare' : 'tree_' + kind); }
  function thingOf(g, name, r) { if (r) shade(g, r); put(g, name); }
  function rubble(g, seed) { const k = 0.8 + (seed % 3) * 0.12; g.save(); g.translate(((seed * 31) % 17) - 8, 12); if (seed % 2) g.scale(-1, 1); g.scale(k, k); g.globalAlpha = 0.85; put(g, seed % 4 ? 'rock_small' : 'rock_large'); g.restore(); }
  // Things the helpers have lost, and what a fulfilled wish leaves in the world.
  const LOST = { herbalist: 'knife', maid: 'music_box', nurse: 'book', keeper: 'keys', till: 'flute', ranger: 'horn' };
  const thing = (g, id) => put(g, 'lost_' + LOST[id]);
  // It walks, waits sitting, and falls asleep if nobody goes anywhere.
  function cat(g, t, walk, rest) { shade(g, 15); put(g, walk ? 'cat_walk_' + (1 + Math.floor(t * 7) % 2) : rest > 5 ? 'cat_sleep' : 'cat_sit'); }
  function supper(g) { shade(g, 92); put(g, 'supper'); }
  // The chapel holds the bell: whole once the bell is up, and it rings with circles.
  function chapel(g, whole, ring, t) { shade(g, 60); put(g, whole ? 'chapel' : 'chapel_ruin'); if (ring) for (let i = 0; i < 3; i++) { const k = (t * 0.7 + i / 3) % 1; g.strokeStyle = `rgba(255,224,138,${0.7 * (1 - k)})`; g.lineWidth = 2; g.beginPath(); g.arc(4, -88, 14 + k * 46, 0, TAU); g.stroke(); } }

  root.HealerArt = { load, ground, P, S, O, R, HERB, herb, potion, healer, person, helper, face, bed, pot, patch, field, good, shop, coin, house, tree, rubble, chapel, thing, thingOf, cat, supper };
})(self);
