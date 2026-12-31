'use strict';
// Everything drawn by hand in code: trees and houses along the road, the things in the wagon, the dog.
// Landscape sprites are painted once in daylight colours; scene.js tints them for the hour and the distance.
(function (root) {
  const C = root.TrainCore;
  const { hash } = C;
  const TAU = Math.PI * 2;

  // ---- tools ----
  const paths = new Map();
  function P(g, fill, d) {
    let p = paths.get(d);
    if (!p) paths.set(d, p = new Path2D(d));
    g.fillStyle = fill; g.fill(p);
  }
  function S(g, color, w, d) {
    let p = paths.get(d);
    if (!p) paths.set(d, p = new Path2D(d));
    g.strokeStyle = color; g.lineWidth = w; g.stroke(p);
  }
  // The same for shapes that change every frame: these must not fill the cache.
  const live = (g, fill, d) => { g.fillStyle = fill; g.fill(new Path2D(d)); };
  const liveLine = (g, color, w, d) => { g.strokeStyle = color; g.lineWidth = w; g.stroke(new Path2D(d)); };
  function R(g, fill, x, y, w, h, r = 0) {
    g.fillStyle = fill;
    if (!r) { g.fillRect(x, y, w, h); return; }
    g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  }
  function O(g, fill, x, y, rx, ry = rx, a = 0) {
    g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill();
  }
  function rng(seed) { let i = 0; return () => hash(++i, seed); }

  // Brush dabs filling an ellipse: darker below, lighter above, the way foliage is laid in with gouache.
  function dabs(g, r, cx, cy, rx, ry, n, size, tones) {
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, k = Math.sqrt(r());
      const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
      const up = 0.5 - (y - cy) / (2 * ry) + (r() - 0.5) * 0.5 - (x - cx) / rx * 0.12;
      const order = i / n;
      const t = C.clamp(Math.floor((up * 0.65 + order * 0.35) * tones.length), 0, tones.length - 1);
      g.globalAlpha = 0.72 + r() * 0.28;
      O(g, tones[t], x, y, size * (0.6 + r() * 0.7), size * (0.38 + r() * 0.4), (r() - 0.5) * 1.3);
    }
    g.globalAlpha = 1;
  }
  const clampX = (x, rad) => C.clamp(x, -316 + rad, 316 - rad);
  const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

  const LEAF = ['#4d7440', '#5f8a47', '#76a251', '#94bb5f', '#b4d077'];
  const DARK = ['#2f5747', '#3a6850', '#497c58', '#5d9263', '#79a870'];
  const BIRCH = ['#6f9447', '#89ae52', '#a4c463', '#c0d77c', '#d8e59a'];

  // ---- landscape sprites: w × h in wagon-units, origin at the middle of the base ----
  const WALLS = ['#f3e6cd', '#e9c9a0', '#dfe5dc', '#f0d3c0', '#cfe0e4'];
  const ROOFS = ['#b5533f', '#a8483c', '#8c5a48', '#5f7480', '#c06b45'];
  function windowLit(g, lights, x, y, w, h) {
    R(g, '#fbf3df', x - 2, y - 2, w + 4, h + 4, 1);
    R(g, '#6f8a97', x, y, w, h);
    R(g, '#8fa9b3', x, y, w, h * 0.45);
    R(g, '#fbf3df', x + w / 2 - 0.8, y, 1.6, h);
    lights.push([x, y, w, h]);
  }
  function house(g, r, lights, w, h, floors, roofH) {
    const wall = pick(r, WALLS), roof = pick(r, ROOFS), x = -w / 2;
    R(g, '#8a7a68', x + 2, -8, w - 4, 8);
    R(g, wall, x + 4, -h, w - 8, h - 6);
    g.globalAlpha = 0.14; R(g, '#4a3a4a', x + 4, -h, (w - 8) * 0.34, h - 6); g.globalAlpha = 1;
    for (let i = 0; i < 26; i++) { g.globalAlpha = 0.12; O(g, r() < 0.5 ? '#ffffff' : '#7a6a5a', x + 8 + r() * (w - 16), -8 - r() * (h - 12), 9, 2.4); }
    g.globalAlpha = 1;
    const cx = w * (0.14 + r() * 0.1);
    R(g, '#9a6a55', cx, -h - roofH * 0.98, 13, roofH * 0.8); R(g, '#7c5345', cx - 2, -h - roofH * 1.02, 17, 5);
    g.fillStyle = roof;
    g.beginPath(); g.moveTo(x - 6, -h + 4); g.lineTo(x + w * 0.2, -h - roofH); g.lineTo(-x - w * 0.2, -h - roofH); g.lineTo(-x + 6, -h + 4); g.fill();
    g.save(); g.clip();
    for (let y = -h - roofH; y < -h + 6; y += 7) for (let k = x - 8; k < -x + 8; k += 11) { g.globalAlpha = 0.1 + r() * 0.16; R(g, r() < 0.55 ? '#3a2430' : '#ffe0c0', k + (y % 2) * 4, y, 9, 4.5, 2); }
    g.restore(); g.globalAlpha = 1;
    const cols = Math.max(2, Math.round(w / 44)), door = Math.floor(r() * cols);
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
      const wx = x + w * (c + 0.5) / cols, wy = -h + 14 + f * ((h - 20) / floors);
      if (f === floors - 1 && c === door) { R(g, '#6d4a3a', wx - 9, -42, 18, 36, 2); R(g, '#87604a', wx - 7, -40, 14, 15, 1); } else windowLit(g, lights, wx - 7.5, wy, 15, 19);
    }
    for (let i = 0; i < 9; i++) dabs(g, r, x + r() * w, -5, 10, 6, 8, 5, LEAF);
  }

  const SPRITES = {
    oak: { w: 210, h: 230, n: 3, paint(g, r) {
      P(g, '#6b4d3d', 'M-10 0C-7 -40 -9 -70 -14 -110L14 -110C8 -70 8 -40 13 0Z');
      S(g, '#6b4d3d', 7, 'M0 -70C-10 -95 -30 -105 -44 -124M2 -76C14 -100 30 -106 42 -126');
      dabs(g, r, 0, -140, 82, 58, 150, 21, LEAF); dabs(g, r, -34 + r() * 20, -170, 48, 38, 70, 17, LEAF.slice(1)); dabs(g, r, 34, -150, 46, 36, 60, 16, LEAF.slice(1));
    } },
    birch: { w: 120, h: 240, n: 3, paint(g, r) {
      const lean = (r() - 0.5) * 16;
      g.fillStyle = '#efe9dc'; g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(-3 + lean, -110, lean - 1, -215); g.lineTo(lean + 2, -215); g.quadraticCurveTo(5 + lean, -110, 6, 0); g.fill();
      for (let i = 0; i < 16; i++) { const y = -6 - r() * 170; R(g, '#4c4648', -4 + lean * (-y / 215) * 0.9 + r() * 5, y, 2 + r() * 4, 1.8); }
      for (let i = 0; i < 6; i++) dabs(g, r, lean + (r() - 0.5) * 40, -90 - i * 22, 36 - i * 4, 24, 34, 10, BIRCH);
    } },
    fir: { w: 130, h: 250, n: 3, paint(g, r) {
      R(g, '#5c4338', -6, -34, 12, 34);
      for (let i = 0; i < 9; i++) {
        const y = -28 - i * 23, w = 58 * (1 - i / 9.6);
        g.fillStyle = DARK[Math.min(2, i >> 2)];
        g.beginPath(); g.moveTo(-w, y + 5); g.quadraticCurveTo(-w * 0.35, y - 12, 0, y - 42); g.quadraticCurveTo(w * 0.35, y - 12, w, y + 5); g.quadraticCurveTo(0, y - 5, -w, y + 5); g.fill();
        dabs(g, r, 0, y - 8, w * 0.8, 10, 18, 9, DARK.slice(1));
      }
    } },
    poplar: { w: 80, h: 270, n: 3, paint(g, r) {
      R(g, '#6b4d3d', -5, -50, 10, 50, 2);
      dabs(g, r, 0, -135, 27, 112, 170, 12, LEAF); dabs(g, r, 5, -165, 18, 80, 60, 9, LEAF.slice(2));
    } },
    bush: { w: 120, h: 66, n: 3, paint(g, r) { dabs(g, r, 0, -24, 50, 23, 80, 13, LEAF); dabs(g, r, (r() - 0.5) * 40, -34, 26, 18, 34, 10, LEAF.slice(2)); } },
    grove: { w: 520, h: 190, n: 4, paint(g, r) {
      for (let i = 0; i < 11; i++) { const x = -215 + i * 43 + r() * 20, h = 60 + r() * 60; dabs(g, r, x, -h * 0.55, 34, h * 0.55, 44, 17, r() < 0.4 ? DARK : LEAF); }
    } },
    house: { w: 190, h: 190, n: 4, paint(g, r, l) { house(g, r, l, 166, 88, 1, 64); } },
    cottage: { w: 150, h: 150, n: 4, paint(g, r, l) { house(g, r, l, 126, 66, 1, 54); } },
    townhouse: { w: 170, h: 310, n: 5, paint(g, r, l) { const f = 2 + Math.floor(r() * 2); house(g, r, l, 144, 76 + f * 46, f, 52); } },
    church: { w: 190, h: 360, n: 1, paint(g, r, l) {
      R(g, '#f7f0e0', -76, -92, 152, 92); R(g, '#e4d9c6', -76, -92, 46, 92);
      P(g, '#4f7f86', 'M-86 -90L-62 -128L62 -128L86 -90Z');
      R(g, '#f7f0e0', -28, -228, 56, 140); R(g, '#e4d9c6', -28, -228, 17, 140);
      P(g, '#4f7f86', 'M-34 -226C-38 -262 -8 -272 0 -300C8 -272 38 -262 34 -226Z'); P(g, '#6f9ea3', 'M4 -232C22 -250 10 -270 0 -296C8 -272 34 -262 30 -230Z');
      S(g, '#e3b64e', 3.4, 'M0 -298V-334M-9 -322H9');
      windowLit(g, l, -8, -200, 16, 28); windowLit(g, l, -58, -64, 15, 30); windowLit(g, l, 43, -64, 15, 30);
      P(g, '#6d4a3a', 'M-13 0V-36C-13 -54 13 -54 13 -36V0Z');
      dabs(g, r, -80, -8, 16, 12, 22, 9, LEAF); dabs(g, r, 80, -10, 16, 14, 22, 9, LEAF);
    } },
    mill: { w: 260, h: 300, n: 1, paint(g, r, l) {
      P(g, '#e9dcc3', 'M-44 0L-28 -150H28L44 0Z'); P(g, '#cdbda3', 'M-44 0L-28 -150H-8L-16 0Z');
      P(g, '#7a5546', 'M-36 -148C-32 -186 32 -186 36 -148Z'); R(g, '#6d4a3a', -11, -34, 22, 34, 3);
      windowLit(g, l, -8, -108, 16, 20);
    } },
    hay: { w: 100, h: 74, n: 2, paint(g, r) { dabs(g, r, 0, -30, 40, 30, 130, 9, ['#b98f3f', '#cda34a', '#dfba5c', '#efd07a']); } },
    vines: { w: 280, h: 66, n: 2, paint(g, r) {
      for (let i = 0; i < 9; i++) { const x = -124 + i * 31; R(g, '#7a5c46', x, -46, 3, 46); dabs(g, r, x + 2, -30, 17, 15, 20, 9, LEAF); if (r() < 0.6) for (let k = 0; k < 6; k++) O(g, '#6a4a80', x - 5 + r() * 14, -22 + r() * 9, 2.6); }
    } },
    sunflowers: { w: 260, h: 84, n: 2, paint(g, r) {
      dabs(g, r, 0, -18, 124, 17, 130, 10, LEAF);
      for (let i = 0; i < 26; i++) { const x = -120 + r() * 240, y = -36 - r() * 36; liveLine(g, '#5f8a47', 2, `M${x.toFixed(1)} -10V${y.toFixed(1)}`); O(g, '#f0b52f', x, y, 8.5, 8); O(g, '#f7cf55', x - 1, y - 1.4, 6, 5.4); O(g, '#6b4326', x, y, 3.8); }
    } },
    fence: { w: 240, h: 44, n: 2, paint(g, r) {
      R(g, '#b89a78', -118, -29, 236, 4); R(g, '#a88a6a', -118, -15, 236, 4);
      for (let i = 0; i < 17; i++) R(g, r() < 0.5 ? '#c4a684' : '#b29371', -116 + i * 14.4, -38 - r() * 3, 5.4, 38, 1.5);
      dabs(g, r, 0, -3, 110, 6, 40, 6, LEAF);
    } },
    sheep: { w: 150, h: 48, n: 3, paint(g, r) {
      for (const x of [-46, 8, 50]) { const k = 0.8 + r() * 0.3, f = r() < 0.5 ? -1 : 1; for (const lx of [-9, -4, 6, 10]) R(g, '#4a4048', x + lx * k, -11, 2.4, 11); dabs(g, r, x, -18 * k, 15 * k, 9.5 * k, 34, 6, ['#d9d0c2', '#ebe3d5', '#f8f3e8']); O(g, '#4a4048', x + f * 16 * k, -20 * k, 5, 4.2, f * 0.5); }
    } },
    reeds: { w: 110, h: 96, n: 3, paint(g, r) {
      for (let i = 0; i < 34; i++) { const x = -46 + r() * 92, h = 34 + r() * 52, b = (r() - 0.5) * 16; liveLine(g, pick(r, ['#6f9447', '#89ae52', '#a4b463']), 2.2, `M${x.toFixed(1)} 0Q${x.toFixed(1)} ${(-h * 0.6).toFixed(1)} ${(x + b).toFixed(1)} ${(-h).toFixed(1)}`); if (r() < 0.24) R(g, '#7a5236', x + b - 2, -h - 8, 4.4, 14, 2); }
    } },
    rock: { w: 130, h: 72, n: 3, paint(g, r) {
      P(g, '#8d8a90', 'M-56 0L-46 -34L-18 -58L20 -50L46 -28L58 0Z'); P(g, '#b0adb0', 'M-46 -34L-18 -58L20 -50L4 -30L-30 -20Z'); P(g, '#73707a', 'M20 -50L46 -28L58 0H18L4 -30Z');
      dabs(g, r, -10, -3, 56, 7, 26, 7, LEAF);
    } },
    lighthouse: { w: 120, h: 340, n: 1, paint(g, r, l) {
      P(g, '#f4eadb', 'M-26 0L-17 -240H17L26 0Z'); P(g, '#c4503f', 'M-23.8 -60L-21.5 -120H21.5L23.8 -60ZM-19.6 -172L-17.6 -224H17.6L19.6 -172Z');
      g.globalAlpha = 0.16; P(g, '#3a2a44', 'M-26 0L-17 -240H-5L-9 0Z'); g.globalAlpha = 1;
      R(g, '#5a5560', -24, -246, 48, 7); R(g, '#ffe9a8', -13, -270, 26, 24); P(g, '#c4503f', 'M-19 -268L0 -296L19 -268Z');
      l.push([-13, -270, 26, 24, 1]); dabs(g, r, 0, -3, 46, 9, 30, 9, LEAF);
    } },
    sail: { w: 130, h: 150, n: 2, paint(g, r) {
      P(g, '#fbf5e8', 'M4 -132C40 -96 48 -54 50 -30L4 -26Z'); P(g, r() < 0.5 ? '#e08a5a' : '#dfe6e4', 'M-3 -118C-26 -84 -36 -52 -40 -30L-3 -26Z'); R(g, '#6d4a3a', -1.5, -136, 3.4, 118);
      P(g, '#8a5a44', 'M-50 -20H56L42 0H-34Z'); R(g, '#f3e6cd', -50, -22, 106, 4);
    } },
    boat: { w: 120, h: 50, n: 2, paint(g) {
      P(g, '#6f8f8a', 'M-50 -20C-20 -14 20 -14 52 -22L40 0H-36Z'); S(g, '#f3e6cd', 3, 'M-50 -20C-20 -14 20 -14 52 -22');
      P(g, '#4b5570', 'M-8 -16C-10 -34 8 -36 8 -16Z'); O(g, '#e8bd98', 0, -36, 5.4); P(g, '#c9a45c', 'M-9 -38H9L4 -44H-4Z'); S(g, '#6d4a3a', 1.6, 'M6 -26L48 -44');
    } },
    lamp: { w: 40, h: 170, n: 1, paint(g, r, l) { R(g, '#3f4a50', -2.4, -140, 5, 140); R(g, '#3f4a50', -7, -7, 14, 7, 2); P(g, '#3f4a50', 'M-9 -160L0 -169L9 -160Z'); R(g, '#e9dfc4', -7, -160, 14, 19, 2); l.push([-7, -160, 14, 19, 1]); } },
    tuft: { w: 110, h: 46, n: 4, paint(g, r) { for (let i = 0; i < 44; i++) { const x = -48 + r() * 96, h = 12 + r() * 26, b = (r() - 0.5) * 16; liveLine(g, pick(r, LEAF.slice(1)), 2.4, `M${x.toFixed(1)} 1Q${x.toFixed(1)} ${(-h * 0.6).toFixed(1)} ${(x + b).toFixed(1)} ${(-h).toFixed(1)}`); } } },
    flowers: { w: 140, h: 50, n: 4, paint(g, r) {
      const c = pick(r, [['#e0604f', '#f08a6a'], ['#f3f0e6', '#ffffff'], ['#8f7fc4', '#b5a6de'], ['#f0c24a', '#f8dc7e']]);
      for (let i = 0; i < 40; i++) { const x = -62 + r() * 124, h = 10 + r() * 28; liveLine(g, pick(r, LEAF.slice(0, 4)), 2, `M${x.toFixed(1)} 1L${(x + (r() - 0.5) * 8).toFixed(1)} ${(-h).toFixed(1)}`); if (i % 2) O(g, pick(r, c), x, -h, 4.4, 3.6); }
    } },
    tall: { w: 300, h: 110, n: 4, paint(g, r) { for (let i = 0; i < 46; i++) { const x = -130 + r() * 260, h = 18 + r() * 52, b = (r() - 0.5) * 34; liveLine(g, pick(r, LEAF.slice(0, 4)), 2.6, `M${x.toFixed(1)} 2Q${x.toFixed(1)} ${(-h * 0.6).toFixed(1)} ${(x + b).toFixed(1)} ${(-h).toFixed(1)}`); if (r() < 0.12) dabs(g, r, x + b, -h, 4.6, 4.6, 6, 3.4, ['#c77f92', '#e0a3ae', '#f0c6c8']); } } },
    peak: { w: 9000, h: 4200, n: 4, paint(g, r) {
      const top = 3300 + r() * 700, lean = (r() - 0.5) * 900, L = -4300, Rr = 4300;
      const pts = (from, to, n, j) => { const a = []; for (let i = 1; i < n; i++) { const t = i / n; a.push([from[0] + (to[0] - from[0]) * t + (r() - 0.5) * j, from[1] + (to[1] - from[1]) * t + (r() - 0.5) * j]); } return a; };
      const apex = [lean, -top], left = pts([L, 0], apex, 9, 420), right = pts(apex, [Rr, 0], 9, 420), spine = pts(apex, [lean + 500, 0], 7, 700);
      const poly = (fill, a) => { g.fillStyle = fill; g.beginPath(); a.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.fill(); };
      poly('#8c99ab', [[L, 0], ...left, apex, ...right, [Rr, 0]]);
      poly('#6d7c94', [apex, ...right, [Rr, 0], [lean + 500, 0], ...spine.slice().reverse()]);
      const cut = -top * 0.62;
      g.save(); g.beginPath(); g.moveTo(-5000, -4600); g.lineTo(5000, -4600); g.lineTo(5000, cut);
      for (let i = 14; i >= 0; i--) g.lineTo(-4400 + i * 630, cut + (i % 2 ? 420 : -260) * (0.6 + r() * 0.6));
      g.clip();
      poly('#f4f5f3', [[L, 0], ...left, apex, ...right, [Rr, 0]]); poly('#c3d0df', [apex, ...right, [Rr, 0], [lean + 500, 0], ...spine.slice().reverse()]);
      g.restore();
      for (let i = 0; i < 40; i++) { const x = L + 700 + r() * 7200; g.globalAlpha = 0.16; O(g, r() < 0.5 ? '#ffffff' : '#4d5a74', x, -200 - r() * 900, 420, 70, 0.5 * Math.sign(x)); } g.globalAlpha = 1;
    } },
    cloud: { w: 640, h: 230, n: 6, paint(g, r) {
      // A soft heap: big puffs in the middle, small ones towards the ends, a faint shadow underneath.
      const n = 34, mid = (r() - 0.5) * 120;
      for (let i = 0; i < n; i++) {
        const u = (i + r()) / n * 2 - 1, k = Math.max(0, 1 - Math.abs(u) ** 1.7), rad = 26 + k * 58 * (0.55 + r() * 0.6);
        const x = clampX(mid * k + u * 250, rad), y = -58 - rad * 0.25 - r() * k * 62;
        const gr = g.createRadialGradient(x, y - rad * 0.25, 0, x, y, rad);
        gr.addColorStop(0, 'rgba(255,255,255,.62)'); gr.addColorStop(0.5, 'rgba(255,255,255,.34)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * 0.8, 0, 0, TAU); g.fill();
      }
      const gr = g.createLinearGradient(0, -120, 0, -20); gr.addColorStop(0, 'rgba(120,130,170,0)'); gr.addColorStop(1, 'rgba(120,130,170,.42)');
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(-320, -230, 640, 230); g.globalCompositeOperation = 'source-over';
    } },
  };

  // ---- things in the wagon ----
  // Each is drawn around the middle of its base. c is the colour chosen for the thing, t is time in seconds.
  const WOOD = [['#8a5a3c', '#6d4430', '#a87550'], ['#b98a58', '#96693f', '#d3a873'], ['#5b4038', '#422d29', '#775649'], ['#d8c9ad', '#b7a585', '#ece0c8']];
  const CLOTH = [['#b5503f', '#8d3a32', '#cf7058'], ['#4f7f78', '#3a615e', '#6fa097'], ['#d9a441', '#b07f2f', '#ecc06a'], ['#6a5f8f', '#4f466e', '#8b80b0']];

  const ITEMS = {
    rug(g, it) {
      const [m, d, l] = CLOTH[it.color];
      P(g, d, 'M-60 4L-50 -6H50L60 4Z'); P(g, m, 'M-56 3L-47.5 -5H47.5L56 3Z');
      P(g, l, 'M-46 1.6L-40.5 -3.6H40.5L46 1.6Z'); P(g, m, 'M-42 1L-37.5 -3H37.5L42 1Z');
      for (let i = -2; i <= 2; i++) live(g, '#f3e2bf', `M${i * 15 - 5} -1L${i * 14} -2.6L${i * 15 + 5} -1L${i * 15} .7Z`);
      for (let i = -11; i <= 11; i++) liveLine(g, '#f0dfbd', 0.6, `M${i * 5.3} 4V5.6`);
    },
    armchair(g, it) {
      const [m, d, l] = CLOTH[it.color];
      R(g, '#5b4038', -17, -5, 4, 5); R(g, '#5b4038', 13, -5, 4, 5);
      R(g, d, -17, -45, 32, 40, 9); R(g, m, -15, -44, 28, 34, 8); O(g, l, -2, -36, 9, 4.5);
      S(g, d, 0.8, 'M-7 -38V-24M5 -38V-24'); O(g, d, -7, -31, 1); O(g, d, 5, -31, 1);
      R(g, l, -14, -21, 28, 9, 4); R(g, m, -14, -14, 28, 10, 2);
      R(g, m, -23, -27, 10, 23, 5); R(g, l, -22.5, -27, 9, 7, 3.5); R(g, d, 13, -27, 10, 23, 5); R(g, m, 13, -27, 9, 8, 4);
      R(g, '#f3e2bf', -8, -31, 13, 11, 3); S(g, CLOTH[(it.color + 1) % 4][0], 1.4, 'M-7 -27H4M-7 -24H4');
    },
    sofa(g, it) {
      const [m, d, l] = CLOTH[it.color];
      for (const x of [-37, 33]) R(g, '#5b4038', x, -5, 4, 5);
      R(g, d, -40, -43, 80, 38, 9); R(g, m, -37, -42, 36, 26, 7); R(g, m, 1, -42, 36, 26, 7); O(g, l, -19, -37, 13, 3); O(g, l, 19, -37, 13, 3);
      R(g, l, -35, -21, 35, 9, 4); R(g, l, 0, -21, 35, 9, 4); R(g, m, -35, -14, 70, 10, 2);
      R(g, m, -44, -28, 11, 24, 5); R(g, l, -43, -28, 9, 7, 4); R(g, d, 33, -28, 11, 24, 5); R(g, m, 33, -28, 10, 8, 4);
      g.save(); g.translate(-22, -22); g.rotate(-0.2); R(g, '#f3e2bf', -7, -10, 15, 12, 3); g.restore();
      P(g, CLOTH[(it.color + 2) % 4][0], 'M12 -43H28L30 -14H14Z'); S(g, '#f3e2bf', 1, 'M13 -36H28.6M13.4 -29H29M13.8 -22H29.6');
    },
    table(g, it) {
      const [m, d, l] = WOOD[it.color];
      P(g, d, 'M-20 -24H-15L-17 0H-20ZM15 -24H20V0H17Z'); R(g, d, -21, -25, 42, 5); R(g, m, -26, -28, 52, 4.4, 1.6); R(g, l, -25, -28, 50, 1.4, 0.7);
      P(g, '#f6ecd6', 'M-11 -28H13L15 -19L10 -21L5 -18L0 -21L-5 -18L-9 -21L-13 -19Z'); S(g, '#b5503f', 0.7, 'M-11.6 -24.6H13.8');
    },
    shelf(g, it) {
      const [m, d, l] = WOOD[it.color];
      R(g, m, -24, -82, 48, 82, 1.5); R(g, d, -20.5, -77, 41, 72); R(g, l, -24, -82, 48, 2.6, 1);
      const r = rng(40 + it.color), tones = ['#b5503f', '#4f7f78', '#d9a441', '#6a5f8f', '#e6d3ad', '#7d9a5a', '#c77f63', '#3f5a72'];
      for (let s = 0; s < 4; s++) {
        const y = -59 + s * 18; let x = -19.5;
        while (x < 17) { const w = 2.4 + r() * 2.6, h = 10 + r() * 4.4; if (r() < 0.1) { x += 4; continue; } R(g, tones[Math.floor(r() * 8)], x, y - h, w, h, 0.4); R(g, 'rgba(255,240,210,.45)', x + 0.5, y - h + 2.2, w - 1, 0.9); x += w + 0.25; }
        R(g, m, -20.5, y, 41, 2.4); R(g, 'rgba(30,15,20,.25)', -20.5, y + 2.4, 41, 1.6);
      }
      O(g, '#dfe6dc', 14, -45, 4, 4); O(g, '#4f7f78', 14, -45, 2.6, 2.6);
    },
    stove(g, it, t) {
      const m = ['#4d5560', '#8a4438', '#3f6b62', '#e6dcc6'][it.color], d = ['#353b45', '#6b322b', '#2d5049', '#c7bb9f'][it.color];
      R(g, d, -5, -C.WAGON.H + 4, 10, C.WAGON.H - 52); R(g, m, -5, -C.WAGON.H + 4, 5, C.WAGON.H - 52); R(g, d, -7, -70, 14, 3.4);
      R(g, d, -14, -4, 4, 4); R(g, d, 10, -4, 4, 4); R(g, m, -17, -50, 34, 46, 4); R(g, d, 4, -50, 13, 46, 4); R(g, d, -19, -53, 38, 5, 2);
      R(g, '#22181a', -11.5, -36, 23, 21, 5);
      if (it.lit) {
        const f = (k) => Math.sin(t * k) * 1.3 + Math.sin(t * k * 1.7 + 2) * 0.9;
        O(g, '#d9502c', 0, -19, 9, 4); live(g, '#f08a3c', `M-8 -18Q-7 ${-27 + f(7)} -3 ${-31 + f(5)}Q-1 -26 2 ${-33 + f(6)}Q7 -26 8 -18Z`); live(g, '#ffd873', `M-4.6 -17.6Q-3 -23 0 ${-26 + f(8)}Q3.6 -22 4.6 -17.6Z`);
      } else { O(g, '#5a4a48', 0, -18, 8, 2.4); }
      S(g, '#c9a45c', 1.5, 'M-11.5 -31A5 5 0 0 1 -6.5 -36H6.5A5 5 0 0 1 11.5 -31V-20A5 5 0 0 1 6.5 -15H-6.5A5 5 0 0 1 -11.5 -20Z');
      S(g, '#c9a45c', 0.9, 'M0 -36V-15M-11.5 -25.5H11.5'); O(g, '#c9a45c', 13.8, -25, 1.6);
      O(g, '#c9764a', -8, -58, 6.4, 5); P(g, '#a85c38', 'M-14 -60H-19L-14 -56Z'); S(g, '#5b4038', 1.1, 'M-13 -61C-12 -68 -4 -68 -3 -61');
      R(g, '#a87550', 20, -7, 11, 3.6, 1.6); R(g, '#8a5a3c', 22, -10.6, 9, 3.6, 1.6); O(g, '#ecd2a4', 20.6, -5.2, 1.6); O(g, '#ecd2a4', 22.4, -8.8, 1.6);
    },
    floorlamp(g, it) {
      const [m, d, l] = CLOTH[(it.color + 2) % 4];
      O(g, '#5b4038', 0, -1.4, 9, 2); R(g, '#6d4430', -1.1, -62, 2.2, 61); S(g, '#c9a45c', 0.7, 'M5 -58V-48'); O(g, '#c9a45c', 5, -47.4, 1);
      P(g, it.lit ? '#ffe3a0' : m, 'M-7 -76H7L13 -57H-13Z'); if (it.lit) { g.globalAlpha = 0.5; P(g, l, 'M-7 -76H7L13 -57H-13Z'); g.globalAlpha = 1; }
      R(g, d, -13, -58.4, 26, 1.7); R(g, d, -7, -76.4, 14, 1.4);
    },
    ficus(g, it, t) {
      const pot = ['#c9764a', '#e6dcc6', '#4f7f78', '#6a5f8f'][it.color];
      S(g, '#7a5a44', 2.6, 'M0 -16C-2 -30 3 -40 -1 -56M0 -28C6 -36 9 -42 11 -50M-1 -34C-7 -40 -9 -46 -12 -52');
      const r = rng(9);
      for (let i = 0; i < 40; i++) { const a = r() * TAU, k = Math.sqrt(r()), x = Math.cos(a) * 18 * k, y = -50 + Math.sin(a) * 20 * k; O(g, ['#3f6d4c', '#4f8157', '#699a62', '#8ab573'][Math.floor(r() * 4)], x + Math.sin(t * 0.9 + i) * 0.3, y, 5.4, 2.5, a + Math.sin(t * 0.8 + i) * 0.06); }
      P(g, pot, 'M-10.5 -16H10.5L8 0H-8Z'); R(g, pot, -12, -19, 24, 4.6, 1.4); g.globalAlpha = 0.2; P(g, '#2a1a20', 'M3 -14.4H10L8 0H3Z'); g.globalAlpha = 1;
    },
    piano(g, it) {
      const [m, d, l] = WOOD[(it.color + 2) % 4];
      R(g, m, -37, -54, 74, 52, 2); R(g, l, -37, -54, 74, 3, 1); R(g, d, -32, -48, 64, 16, 1.5); R(g, m, -30, -46, 28, 12, 1); R(g, m, 2, -46, 28, 12, 1);
      R(g, d, -37, -4, 7, 4); R(g, d, 30, -4, 7, 4); R(g, d, -30, -21, 60, 16);
      R(g, m, -38, -29, 76, 9, 2); R(g, '#f8f1e0', -33, -28, 66, 4.6); for (let i = 1; i < 26; i++) R(g, '#cbbd9f', -33 + i * 2.54, -28, 0.4, 4.6); for (let i = 0; i < 25; i++) if (![2, 6].includes(i % 7)) R(g, '#2c2226', -31.3 + i * 2.54, -28, 1.5, 2.8);
      P(g, '#f8f1e0', 'M-9 -44L0 -42.6L9 -44V-33L0 -31.6L-9 -33Z'); S(g, '#8d8078', 0.5, 'M-7 -41L-1.6 -40.2M-7 -38.6L-1.6 -37.8M-7 -36.2L-1.6 -35.4M7 -41L1.6 -40.2M7 -38.6L1.6 -37.8M7 -36.2L1.6 -35.4M0 -42.6V-31.6');
      S(g, '#c9a45c', 1.4, 'M-3 -3H-6M3 -3H6'); S(g, '#c9a45c', 1, 'M-27 -40V-34M27 -40V-34');
    },
    cases(g, it) {
      const a = [['#a9693f', '#7d4a2c'], ['#4f7f78', '#3a615e'], ['#b5503f', '#8d3a32'], ['#d3b06a', '#a88645']], c1 = a[it.color], c2 = a[(it.color + 1) % 4], c3 = a[(it.color + 3) % 4];
      R(g, c1[0], -20, -15, 40, 15, 2.4); R(g, c1[1], -13, -15, 3, 15); R(g, c1[1], 10, -15, 3, 15); R(g, '#e7c978', -2.4, -9, 4.8, 3, 0.8);
      R(g, c2[0], -17, -26.4, 34, 11.4, 2.2); R(g, c2[1], -17, -21.6, 34, 1); R(g, '#e7c978', -10, -22.6, 3.4, 3); R(g, '#e7c978', 7, -22.6, 3.4, 3); O(g, '#f3e2bf', 0, -23.6, 2.6, 2);
      R(g, c3[0], -14, -34, 26, 7.6, 2); S(g, c3[1], 0.8, 'M-14 -30H12');
    },
    samovar(g, it, t) {
      const m = ['#d9a441', '#c98a4a', '#cfd3d4', '#b5503f'][it.color], d = ['#a87729', '#965f30', '#9aa3a8', '#8d3a32'][it.color], l = ['#f6d78a', '#eab884', '#f2f5f5', '#dc8068'][it.color];
      R(g, d, -6, -2, 12, 2, 0.8); P(g, d, 'M-3 -6H3L5 -2H-5Z'); P(g, m, 'M-7.6 -19C-8 -12 -5 -6 -3 -5H3C5 -6 8 -12 7.6 -19Z'); P(g, l, 'M-5.6 -18C-6 -12 -4 -8 -3 -7C-3.6 -11 -3.6 -15 -3 -18Z');
      R(g, d, -8.4, -20.4, 16.8, 2, 0.9); P(g, m, 'M-5 -20.4C-4 -23.6 4 -23.6 5 -20.4Z'); O(g, '#f6ecd6', 0, -24.6, 3.8, 2.6); R(g, '#b5503f', -3, -25.4, 6, 1);
      S(g, d, 1.2, 'M-7.6 -16C-12 -17 -12 -11 -7 -12M7.6 -16C12 -17 12 -11 7 -12'); S(g, d, 1.3, 'M0 -8.4H-0.6V-5');
      if (it.lit) steam(g, 0, -28, t, 1);
    },
    desklamp(g, it) {
      const m = ['#3f7a5c', '#b5503f', '#d9a441', '#4a6a94'][it.color];
      O(g, '#a87729', 0, -1.4, 6, 1.7); S(g, '#c9983c', 1.6, 'M0 -2C-3 -10 0 -14 2 -17'); if (it.lit) O(g, '#fff0b8', 2, -14.8, 5, 1.8);
      P(g, m, 'M-8 -15.4C-8 -25 12 -25 12 -15.4Z'); g.globalAlpha = it.lit ? 0.55 : 0.25; P(g, '#fff3c4', 'M-5.4 -16.4C-5 -22 0 -23 2 -23C-1 -21 -2 -19 -2.4 -16.4Z'); g.globalAlpha = 1;
    },
    radio(g, it, t) {
      const [m, d, l] = WOOD[it.color];
      R(g, d, -14, -17, 28, 17, 3.4); R(g, m, -13, -16.4, 26, 15, 3); R(g, '#e8d3a2', -10.6, -13.6, 12, 9.6, 1.6); for (let i = 0; i < 5; i++) R(g, '#b99a62', -9.6 + i * 2.3, -12.8, 0.8, 8);
      R(g, it.lit ? '#ffe39a' : '#cdbb95', 3.4, -13.6, 7.6, 4, 0.8); R(g, '#b5503f', 5 + (it.lit ? Math.sin(t * 0.4) * 1.4 + 1.6 : 0), -13.6, 0.7, 4); O(g, l, 5, -5.8, 1.9); O(g, l, 9.6, -5.8, 1.9); S(g, '#8d8078', 0.6, 'M9 -17L14 -30');
      if (it.lit) for (let i = 0; i < 3; i++) { const k = (t * 0.28 + i / 3) % 1; g.globalAlpha = Math.sin(k * Math.PI) * 0.85; const x = -4 + i * 5 + Math.sin(k * 6 + i) * 3, y = -22 - k * 24; O(g, '#ffe6ac', x, y, 1.9, 1.4, -0.3); R(g, '#ffe6ac', x + 1.3, y - 6, 0.7, 6); g.globalAlpha = 1; }
    },
    books(g, it, t) {
      const c = CLOTH[it.color], e = CLOTH[(it.color + 1) % 4];
      R(g, c[0], -12, -3.2, 15, 3.2, 0.5); R(g, '#f3e8d0', -11, -2.6, 14, 1.8); R(g, e[0], -10.6, -6, 13, 2.8, 0.5); R(g, '#f3e8d0', -10, -5.4, 12.4, 1.5); R(g, CLOTH[(it.color + 2) % 4][0], -11.4, -8.2, 11, 2.2, 0.5);
      P(g, '#f8f1e0', 'M4.6 -6.4H11.4L10.4 0H5.6Z'); S(g, '#f8f1e0', 1, 'M11 -5.4C14 -5.6 13.6 -2 10.8 -2'); S(g, e[0], 0.8, 'M4.9 -4H11'); steam(g, 8, -8, t + 3, 0.6);
    },
    vase(g, it, t) {
      const c = ['#e0604f', '#f3f0e6', '#8f7fc4', '#f0c24a'][it.color], r = rng(21);
      for (let i = 0; i < 9; i++) { const a = -1.15 + i * 0.29, h = 13 + r() * 6, x = Math.sin(a) * h * 0.72 + Math.sin(t + i) * 0.25, y = -9 - Math.cos(a) * h * 0.85; g.strokeStyle = '#5f8a47'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(x * 0.3, y * 0.7, x, y); g.stroke(); O(g, c, x, y, 3, 2.7); O(g, i % 2 ? '#ffe9b0' : '#fff', x, y, 1.1); }
      P(g, '#8fb4b8', 'M-3 -11H3C2 -8 5 -6 4.4 -2.6C4 0 -4 0 -4.4 -2.6C-5 -6 -2 -8 -3 -11Z'); O(g, '#c5dcdc', -2, -4, 0.9, 2.2);
    },
    picture(g, it) {
      const [m, d] = WOOD[1];
      R(g, d, -14, -12, 28, 24, 1); R(g, m, -13.4, -12, 26.8, 22.6, 1); R(g, '#f6ecd6', -11.4, -9.8, 22.8, 18.6);
      g.save(); g.beginPath(); g.rect(-9.8, -8.4, 19.6, 15.8); g.clip();
      const k = it.color;
      R(g, ['#a8d2dc', '#f0b98a', '#33406e', '#e8e0c8'][k], -10, -9, 20, 17);
      if (k === 0) { O(g, '#fff3c4', 5, -4, 2.4); R(g, '#4f8a94', -10, 1, 20, 7); P(g, '#fff', 'M-3 1L-1 -6L2 1Z'); R(g, '#8a5a3c', -4, 1, 7, 1.4); }
      if (k === 1) { O(g, '#f6d78a', 0, -1, 4); P(g, '#8a5a6c', 'M-10 8V1L-4 -3L2 3L6 0L10 4V8Z'); }
      if (k === 2) { O(g, '#f8f1dc', 4, -4, 2.8); O(g, '#33406e', 5.3, -4.8, 2.5); P(g, '#1f2a4c', 'M-10 8V3L-6 -2L-3 3L0 -3L4 3L10 2V8Z'); }
      if (k === 3) { O(g, '#c9764a', 0, 2, 6, 5); P(g, '#c9764a', 'M-5 -1L-4.6 -6L-1 -2.4ZM5 -1L4.6 -6L1 -2.4Z'); O(g, '#2c2226', -2, 1, 0.8); O(g, '#2c2226', 2, 1, 0.8); O(g, '#8d3a32', 0, 3, 0.8, 0.6); }
      g.restore();
    },
    clock(g, it, t, env) {
      const [m, d] = WOOD[it.color], h = env.hour;
      O(g, d, 0, 0, 10); O(g, m, 0, -0.3, 9.4); O(g, '#fbf4e2', 0, 0, 7.6);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; O(g, '#5b4038', Math.sin(a) * 6.3, -Math.cos(a) * 6.3, i % 3 ? 0.35 : 0.7); }
      g.lineCap = 'round'; const hand = (a, l, w) => { g.strokeStyle = '#3a2a2a'; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * l, -Math.cos(a) * l); g.stroke(); };
      hand(h / 12 * TAU, 3.7, 1.1); hand((h % 1) * TAU, 5.6, 0.7); O(g, '#b5503f', 0, 0, 0.9);
    },
    garland(g, it, t, env) {
      const c = [['#ffd98a'], ['#ff9a7a', '#ffd98a', '#9ad6c4'], ['#ffd98a', '#f7a8b8'], ['#b9d8ff', '#ffffff']][it.color];
      const sag = (x) => 4 * (1 - ((((x + 65) % 43.4) - 21.7) / 21.7) ** 2) * 2 - 4;
      g.strokeStyle = '#4a3a38'; g.lineWidth = 0.6; g.beginPath(); for (let x = -65; x <= 65; x += 2) g.lineTo(x, sag(x)); g.stroke();
      for (let i = 0; i < 21; i++) { const x = -62 + i * 6.2, y = sag(x) + 2.2 + Math.sin(t * 1.3 + i) * 0.2; O(g, it.lit ? c[i % c.length] : '#a99a86', x, y, 1.5, 2); if (it.lit) O(g, '#fffbe8', x - 0.3, y - 0.2, 0.7); }
    },
    hangplant(g, it, t, env) {
      const pot = ['#e6dcc6', '#c9764a', '#4f7f78', '#d9a441'][it.color];
      g.save(); g.rotate(env.swing); S(g, '#8d7a62', 0.6, 'M0 0L-8 16M0 0L8 16');
      const r = rng(5);
      for (let i = 0; i < 9; i++) { const x = -9 + i * 2.2, len = 10 + r() * 18; g.strokeStyle = '#5f8a47'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, 17); g.quadraticCurveTo(x * 1.5, 20, x * 1.45, 18 + len); g.stroke(); for (let k = 0; k < len; k += 3.2) O(g, k % 2 > 1 ? '#6f9e58' : '#8dbb6a', x * 1.45 + (k % 6.4 > 3 ? 1.5 : -1.5), 20 + k, 2, 1.2, 0.5); }
      dabs(g, rng(6), 0, 14, 10, 4, 20, 3.4, ['#4f8157', '#6f9e58', '#8dbb6a']);
      P(g, pot, 'M-9 15H9L6.4 24H-6.4Z'); g.restore();
    },
    lantern(g, it, t, env) {
      const m = ['#3f4a50', '#a87729', '#8d3a32', '#3f6b62'][it.color];
      g.save(); g.rotate(env.swing * 1.4); S(g, m, 0.8, 'M0 0V15'); S(g, m, 1, 'M-4 19C-4 13 4 13 4 19'); P(g, m, 'M-6 20L-3 16.6H3L6 20Z');
      R(g, it.lit ? '#ffe6a2' : '#a9b4b4', -5, 20, 10, 13.4, 1.4); if (it.lit) O(g, '#fff9de', 0, 28, 2, 3.6); S(g, m, 0.7, 'M-5 20V33.4M5 20V33.4M0 20V33.4'); R(g, m, -6, 33, 12, 2.6, 0.8); g.restore();
    },
    drawing(g) { R(g, '#c9a45c', -1, -13, 2, 3, 1); R(g, '#fbf4e2', -14, -11, 28, 22, 0.6); P(g, '#a9cdd2', 'M-12 3H12V9H-12Z'); P(g, '#b5503f', 'M-9 2H9L6 6H-7Z'); R(g, '#f0c24a', -6, -3, 12, 5, 1); for (let i = 0; i < 3; i++) R(g, '#6fa097', -4.6 + i * 3.6, -2, 2.4, 2.4); S(g, '#5b4038', 0.6, 'M0 -3V-8H4'); O(g, '#f0c24a', 9, -7, 1.8); },
    fork(g) { R(g, '#8a5a3c', -5, -3, 10, 3, 1); S(g, '#c3ccd0', 1.6, 'M0 -3V-9M-3 -19V-12Q-3 -9 0 -9Q3 -9 3 -12V-19'); },
    shell(g) { P(g, '#f0c6b0', 'M-8 0C-11 -8 -4 -13 1 -12C8 -11 10 -4 7 0Z'); S(g, '#d98f7a', 0.8, 'M-5 -1C-6 -6 -3 -10 0 -11M-1 -1C-1 -6 0 -9 1 -11M3 -1C4 -5 4 -8 2 -11'); O(g, '#fbe6da', -3, -3, 2.6, 1.4); },
    jar(g) { R(g, '#8d2f3c', -5.4, -13, 10.8, 13, 2.4); R(g, '#c0505a', -4.2, -11.6, 2.2, 9, 1); R(g, '#fbf4e2', -3.4, -8.6, 7.4, 5, 0.6); P(g, '#d9a441', 'M-6.4 -12.4L-4.6 -17H4.6L6.4 -12.4Z'); O(g, '#8d2f3c', 0.3, -6, 1.2); },
    bell(g, it, t, env) { g.save(); g.translate(0, -11); g.rotate(env.swing * 1.6); S(g, '#5b4038', 1.4, 'M0 -1V4'); P(g, '#d9a441', 'M-4 3C-3 1 3 1 4 3C5 10 6 13 9 17H-9C-6 13 -5 10 -4 3Z'); P(g, '#f6d78a', 'M-2 4C-3 9 -3 13 -5 16C-5 12 -4 8 -3 4Z'); R(g, '#a87729', -9.4, 16, 18.8, 2, 1); O(g, '#a87729', 0, 20, 2); g.restore(); },
  };

  // ---- passengers: drawn from the feet up; seated ones from the floor under the seat ----
  const LOOK = {
    captain: { tall: 1, coat: '#34506f', dark: '#263c55', legs: '#3a3a46', skin: '#e4b08a', shoe: '#2c2226' },
    maya: { tall: 0.93, coat: '#dda63e', dark: '#b98429', legs: '#6b4452', skin: '#e9b993', shoe: '#5b4038', skirt: true },
    aglaya: { tall: 0.82, coat: '#a8503f', dark: '#86392f', legs: '#4f5f73', skin: '#e8bd9c', shoe: '#4a3a38', skirt: true, wide: 1.2 },
    tim: { tall: 1.02, coat: '#4d7d63', dark: '#38604b', legs: '#6d5a4a', skin: '#efc4a2', shoe: '#5b3a2c', shirt: '#f3e8d0' },
  };
  function person(g, id, sit, t, o = {}) {
    const c = LOOK[id], k = c.tall, w = 10 * (c.wide || 1), br = Math.sin(t * 1.6 + k * 40) * 0.35, sleeve = c.shirt || c.coat;
    g.save(); g.scale(k, k);
    const hip = sit ? -20 / k : -23, sh = hip - 21 - br, talk = o.talk ? Math.sin(t * 8) * 0.8 : 0;
    if (sit) {
      if (c.skirt) R(g, c.legs, -w, hip - 2, w * 2, 15, 6); else { R(g, c.legs, -9, hip - 2, 8, 20, 3.5); R(g, c.legs, 1, hip - 2, 8, 20, 3.5); }
      R(g, c.legs, -8, hip + 10, 6, -hip - 12, 2); R(g, c.legs, 2, hip + 10, 6, -hip - 12, 2);
    } else if (c.skirt) { g.fillStyle = c.legs; g.beginPath(); g.moveTo(-w * 0.8, hip - 2); g.lineTo(w * 0.8, hip - 2); g.lineTo(w * 1.12, -5); g.lineTo(-w * 1.12, -5); g.fill(); } else { R(g, c.legs, -7.6, hip - 2, 6.8, -hip, 2); R(g, c.legs, 0.8, hip - 2, 6.8, -hip, 2); }
    R(g, c.shoe, -9, -4, 8, 4, 2); R(g, c.shoe, 1, -4, 8, 4, 2);
    // body and arms
    g.fillStyle = c.coat; g.beginPath(); g.moveTo(-w * 0.82, sh + 3); g.quadraticCurveTo(0, sh - 3, w * 0.82, sh + 3); g.lineTo(w, hip + 2); g.lineTo(-w, hip + 2); g.fill();
    g.lineCap = 'round'; g.lineWidth = 5.4;
    const hand = sit ? [5, hip + 1] : [w + 2, hip + 4], up = o.talk ? -6 + talk * 2 : 0;
    for (const q of [-1, 1]) { const hy = hand[1] + (q > 0 ? up : 0); g.strokeStyle = q < 0 ? c.dark : sleeve; g.beginPath(); g.moveTo(q * w * 0.8, sh + 6); g.quadraticCurveTo(q * (w + 4), (sh + hy) / 2 + 3, q * hand[0], hy); g.stroke(); O(g, c.skin, q * hand[0], hy, 2.8); }
    if (id === 'captain') { for (let i = 0; i < 3; i++) O(g, '#e9c46a', 0, sh + 9 + i * 5, 1); }
    if (id === 'tim') { R(g, '#f3e8d0', -3, sh + 1, 6, 9, 2); live(g, '#b5503f', `M-3 ${sh + 1}L0 ${sh + 3}L3 ${sh + 1}V${sh + 5}L0 ${sh + 3}L-3 ${sh + 5}Z`); }
    if (id === 'maya' && !o.talk) { g.save(); g.translate(0, hip - 3); g.rotate(-0.1); R(g, '#fbf4e2', -6, -5, 12, 8, 0.6); R(g, '#b9a88a', -4, -3, 8, 0.7); R(g, '#b9a88a', -4, -1, 5, 0.7); g.restore(); }
    // head
    g.save(); g.translate(o.look ? o.look * 1.2 : 0, sh - 8 + talk * 0.3); g.rotate((o.look || 0) * 0.06 + Math.sin(t * 0.7 + k * 9) * 0.02);
    R(g, c.skin, -2.6, 4, 5.2, 6, 2);
    if (id === 'maya') { O(g, '#4a3230', 0, -1, 8.8, 8.6); R(g, '#4a3230', -8.6, -1, 17.2, 9, 4); }
    if (id === 'aglaya') { O(g, '#d9a441', 0, 0, 9, 9.4); P(g, '#d9a441', 'M-5 6H5L0 13Z'); }
    if (id === 'tim') for (let i = 0; i < 11; i++) { const a = Math.PI + i / 10 * Math.PI; O(g, i % 2 ? '#c96f3a' : '#dd8648', Math.cos(a) * 6.8, Math.sin(a) * 6.4 - 0.5, 3.4); }
    O(g, c.skin, 0, 0, 6.8, 7.2);
    const blink = (t * 0.31 + k * 7) % 1 < 0.035, e = (o.look || 0) * 1.1;
    for (const q of [-1, 1]) { if (blink) R(g, '#3a2a2a', q * 2.6 + e - 1, 0, 2, 0.6); else O(g, '#3a2a2a', q * 2.6 + e, 0, 0.85, 1.05); O(g, '#e0705f55', q * 4.4 + e * 0.5, 2.6, 1.5, 1); }
    O(g, '#c98d6c', e * 1.1, 1.9, 1, 0.8);
    if (id === 'captain') { P(g, '#f1ede4', 'M-6.8 1C-6 3 6 3 6.8 1C8 8 4 13 0 13C-4 13 -8 8 -6.8 1Z'); P(g, '#dcd6ca', 'M-4 3.4C-2 2 2 2 4 3.4C2 5 -2 5 -4 3.4Z'); P(g, '#263c55', 'M-8.4 -3.4C-10 -10 10 -10 8.4 -3.4Z'); R(g, '#1c2a3c', -7.6, -4.4, 15.2, 2.2, 1); O(g, '#e9c46a', 0, -6, 1.3); }
    if (id === 'maya') { P(g, '#4a3230', 'M-7 -1C-7 -9 7 -9 7 -1C4 -4 1 -5 -2 -5C-4 -4 -6 -3 -7 -1Z'); }
    if (id === 'aglaya') { P(g, '#e9e4da', 'M-6 -2C-5 -7 5 -7 6 -2C3 -4.4 -3 -4.4 -6 -2Z'); for (const [x, y] of [[-6, -6], [5, -7], [0, -8]]) O(g, '#b5503f', x, y, 1); }
    if (id === 'tim') { g.strokeStyle = '#6d4a3a'; g.lineWidth = 0.7; for (const q of [-1, 1]) { g.beginPath(); g.arc(q * 2.7 + e, 0, 2.2, 0, TAU); g.stroke(); } }
    if (o.talk) O(g, '#8d3a32', e, 4.6, 1.5, 0.7 + Math.abs(talk)); else if (id !== 'captain') S(g, '#a85c48', 0.7, 'M-1.8 4.2Q0 5.4 1.8 4.2');
    g.restore(); g.restore();
  }
  // Three dots over those who are about to talk.
  function bubble(g, x, y, t) {
    g.save(); g.translate(x, y + Math.sin(t * 2) * 1.2); R(g, '#fff6e0', -12, -14, 24, 13, 6.5); P(g, '#fff6e0', 'M-3 -2H4L-1 4Z');
    for (let i = 0; i < 3; i++) O(g, '#b5503f', -6 + i * 6, -7.5 - Math.max(0, Math.sin(t * 4 - i * 0.8)) * 1.8, 1.7); g.restore();
  }
  function steam(g, x, y, t, k) {
    for (let i = 0; i < 3; i++) { const p = (t * 0.22 + i / 3) % 1; g.globalAlpha = Math.sin(p * Math.PI) * 0.34; O(g, '#fffaf0', x + Math.sin(p * 5 + i * 2) * 2.6 * k, y - p * 17 * k, (1.4 + p * 3) * k, (1.8 + p * 3.4) * k); }
    g.globalAlpha = 1;
  }

  // ---- the dog, Билет: facing right; pose is 'sleep', 'walk' or 'sit' ----
  function dog(g, pose, t, happy) {
    const A = '#e8d3b0', B = '#b9763f', K = '#33262a';
    if (pose === 'sleep') {
      const b = 1 + Math.sin(t * 1.5) * 0.028;
      g.save(); g.scale(1, b);
      O(g, B, 0, -6.6, 16, 7.2); O(g, A, -3, -4.6, 10, 5); S(g, B, 4, 'M-13 -4C-18 -1 -10 0 -2 -1.8');
      O(g, B, 11, -6.8, 6.8, 5.6, 0.25); O(g, A, 15.4, -4.6, 4.2, 3, 0.2); O(g, K, 19, -5.2, 1.3, 1); P(g, '#8d5229', 'M7 -11C3 -10 3 -4 6 -2C9 -3 10 -8 9 -11Z'); S(g, K, 0.7, 'M12.4 -7.4C13.2 -6.7 14.2 -6.7 15 -7.3'); g.restore();
      for (let i = 0; i < 2; i++) {
        const k = (t * 0.2 + i / 2) % 1;
        g.save(); g.translate(17 + k * 7 + i * 2, -14 - k * 15); g.scale(0.7 + k * 0.5, 0.7 + k * 0.5);
        g.globalAlpha = Math.sin(k * Math.PI) * 0.65; S(g, '#fff6e0', 0.9, 'M0 0H4L0 4.4H4'); g.restore();
      }
      return;
    }
    const w = pose === 'walk' ? Math.sin(t * 9) : 0, wag = Math.sin(t * (happy ? 17 : 6)) * (happy ? 5 : 2);
    if (pose === 'sit') {
      liveLine(g, B, 3.2, `M-9 -4C-15 -5 -17 ${-10 + wag} -15 ${-14 + wag * 0.6}`); P(g, B, 'M-10 0C-13 -10 -6 -19 3 -20L8 -18L7 0Z'); P(g, A, 'M3 -17L8 -16L7.6 0H4Z'); R(g, A, 4, -3, 6, 3, 1.4); O(g, '#a5672f', -4, -4.6, 6, 4.8);
      head(g, 6, -24, happy, A, B, K);
    } else {
      liveLine(g, B, 3, `M-13 -13C-17 -15 -19 ${-19 + wag} -18 ${-22 + wag * 0.5}`);
      for (const [x, k] of [[-10, w], [-6, -w], [7, -w], [11, w]]) { g.strokeStyle = k > 0 ? A : '#a5672f'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, -8); g.lineTo(x + k * 3.4, -1.2); g.stroke(); }
      R(g, B, -14, -17, 28, 11, 5.5); O(g, A, 2, -8.4, 9, 2.8); head(g, 15, -19 + Math.abs(w) * 0.6, happy, A, B, K);
    }
  }
  function head(g, x, y, happy, A, B, K) {
    g.save(); g.translate(x, y); O(g, B, 0, 0, 6.8, 6.2); O(g, A, 5, 2, 4.8, 3.2); O(g, K, 9, 0.8, 1.5, 1.2); P(g, '#8d5229', 'M-3 -5C-8 -4 -8 4 -5 6C-2 5 -1 -1 -1 -5Z');
    if (happy) { S(g, K, 0.8, 'M1 -1.4C1.6 -2.4 2.8 -2.4 3.4 -1.4'); P(g, '#e0705f', 'M4 4.6H7C7 8.4 4.4 8.4 4 4.6Z'); } else O(g, K, 2.4, -1.2, 0.95, 1.1);
    R(g, '#b5503f', -5, 5.6, 6.4, 1.8, 0.9); g.restore();
  }
  function heart(g, x, y, s, a) {
    g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = a; P(g, '#e0705f', 'M0 3C-6 -1 -4 -6 0 -3C4 -6 6 -1 0 3Z'); g.restore();
  }

  root.TrainArt = { P, S, R, O, dabs, rng, SPRITES, ITEMS, dog, person, bubble, heart, steam, WOOD, CLOTH };
})(self);
