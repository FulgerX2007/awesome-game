'use strict';
// Everything drawn in «Лекарь»: a monastery at dusk, seen from above and a little from the front.
// People, houses and things are sprites from atlas.webp; the ground, light and a few small things are drawn by code.
(function (root) {
  const TAU = Math.PI * 2;
  const P = (g, c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); };
  const S = (g, c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(d)); };
  const O = (g, c, x, y, r, q = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, q, 0, 0, TAU); g.fill(); };
  const R = (g, c, x, y, w, h, r = 0) => { g.fillStyle = c; g.beginPath(); if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); };
  const HERB = ['#6fcf7a', '#f0a63a', '#b48be8', '#62bdf0', '#f0869f'], DARK = ['#2f7d46', '#b5651d', '#6e48a8', '#27699a', '#a8405c'];

  // ---- the drawn sprites: one picture, cut from the sheets by tools/healer ----
  const F = root.HealerAtlas, sheet = new Image();
  const load = () => new Promise((ok, no) => { sheet.onload = ok; sheet.onerror = () => no(new Error('atlas')); sheet.src = 'atlas.webp'; });
  // Stands a sprite with its foot on (0, 0).
  function put(g, name, k = 1) { const [x, y, w, h, fx, fy, u] = F[name]; g.drawImage(sheet, x, y, w, h, -fx * u * k, -fy * u * k, w * u * k, h * u * k); }
  const herb = (g, t) => put(g, 'herb_0' + (t + 1)), potion = (g, t) => put(g, 'potion_0' + (t + 1));
  const item = (g, q) => (q.k === 'herb' ? herb(g, q.t) : potion(g, q.t));
  const shade = (g, r = 17) => O(g, 'rgba(8,10,24,.35)', 0, 0, r, r * 0.34);
  // One pose is drawn for each; walking is a hop and a sway.
  function stand(g, name, t, walk, bag = []) {
    shade(g); g.save(); g.translate(0, walk ? -Math.abs(Math.sin(t * 11)) * 3 : 0); g.rotate(walk ? Math.sin(t * 11) * 0.05 : 0); g.scale(1, walk ? 1 : 1 + Math.sin(t * 2) * 0.008);
    bag.forEach((q, i) => { g.save(); g.translate(-22 - (i % 2) * 3, -10 - i * 13); item(g, q); g.restore(); }); put(g, name); g.restore();
  }
  const healer = (g, t, walk, bag, view = 'side') => stand(g, 'healer_' + view, t, walk, bag);
  const WHO = { herbalist: 'marta', maid: 'ana', nurse: 'luca', keeper: 'toma', till: 'til', agata: 'agata', me: 'healer' };
  const helper = (g, id, t, walk, bag) => stand(g, 'helper_' + WHO[id], t, walk, bag);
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
  // A full bed is drawn as such; a picked one shows the bunches that are left behind the front board of the same box.
  function patch(g, t, n) {
    const name = 'garden_0' + (t + 1), [x, y, w, h, fx, fy, u] = F[name], front = 94 * 0.32 / u; g.save(); g.translate(0, 26); shade(g, 50);
    if (n >= 4) put(g, name); else { R(g, '#7a431d', -46, -50, 92, 34, 4); R(g, '#3d2418', -40, -46, 80, 34, 3); for (let i = 0; i < 4; i++) { g.save(); g.translate(-28 + i * 19, -18 - (i % 2) * 9); if (i < n) { g.scale(1.45, 1.45); herb(g, t); } else S(g, '#6fa35c', 2.4, 'M0 0V-7M0 -2L-5 -7M0 -2L5 -7'); g.restore(); } g.drawImage(sheet, x, y + h - front, w, front, -fx * u, (h - front - fy) * u, w * u, front * u); }
    g.restore();
  }
  function coin(g, x, y, r = 6) { O(g, '#a8701a', x, y + 1, r, r * 0.9); O(g, '#f7c948', x, y, r, r * 0.86); O(g, '#ffe695', x - r * 0.2, y - r * 0.2, r * 0.45, r * 0.35); }
  // Each house has its own look, in ruins until somebody there is well again.
  const HOMES = ['cottage', 'townhouse', 'townhouse', 'cottage', 'bakery', 'barn', 'cottage', 'cottage', 'barn', 'townhouse', 'townhouse', 'cottage', 'greenhouse', 'cottage', 'bakery', 'townhouse', 'mill', 'cottage', 'townhouse', 'barn'];
  function house(g, i, lit) { g.save(); if (i % 5 > 2) g.scale(-1, 1); shade(g, 54); put(g, HOMES[i] + (lit ? '' : '_ruin')); g.restore(); }
  function tree(g, dead, kind = 'green') { shade(g, 24); put(g, dead ? 'tree_bare' : 'tree_' + kind); }
  function thingOf(g, name, r) { if (r) shade(g, r); put(g, name); }
  function rubble(g, seed) { const k = 0.8 + (seed % 3) * 0.12; g.save(); g.translate(((seed * 31) % 17) - 8, 12); if (seed % 2) g.scale(-1, 1); g.scale(k, k); g.globalAlpha = 0.85; put(g, seed % 4 ? 'rock_small' : 'rock_large'); g.restore(); }
  // Things the helpers have lost, and what a fulfilled wish leaves in the world.
  function thing(g, id) {
    if (id === 'herbalist') { P(g, '#dfe6ee', 'M-2 -4L12 -18Q17 -13 6 -2Z'); S(g, '#8a5a34', 6, 'M-2 -2L-10 6'); } else if (id === 'maid') { R(g, '#a8486a', -13, -10, 26, 15, 3); P(g, '#c9698a', 'M-13 -11L-10 -22H12L13 -11Z'); O(g, '#ffd566', 0, -4, 3); S(g, '#fff3cf', 2, 'M3 -28V-37L9 -39V-31'); O(g, '#fff3cf', 1, -28, 2.6); O(g, '#fff3cf', 7, -31, 2.6); }
    else if (id === 'nurse') { R(g, '#5b2f2a', -13, -19, 26, 24, 3); R(g, '#8a4a3a', -10, -19, 23, 21, 2); R(g, '#f4e8c8', -10, 1, 22, 3); O(g, '#ffd566', 2, -9, 4.5); } else if (id === 'keeper') { S(g, '#d9b45a', 3, 'M-7 -14a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M-5 -8L-11 6M-11 6l4 2M0 -7V8M0 8h5M5 -8L11 5M11 5l4 -2'); }
    else { S(g, '#8a5a34', 6, 'M-13 5L13 -14'); S(g, '#c08a52', 3, 'M-13 4L13 -15'); for (const k of [-0.3, 0.1, 0.5]) O(g, '#3a2418', k * 13, -5 - k * 9.5, 1.5); }
  }
  function cat(g, t, walk) { O(g, 'rgba(8,10,24,.3)', 0, 1, 14, 4); const w = walk ? Math.sin(t * 14) * 3 : 0; S(g, '#2b2733', 3, `M-7 -6L${-8 + w} 0M7 -6L${7 - w} 0`); S(g, '#2b2733', 3.5, `M-10 -9Q-18 -12 -16 -${20 + Math.sin(t * 2) * 2}`); O(g, '#35303f', 0, -9, 11, 6); O(g, '#35303f', 11, -14, 6); P(g, '#35303f', 'M6 -17L7 -24L11 -19L15 -24L16 -17Z'); O(g, '#ffe08a', 10, -14, 1.2); O(g, '#ffe08a', 14, -14, 1.2); }
  function supper(g) { O(g, 'rgba(8,10,24,.35)', 0, 6, 98, 13); for (let i = 0; i < 4; i++) R(g, '#5b3d2a', -76 + i * 44, -46, 20, 24, 3); R(g, '#7a5236', -84, -14, 8, 20); R(g, '#7a5236', 76, -14, 8, 20); R(g, '#f1e8d6', -92, -30, 184, 22, 4); R(g, '#d8cbb2', -92, -12, 184, 8, 3); for (let i = 0; i < 8; i++) O(g, i % 3 ? '#c9d6dd' : '#e9b06a', -74 + i * 21, -20 + (i % 2) * 5, 6, 3.4); for (const x of [-40, 24]) { R(g, '#fff7e2', x, -42, 5, 18); O(g, '#ffcf5a', x + 2.5, -46, 3, 5); } for (let i = 0; i < 4; i++) R(g, i === 3 ? '#a8486a' : '#6b4730', -76 + i * 44, -2, 20, 14, 3); }
  // The chapel holds the bell: whole once the bell is up, and it rings with circles.
  function chapel(g, whole, ring, t) { shade(g, 60); put(g, whole ? 'chapel' : 'chapel_ruin'); if (ring) for (let i = 0; i < 3; i++) { const k = (t * 0.7 + i / 3) % 1; g.strokeStyle = `rgba(255,224,138,${0.7 * (1 - k)})`; g.lineWidth = 2; g.beginPath(); g.arc(4, -88, 14 + k * 46, 0, TAU); g.stroke(); } }

  root.HealerArt = { load, P, S, O, R, HERB, herb, potion, healer, person, helper, face, bed, pot, patch, coin, house, tree, rubble, chapel, thing, thingOf, cat, supper };
})(self);
