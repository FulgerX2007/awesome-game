'use strict';
// Everything drawn in «Лекарь»: a monastery at dusk, seen from above and a little from the front.
(function (root) {
  const TAU = Math.PI * 2;
  const P = (g, c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); };
  const S = (g, c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(d)); };
  const O = (g, c, x, y, r, q = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, q, 0, 0, TAU); g.fill(); };
  const R = (g, c, x, y, w, h, r = 0) => { g.fillStyle = c; g.beginPath(); if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); };
  const HERB = ['#6fcf7a', '#f0a63a', '#b48be8', '#62bdf0', '#f0869f'], DARK = ['#2f7d46', '#b5651d', '#6e48a8', '#27699a', '#a8405c'];

  function herb(g, t) { g.lineCap = 'round'; S(g, '#3f7a45', 2, 'M0 0V-9M0 -3L-5 -8M0 -3L5 -8'); if (t === 0) { O(g, HERB[0], -5, -10, 4, 3); O(g, HERB[0], 5, -10, 4, 3); O(g, '#a5e6a0', 0, -13, 4, 3.4); } else if (t === 1) for (const [x, y] of [[-5, -10], [5, -10], [0, -14]]) { O(g, HERB[1], x, y, 3.4); O(g, '#ffe08a', x, y, 1.3); } else if (t === 3) { S(g, '#4f8fae', 1.8, 'M0 -2C-2 -12 -9 -14 -10 -6M0 -2C0 -14 8 -16 10 -7'); for (const [x, y] of [[-10, -6], [-8, -11], [-3, -12], [10, -7], [8, -12], [3, -13]]) O(g, HERB[3], x, y, 2, 3.2); } else if (t === 4) { for (const [x, y] of [[-6, -9], [6, -9], [0, -14], [-3, -12], [3, -12]]) O(g, '#d9e2d6', x, y, 3, 2.4); O(g, '#f3d765', 0, -16, 2); O(g, '#f3d765', -6, -11, 1.6); O(g, '#f3d765', 6, -11, 1.6); } else for (const x of [-5, 0, 5]) for (let i = 0; i < 3; i++) O(g, i % 2 ? '#cdb0f5' : HERB[2], x, -8 - i * 3.4 - (x ? 0 : 3), 2.2); }
  function potion(g, t) { P(g, '#dfeef0', 'M-3 -17H3V-12C9 -9 9 0 5 0H-5C-9 0 -9 -9 -3 -12Z'); P(g, HERB[t], 'M-6.5 -7C-4 -9 4 -5 6.5 -7C7.5 -3 6 -1 4.6 -1H-4.6C-6 -1 -7.5 -3 -6.5 -7Z'); R(g, '#8a5a34', -3.4, -20, 6.8, 4, 1); O(g, '#fff', -3, -9, 1.2, 2); }
  const item = (g, q) => (q.k === 'herb' ? herb(g, q.t) : potion(g, q.t));

  function legs(g, c, t, walk) { const a = walk ? Math.sin(t * 13) * 5 : 0; g.lineCap = 'round'; S(g, c, 5, `M-4 -12L${-4 - a * 0.5} ${-1 - Math.max(0, a) * 0.6}M4 -12L${4 + a * 0.5} ${-1 - Math.max(0, -a) * 0.6}`); }
  function shade(g) { O(g, 'rgba(8,10,24,.35)', 0, 0, 14, 5); }
  // The healer: a black coat, a wide hat and the beak.
  function healer(g, t, walk, bag) {
    shade(g); const b = walk ? Math.abs(Math.sin(t * 13)) * 2 : Math.sin(t * 2) * 0.6; legs(g, '#1d1a24', t, walk); g.save(); g.translate(0, -b);
    bag.forEach((q, i) => { g.save(); g.translate(-13 - (i % 2) * 2, -12 - i * 11); g.scale(0.92, 0.92); item(g, q); g.restore(); });
    P(g, '#2d2838', 'M-8 -36C-13 -24 -14 -12 -14 -6Q0 -1 14 -6C14 -12 13 -24 8 -36Z'); P(g, '#3d364c', 'M1 -36C5 -24 6 -12 6 -4Q12 -5 14 -6C14 -12 13 -24 8 -36Z'); R(g, '#8a5a34', -12, -21, 24, 3.4); O(g, '#e9c46a', 2, -19.4, 2.2);
    const a = walk ? Math.sin(t * 13) * 3 : 0; S(g, '#2d2838', 6, `M8 -31Q15 -26 14 ${-18 + a}`); O(g, '#8a5a34', 14, -17 + a, 3);
    O(g, '#efe3c8', 1, -43, 8.4, 9); P(g, '#efe3c8', 'M5 -47C14 -46 21 -40 24 -33C17 -36 11 -36 5 -37Z'); S(g, '#b9a27a', 1.2, 'M8 -42C14 -41 19 -37 23 -34'); O(g, '#6b4a2f', 5, -45, 3.6); O(g, '#7fe0d0', 5, -45, 2.3); O(g, '#fff', 4.3, -45.8, 0.8);
    O(g, '#1d1a24', 0, -51, 17, 4.6); P(g, '#1d1a24', 'M-9 -51C-9 -65 -5 -67 0 -67C5 -67 9 -65 9 -51Z'); R(g, '#a63c3c', -9, -55, 18, 3.4); g.restore();
  }
  const SKIN = ['#e9bd98', '#d5a077', '#b57e58', '#8a5a3e'], CLOTH = ['#a8574a', '#5f7fa8', '#8a7a4a', '#6f8f6a', '#94628f', '#b57a45'], HAIR = ['#4a342a', '#a5723f', '#c9c4bb', '#2b2326', '#9b4a2c'];
  function head(g, look, ill, t) {
    const skin = SKIN[look * 7 % 4]; O(g, skin, 0, -37, 7.4, 7.8); if (ill) { g.globalAlpha = 0.45; O(g, ['#6fcf7a', '#e4572e', '#9a78d8', '#4f9fd8', '#d86a86'][t], 0, -37, 7.4, 7.8); g.globalAlpha = 1; } P(g, HAIR[look * 3 % 5], look % 2 ? 'M-8 -36C-9 -48 9 -48 8 -36C4 -41 -4 -41 -8 -36Z' : 'M-8 -30C-10 -49 10 -49 8 -30C8 -40 4 -41 0 -41C-4 -41 -8 -40 -8 -30Z');
    if (ill) S(g, '#33262a', 1.2, 'M-4 -36.5H-1.6M1.6 -36.5H4M-2 -32Q0 -34 2 -32'); else { O(g, '#33262a', -2.8, -37, 1); O(g, '#33262a', 2.8, -37, 1); S(g, '#a14c3c', 1.2, 'M-2.4 -33.6Q0 -31.4 2.4 -33.6'); O(g, '#e8806a88', -4.8, -34.4, 1.6); O(g, '#e8806a88', 4.8, -34.4, 1.6); }
  }
  function person(g, look, t, walk, ill, kind) { shade(g); legs(g, '#3a2f38', t, walk); const y = walk ? -Math.abs(Math.sin(t * 13)) * 1.6 : 0; g.save(); g.translate(0, y); if (ill) g.rotate(0.09); P(g, CLOTH[look % 6], 'M-7 -31C-11 -22 -11 -12 -11 -8Q0 -5 11 -8C11 -12 11 -22 7 -31Z'); head(g, look, ill, kind); g.restore(); }
  function helper(g, id, t, walk, bag) {
    const c = { herbalist: ['#5f9a63', '#e9e0c4'], maid: ['#6f8fb8', '#f4efe2'], nurse: ['#7a5236', '#7a5236'], keeper: ['#7c5a86', '#e9c46a'], till: ['#a87a3c', '#5f7f4a'], agata: ['#a8486a', '#f4efe2'] }[id], look = { herbalist: 1, maid: 4, nurse: 5, keeper: 2, till: 6, agata: 1 }[id];
    shade(g); legs(g, '#3a2f38', t, walk); g.save(); g.translate(0, walk ? -Math.abs(Math.sin(t * 13)) * 1.6 : 0); bag.forEach((q, i) => { g.save(); g.translate(-13, -10 - i * 11); g.scale(0.85, 0.85); item(g, q); g.restore(); });
    P(g, c[0], 'M-7 -31C-12 -20 -12 -10 -12 -6Q0 -3 12 -6C12 -10 12 -20 7 -31Z'); if (id !== 'nurse') P(g, c[1], 'M-5 -26H5L7 -6Q0 -4 -7 -6Z'); else { R(g, '#d9c08a', -11, -19, 22, 2.6); }
    head(g, look, false, 0); if (id === 'herbalist' || id === 'till') { O(g, '#d9b45a', 0, -43, 13, 3.6); P(g, '#e6c878', 'M-7 -43C-6 -51 6 -51 7 -43Z'); } if (id === 'maid' || id === 'agata') P(g, '#f4efe2', 'M-9 -36C-11 -49 11 -49 9 -36C7 -43 -7 -43 -9 -36Z'); if (id === 'nurse') { O(g, '#d5a077', 0, -44, 4, 2); P(g, '#5b3a24', 'M-13 -30Q0 -24 13 -30L9 -26Q0 -20 -9 -26Z'); } if (id === 'keeper') { P(g, '#4a3558', 'M-9 -41H9L6 -48H-6Z'); O(g, '#e9c46a', 0, -44, 1.8); } g.restore();
  }

  // A bed seen from its foot; who lies in it is a look, ill or getting well.
  function bed(g, dirty, p, t, k) {
    O(g, 'rgba(8,10,24,.3)', 0, 27, 30, 8); R(g, '#5b3d2a', -27, -40, 54, 20, 5); R(g, '#7a5236', -24, -37, 48, 14, 4); R(g, '#5b3d2a', -26, -22, 52, 50, 4); R(g, dirty ? '#b8ab92' : '#f1e8d6', -23, -24, 46, 46, 4); R(g, dirty ? '#d2c6ad' : '#ffffff', -16, -27, 32, 16, 6);
    if (p) { g.save(); g.translate(0, 18); head(g, p.look, k < 1, p.t); g.restore(); }
    if (dirty) { P(g, '#8f7f93', 'M-23 -2C-12 -10 -4 4 8 -5C14 -9 18 0 23 -4V14C10 22 -4 10 -23 18Z'); S(g, '#6f6275', 1.6, 'M-15 4Q-5 -2 4 6M2 12Q12 4 19 8'); } else { R(g, p ? '#4f7f8f' : '#5b8f9f', -24, -7, 48, 33, 5); R(g, '#e9dcc0', -24, -7, 48, 6, 3); S(g, '#79aab6', 1.6, 'M-24 10H24M-8 0V26M8 0V26'); }
    R(g, '#4a3022', -28, 24, 56, 8, 3);
  }
  function pot(g, t, brew, ready, time) {
    O(g, 'rgba(8,10,24,.35)', 0, 14, 34, 10); for (const [x, r] of [[-13, 0.4], [0, 0], [13, -0.4]]) { g.save(); g.translate(x, 14); g.rotate(r); R(g, '#5b3d2a', -10, -3, 20, 6, 3); g.restore(); }
    if (brew) { const f = Math.sin(time * 14) * 2; P(g, '#f2803a', `M-15 14C-18 ${2 + f} -8 4 -6 ${-4 - f}C0 2 4 ${-6 + f} 8 0C16 2 16 8 14 14Z`); P(g, '#ffd566', `M-7 14C-8 6 -2 8 0 ${3 + f}C3 8 8 7 7 14Z`); }
    P(g, '#2b2a34', 'M-27 -16C-32 4 -20 13 0 13C20 13 32 4 27 -16Z'); P(g, '#474655', 'M-24 -10C-27 2 -20 8 -12 10C-18 2 -20 -4 -19 -12Z'); O(g, '#3a3946', 0, -17, 29, 8); O(g, DARK[t], 0, -17, 24, 5.8); O(g, HERB[t], 0, -16, 20, 4.2);
    for (let i = 0; i < 3; i++) { const k = (time * (brew ? 1.3 : 0.25) + i / 3) % 1; O(g, '#ffffff88', Math.sin(i * 9) * 12, -17 - k * (brew ? 14 : 2), 2.6 * (1 - k) + 0.6); }
    for (let i = 0; i < Math.min(5, ready); i++) { g.save(); g.translate(-22 + i * 11, 34); potion(g, t); g.restore(); }
  }
  function patch(g, t, n) { R(g, '#4a3226', -48, -24, 96, 46, 10); R(g, '#6b4a34', -45, -21, 90, 38, 8); for (let i = 0; i < 3; i++) S(g, '#543827', 2, `M-40 ${-11 + i * 11}H40`); for (let i = 0; i < 4; i++) { g.save(); g.translate(-32 + i * 21, 12 - (i % 2) * 11); const on = i < n; g.scale(on ? 1.5 : 0.7, on ? 1.5 : 0.7); if (on) herb(g, t); else S(g, '#5f9a56', 2, 'M0 0V-6M0 -2L-4 -6M0 -2L4 -6'); g.restore(); } }
  function coin(g, x, y, r = 6) { O(g, '#a8701a', x, y + 1, r, r * 0.9); O(g, '#f7c948', x, y, r, r * 0.86); O(g, '#ffe695', x - r * 0.2, y - r * 0.2, r * 0.45, r * 0.35); }
  function house(g, i, lit) {
    const w = 74, h = 52, c = lit ? ['#c99a6a', '#b0584a', '#8fa3a0', '#c9ad72'][i % 4] : '#4a4a5c'; O(g, 'rgba(8,10,24,.3)', 0, 2, w * 0.6, 9); R(g, c, -w / 2, -h, w, h); P(g, lit ? ['#7a3b34', '#4f4a5c', '#8a5a34'][i % 3] : '#33344a', `M${-w / 2 - 8} ${-h}L0 ${-h - 34}L${w / 2 + 8} ${-h}Z`); R(g, lit ? '#5b3a2a' : '#26273a', -8, -26, 16, 26, 7); for (const x of [-25, 15]) { R(g, lit ? '#ffd98a' : '#22233a', x, -38, 12, 15, 2); S(g, lit ? '#8a5a34' : '#3a3b52', 1.4, `M${x + 6} -38V-23M${x} -31H${x + 12}`); if (!lit) S(g, '#5b4a44', 3, `M${x - 2} -37L${x + 14} -25`); }
  }
  function tree(g, dead) { O(g, 'rgba(8,10,24,.3)', 0, 2, 22, 7); if (dead) { g.lineCap = 'round'; S(g, '#4a4350', 6, 'M0 0V-32'); S(g, '#4a4350', 3, 'M0 -24L-14 -44M0 -28L13 -50M-7 -35L-17 -36M6 -39L16 -38'); return; } R(g, '#5b3d2a', -4, -24, 8, 24, 2); O(g, '#2f5e49', 0, -42, 24, 26); O(g, '#3f7a58', -5, -48, 16, 16); O(g, '#58946a', -8, -52, 8); }
  function rubble(g, seed) { for (let i = 0; i < 4; i++) { const x = ((seed * 31 + i * 47) % 54) - 27, y = ((seed * 17 + i * 29) % 26) - 13; R(g, ['#6a6878', '#7d7a88', '#565566'][i % 3], x, y - 8, 18 + (i * 7) % 12, 12, 4); } S(g, '#4d6b50', 2.4, 'M-20 8Q-12 -4 -6 8M8 10Q14 -2 22 9'); }
  // Things the helpers have lost, and what a fulfilled wish leaves in the world.
  function thing(g, id) {
    if (id === 'herbalist') { P(g, '#dfe6ee', 'M-2 -4L12 -18Q17 -13 6 -2Z'); S(g, '#8a5a34', 6, 'M-2 -2L-10 6'); } else if (id === 'maid') { R(g, '#a8486a', -13, -10, 26, 15, 3); P(g, '#c9698a', 'M-13 -11L-10 -22H12L13 -11Z'); O(g, '#ffd566', 0, -4, 3); S(g, '#fff3cf', 2, 'M3 -28V-37L9 -39V-31'); O(g, '#fff3cf', 1, -28, 2.6); O(g, '#fff3cf', 7, -31, 2.6); }
    else if (id === 'nurse') { R(g, '#5b2f2a', -13, -19, 26, 24, 3); R(g, '#8a4a3a', -10, -19, 23, 21, 2); R(g, '#f4e8c8', -10, 1, 22, 3); O(g, '#ffd566', 2, -9, 4.5); } else if (id === 'keeper') { S(g, '#d9b45a', 3, 'M-7 -14a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M-5 -8L-11 6M-11 6l4 2M0 -7V8M0 8h5M5 -8L11 5M11 5l4 -2'); }
    else { S(g, '#8a5a34', 6, 'M-13 5L13 -14'); S(g, '#c08a52', 3, 'M-13 4L13 -15'); for (const k of [-0.3, 0.1, 0.5]) O(g, '#3a2418', k * 13, -5 - k * 9.5, 1.5); }
  }
  function cat(g, t, walk) { O(g, 'rgba(8,10,24,.3)', 0, 1, 14, 4); const w = walk ? Math.sin(t * 14) * 3 : 0; S(g, '#2b2733', 3, `M-7 -6L${-8 + w} 0M7 -6L${7 - w} 0`); S(g, '#2b2733', 3.5, `M-10 -9Q-18 -12 -16 -${20 + Math.sin(t * 2) * 2}`); O(g, '#35303f', 0, -9, 11, 6); O(g, '#35303f', 11, -14, 6); P(g, '#35303f', 'M6 -17L7 -24L11 -19L15 -24L16 -17Z'); O(g, '#ffe08a', 10, -14, 1.2); O(g, '#ffe08a', 14, -14, 1.2); }
  function supper(g) { O(g, 'rgba(8,10,24,.35)', 0, 6, 98, 13); for (let i = 0; i < 4; i++) R(g, '#5b3d2a', -76 + i * 44, -46, 20, 24, 3); R(g, '#7a5236', -84, -14, 8, 20); R(g, '#7a5236', 76, -14, 8, 20); R(g, '#f1e8d6', -92, -30, 184, 22, 4); R(g, '#d8cbb2', -92, -12, 184, 8, 3); for (let i = 0; i < 8; i++) O(g, i % 3 ? '#c9d6dd' : '#e9b06a', -74 + i * 21, -20 + (i % 2) * 5, 6, 3.4); for (const x of [-40, 24]) { R(g, '#fff7e2', x, -42, 5, 18); O(g, '#ffcf5a', x + 2.5, -46, 3, 5); } for (let i = 0; i < 4; i++) R(g, i === 3 ? '#a8486a' : '#6b4730', -76 + i * 44, -2, 20, 14, 3); }
  function fountain(g, on, t) { O(g, 'rgba(8,10,24,.35)', 0, 10, 44, 14); O(g, '#6a6878', 0, 0, 40, 16); O(g, '#8f8c9a', 0, -5, 40, 16); O(g, on ? '#3f8fae' : '#33344a', 0, -5, 32, 11); R(g, '#7d7a88', -6, -34, 12, 30, 3); O(g, '#9a97a6', 0, -34, 16, 6); if (on) { g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4, k = (t * 0.9 + i / 6) % 1; O(g, '#bfe6f5cc', Math.cos(a) * 24 * k, -40 - Math.sin(k * 3.14) * 12 + k * 34 + Math.sin(a) * 6 * k, 2.4); } } }
  function stall(g) { O(g, 'rgba(8,10,24,.35)', 0, 4, 46, 11); R(g, '#7a5236', -38, -26, 76, 28, 3); R(g, '#95663f', -42, -30, 84, 7, 2); for (let i = 0; i < 5; i++) { g.save(); g.translate(-28 + i * 14, -29); potion(g, i); g.restore(); } R(g, '#5b3d2a', -40, -78, 5, 52); R(g, '#5b3d2a', 35, -78, 5, 52); for (let i = 0; i < 6; i++) P(g, i % 2 ? '#f1e8d6' : '#a8486a', `M${-48 + i * 16} -80h16v14q-8 8 -16 0z`); }
  function willow(g) { O(g, 'rgba(8,10,24,.3)', 0, 2, 30, 9); R(g, '#5b4636', -5, -46, 10, 48, 3); O(g, '#3f7f86', 0, -66, 36, 22); g.lineCap = 'round'; for (let i = 0; i < 9; i++) S(g, i % 2 ? '#5aa3a4' : '#468a90', 5, `M${-32 + i * 8} ${-62}Q${-40 + i * 10} -36 ${-38 + i * 9.5} ${-22 - (i % 3) * 6}`); O(g, '#6fb8b4', -10, -74, 16, 9); }
  function well(g) { O(g, 'rgba(8,10,24,.35)', 0, 8, 36, 12); R(g, '#7d7a88', -28, -18, 56, 26, 8); for (let i = 0; i < 4; i++) R(g, i % 2 ? '#8f8c9a' : '#6a6878', -26 + i * 13.4, -12 + (i % 2) * 6, 12, 8, 2); O(g, '#9a97a6', 0, -18, 28, 9); O(g, '#1f3a4a', 0, -17, 21, 6); S(g, '#5b3d2a', 5, 'M-24 -18V-58M24 -18V-58'); P(g, '#7a3b34', 'M-36 -54L0 -78L36 -54Z'); }
  function tower(g, ring, t) { R(g, '#6a6878', -44, -70, 88, 90, 4); R(g, '#8f8c9a', -38, -66, 76, 82, 3); R(g, '#23243a', -22, -58, 44, 48, 20); if (ring !== null) { g.save(); g.translate(0, -52); g.rotate(ring ? Math.sin(t * 5) * 0.35 : 0); P(g, '#e9b84a', 'M-5 0C-7 14 -10 22 -17 30H17C10 22 7 14 5 0Z'); O(g, '#a8701a', 0, 32, 4); g.restore(); } P(g, '#7a3b34', 'M-52 -68L0 -112L52 -68Z'); }

  root.HealerArt = { P, S, O, R, HERB, herb, potion, healer, person, helper, bed, pot, patch, coin, house, tree, rubble, well, tower, fountain, stall, willow, thing, cat, supper };
})(self);
