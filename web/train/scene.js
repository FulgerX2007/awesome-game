'use strict';
// Draws the whole picture: the sky, the land passing by, the train and the inside of the open wagon.
// The land uses true perspective: a thing at depth f is f times smaller and moves f times slower than the rails.
(function (root) {
  const C = root.TrainCore, A = root.TrainArt;
  const { clamp, lerp, smooth, hash, noise, mix, mul, css, rgb, WAGON } = C;
  const { P, S, R, O } = A;
  const TAU = Math.PI * 2;
  const UNDER = 36; // from the wagon floor down to the rail

  // Depths from far to near. gap: distance between things; wave: length of the hills.
  const LAYERS = [
    { id: 'mount', f: 0.014, gap: 5200, haze: 0.62, seed: 11, res: 0.03 },
    { id: 'hill', f: 0.06, gap: 330, haze: 0.5, seed: 21, wave: 5200, list: 'hillObj', res: 0.2 },
    { id: 'water', f: 0.13, gap: 1500, haze: 0.2, seed: 31, res: 0.5 },
    { id: 'mid', f: 0.17, gap: 190, haze: 0.27, seed: 41, wave: 2300, list: 'midObj', res: 0.45 },
    { id: 'near', f: 0.35, gap: 170, haze: 0.12, seed: 51, wave: 1500, list: 'nearObj', res: 0.8 },
    { id: 'side', f: 0.64, gap: 118, haze: 0.03, seed: 61, wave: 900, list: 'sideObj', res: 1.3 },
    { id: 'front', f: 1.6, gap: 230, haze: 0, seed: 71, res: 1 },
  ];
  const byId = Object.fromEntries(LAYERS.map((l) => [l.id, l]));
  const smallSide = new Set(['oak', 'birch', 'fir', 'poplar']); // big trees by the line stay rare

  function create(canvas) {
    const g = canvas.getContext('2d', { alpha: false });
    // Every wagon is drawn aside with its own light, then laid into the picture.
    const layers = C.CARS.map(() => {
      const [off, lm, lo] = [0, 0, 0].map(() => document.createElement('canvas'));
      return { off, og: off.getContext('2d'), lm, lg: lm.getContext('2d'), lo, log: lo.getContext('2d') };
    });
    const carX = (i) => -C.CAR_STEP * i;
    let W = 0, H = 0, dpr = 1;
    const v = {}; // the current view: zoom, horizon, rail line, camera
    let L = C.light(12), tintKey = '', tintNo = 0, budget = 0;
    let colors = new Map();
    const puffs = [];
    let lastPuff = 0; const lastStove = [0, 0, 0];

    function resize(w, h, ratio) {
      W = w; H = h; dpr = ratio;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }

    // ---- light on colours ----
    const shade = (c, haze) => mix(mul(c, L.ambient), L.haze, haze);
    // Colour of the train's outside in the present light.
    function T(hex) { let c = colors.get(hex); if (!c) colors.set(hex, c = css(shade(rgb(hex), 0))); return c; }

    // ---- landscape sprites, painted once and re-tinted a few per frame when the light moves ----
    const store = new Map();
    function sprite(type, layer, variant) {
      const key = `${type}|${layer.id}|${variant}`;
      let s = store.get(key);
      if (!s) {
        const d = A.SPRITES[type], k = Math.min(layer.res * Math.max(1, dpr), 720 / Math.max(d.w, d.h));
        const w = Math.max(2, Math.ceil(d.w * k)), h = Math.max(2, Math.ceil(d.h * k)), pad = Math.ceil(6 * k);
        const raw = document.createElement('canvas'); raw.width = w; raw.height = h + pad;
        const rg = raw.getContext('2d'); rg.scale(k, k); rg.translate(d.w / 2, d.h);
        const lights = [];
        d.paint(rg, A.rng(variant * 97 + type.length * 13 + type.charCodeAt(0)), lights);
        const out = document.createElement('canvas'); out.width = raw.width; out.height = raw.height;
        s = { raw, out, og: out.getContext('2d'), lights, w: d.w, h: d.h, full: raw.height / k, no: -1 };
        store.set(key, s);
      }
      if (s.no !== tintNo && (s.no < 0 || budget > 0)) {
        budget--; s.no = tintNo;
        const o = s.og, w = s.out.width, h = s.out.height;
        o.globalCompositeOperation = 'copy'; o.drawImage(s.raw, 0, 0);
        o.globalCompositeOperation = 'multiply'; o.fillStyle = css(type === 'cloud' ? mix(L.ambient, L.low, 0.35) : L.ambient); o.fillRect(0, 0, w, h);
        o.globalCompositeOperation = 'destination-in'; o.drawImage(s.raw, 0, 0);
        if (layer.haze) { o.globalCompositeOperation = 'source-atop'; o.fillStyle = css(L.haze, layer.haze); o.fillRect(0, 0, w, h); }
      }
      return s;
    }
    const glow = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,214,140,1)'); gr.addColorStop(0.25, 'rgba(255,190,105,.45)'); gr.addColorStop(1, 'rgba(255,170,80,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return c;
    })();
    const puffImg = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d'); const r = A.rng(4);
      for (let i = 0; i < 26; i++) { const a = r() * TAU, k = r() * 34, px = 64 + Math.cos(a) * k, py = 64 + Math.sin(a) * k, q = 14 + r() * 16; const gr = x.createRadialGradient(px, py - 3, 0, px, py, q); gr.addColorStop(0, 'rgba(255,255,255,.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); }
      return c;
    })();
    const puffTint = document.createElement('canvas'); puffTint.width = puffTint.height = 128;

    function setLight(light) {
      L = light;
      const q = (c) => c.map((n) => Math.round(n / 3)).join();
      const key = `${q(L.ambient)}|${q(L.haze)}`;
      if (key === tintKey) return;
      tintKey = key; tintNo++; colors = new Map();
      const x = puffTint.getContext('2d');
      x.globalCompositeOperation = 'copy'; x.drawImage(puffImg, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = css(mix(L.ambient, [255, 255, 255], 0.25)); x.fillRect(0, 0, 128, 128);
    }

    // ---- where things are on the screen ----
    const groundY = (f) => v.hor + (v.rail - v.hor) * f;
    const sx = (x) => W / 2 + (x - v.cam) * v.z; // train units → screen
    const landX = (px, f) => v.D + v.cam + (px - W / 2) / (f * v.z); // screen → land distance at depth f
    const landSx = (x, f) => W / 2 + (x - v.D - v.cam) * f * v.z;

    function setView(o) {
      const strip = H < 300;
      const zOut = Math.max(Math.min(0.85, H / 178), Math.min(1.5, H / 610, W / 540));
      const top = 60, bottom = strip ? 8 : o.tray;
      const avail = Math.max(90, H - top - bottom);
      const zIn = clamp(Math.max(Math.min(W / 414, avail / 176), Math.min(avail / 232, 2.5)), 0.6, 3.6);
      const e = o.inside, k = e * e * (3 - 2 * e);
      v.e = e; v.strip = strip; v.D = o.D;
      v.z = Math.exp(lerp(Math.log(zOut), Math.log(zIn), k));
      const vis = W / zOut;
      const camOut = clamp(782 - vis / 2, 200, 330) + o.panOut;
      const half = W / zIn / 2;
      const camIn = carX(o.carPos) + (half >= 207 ? 200 : clamp(200 + o.panIn, half - 8, 408 - half));
      v.cam = lerp(camOut, camIn, k);
      const floorIn = top + avail / 2 + (WAGON.H / 2 - 4) * zIn;
      const floorOut = (strip ? H - 5 : H * 0.8) - UNDER * zOut;
      v.floor = lerp(floorOut, floorIn, k);
      v.rail = v.floor + UNDER * v.z;
      v.hor = lerp(strip ? H * 0.34 : H * 0.8 - Math.min(H * 0.42, 236 * zOut), v.floor - 60 * v.z, k);
      v.panLimit = [Math.min(-60, half - 208), Math.max(60, 208 - half)];
      return v;
    }

    // Height of the land over the plain at depth layer l; below zero it is under water.
    function rise(l, x) {
      const n = noise(x / l.wave, l.seed) * 0.7 + noise(x / l.wave * 2.7, l.seed + 1) * 0.3;
      if (l.id === 'hill') { const c = C.landValue(x, 'coast'); return lerp(-400, 60 + n * 1150 * C.landValue(x, 'hill'), smooth(-0.35, 0.5, c)); }
      if (l.id === 'mid') return lerp(-260, 158 + n * 300, smooth(-0.3, 0.6, C.landValue(x, 'mid')));
      if (l.id === 'near') return lerp(-200, 122 + n * 90, smooth(-0.2, 0.7, C.landValue(x, 'near')));
      // The bank by the rails stays, but drops low where there is water to look at.
      return lerp(8, 100, smooth(-0.6, 0.6, C.landValue(x, 'near'))) + n * 16;
    }

    // ---- sky ----
    function drawSky(o) {
      const gr = g.createLinearGradient(0, 0, 0, v.hor + 4);
      gr.addColorStop(0, css(L.top)); gr.addColorStop(0.55, css(L.mid)); gr.addColorStop(1, css(L.low));
      g.fillStyle = gr; g.fillRect(0, 0, W, v.hor + 6);
      const clear = 1 - o.wet;
      const dark = smooth(0.55, 0.98, L.night) * clear;
      if (dark > 0.02) {
        for (let i = 0; i < 170; i++) {
          const x = hash(i, 1) * W, y = hash(i, 2) ** 1.4 * v.hor * 0.95, tw = 0.55 + 0.45 * Math.sin(o.t * (0.6 + hash(i, 3)) + i);
          g.globalAlpha = dark * tw * (0.35 + hash(i, 4) * 0.6) * (1 - (y / v.hor) ** 3);
          const r = 0.5 + hash(i, 5) ** 5 * 1.5; g.fillStyle = hash(i, 6) < 0.2 ? '#ffe3c0' : '#eef2ff'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        }
        g.globalAlpha = 1;
      }
      const arc = (p) => [W * (0.1 + p * 0.8), v.hor + 26 - Math.sin(clamp(p, -0.1, 1.1) * Math.PI) * (v.hor * 0.78)];
      const R0 = clamp(Math.min(W, H) * 0.036, 9, 30);
      v.sun = null;
      if (L.sun > -0.06 && L.sun < 1.06) {
        const [x, y] = arc(L.sun), low = 1 - Math.sin(clamp(L.sun, 0, 1) * Math.PI), a = clear * 0.95;
        const hr = R0 * (7 + low * 7), hg = g.createRadialGradient(x, y, 0, x, y, hr);
        hg.addColorStop(0, `rgba(255,${240 - low * 50},${200 - low * 90},${0.75 * a})`); hg.addColorStop(0.3, `rgba(255,${225 - low * 60},${170 - low * 80},${0.25 * a})`); hg.addColorStop(1, 'rgba(255,200,140,0)');
        g.fillStyle = hg; g.fillRect(x - hr, y - hr, hr * 2, hr * 2);
        g.globalAlpha = a; O(g, low > 0.5 ? '#fff0c8' : '#fffbe9', x, y, R0 * (1 + low * 0.3)); g.globalAlpha = 1;
        v.sun = { x, y, low, a, warm: true };
      } else if (L.moon > -0.05 && L.moon < 1.05) {
        const [x, y] = arc(L.moon), a = clear * 0.95, hr = R0 * 8, hg = g.createRadialGradient(x, y, 0, x, y, hr);
        hg.addColorStop(0, `rgba(214,226,255,${0.42 * a})`); hg.addColorStop(1, 'rgba(180,200,255,0)'); g.fillStyle = hg; g.fillRect(x - hr, y - hr, hr * 2, hr * 2);
        g.globalAlpha = a; O(g, '#f7f3e2', x, y, R0 * 0.92); g.globalAlpha = a * 0.16; O(g, '#7a86b0', x - R0 * 0.3, y - R0 * 0.2, R0 * 0.24); O(g, '#7a86b0', x + R0 * 0.25, y + R0 * 0.28, R0 * 0.17); O(g, '#7a86b0', x + R0 * 0.3, y - R0 * 0.35, R0 * 0.11); g.globalAlpha = 1;
        v.sun = { x, y, low: 0.4, a: a * 0.6, warm: false };
      }
      const layer = { id: 'cloud', haze: 0.12, res: 0.8 };
      const n = 9, span = W + 900;
      for (let i = 0; i < n; i++) {
        const s = sprite('cloud', layer, i % A.SPRITES.cloud.n), k = (0.45 + hash(i, 8) * 0.75) * clamp(v.hor / 330, 0.4, 1.3);
        const x = ((hash(i, 9) * span - v.D * (0.004 + k * 0.005) - v.cam * 0.01) % span + span) % span - 450;
        const y = v.hor * (0.16 + hash(i, 7) * 0.6);
        g.globalAlpha = lerp(0.62 + hash(i, 6) * 0.3, 1, o.wet) * lerp(1, 0.6, L.night);
        g.drawImage(s.out, x - s.w * k / 2, y - s.h * k, s.w * k, s.full * k);
        if (o.wet > 0.05) { g.globalAlpha = o.wet * 0.8; g.drawImage(s.out, x + 170 - s.w * k, y - s.h * k * 1.25 - 20, s.w * k * 2, s.full * k * 1.7); }
      }
      g.globalAlpha = 1;
    }

    function drawWater(o) {
      const y0 = v.hor, y1 = groundY(0.72);
      const gr = g.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, css(mix(L.low, L.haze, 0.35))); gr.addColorStop(0.35, css(mix(mul(rgb('#6fb0bd'), L.ambient), L.mid, 0.4))); gr.addColorStop(1, css(mul(rgb('#3f8292'), L.ambient)));
      g.fillStyle = gr; g.fillRect(0, y0, W, y1 - y0);
      for (let i = 0; i < 90; i++) {
        const k = hash(i, 14), y = y0 + 3 + k * k * (y1 - y0), f = Math.max(0.02, (y - y0) / (v.rail - v.hor));
        const len = 16 + 90 * f * v.z, x = (((hash(i, 15) * (W + 300) - v.D * f * v.z) % (W + 300)) + W + 300) % (W + 300) - 150;
        g.globalAlpha = 0.1 + 0.16 * (0.5 + 0.5 * Math.sin(o.t * 1.1 + i)); g.fillStyle = i % 3 ? css(L.low) : css(mul(rgb('#2e6b7c'), L.ambient));
        g.beginPath(); g.ellipse(x, y, len, 0.7 + f * 1.8, 0, 0, TAU); g.fill();
      }
      if (v.sun) {
        g.globalCompositeOperation = 'lighter'; g.fillStyle = v.sun.warm ? '#ffd9a0' : '#c4d2f5';
        for (let i = 0; i < 60; i++) {
          const k = i / 60, y = y0 + 2 + k * (y1 - y0), w = (7 + k * 46) * (0.5 + 0.5 * Math.sin(o.t * 2.1 + i * 2.4)), x = v.sun.x + Math.sin(i * 7.3 + o.t * 0.7) * (4 + k * 22);
          g.globalAlpha = v.sun.a * (0.14 + v.sun.low * 0.38) * (1 - k * 0.5); g.fillRect(x - w, y, w * 2, 0.8 + k * 2);
        }
        g.globalCompositeOperation = 'source-over';
      }
      g.globalAlpha = 1;
    }

    function drawLand(l) {
      const base = groundY(l.f), step = 10, end = l.id === 'side' ? base + H : l.id === 'hill' ? base + 2 : groundY(l.f * 1.9);
      const top = []; let any = false;
      for (let px = -step; px <= W + step; px += step) {
        const y = Math.min(base + 2, base - rise(l, landX(px, l.f)) * l.f * v.z);
        if (y < base - 1) any = true;
        top.push([px, y]);
      }
      if (!any) return;
      const gr = g.createLinearGradient(0, 0, W, 0);
      for (let i = 0; i <= 6; i++) { const x = landX(W * i / 6, l.f); gr.addColorStop(i / 6, css(shade(mix(C.landValue(x, l.id === 'hill' ? 'far' : 'grass'), rgb('#5a8a5a'), l.id === 'near' ? 0.12 : 0), l.haze))); }
      g.save(); g.beginPath(); g.moveTo(-step, end); for (const p of top) g.lineTo(p[0], p[1]); g.lineTo(W + step, end); g.closePath();
      g.fillStyle = gr; g.fill(); g.clip();
      // Fields: broad flat strokes, some of them ploughed or ripe.
      const fz = l.f * v.z, gap = l.id === 'hill' ? 900 : l.id === 'mid' ? 520 : 330;
      const i0 = Math.floor(landX(0, l.f) / gap) - 2, i1 = Math.ceil(landX(W, l.f) / gap) + 2;
      for (let i = i0; i <= i1; i++) for (let j = 0; j < 3; j++) {
        const h1 = hash(i * 3 + j, l.seed + 5), h2 = hash(i * 3 + j, l.seed + 6), x = (i + h1) * gap, y = base - rise(l, x) * fz * (0.95 - j * 0.33);
        const c = h2 < 0.3 ? C.landValue(x, 'soil') : h2 < 0.65 ? rgb('#5d8a4c') : rgb('#d3d98a');
        g.globalAlpha = (l.id === 'side' ? 0.16 : 0.34) * (h2 < 0.3 ? 1.3 : 0.8); g.fillStyle = css(shade(c, l.haze));
        g.beginPath(); g.ellipse(landSx(x, l.f), y, gap * fz * (0.5 + h2 * 0.6), Math.max(1.5, 34 * fz * (0.5 + h1)), (h1 - 0.5) * 0.14, 0, TAU); g.fill();
      }
      g.globalAlpha = 1; g.restore();
    }

    function drawThings(l, o) {
      const fz = l.f * v.z, base = groundY(l.f), margin = l.id === 'mount' ? 9000 : 560;
      const i0 = Math.floor((landX(0, l.f) - margin) / l.gap), i1 = Math.ceil((landX(W, l.f) + margin) / l.gap);
      const list = [], lights = [];
      for (let i = i0; i <= i1; i++) {
        const x = (i + hash(i, l.seed) * 0.8) * l.gap, r1 = hash(i, l.seed + 2), r2 = hash(i, l.seed + 3), r3 = hash(i, l.seed + 4);
        let type, y = base, size = 0.82 + r3 * 0.36;
        if (l.id === 'mount') {
          // The ridge is so far away that true distances would make it one small bump: it grows and sinks with the land around us.
          const m = C.landValue(v.D + (x - v.D) * 0.12, 'mount'); if (m < 0.05 || r1 > 0.86) continue;
          type = 'peak'; size *= m * (0.7 + r2 * 0.9); y = base + 2;
        }
        else if (l.id === 'front') { if (r1 > 0.6) continue; type = 'tall'; y += 10 * v.z; }
        else if (l.id === 'water') { if (C.landValue(x, 'mid') > -0.75 || r1 > 0.6) continue; type = r2 < 0.55 && C.landValue(x, 'coast') < 0 ? 'sail' : 'boat'; y = groundY(lerp(0.1, 0.24, r3)); size *= 1.2; }
        else {
          const ld = C.land(x), from = r2 > ld.t ? ld.a : ld.b;
          if (r1 > from.wood * (l.id === 'side' ? 0.95 : 1) + (l.id === 'side' ? 0.2 : 0)) continue;
          const names = from[l.list]; type = names[Math.floor(hash(i, l.seed + 7) * names.length)];
          const e = rise(l, x); if (e < (l.id === 'side' ? 2 : 45)) continue;
          if (l.id === 'side' && smallSide.has(type) && hash(i, 88) < 0.45) continue;
          if (type === 'lighthouse' && i % 4) continue;
          y = base - e * fz * (l.id === 'side' ? 0.55 + r3 * 0.45 : 0.45 + r3 * 0.54);
          if (l.id === 'side' && smallSide.has(type)) size *= 0.8;
        }
        list.push({ x, y, type, size, vr: Math.floor(hash(i, l.seed + 8) * A.SPRITES[type].n), i });
      }
      list.sort((a, b) => a.y - b.y);
      for (const b of list) {
        const s = sprite(b.type, l, b.vr), k = fz * b.size, x = landSx(b.x, l.f), w = s.w * k;
        if (x + w / 2 < -4 || x - w / 2 > W + 4) continue;
        const bob = l.id === 'water' ? Math.sin(o.t * 1.2 + b.i) * 0.6 : 0;
        g.drawImage(s.out, x - w / 2, b.y - s.h * k + bob, w, s.full * k);
        if (b.type === 'mill') blades(x, b.y - 152 * k, k, o.t * 0.5 + b.i, l);
        if (s.lights.length && L.night > 0.25) for (const [lx, ly, lw, lh, always] of s.lights) if (always || hash(b.i * 7 + lx, 90) < 0.62) lights.push([x + lx * k, b.y + ly * k, lw * k, lh * k, always]);
      }
      if (lights.length) {
        const a = smooth(0.25, 0.7, L.night) * (1 - l.haze * 0.35);
        g.globalAlpha = a; for (const q of lights) { g.fillStyle = '#ffd68c'; g.fillRect(q[0], q[1], Math.max(1, q[2]), Math.max(1, q[3])); }
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * 0.36;
        for (const q of lights) { const r = Math.max(5, q[2] * (q[4] ? 4.5 : 2.1)); g.drawImage(glow, q[0] + q[2] / 2 - r, q[1] + q[3] / 2 - r, r * 2, r * 2); }
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      }
    }
    function blades(x, y, k, a, l) {
      g.save(); g.translate(x, y); g.scale(k, k); g.rotate(a);
      const c = css(shade(rgb('#7a5a44'), l.haze)), w = css(shade(rgb('#f6ecd6'), l.haze));
      for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); R(g, c, -2, 0, 4, 112); g.globalAlpha = 0.85; R(g, w, 2, 24, 19, 86); g.globalAlpha = 1; for (let q = 0; q < 5; q++) R(g, c, 2, 24 + q * 21, 19, 1.6); }
      O(g, c, 0, 0, 6); g.restore();
    }

    // ---- the line: poles, wires, ballast, rails ----
    function drawLine() {
      const f = 0.86, gap = 1000, yb = groundY(f), z = f * v.z, c = css(shade(rgb('#6d5648'), 0.02));
      const i0 = Math.floor(landX(0, f) / gap) - 1, i1 = Math.ceil(landX(W, f) / gap) + 1;
      g.strokeStyle = css(shade(rgb('#51464c'), 0.12), 0.75); g.lineWidth = Math.max(0.6, 0.9 * z * 0.6);
      for (let i = i0; i < i1; i++) for (const [dx, dy] of [[-17, -232], [17, -232], [0, -214]]) {
        const a = landSx(i * gap, f) + dx * z, b = landSx((i + 1) * gap, f) + dx * z, y = yb + dy * z;
        g.beginPath(); g.moveTo(a, y); g.quadraticCurveTo((a + b) / 2, y + 62 * z, b, y); g.stroke();
      }
      for (let i = i0; i <= i1; i++) { const x = landSx(i * gap, f); R(g, c, x - 3 * z, yb - 246 * z, 6 * z, 250 * z); R(g, c, x - 21 * z, yb - 230 * z, 42 * z, 4 * z); for (const d of [-17, 17]) R(g, T('#dfe6dc'), x + d * z - 1.8 * z, yb - 236 * z, 3.6 * z, 7 * z); }
      const y0 = groundY(0.9), y1 = groundY(1.13);
      const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, T('#a59a90')); gr.addColorStop(1, T('#7f756f'));
      g.fillStyle = gr; g.beginPath(); g.moveTo(-5, y0 + 2); g.lineTo(W + 5, y0 + 2); g.lineTo(W + 5, y1 + 3); g.lineTo(-5, y1 + 3); g.fill();
      const u = v.z; let k0 = Math.floor(landX(0, 1) / 9), k1 = Math.ceil(landX(W, 1) / 9);
      for (let i = k0; i <= k1; i++) { const h = hash(i, 77); g.globalAlpha = 0.5; O(g, h < 0.5 ? T('#6b625f') : T('#c4b9ac'), landSx(i * 9, 1), lerp(y0 + 3, y1, hash(i, 78)), 2.6 * u, 1.2 * u); }
      g.globalAlpha = 1;
      k0 = Math.floor(landX(0, 1) / 24); k1 = Math.ceil(landX(W, 1) / 24);
      const ys = groundY(0.955); for (let i = k0; i <= k1; i++) R(g, T('#5b463c'), landSx(i * 24, 1) - 5 * u, ys, 10 * u, v.rail - ys + 5 * u, u);
      R(g, T('#8c8488'), 0, groundY(0.965), W, 1.5 * u); R(g, T('#5c545c'), 0, v.rail, W, 3.4 * u); R(g, T('#d6d2cf'), 0, v.rail, W, 1 * u);
      // Grass between the ballast and the viewer.
      const y2 = y1 + 1;
      if (y2 < H) {
        const c0 = shade(C.landValue(v.D, 'grass'), 0), gg = g.createLinearGradient(0, y2, 0, Math.max(y2 + 1, H)); gg.addColorStop(0, css(c0)); gg.addColorStop(1, css(mul(c0, [150, 165, 165])));
        g.fillStyle = gg; g.fillRect(0, y2, W, H - y2);
        const ff = 1.18; k0 = Math.floor(landX(0, ff) / 60) - 1; k1 = Math.ceil(landX(W, ff) / 60) + 1;
        for (let i = k0; i <= k1; i++) { const s = sprite(hash(i, 79) < 0.22 ? 'flowers' : 'tuft', byId.side, Math.floor(hash(i, 80) * 4)), q = v.z * (0.5 + hash(i, 81) * 0.35); g.drawImage(s.out, landSx((i + hash(i, 82)) * 60, ff) - s.w * q / 2, y2 + 9 * v.z - s.h * q + hash(i, 83) * 10 * v.z, s.w * q, s.full * q); }
      }
    }

    // ---- smoke ----
    function drawPuffs(o) {
      const dt = o.dt;
      if (!o.still) {
        if (o.t - lastPuff > lerp(0.8, 0.3, o.speed)) { lastPuff = o.t; puffs.push({ x: 700, y: -126, r: 9, a: 0.85, vy: -36, big: 1 }); }
        for (const [i, c] of o.cars.entries()) if (c.stove && o.t - lastStove[i] > 0.6) { lastStove[i] = o.t; puffs.push({ x: carX(i) + c.stove.x, y: -WAGON.H - 36, r: 4, a: 0.55, vy: -13, big: 0.35 }); }
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]; p.x -= C.SPEED * 0.72 * o.pace * dt; p.y += p.vy * dt; p.vy *= 1 - 0.5 * dt; p.r += (13 * p.big + 3) * dt; p.a -= dt * 0.125;
        if (p.a <= 0) { puffs.splice(i, 1); continue; }
        const r = p.r * v.z * 1.7; g.globalAlpha = Math.min(1, p.a) * 0.9; g.drawImage(puffTint, sx(p.x) - r, v.floor + p.y * v.z - r, r * 2, r * 2);
      }
      g.globalAlpha = 1;
    }

    // ---- the train outside ----
    function wheel(x, y, r, a, hex, spokes) {
      O(g, T('#3a343c'), x, y, r); O(g, T('#8a848a'), x, y, r * 0.9); O(g, T(hex), x, y, r * 0.82);
      g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = T('#3a343c'); g.lineWidth = r * 0.1;
      if (spokes) { O(g, T('#4a3438'), 0, 0, r * 0.7); g.strokeStyle = T(hex); g.lineWidth = r * 0.13; for (let i = 0; i < spokes; i++) { g.rotate(TAU / spokes); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, r * 0.76); g.stroke(); } O(g, T(hex), 0, 0, r * 0.24); } else { O(g, T('#59525a'), 0, 0, r * 0.4); O(g, T('#8a848a'), r * 0.5, 0, r * 0.08); O(g, T('#8a848a'), -r * 0.5, 0, r * 0.08); }
      g.restore();
    }
    function bogies(w) {
      R(g, T('#4a434b'), 8, 0, w - 16, 7, 1); R(g, T('#2f2a32'), w / 2 - 52, 7, 104, 12, 3); R(g, T('#5a525a'), w / 2 - 48, 9, 30, 8, 2); R(g, T('#5a525a'), w / 2 - 12, 9, 26, 8, 2);
      for (const c of [62, w - 62]) { R(g, T('#3a343c'), c - 36, 13, 72, 9, 4); for (const d of [-23, 23]) wheel(c + d, 23, 12.6, v.D / 12.6, '#6a626a'); R(g, T('#4a434b'), c - 32, 17, 64, 4, 2); R(g, T('#6a626a'), c - 6, 11, 12, 12, 2); }
      R(g, T('#3a343c'), -9, 8, 12, 5, 2); R(g, T('#3a343c'), w - 3, 8, 12, 5, 2); O(g, T('#59525a'), -9, 10.5, 3, 5); O(g, T('#59525a'), w + 9, 10.5, 3, 5);
    }
    function roof(w, hex, h = 15) {
      g.fillStyle = T(hex); g.beginPath(); g.moveTo(-5, -WAGON.H - 1); g.quadraticCurveTo(-3, -WAGON.H - h, 20, -WAGON.H - h); g.lineTo(w - 20, -WAGON.H - h); g.quadraticCurveTo(w + 3, -WAGON.H - h, w + 5, -WAGON.H - 1); g.fill();
      g.globalAlpha = 0.35; R(g, T('#ffffff'), 16, -WAGON.H - h, w - 32, 2.4, 1); g.globalAlpha = 1; R(g, T('#e9d9b4'), -5, -WAGON.H - 2.4, w + 10, 2.8, 1);
    }
    // A closed side wall with see-through windows; m: [body, dark, band].
    function side(w, m, wins, y, h, name, glass) {
      const p = new Path2D(); p.rect(0, -WAGON.H, w, WAGON.H + 3);
      for (const [x, ww] of wins) p.roundRect(x, y, ww, h, 4);
      g.fillStyle = T(m[0]); g.fill(p, 'evenodd');
      R(g, T(m[2]), 0, -112, w, 6); R(g, T(m[1]), 0, -40, w, 1.6); R(g, T(m[2]), 0, -36, w, 2.6); R(g, T(m[1]), 0, -3, w, 6);
      for (let x = 20; x < w; x += 24) { g.globalAlpha = 0.16; R(g, '#1c1020', x, -33, 0.8, 30); } g.globalAlpha = 1;
      g.strokeStyle = T(m[2]); g.lineWidth = 2; for (const [x, ww] of wins) { g.beginPath(); g.roundRect(x, y, ww, h, 4); g.stroke(); }
      if (!glass) for (const x of [3, w - 23]) { R(g, T(m[1]), x, -103, 20, 101, 3); R(g, T(m[0]), x + 1.6, -101, 16.8, 97, 2); R(g, L.night > 0.4 ? '#f3bf72' : T('#a9c4c8'), x + 4.6, -95, 10.8, 30, 3); O(g, T('#e9c46a'), x + 16, -48, 1.4); }
      if (name) { g.fillStyle = T('#f3e2b4'); g.font = '700 10.5px "Alegreya Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(name, w / 2, -17); }
    }
    function windowsLit(wins, y, h, seed, lit) {
      for (const [i, [x, w]] of wins.entries()) {
        const on = lit && hash(i, seed) < 0.8;
        const gr = g.createLinearGradient(0, y, 0, y + h);
        const n = smooth(0.3, 0.75, L.night);
        const day = mix(mul(rgb('#8fb0b8'), L.ambient), L.mid, 0.35), warm = on ? [255, 200, 118] : [70, 64, 96];
        gr.addColorStop(0, css(mix(day, warm, n))); gr.addColorStop(1, css(mix(mul(rgb('#4d6a76'), L.ambient), on ? [236, 150, 78] : [44, 40, 72], n)));
        g.fillStyle = gr; g.fillRect(x, y, w, h);
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
        const c = on && n > 0.4 ? css(mix([200, 96, 60], [150, 60, 50], 0.3)) : T('#d9c39a'); P2(c, `M${x} ${y}H${x + 9}Q${x + 7} ${y + h * 0.5} ${x} ${y + h * 0.72}Z`); P2(c, `M${x + w} ${y}H${x + w - 9}Q${x + w - 7} ${y + h * 0.5} ${x + w} ${y + h * 0.72}Z`);
        if (hash(i, seed + 3) < 0.55) { const px = x + w * (0.35 + hash(i, seed + 4) * 0.3), f = on && n > 0.4 ? '#6b3230' : T('#3f4a58'); O(g, f, px, y + h * 0.5, 5.6, 6.4); g.fillStyle = f; g.beginPath(); g.ellipse(px, y + h + 4, 12, 17, 0, Math.PI, TAU); g.fill(); if (hash(i, seed + 5) < 0.5) O(g, f, px + 1, y + h * 0.5 - 6, 4.4, 2.6); }
        g.globalAlpha = 0.2 * (1 - n); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + w * 0.5, y); g.lineTo(x + w * 0.72, y); g.lineTo(x + w * 0.42, y + h); g.lineTo(x + w * 0.2, y + h); g.fill(); g.globalAlpha = 1; g.restore();
      }
    }
    const P2 = (fill, d) => { g.fillStyle = fill; g.fill(new Path2D(d)); };
    const row = (n, w, from, to) => Array.from({ length: n }, (_, i) => { const st = (to - from) / n; return [from + st * i + (st - w) / 2, w]; });
    const MY = ['#9c3f3a', '#7a2f30', '#efd9a4'], GREEN = ['#2f6a5c', '#235046', '#efd9a4'], BLUE = ['#3a5a86', '#2b4468', '#efd9a4'];
    const WINS_MINE = row(6, 40, 26, 374), WINS_A = row(7, 34, 26, 374);

    function swayOf(x, o, i) {
      const joint = (((v.D + x) % 420) + 420) % 420, bump = joint < 40 ? Math.sin(joint / 40 * Math.PI) * 0.7 : 0;
      return (Math.sin(o.t * 1.9 + i * 1.3) * 0.45 - bump) * o.sway * o.speed;
    }
    function at(x, o, i, fn) {
      const dy = swayOf(x, o, i);
      if (sx(x + 440) < -20 || sx(x) > W + 20) return;
      g.save(); g.translate(sx(x), v.floor + dy * v.z); g.scale(v.z, v.z); fn(); g.restore();
    }
    function bellows(x, o) { at(x, o, 9, () => { R(g, T('#4a434b'), 0, -104, 18, 104, 2); for (let i = 0; i < 4; i++) R(g, T('#352f38'), 2 + i * 4.3, -104, 1.6, 104); }); }

    const PANES = row(9, 38, 8, 392);
    function loco(o) {
      const a = v.D / 21;
      R(g, T('#2f2a32'), -4, -8, 222, 11, 2);
      for (const x of [184, 208]) wheel(x, 26, 9.6, v.D / 9.6, '#a8433c', 8);
      for (const x of [36, 84, 132]) wheel(x, 15, 20.6, a, '#a8433c', 11);
      const rx = Math.cos(a) * 11, ry = Math.sin(a) * 11; g.lineCap = 'round'; g.strokeStyle = T('#c9c3c4'); g.lineWidth = 4; g.beginPath(); g.moveTo(36 + rx, 15 + ry); g.lineTo(132 + rx, 15 + ry); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(132 + rx, 15 + ry); g.lineTo(178 + rx * 0.4, 13); g.stroke();
      R(g, T('#4a434b'), 168, 2, 34, 17, 3); R(g, T('#e9c46a'), 170, 5, 30, 1.6);
      // boiler
      const gr = g.createLinearGradient(0, -92, 0, -30); gr.addColorStop(0, T('#4f8a7a')); gr.addColorStop(0.3, T('#2f6a5c')); gr.addColorStop(1, T('#1f4840'));
      g.fillStyle = gr; g.beginPath(); g.roundRect(54, -90, 158, 60, 12); g.fill(); R(g, T('#34303a'), 186, -92, 28, 64, 9); R(g, T('#27323a'), 54, -32, 150, 26, 2);
      for (const x of [82, 116, 150, 183]) R(g, T('#e9c46a'), x, -91, 2.8, 62); R(g, T('#4a434b'), 60, -30, 146, 4);
      // dome, bell, chimney
      P(g, T('#e9c46a'), 'M96 -89C96 -110 122 -110 122 -89Z'); R(g, T('#c79f45'), 92, -91, 34, 4, 2); P(g, T('#34303a'), 'M166 -90L162 -118H188L184 -90Z'); R(g, T('#e9c46a'), 158, -123, 34, 6, 2); R(g, T('#2f6a5c'), 140, -100, 9, 11, 3);
      O(g, T('#e9c46a'), 214, -60, 3.4, 13); O(g, T('#34303a'), 215, -60, 3, 10);
      // lamp and buffer beam
      R(g, T('#34303a'), 199, -109, 14, 16, 3); O(g, L.night > 0.35 ? '#fff2c4' : T('#e9e2cc'), 213, -101, 3.4, 6); R(g, T('#a8433c'), 208, -10, 9, 15, 2); P(g, T('#34303a'), 'M212 5L232 27H206V5Z'); for (let i = 0; i < 3; i++) R(g, T('#e9c46a'), 215 + i * 5, 14 + i * 5, 2, 12 - i * 4);
      // cab
      R(g, T('#2f6a5c'), -8, -108, 64, 106, 3); R(g, T('#235046'), -8, -108, 64, 5); R(g, T('#efd9a4'), -8, -40, 64, 2.6); windowsLit([[3, 21], [30, 19]], -94, 34, 501, true); g.strokeStyle = T('#e9c46a'); g.lineWidth = 2; g.strokeRect(3, -94, 21, 34); g.strokeRect(30, -94, 19, 34);
      P(g, T('#34303a'), 'M-20 -108C-14 -122 58 -122 66 -108Z');
      g.fillStyle = T('#f3e2b4'); g.font = '700 15px "Alegreya Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('№ 7', 24, -16);
    }
    function tender() {
      R(g, T('#2f2a32'), -2, -4, 108, 9, 2); for (const x of [18, 44, 70, 92]) wheel(x, 24, 11.4, v.D / 11.4, '#a8433c', 8);
      const r = A.rng(31); for (let i = 0; i < 34; i++) O(g, T(r() < 0.5 ? '#2c2a34' : '#46434f'), 8 + r() * 88, -70 - r() * 13 * Math.sin((i / 34) * Math.PI), 7, 5.4, r() * 3);
      R(g, T('#2f6a5c'), 0, -70, 104, 68, 4); R(g, T('#efd9a4'), 0, -62, 104, 2.6); R(g, T('#efd9a4'), 0, -14, 104, 2.6); R(g, T('#235046'), 0, -73, 104, 5, 2);
    }

    // Warm light from the windows lying on the ballast at night.
    function spill(o) {
      const a = smooth(0.35, 0.85, L.night); if (a < 0.02) return;
      g.globalCompositeOperation = 'lighter';
      const lamp = (x, w, k) => { const X = sx(x), y = v.rail + 2 * v.z, r = w * v.z; g.globalAlpha = a * k; g.drawImage(glow, X - r, y - r * 0.24, r * 2, r * 0.55); };
      for (const [i, c] of o.cars.entries()) for (const l of c.lamps) lamp(carX(i) + l.x, 120, 0.42 * l.k);
      const X = sx(735), y = v.floor - 101 * v.z; g.globalAlpha = a * 0.6; g.drawImage(glow, X - 26 * v.z, y - 26 * v.z, 52 * v.z, 52 * v.z);
      const gr = g.createLinearGradient(X, 0, X + 460 * v.z, 0); gr.addColorStop(0, `rgba(255,226,160,${0.34 * a})`); gr.addColorStop(1, 'rgba(255,226,160,0)'); g.globalAlpha = 1; g.fillStyle = gr;
      g.beginPath(); g.moveTo(X, y - 4 * v.z); g.lineTo(X + 460 * v.z, y - 40 * v.z); g.lineTo(X + 460 * v.z, y + 116 * v.z); g.lineTo(X, y + 5 * v.z); g.fill();
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }

    // ---- inside the wagon ----
    const PAPER = [['#e8cfa0', '#dcbd87', '#8a5a3c', '#6d4430'], ['#7ea79c', '#6b958b', '#6d4c3c', '#523830'], ['#d99a80', '#cb886e', '#7a4f3c', '#5d3a30'], ['#6f7ba6', '#606b95', '#5c463f', '#443330']];
    function room(q, state, o, glass) {
      const { W: w, H: h, DEPTH: d, WINDOWS, WIN_W, WIN_TOP, WIN_H } = WAGON, [wall, stripe, wood, dark] = PAPER[state.wall];
      R(q, wall, 0, -h, w, h); for (let x = 4; x < w; x += 16) { R(q, stripe, x, -h, 7, h); }
      for (let x = 15.5; x < w; x += 16) for (let y = -h + 12; y < -46; y += 17) { q.globalAlpha = 0.5; O(q, stripe, x, y + ((x / 16 | 0) % 2) * 8, 1.7, 2.6); } q.globalAlpha = 1;
      R(q, wood, 0, -46, w, 46 - d + 1); R(q, dark, 0, -46, w, 2); R(q, A.WOOD[0][2], 0, -48.6, w, 3, 1);
      for (let x = 6; x < w - 10; x += 39) { R(q, dark, x, -41, 33, 23, 2); R(q, wood, x + 1.4, -39.6, 30.4, 21, 1.4); q.globalAlpha = 0.16; R(q, '#ffe2b0', x + 1.4, -39.6, 30.4, 1.6); q.globalAlpha = 1; }
      R(q, dark, 0, -d - 3, w, 3);
      const fl = q.createLinearGradient(0, -d, 0, 2); fl.addColorStop(0, '#94643f'); fl.addColorStop(1, '#b9814f'); q.fillStyle = fl; q.fillRect(0, -d, w, d + 2);
      for (let i = 0; i <= 26; i++) { const x = 200 + (i - 13) * 16.4; q.strokeStyle = 'rgba(70,35,25,.4)'; q.lineWidth = 0.7; q.beginPath(); q.moveTo(200 + (x - 200) * 0.94, -d); q.lineTo(x, 2); q.stroke(); }
      R(q, '#f0e4c8', 0, -h, w, 5); R(q, '#d8c7a4', 0, -h + 5, w, 1.4);
      for (const x of [0, w - 9]) { R(q, dark, x, -h, 9, h); R(q, wood, x + (x ? 0 : 1.6), -h, 7.4, h); }
      if (glass) { glassWall(q, wood, dark, o); return; }
      q.globalCompositeOperation = 'destination-out';
      for (const x of WINDOWS) R(q, '#000', x - WIN_W / 2, WIN_TOP, WIN_W, WIN_H, 7);
      q.globalCompositeOperation = 'source-over';
      const curtain = A.CLOTH[(state.wall + 1) % 4];
      for (const x of WINDOWS) {
        const l = x - WIN_W / 2, r = x + WIN_W / 2, y = WIN_TOP, b = y + WIN_H, s = Math.sin(o.t * 1.1 + x) * 0.8 * o.sway;
        q.globalAlpha = 0.1; q.fillStyle = '#fff'; q.beginPath(); q.moveTo(l + 24, y); q.lineTo(l + 36, y); q.lineTo(l + 20, b); q.lineTo(l + 8, b); q.fill(); q.globalAlpha = 1;
        if (o.wet > 0.05) for (let i = 0; i < 13; i++) { const k = (o.t * (0.1 + hash(i, x) * 0.12) + hash(i, x + 1)) % 1; q.globalAlpha = 0.5 * o.wet; O(q, '#e6f0f5', l + 4 + hash(i, x + 2) * (WIN_W - 8) - k * 10, y + 3 + k * (WIN_H - 6), 0.6, 1.5, 0.35); } q.globalAlpha = 1;
        q.strokeStyle = wood; q.lineWidth = 3.4; q.beginPath(); q.roundRect(l - 1, y - 1, WIN_W + 2, WIN_H + 2, 8); q.stroke(); q.strokeStyle = A.WOOD[0][2]; q.lineWidth = 0.9; q.beginPath(); q.roundRect(l - 2.8, y - 2.8, WIN_W + 5.6, WIN_H + 5.6, 9); q.stroke();
        R(q, wood, l, y + 14, WIN_W, 1.6); R(q, A.WOOD[0][2], l - 5, b + 0.6, WIN_W + 10, 3.2, 1);
        for (const [cx, k] of [[l - 4, 1], [r + 4, -1]]) { q.fillStyle = curtain[0]; q.beginPath(); q.moveTo(cx, y - 5); q.lineTo(cx + 15 * k, y - 5); q.quadraticCurveTo(cx + (13 + s) * k, y + 22, cx + 4 * k, y + 33); q.quadraticCurveTo(cx + (8 + s) * k, y + 44, cx + (9 + s) * k, b + 2); q.lineTo(cx - 1 * k, b + 2); q.fill(); q.strokeStyle = curtain[1]; q.lineWidth = 0.8; for (const e of [4, 8]) { q.beginPath(); q.moveTo(cx + e * k, y - 5); q.quadraticCurveTo(cx + (e + 1 + s * 0.6) * k, y + 18, cx + (e * 0.3 + 1) * k, y + 33); q.stroke(); } R(q, '#e9c46a', Math.min(cx, cx + 5 * k), y + 31.6, 5, 1.8, 0.9); }
        R(q, '#e9c46a', l - 7, y - 6.4, WIN_W + 14, 1.8, 0.9);
      }
    }
    // The greenhouse: glass from the panelling to the ceiling, and a bed of greenery along it.
    function glassWall(q, wood, dark, o) {
      q.globalCompositeOperation = 'destination-out'; R(q, '#000', 9, -114, 382, 65); q.globalCompositeOperation = 'source-over';
      q.globalAlpha = 0.09; q.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { q.beginPath(); q.moveTo(44 + i * 76, -114); q.lineTo(62 + i * 76, -114); q.lineTo(40 + i * 76, -49); q.lineTo(22 + i * 76, -49); q.fill(); } q.globalAlpha = 1;
      for (let i = 0; i <= 5; i++) R(q, '#efe6d0', 8 + i * 76.4 - 1.2, -115, 2.6, 67); R(q, '#efe6d0', 9, -92, 382, 1.8);
      R(q, dark, 9, -53, 382, 8, 2); R(q, wood, 9, -53, 382, 2);
      if (!v.greens) { const c = document.createElement('canvas'); c.width = 1528; c.height = 112; const x = c.getContext('2d'), r = A.rng(77); x.scale(4, 4); x.translate(0, 24); for (let i = 0; i < 30; i++) { const px = 9 + i * 12.6, h = 5 + r() * 9; A.dabs(x, r, px, 2 - h * 0.6, 8, h * 0.8, 16, 4.2, ['#4d7440', '#6f9a4f', '#93b95f', '#b5d07a']); if (r() < 0.45) for (let k = 0; k < 3; k++) O(x, ['#e0705f', '#f0c24a', '#f3e8f0'][i % 3], px - 5 + r() * 10, 1 - r() * h, 1.5); } v.greens = c; }
      q.drawImage(v.greens, 9, -76, 382, 28);
    }
    function itemAt(q, it, o) {
      const c = C.CATALOG[it.type], lift = o.lift(it), swing = Math.sin(o.t * 1.7 + it.x * 0.05) * 0.045 * o.sway * (0.25 + 0.75 * o.speed);
      if (c.kind === 'floor' || (c.kind === 'top')) { q.globalAlpha = 0.24 * (1 - clamp(lift.dy / -60, 0, 0.8)); O(q, '#1e1015', it.x, it.y + 0.4, c.w * (c.kind === 'floor' ? 0.5 : 0.36), c.kind === 'floor' ? 2.6 : 0.9); q.globalAlpha = 1; }
      q.save(); q.translate(it.x + lift.dx, it.y + lift.dy); q.scale((it.flip ? -1 : 1) * lift.s, 2 - lift.s);
      A.ITEMS[it.type](q, it, o.t, { swing, hour: L.hour }); q.restore();
    }
    function human(q, id, p, o, it) {
      const l = it ? o.lift(it) : o.drop(p);
      if (!it) { q.globalAlpha = 0.24; O(q, '#1e1015', p.x, p.y + 0.6, 11, 2.2); q.globalAlpha = 1; }
      q.save(); q.translate(p.x + l.dx, p.y + l.dy + (it ? 1 : 0)); A.person(q, id, !!it, o.t, { talk: o.talking === id, look: o.look(id, p) }); q.restore();
    }
    // The dog walks in front of the furniture, but behind the thing in the hand.
    function drawInside(state, o, n0) {
      const X = carX(n0), c = o.cars[n0], { off, og, lm, lg, lo, log } = layers[n0], myDy = swayOf(X, o, n0);
      const people = Object.entries(o.people).filter(([, p]) => p.car === n0), inHand = o.held && o.held.who;
      const x0 = Math.max(0, Math.floor((sx(X - 1)) * dpr)), x1 = Math.min(canvas.width, Math.ceil(sx(X + WAGON.W + 1) * dpr));
      const yy = v.floor + myDy * v.z, y0 = Math.max(0, Math.floor((yy - (WAGON.H + 1) * v.z) * dpr)), y1 = Math.min(canvas.height, Math.ceil((yy + 3 * v.z) * dpr));
      const w = x1 - x0, h = y1 - y0; if (w < 2 || h < 2) return;
      if (off.width !== w || off.height !== h) { off.width = lm.width = w; off.height = lm.height = h; lo.width = Math.ceil(w / 8); lo.height = Math.ceil(h / 8); }
      const k = v.z * dpr, set = (q, s) => q.setTransform(k * s, 0, 0, k * s, (sx(X) * dpr - x0) * s, (yy * dpr - y0) * s);
      og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, w, h); set(og, 1); og.lineCap = 'round'; og.lineJoin = 'round';
      og.save(); og.beginPath(); og.rect(0, -WAGON.H, WAGON.W, WAGON.H + 2); og.clip();
      room(og, state, o, n0 === 2); beams(og, o);
      const held = o.held && o.held.car === n0 ? o.held.it : null;
      const sitting = (it) => { for (const [id, p] of people) if (p.on === it.id && id !== inHand) human(og, id, p, o, it); };
      for (const it of C.drawOrder(state)) if (it !== held && !(held && it.on === held.id)) { itemAt(og, it, o); sitting(it); }
      for (const [id, p] of people) if (p.on === null && id !== inHand) human(og, id, p, o);
      if (o.dog.car === n0) { og.save(); og.globalAlpha = 0.25; O(og, '#1e1015', o.dog.x, -1.6, 15, 2); og.globalAlpha = 1; og.translate(o.dog.x, -1.6); og.scale(o.dog.dir, 1); A.dog(og, o.dog.pose, o.t, o.dog.happy); og.restore(); }
      og.restore();
      // One light map for everything inside: daylight from the windows plus every lamp that is on.
      const n = smooth(0.1, 0.85, L.night), amb = mix(mix([255, 250, 240], L.ambient, 0.55), [104, 98, 150], n);
      log.setTransform(1, 0, 0, 1, 0, 0); log.globalCompositeOperation = 'source-over'; log.fillStyle = css(amb); log.fillRect(0, 0, lo.width, lo.height);
      set(log, 1 / 8); log.globalCompositeOperation = 'lighter';
      for (const l of c.lamps) { const a = l.k * lerp(0.12, 0.98, n), gr = log.createRadialGradient(l.x, l.y, 2, l.x, l.y, l.r); gr.addColorStop(0, `rgba(255,186,110,${a})`); gr.addColorStop(0.45, `rgba(220,130,64,${a * 0.5})`); gr.addColorStop(1, 'rgba(180,90,50,0)'); log.fillStyle = gr; log.fillRect(-20, -160, 440, 190); }
      lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'copy'; lg.imageSmoothingQuality = 'high'; lg.drawImage(lo, 0, 0, lo.width * 8, lo.height * 8);
      lg.globalCompositeOperation = 'destination-in'; lg.drawImage(off, 0, 0);
      og.setTransform(1, 0, 0, 1, 0, 0); og.globalCompositeOperation = 'multiply'; og.drawImage(lm, 0, 0); og.globalCompositeOperation = 'source-over';
      set(og, 1); og.globalCompositeOperation = 'lighter';
      for (const l of c.lamps) { og.globalAlpha = l.k * lerp(0.16, 0.55, n); const r = l.halo; og.drawImage(glow, l.x - r, l.y - r, r * 2, r * 2); }
      og.globalCompositeOperation = 'source-over'; og.globalAlpha = 1;
      if (held) for (const it of [held, ...state.items.filter((q) => q.on === held.id)]) { itemAt(og, it, o); sitting(it); }
      if (inHand && n0 === o.active) { const p = o.held; og.save(); og.translate(p.x, p.y); og.rotate(Math.sin(o.t * 6) * 0.05); A.person(og, inHand, false, o.t); og.restore(); }
      if (o.ready && o.ready.car === n0) A.bubble(og, o.ready.x, o.ready.y, o.t);
      if (o.dog.car === n0) for (const p of o.hearts) A.heart(og, p.x, p.y, p.s, p.a);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(off, x0, y0); g.restore();
    }
    // Sunlight through the windows, broken now and then by the trees outside.
    function beams(q, o) {
      if (!v.sun || !v.sun.warm || L.sun < 0.02 || L.sun > 0.98) return;
      const slant = (0.5 - L.sun) * 150, a = v.sun.a * (0.13 + v.sun.low * 0.16) * smooth(0, 0.1, Math.min(L.sun, 1 - L.sun));
      q.save(); q.globalCompositeOperation = 'lighter';
      for (const x of WAGON.WINDOWS) {
        const fl = 0.45 + 0.55 * smooth(0.25, 0.6, noise((v.D + x) / 190, 5)), l = x - 25, r = x + 25;
        const gr = q.createLinearGradient(0, -98, 0, 0); gr.addColorStop(0, `rgba(255,214,140,${a * fl * 0.7})`); gr.addColorStop(1, `rgba(255,196,120,${a * fl * 1.35})`); q.fillStyle = gr;
        q.beginPath(); q.moveTo(l, -54); q.lineTo(r, -54); q.lineTo(r + slant * 0.62 + 8, 1); q.lineTo(l + slant * 0.62 - 4, 1); q.fill();
      }
      q.restore();
    }

    const SHELL = [[MY, WINS_MINE], [BLUE, WINS_A], [GREEN, PANES]];
    function wagon(car, o, i) {
      const X = carX(i), c = o.cars[i], [paint, wins] = SHELL[i];
      if (sx(X + 440) < -20 || sx(X - 20) > W + 20) return;
      const fade = 1 - smooth(0.2, 0.72, Math.min(v.e, o.open[i]));
      drawInside(car, o, i);
      at(X, o, i, () => {
        bogies(400); roof(400, i === 2 ? '#b9cbbf' : '#5f6a78');
        R(g, T('#e9d9b4'), -3, 0, 406, 3.4); for (const x of [-3, 400]) R(g, T(paint[0]), x, -WAGON.H, 3.4, WAGON.H + 2);
        if (c.stove) { R(g, T('#3a343c'), c.stove.x - 5, -WAGON.H - 30, 10, 20); R(g, T('#4a434b'), c.stove.x - 8, -WAGON.H - 34, 16, 4.6, 1.6); }
        if (fade > 0.01) {
          const n = smooth(0.35, 0.8, L.night) * (c.lamps.length ? 1 : 0), y = i === 2 ? -104 : -100, h = i === 2 ? 60 : 56;
          if (n) { g.globalCompositeOperation = 'lighter'; for (const [x, w] of wins) { g.globalAlpha = fade * n * 0.3; R(g, '#ff9c48', x, y, w, h); } g.globalCompositeOperation = 'source-over'; }
          // The wall goes as one sheet, so that its layers do not show through each other while it fades.
          g.globalAlpha = fade; side(400, paint, wins, y, h, o.names[i], i === 2); g.globalAlpha = 1;
        }
      });
    }

    // ---- the halt: a low platform on our side of the train, a lamp, a board, those who wait ----
    function platform(o) {
      const X = landSx(o.haltX, 1), z = v.z, l = X - 1000 * z, w = 1420 * z;
      if (l > W || l + w < 0) return;
      const y = v.floor + 14 * z, a = 1 - smooth(0.1, 0.6, v.e);
      R(g, T('#c9bda9'), l, y, w, 15 * z, 2 * z); R(g, T('#e8cf8a'), l, y + 9 * z, w, 1.8 * z); R(g, T('#8f8478'), l, y + 15 * z, w, 30 * z);
      g.globalAlpha = 0.3; for (let x = 0; x < 1420; x += 46) R(g, T('#5f564f'), l + x * z, y + 15 * z, 1 * z, 30 * z); g.globalAlpha = a;
      if (a < 0.02) { g.globalAlpha = 1; return; }
      for (let i = 0; i < 4; i++) { const x = l + (90 + i * 410) * z; R(g, T('#3f4a50'), x - 2 * z, y - 104 * z, 4 * z, 112 * z); O(g, L.night > 0.3 ? '#ffe2a0' : T('#efe6d0'), x, y - 108 * z, 6.5 * z); if (L.night > 0.3) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * smooth(0.3, 0.8, L.night) * 0.6; g.drawImage(glow, x - 46 * z, y - 154 * z, 92 * z, 92 * z); g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; } }
      const bx = X + 110 * z; R(g, T('#3f4a50'), bx - 40 * z, y - 52 * z, 3 * z, 58 * z); R(g, T('#3f4a50'), bx + 37 * z, y - 52 * z, 3 * z, 58 * z); R(g, T('#f3e8d0'), bx - 48 * z, y - 66 * z, 96 * z, 22 * z, 3 * z);
      g.fillStyle = T('#2b4468'); g.textAlign = 'center'; g.font = `700 ${13 * z}px "Alegreya Sans", system-ui, sans-serif`; g.fillText(o.haltName, bx, y - 50.5 * z);
      o.waiting.forEach((id, i) => { const p = waitX(i); g.globalAlpha = a * 0.25; O(g, '#1e1015', sxLand(o, p), y + 10 * z, 12 * z, 2.4 * z); g.globalAlpha = a; g.save(); g.translate(sxLand(o, p), y + 9 * z); g.scale(z * 1.04, z * 1.04); A.person(g, id, false, o.t, { look: Math.sin(o.t * 0.5 + i) }); g.restore(); });
      g.globalAlpha = 1;
    }
    // Between the lamps, in the middle of our wagon: a phone shows only that part.
    const waitX = (i) => [222, 276, 372][i];
    const sxLand = (o, x) => landSx(o.haltX + x, 1);

    function rain(o, front) {
      if (o.wet < 0.03) return;
      const n = Math.round((W * H) / 9000 * o.wet), dx = -13 * o.pace;
      g.strokeStyle = css(mix(L.haze, [235, 244, 255], 0.6)); g.lineWidth = front ? 1.1 : 0.8; g.globalAlpha = (front ? 0.26 : 0.34) * o.wet; g.beginPath();
      for (let i = 0; i < n; i++) { const sp = 1 + hash(i, 101) * 0.6, t = (o.t * sp * 1.5 + hash(i, 102)) % 1, y = t * (H + 60) - 40, x = ((hash(i, 103 + Math.floor(o.t * sp * 1.5 + hash(i, 102)) % 7) * (W + 200)) - t * 150 * o.pace); g.moveTo(x, y); g.lineTo(x + dx * 0.5, y + 19); }
      g.stroke(); g.globalAlpha = 1;
    }

    // o: D, speed, light, wet, t, dt, inside, carPos, active, open[], panOut, panIn, tray, cars[{lamps, stove}], people, lift(it), drop(p),
    // held, dog, hearts, ready, talking, look(id, p), names[], haltX, haltName, waiting[], sway, pace
    function frame(state, o) {
      setLight(o.light); budget = 14; setView(o);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.lineCap = 'round'; g.lineJoin = 'round';
      drawSky(o); drawThings(byId.mount, o); drawWater(o);
      drawLand(byId.hill); drawThings(byId.hill, o); drawThings(byId.water, o);
      drawLand(byId.mid); drawThings(byId.mid, o); drawLand(byId.near); drawThings(byId.near, o);
      drawLand(byId.side); drawThings(byId.side, o); rain(o, false); drawLine(); drawPuffs(o); spill(o);
      wagon(state.cars[2], o, 2); bellows(-428, o); wagon(state.cars[1], o, 1); bellows(-14, o);
      at(406, o, 4, () => { R(g, T('#3a343c'), 0, 6, 16, 5, 2); });
      at(420, o, 5, tender); at(528, o, 6, () => loco(o));
      wagon(state.cars[0], o, 0); platform(o);
      if (v.e < 0.95 && !v.strip) { g.globalAlpha = 1 - smooth(0.2, 0.9, v.e); if (g.globalAlpha > 0.02) { const a = g.globalAlpha; g.globalAlpha = a; drawThings(byId.front, o); } g.globalAlpha = 1; }
      if (v.e < 0.6) { g.save(); rain(o, true); g.restore(); }
      return v;
    }

    // Screen point → coordinates of wagon i, and back.
    const toWagon = (px, py, i = 0) => ({ x: (px - sx(carX(i))) / v.z, y: (py - v.floor) / v.z });
    const toScreen = (x, y, i = 0) => ({ x: sx(carX(i) + x), y: v.floor + y * v.z });
    // Who of those waiting on the platform is under the finger.
    const onPlatform = (px, py, haltX, n) => { for (let i = 0; i < n; i++) if (Math.abs(px - landSx(haltX + waitX(i), 1)) < Math.max(16 * v.z, 22) && py > v.floor - 46 * v.z && py < v.floor + 28 * v.z) return i; return -1; };
    return { resize, frame, toWagon, toScreen, onPlatform, view: v };
  }

  root.TrainScene = { create };
})(self);
