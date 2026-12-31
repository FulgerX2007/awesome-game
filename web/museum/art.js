'use strict';
// Everything drawn in «Музей чудес». An exhibit is a list of parts, so that a half-found skeleton shows what is missing.
(function (root) {
  const TAU = Math.PI * 2; let ghost = null;
  const c_ = (c) => ghost || c;
  const P = (g, c, d) => { g.fillStyle = c_(c); g.fill(new Path2D(d)); };
  const S = (g, c, w, d) => { g.strokeStyle = c_(c); g.lineWidth = w; g.stroke(new Path2D(d)); };
  const O = (g, c, x, y, r, q = r) => { g.fillStyle = c_(c); g.beginPath(); g.ellipse(x, y, r, q, 0, 0, TAU); g.fill(); };
  const R = (g, c, x, y, w, h, r = 0) => { g.fillStyle = c_(c); g.beginPath(); if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); };
  const B = '#f3e6c8', D = '#cbb48a', K = '#4a3b33', AU = '#f0b93a', AD = '#c78a1e', BL = '#2f6fa8', TU = '#38a59b';

  // Feet (or the lowest point) at 0,0; hanging things hang from 0,0.
  const ART = {
    ammonite: { w: 34, h: 32, d: [(g) => { O(g, '#b9793f', 0, -15, 15); O(g, '#dba468', -1, -16, 12); g.strokeStyle = c_('#8a5427'); g.lineWidth = 2; g.beginPath(); for (let a = 0; a < 15; a += 0.2) g.lineTo(Math.cos(a) * a * 0.88, -15 + Math.sin(a) * a * 0.88); g.stroke(); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 10.5, -15 + Math.sin(a) * 10.5); g.lineTo(Math.cos(a) * 14, -15 + Math.sin(a) * 14); g.stroke(); } }] },
    egg: { w: 28, h: 32, d: [(g) => { P(g, '#b98d52', 'M-15 0C-13 -7 13 -7 15 0Z'); P(g, '#e9ddc0', 'M-11 -9C-11 -21 -5 -31 0 -31C5 -31 11 -21 11 -9C11 -1 -11 -1 -11 -9Z'); for (const [x, y, r] of [[-5, -13, 2.4], [3, -21, 2], [5, -10, 1.8], [-2, -26, 1.4], [-6, -20, 1.2]]) O(g, '#8fae86', x, y, r); S(g, '#a1885c', 1.2, 'M-9 -18L-4 -15L-1 -19L4 -15L9 -18'); }] },
    trilobite: { w: 28, h: 32, d: [(g) => { P(g, '#6f7f86', 'M0 -31C11 -31 13 -22 12 -17C11 -7 5 0 0 0C-5 0 -11 -7 -12 -17C-13 -22 -11 -31 0 -31Z'); P(g, '#93a5ab', 'M-4 -29H4L3 -2H-3Z'); for (let i = 0; i < 7; i++) S(g, '#4d5b61', 1.2, `M${-11 + i * 1.1} ${-19 + i * 2.5}Q0 ${-15 + i * 2.5} ${11 - i * 1.1} ${-19 + i * 2.5}`); O(g, '#2d373c', -6, -24, 2); O(g, '#2d373c', 6, -24, 2); }] },
    amber: { w: 32, h: 34, d: [(g) => { P(g, '#e08a1e', 'M-13 -4L-15 -20L-4 -33L10 -30L15 -14L8 0H-8Z'); P(g, '#f7b647', 'M-9 -6L-11 -19L-3 -29L7 -26L10 -13L5 -4Z'); P(g, '#ffe09a', 'M-7 -19L-2 -27L1 -26L-4 -17Z'); }, (g) => { O(g, K, 1, -14, 2.4, 4.6); O(g, K, 1, -20, 2); S(g, K, 0.8, 'M-1 -16L-6 -18M-1 -13L-6 -11M3 -16L8 -18M3 -13L8 -11'); g.globalAlpha *= 0.6; O(g, '#fff4d8', -3, -12, 2, 4); O(g, '#fff4d8', 5, -12, 2, 4); g.globalAlpha = 1; }] },
    claw: { w: 34, h: 38, d: [(g) => { R(g, D, -12, -9, 12, 9, 4); R(g, B, -11, -18, 10, 11, 4); O(g, B, -5, -21, 7, 6); }, (g) => { P(g, '#5a4a42', 'M-9 -26C-2 -40 15 -34 15 -8C10 -20 4 -22 -1 -17C-7 -16 -11 -20 -9 -26Z'); S(g, '#a08f80', 1.6, 'M-3 -28C5 -32 11 -25 13 -15'); }] },
    triceratops: { w: 66, h: 58, d: [
      (g) => { P(g, D, 'M-4 -8C-22 -6 -34 -22 -30 -42C-27 -55 -12 -58 -2 -48L6 -20Z'); for (const [x, y] of [[-30, -44], [-33, -34], [-31, -23], [-25, -14], [-22, -53], [-12, -56]]) O(g, B, x, y, 3.4); P(g, B, 'M-6 -12C-19 -11 -28 -24 -25 -39C-22 -49 -12 -51 -4 -43Z'); O(g, D, -15, -31, 5, 8); },
      (g) => { P(g, B, 'M-10 -40C0 -44 12 -36 20 -28C29 -22 32 -14 30 -4C24 -10 20 -6 16 -4L-8 -3C-14 -12 -15 -30 -10 -40Z'); O(g, K, 2, -29, 4.4, 5); O(g, D, 21, -18, 3, 2.4); S(g, D, 1.6, 'M-7 -10H14'); for (let i = 0; i < 6; i++) R(g, D, -7 + i * 3.6, -10, 2, 4); },
      (g) => { P(g, '#fff6e0', 'M-5 -38C-2 -50 10 -58 28 -58C16 -52 9 -44 6 -35Z'); P(g, '#fff6e0', 'M20 -29C21 -36 25 -39 31 -40C28 -35 28 -30 27 -24Z'); }] },
    pteranodon: { w: 108, h: 48, hang: true, d: [
      (g) => { P(g, '#d9b98b', 'M-4 22C-20 6 -38 6 -54 16C-40 18 -30 24 -26 32C-18 27 -10 28 -4 32Z'); S(g, B, 3, 'M-3 22C-18 8 -36 8 -54 16'); S(g, B, 1.4, 'M-30 11L-26 31'); },
      (g) => { P(g, '#d9b98b', 'M4 22C20 6 38 6 54 16C40 18 30 24 26 32C18 27 10 28 4 32Z'); S(g, B, 3, 'M3 22C18 8 36 8 54 16'); S(g, B, 1.4, 'M30 11L26 31'); },
      (g) => { O(g, B, 0, 27, 5, 9); S(g, B, 2, 'M-2 35L-5 45M2 35L5 45'); P(g, B, 'M-3 20C-4 12 2 10 6 13L25 19L6 20Z'); P(g, '#e0705a', 'M3 13C-4 10 -10 4 -15 3C-9 11 -5 16 -1 18Z'); O(g, K, 4, 15.4, 1.3); }] },
    rex: { w: 146, h: 98, d: [
      (g) => { S(g, B, 5, 'M-16 -52Q-42 -56 -72 -34'); for (let i = 0; i < 9; i++) { const k = i / 8, x = -20 - k * 50, y = -53 + k * k * 18; O(g, D, x, y - 3, 1.7, 4 - k * 2); O(g, B, x, y, 3.6 - k * 1.8); } },
      (g) => { S(g, D, 6, 'M-16 -50L-24 -30L-31 -13'); S(g, D, 4.4, 'M-31 -13L-24 -2H-14'); S(g, B, 7.4, 'M-9 -50L3 -30'); S(g, B, 5.4, 'M3 -30L-8 -13L1 -2H13'); O(g, B, -12, -53, 11, 7); O(g, D, -11, -52, 3); O(g, B, 3, -30, 4.4); },
      (g) => { S(g, B, 5.4, 'M-12 -55Q8 -59 22 -66Q31 -71 36 -79'); for (let i = 0; i < 7; i++) S(g, i % 2 ? B : D, 2.4, `M${-2 + i * 4} ${-57 - i * 1.4}Q${8 + i * 4} ${-46 - i} ${2 + i * 4} ${-34 - i * 2.4}`); for (let i = 0; i < 9; i++) O(g, D, -8 + i * 5, -58 - i * i * 0.27, 1.6, 3); },
      (g) => { S(g, B, 3, 'M24 -56L31 -49L37 -53'); S(g, D, 1.4, 'M37 -53L41 -54M37 -53L40 -50'); S(g, D, 2.6, 'M20 -54L25 -46L32 -47'); },
      (g) => { P(g, B, 'M30 -92C36 -99 46 -96 54 -91L70 -87C75 -84 74 -77 70 -76L44 -75L33 -78C28 -82 28 -88 30 -92Z'); P(g, D, 'M34 -77L44 -73L66 -71C69 -68 66 -65 62 -65L42 -66C36 -68 33 -72 34 -77Z'); O(g, K, 41, -87, 3.6); O(g, K, 52, -85, 3.6, 2.6); O(g, K, 65, -83, 1.5); for (let i = 0; i < 8; i++) { P(g, '#fff9ea', `M${45 + i * 3.4} -76.5h3l-1.5 5.4z`); P(g, '#fff9ea', `M${45 + i * 2.8} -70h2.4l-1.2 -4z`); } }] },
    ankh: { w: 24, h: 38, d: [(g) => { g.strokeStyle = c_(AU); g.lineWidth = 5; g.beginPath(); g.ellipse(0, -28, 6, 8, 0, 0, TAU); g.stroke(); R(g, AU, -2.8, -21, 5.6, 21, 1); R(g, AU, -11, -20, 22, 5.4, 1); R(g, '#ffe08a', -1.6, -20, 1.6, 19); O(g, BL, 0, -17.4, 2); }] },
    scarab: { w: 34, h: 30, d: [(g) => { S(g, AD, 2, 'M-9 -18L-15 -23M-10 -11H-16M-8 -5L-14 0M9 -18L15 -23M10 -11H16M8 -5L14 0'); O(g, BL, 0, -11, 10.4, 11); P(g, TU, 'M0 -20V0C-7 -1 -10 -7 -9 -14Z'); S(g, AU, 1.6, 'M0 -20V0M-9 -16Q0 -20 9 -16'); O(g, AU, 0, -23, 5, 3.6); O(g, '#e4572e', 0, -29, 3); }] },
    papyrus: { w: 46, h: 40, flat: true, d: [(g) => { R(g, '#dcbf83', -21, -17, 21, 34); for (let i = 0; i < 5; i++) S(g, '#8c6a3a', 1.2, `M-17 ${-12 + i * 6}h13`); R(g, '#a87e44', -23, -19, 4, 38, 2); O(g, '#c0503a', -14, -6, 2.4); }, (g) => { R(g, '#e4ca93', 0, -17, 21, 34); O(g, BL, 9, -8, 4, 2.6); O(g, K, 9, -8, 1.5); P(g, '#c0503a', 'M5 12L10 1L15 12Z'); R(g, '#a87e44', 19, -19, 4, 38, 2); }] },
    canopic: { w: 26, h: 44, d: [(g) => { P(g, '#e8d9b8', 'M-9 0C-13 -10 -13 -22 -8 -27H8C13 -22 13 -10 9 0Z'); R(g, BL, -5, -21, 10, 15, 1); S(g, AU, 1.1, 'M-3 -17H3M-3 -13H3M-3 -9H3'); }, (g) => { P(g, '#caa56a', 'M-8 -27C-10 -36 -6 -41 0 -41C6 -41 10 -36 8 -27Z'); P(g, BL, 'M-8 -27L-9 -36L-4 -40L-5 -27ZM8 -27L9 -36L4 -40L5 -27Z'); O(g, K, -2.4, -35, 1); O(g, K, 2.4, -35, 1); P(g, K, 'M-1.4 -32H1.4L0 -30Z'); }] },
    cat: { w: 32, h: 52, d: [(g) => { P(g, '#2e3b46', 'M-11 0C-13 -14 -9 -26 -4 -31H5C9 -24 10 -10 9 0Z'); S(g, '#2e3b46', 3.4, 'M8 -2C17 -2 15 -11 13 -15'); S(g, '#4d6070', 1.4, 'M4 -18V-2M-1 -14V-2'); }, (g) => { O(g, '#2e3b46', 0, -38, 8, 7); P(g, '#2e3b46', 'M-8 -39L-7 -52L-1 -44ZM8 -39L7 -52L1 -44Z'); O(g, AU, -3, -39, 1.7, 1.2); O(g, AU, 3, -39, 1.7, 1.2); }, (g) => { P(g, AU, 'M-6 -31H7L9 -24Q1 -19 -7 -24Z'); S(g, BL, 1.6, 'M-6 -28Q1 -24 8 -28'); O(g, '#e4572e', 1, -23, 2); g.strokeStyle = c_(AU); g.lineWidth = 1.2; g.beginPath(); g.arc(8.6, -45, 2, 0, TAU); g.stroke(); }] },
    mask: { w: 58, h: 66, d: [
      (g) => { P(g, AU, 'M-10 -64C-24 -58 -26 -34 -29 -8H-12L-10 -40Z'); for (let i = 0; i < 6; i++) S(g, BL, 2.4, `M${-19 - i * 1.4} ${-54 + i * 8}L-11 ${-52 + i * 8}`); },
      (g) => { P(g, AU, 'M10 -64C24 -58 26 -34 29 -8H12L10 -40Z'); for (let i = 0; i < 6; i++) S(g, BL, 2.4, `M${19 + i * 1.4} ${-54 + i * 8}L11 ${-52 + i * 8}`); },
      (g) => { P(g, '#ffd05c', 'M-13 -54C-8 -61 8 -61 13 -54C15 -40 10 -24 0 -20C-10 -24 -15 -40 -13 -54Z'); for (const q of [-1, 1]) { O(g, '#fffbe8', q * 5.6, -42, 3.8, 2.2); O(g, K, q * 5.6, -42, 1.7); S(g, BL, 1.8, `M${q * 10} -46Q${q * 5} -50 ${q * 2} -46M${q * 9} -41L${q * 13} -39`); } S(g, AD, 1.6, 'M0 -42V-34M-3 -28Q0 -26 3 -28'); },
      (g) => { P(g, AU, 'M-12 -64C-6 -68 6 -68 12 -64L13 -54C6 -59 -6 -59 -13 -54Z'); S(g, '#e4572e', 2.4, 'M0 -56C-3 -62 3 -64 0 -68'); P(g, BL, 'M-2.6 -20H2.6L3.6 -4H-3.6Z'); S(g, AU, 1, 'M-3 -15H3M-3 -10H3'); P(g, TU, 'M-28 -7H28V0H-28Z'); for (let i = 0; i < 9; i++) O(g, i % 2 ? '#e4572e' : AU, -24 + i * 6, -3.5, 1.8); }] },
    sarcophagus: { w: 118, h: 56, d: [
      (g) => { P(g, '#8a5a2c', 'M-58 -20H58L52 0H-52Z'); R(g, AU, -58, -22, 116, 5, 1); for (let i = 0; i < 9; i++) R(g, i % 2 ? BL : TU, -48 + i * 11, -14, 7, 10, 1); },
      (g) => { P(g, AU, 'M-12 -22C-10 -40 20 -44 56 -34V-22Z'); for (let i = 0; i < 6; i++) S(g, BL, 2.6, `M${2 + i * 9} ${-35 - (i < 3 ? 1 : 0)}L${4 + i * 9} -23`); },
      (g) => { P(g, BL, 'M-56 -22C-56 -46 -40 -52 -26 -46C-18 -42 -14 -34 -12 -22Z'); for (let i = 0; i < 4; i++) S(g, AU, 2, `M${-52 + i * 9} -24Q${-52 + i * 9} -40 ${-42 + i * 6} -46`); },
      (g) => { P(g, '#ffd05c', 'M-46 -38C-46 -52 -30 -56 -24 -46L-22 -36C-26 -32 -42 -32 -46 -38Z'); O(g, K, -37, -44, 1.8); O(g, K, -30, -45, 1.8); S(g, AD, 1.4, 'M-37 -37Q-33 -35 -29 -38'); },
      (g) => { S(g, '#ffd05c', 5, 'M-8 -30Q4 -46 18 -36'); S(g, AD, 2.6, 'M12 -32V-54Q12 -58 17 -56'); S(g, '#e4572e', 2.6, 'M4 -34L-6 -54'); O(g, '#e4572e', 40, -35, 3.4); O(g, TU, 28, -38, 3); }] },
  };
  const GHOST = 'rgba(70,48,44,.2)';
  // n parts of the find are here; the rest shows as a shadow. pop: the part that has just arrived, 0…1.
  function exhibit(g, id, n) { g.lineCap = 'round'; g.lineJoin = 'round'; ART[id].d.forEach((f, i) => { ghost = i < n ? null : GHOST; f(g); }); ghost = null; }
  function part(g, id, i) { g.lineCap = 'round'; g.lineJoin = 'round'; ghost = null; ART[id].d[i](g); }
  // The find in a box w × h, centred.
  function fit(g, id, w, h, draw) {
    const a = ART[id], k = Math.min(w / a.w, h / a.h); g.save(); g.translate(w / 2, h / 2); g.scale(k, k); g.translate(0, a.flat ? 0 : a.hang ? -a.h / 2 : a.h / 2); draw(g); g.restore();
  }

  const COATS = ['#e4572e', '#2f6fa8', '#38a59b', '#f0b93a', '#8a5bb0', '#d96a94', '#5b8a3c', '#c7743a'], HAIR = ['#3c2b28', '#7a4a2a', '#d9a441', '#b0b4b8', '#a03e2c'], SKIN = ['#f2c7a2', '#d99f74', '#a86f4c', '#7a4c34'];
  function guest(g, i, t, walk, kid) {
    const k = kid ? 0.72 : 1, st = walk ? Math.sin(t * 9 + i) * 4 : 0; g.save(); g.scale(k, k); g.lineCap = 'round';
    S(g, '#3d4456', 4, `M-2 -14L${-2 - st} -1M2 -14L${2 + st} -1`); R(g, COATS[i % 8], -6.5, -31, 13, 20, 5.5); O(g, SKIN[(i * 7) % 4], 0, -37, 5.8); P(g, HAIR[(i * 3) % 5], 'M-6 -37C-7 -46 7 -46 6 -37C3 -41 -3 -41 -6 -37Z');
    if (i % 3 === 0) { R(g, '#fff', 3, -25, 6, 5, 1); O(g, '#333', 6, -22.5, 1.6); } if (i % 5 === 1) O(g, COATS[(i + 3) % 8], 0, -43, 6, 2.4); g.restore();
  }
  function digger(g, t) {
    const a = Math.sin(t * 5), up = a > 0 ? a : a * 0.4; g.lineCap = 'round'; S(g, '#6b5138', 4.4, 'M-3 -14L-6 -1M3 -14L6 -1'); R(g, '#d8b06a', -7.5, -33, 15, 21, 6); O(g, SKIN[1], 0, -39, 6.2); P(g, '#a8763c', 'M-11 -41H11L6 -44C5 -50 -5 -50 -6 -44Z');
    g.save(); g.translate(5, -26); g.rotate(-up * 1.1 + 0.5); S(g, SKIN[1], 4, 'M0 0L10 -3'); S(g, '#8a5a34', 3, 'M8 5L14 -20'); S(g, '#aab4bc', 4, 'M5 -21Q15 -25 23 -16'); g.restore(); return a < -0.92;
  }
  function keeper(g, t) {
    g.lineCap = 'round'; S(g, '#3d4456', 4.4, 'M-3 -14V-1M3 -14V-1'); R(g, '#eef3f2', -7.5, -33, 15, 24, 6); O(g, SKIN[0], 0, -39, 6.2); P(g, '#b0b4b8', 'M-6.4 -39C-8 -48 8 -48 6.4 -39C3 -43 -3 -43 -6.4 -39Z');
    g.strokeStyle = '#5b4038'; g.lineWidth = 1; for (const x of [2, 6]) { g.beginPath(); g.arc(x, -39, 1.9, 0, TAU); g.stroke(); } const y = Math.sin(t * 7) * 2; S(g, '#eef3f2', 4, `M4 -27L14 ${-24 + y}`); S(g, '#c0503a', 2, `M14 ${-24 + y}L20 ${-20 + y}`);
  }
  function crate(g, s, shine) {
    R(g, '#8a5a30', -s / 2, -s * 0.82, s, s * 0.82, 2); R(g, '#b98045', -s / 2 + 1.5, -s * 0.82 + 1.5, s - 3, s * 0.82 - 3, 1.5); S(g, '#8a5a30', s * 0.07, `M${-s * 0.4} ${-s * 0.1}L${s * 0.4} ${-s * 0.72}M${-s / 2} ${-s * 0.41}H${s / 2}`);
    if (shine) { O(g, '#f0b93a', 0, -s * 0.41, s * 0.17); g.fillStyle = '#5b3a1c'; g.font = `700 ${s * 0.27}px system-ui`; g.textAlign = 'center'; g.fillText('?', 0, -s * 0.31); }
  }
  root.MuseumArt = { ART, P, S, O, R, exhibit, part, fit, guest, digger, keeper, crate };
})(self);
