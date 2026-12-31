'use strict';
// Draws the sheets that «The Healer» still lacked, in the manner of the approved ones: shapes with soft volume, and
// parts of the approved sprites where they exist (the infirmary, the garden boxes, the head of the cat).
//   node tools/healer/draw.cjs [10 11 12 13 14 15 23 24 25 28 29]     writes art/healer/drawn/*.png; 15 stands for the six textures 15-20, 25 for 25-27
// Needs Playwright with Chromium. Names and cells follow docs/concepts/healer-design-prompt-2.md, so a sheet made by
// hand or by another tool can take the place of any of these.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..', '..', 'art', 'healer'), OUT = path.join(ROOT, 'drawn');
const sprite = (n) => 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'processed', 'sprites', n + '.png')).toString('base64');
const size = (n) => { const b = fs.readFileSync(path.join(ROOT, 'processed', 'sprites', n + '.png')); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const image = (n, x, y, w, extra = '') => { const [a, b] = size(n); return `<image href="${sprite(n)}" x="${x}" y="${y}" width="${w}" height="${w * b / a}" ${extra}/>`; };

// Light from the upper left, a darker lower right, a little paper grain. k: how deep the volume is, in pixels.
const vol = (id, k, dark = 0.42, light = 0.3) => `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
<feOffset in="SourceAlpha" dx="${-k}" dy="${-k * 1.2}"/><feGaussianBlur stdDeviation="${k * 0.9}" result="a"/><feComposite in="SourceAlpha" in2="a" operator="out" result="b"/><feFlood flood-color="#2a1026" flood-opacity="${dark}"/><feComposite in2="b" operator="in" result="d"/>
<feOffset in="SourceAlpha" dx="${k * 0.6}" dy="${k * 0.7}"/><feGaussianBlur stdDeviation="${k * 0.45}" result="e"/><feComposite in="SourceAlpha" in2="e" operator="out" result="f"/><feFlood flood-color="#fff0cf" flood-opacity="${light}"/><feComposite in2="f" operator="in" result="l"/>
<feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .1  0 0 0 0 .1  0 0 0 .22 -.06"/><feComposite in2="SourceAlpha" operator="in" result="n"/>
<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="d"/><feMergeNode in="l"/><feMergeNode in="n"/></feMerge></filter>`;
const DEFS = `<defs>${vol('v', 9)}${vol('m', 5)}${vol('s', 2.6)}</defs>`;
const p = (c, d, f = 'm', x = '') => `<path fill="${c}" d="${d}" filter="url(#${f})" ${x}/>`;
const l = (c, w, d, f = '', x = '') => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}" ${f && `filter="url(#${f})"`} ${x}/>`;
const e = (c, x, y, rx, ry = rx, f = 's', q = '') => `<ellipse fill="${c}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${f && `filter="url(#${f})"`} ${q}/>`;
const r = (c, x, y, w, h, q = 6, f = 'm') => `<rect fill="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" filter="url(#${f})"/>`;
const g = (t, s) => `<g transform="${t}">${s}</g>`;

function lostThings() {
  const knife = g('rotate(-38 160 160)', p('#cfd6dd', 'M150 132C196 120 246 122 292 156C262 176 206 182 150 176Z', 'm') + l('#f4f7f9', 4, 'M166 140C206 132 242 136 272 152') + r('#c9993f', 136, 128, 22, 52, 6, 's')
    + p('#8a5230', 'M20 142C40 124 90 130 140 132V178C96 184 44 188 20 172C10 164 10 152 20 142Z', 'm') + e('#e3b552', 54, 156, 7) + e('#e3b552', 104, 156, 7) + l('#6a3a20', 3, 'M34 146Q70 138 88 146M40 170Q78 172 90 166'));
  const star = 'M160 150l8 17 19 2-14 13 4 19-17-10-17 10 4-19-14-13 19-2Z';
  const box = p('#c8698c', 'M52 124L74 54Q160 38 246 54L268 124Z', 'm') + p('#7c3350', 'M70 118L88 68Q160 56 232 68L250 118Z', 's') + p('#e08fac', 'M44 124H276L268 260Q160 274 52 260Z', 'v') + p('#5c2440', 'M62 130H258L254 152H66Z', 's') + p('#f2c04c', star, 's', 'transform="translate(0 -46)"')
    + r('#d8a63e', 44, 174, 232, 12, 5, 's') + e('#f2c04c', 160, 214, 22, 22, 's') + e('#a86a22', 160, 210, 5, 5, '') + r('#a86a22', 157, 210, 6, 14, 2, 's') + l('#d8a63e', 9, 'M272 200H302V168', 's') + e('#e9e0cc', 302, 160, 11, 11);
  const book = g('rotate(-7 160 160)', p('#4a2418', 'M48 74Q50 54 72 54H262Q276 56 276 72V246Q276 264 260 264H70Q48 264 48 244Z', 'v') + p('#f0e2bd', 'M66 236H270V252Q170 256 72 252Q60 246 66 236Z', 's') + l('#c9b588', 2, 'M76 242H266M78 248H266') + p('#8a4a2c', 'M52 70Q54 48 76 48H258Q272 50 272 66V238H74Q54 238 52 250Z', 'v')
    + l('#5f2f1c', 4, 'M84 50V236') + r('#c99a45', 110, 78, 136, 126, 10, 's') + r('#7a3f26', 117, 85, 122, 112, 8, 's') + p('#7fae58', 'M178 178C146 160 150 120 178 102C206 120 210 160 178 178Z', 's') + l('#4f7a38', 4, 'M178 112V190')
    + r('#5b2d1b', 52, 214, 224, 18, 4, 's') + r('#e3b552', 230, 208, 26, 30, 5, 's') + p('#b23a48', 'M118 246H142V296L130 284L118 296Z', 's'));
  const key = (a, c, k) => g(`rotate(${a} 160 96) translate(160 96) scale(${k})`, e(c, 0, 62, 27, 27, 's') + e('#5f4a4f', 0, 60, 13, 13, '') + r(c, -8, 84, 16, 92, 5, 's') + r(c, 4, 134, 28, 13, 3, 's') + r(c, 4, 156, 22, 13, 3, 's'));
  const keys = key(34, '#c98f34', 0.92) + key(-30, '#d9a441', 0.98) + key(2, '#efc256', 1.12) + `<circle cx="160" cy="92" r="48" fill="none" stroke="#6b6472" stroke-width="15" filter="url(#s)"/>`;
  const flute = g('rotate(-34 160 160)', p('#b9783e', 'M16 142H292Q306 160 292 180H16Q6 160 16 142Z', 'm') + l('#dfa566', 5, 'M30 148H280') + [118, 152, 186, 220, 254].map((x) => e('#3d2013', x, 158, 8, 7, '')).join('') + p('#3d2013', 'M46 150H70L64 164H50Z', 's') + r('#8a5230', 84, 138, 12, 46, 4, 's') + l('#c23b3f', 8, 'M270 140V182M280 140V182', 's') + l('#c23b3f', 5, 'M276 182C262 206 286 216 270 244M280 182C300 204 284 222 298 238', 's'));
  return { file: '10_lost_things', w: 1600, h: 320, svg: [knife, box, book, keys, flute].map((q, i) => g(`translate(${i * 320} 0)`, g('translate(16 16) scale(.9)', q))).join('') };
}

function infirmary() {
  const leaf = (c, v) => p(c, 'M-4 15C-23 8 -23 -12 -8 -22C5 -12 8 5 -4 15Z', 's') + l(v, 2, 'M-7 -14L-4 19');
  const [w, h] = size('infirmary_cross'), [w2, h2] = size('infirmary_cross_ruin');
  const whole = image('infirmary_cross', 0, 0, w) + g('translate(193.5 85.5)', e('#f7ecd4', 0, 0, 28, 28.5, 's') + leaf('#6da544', '#3f7030') + image('potion_01', 1, -11, 22));
  // The old sign hangs over the painted cross: weathered, cracked, a piece gone.
  const ruin = image('infirmary_cross_ruin', 0, 0, w2) + g('translate(57.5 77)', p('#6d5f63', 'M-22 0A22 23 0 1 1 9 21L3 11L-5 22A22 23 0 0 1 -22 0Z', 's') + p('#b9a893', 'M-18.5 0A18.5 19.5 0 1 1 7 18L2 8L-5 18.7A18.5 19.5 0 0 1 -18.5 0Z', 's') + g('scale(.62) translate(3 1)', leaf('#6f8a55', '#4b5f3e')) + l('#5a4b4e', 1.6, 'M2 8L-2 1L4 -6L0 -18M-2 1L-12 4'));
  return { file: '12_infirmary', w: 640, h: 270, svg: g(`translate(20 ${250 - h})`, whole) + g(`translate(360 ${250 - h2})`, ruin) };
}

function cat(head) {
  const C1 = '#2f2735', C2 = '#3a3142';
  const rim = (d) => l('#e0a184', 3, d, '', 'opacity=".75"');
  const at = (x, y, k, a = 0, over = '') => g(`translate(${x} ${y}) rotate(${a}) scale(${k})`, `<image href="${head}" x="-210" y="-300" width="421" height="421"/>` + over);
  const walk = (a, b) => l(C1, 26, 'M92 214C44 206 34 150 58 112C66 98 84 104 78 120', 'm') + rim('M48 178C40 146 46 122 60 104')
    + l('#241d2a', 30, `M124 236L${116 - b} 318M236 240L${236 + b} 318`, 'm') + p(C2, 'M84 222C76 170 130 160 176 168C214 160 262 168 266 214C268 262 226 270 178 268C126 272 90 262 84 222Z', 'v') + rim('M92 194C104 172 136 168 168 172')
    + l(C1, 32, `M138 240L${134 + a} 322M224 244L${222 - a * 0.6} 322`, 'm') + e(C2, 140 + a, 330, 22, 13) + e(C2, 228 - a * 0.6, 330, 22, 13) + at(282, 236, 0.6);
  const sit = l(C1, 28, 'M150 322C70 340 60 286 92 262', 'm') + p(C2, 'M140 336C108 300 128 214 184 196H232C268 220 272 300 256 336Z', 'v') + rim('M140 296C140 250 158 218 182 206') + l(C1, 30, 'M196 262V324M238 262V324', 'm') + e(C2, 200, 332, 21, 12) + e(C2, 243, 332, 21, 12) + l(C2, 27, 'M108 318C140 344 190 346 226 342', 'm') + at(216, 232, 0.6);
  const nap = p(C2, 'M60 280C56 210 132 178 206 184C290 190 340 236 332 288C326 336 262 344 196 342C122 342 64 332 60 280Z', 'v') + rim('M72 250C92 210 140 192 190 192') + at(262, 316, 0.56, 14, e('#2c222f', 11, -121, 39, 36, '') + e('#2c222f', 99, -148, 26, 31, '') + l('#f0c9a0', 6, 'M-18 -118Q8 -98 38 -118M82 -144Q99 -128 116 -146')) + l(C1, 34, 'M78 296C96 336 190 350 292 338', 'm') + rim('M92 318C130 338 190 342 230 340');
  return { file: '13_cat', w: 1600, h: 400, svg: [walk(26, 22), walk(-20, -24), sit, nap].map((q, i) => g(`translate(${i * 400} 0)`, q)).join('') };
}

function supper() {
  const chair = (x, y, c, d) => r(d, x - 38, y - 6, 12, 74, 4, 's') + r(d, x + 26, y - 6, 12, 74, 4, 's') + r(c, x - 42, y - 96, 13, 104, 5, 's') + r(c, x + 29, y - 96, 13, 104, 5, 's') + r(c, x - 40, y - 92, 80, 22, 8, 's') + r(c, x - 34, y - 58, 68, 14, 5, 's') + r(c, x - 34, y - 32, 68, 14, 5, 's');
  const front = (x, y) => chair(x, y + 26, '#8f5a34', '#5f3820') + p('#a56c40', `M${x - 46} ${y - 4}H${x + 46}L${x + 40} ${y + 20}H${x - 40}Z`, 's');
  const cup = (x, y) => e('#8b4a30', x, y + 10, 11, 5, 's') + p('#c0714a', `M${x - 11} ${y - 8}H${x + 11}L${x + 9} ${y + 11}Q${x} ${y + 16} ${x - 9} ${y + 11}Z`, 's') + e('#5a2a20', x, y - 8, 9, 3.4, '');
  const plate = (x, y) => e('#e9dcc2', x, y, 27, 11, 's') + e('#f8f0dc', x, y - 1, 18, 6.5, '');
  const pear = (x, y, c) => p(c, `M${x} ${y - 24}C${x + 9} ${y - 24} ${x + 7} ${y - 10} ${x + 13} ${y - 2}C${x + 17} ${y + 12} ${x - 17} ${y + 12} ${x - 13} ${y - 2}C${x - 7} ${y - 10} ${x - 9} ${y - 24} ${x} ${y - 24}Z`, 's') + l('#6a4326', 3, `M${x} ${y - 24}l3 -9`);
  const candle = (x, y) => e('#b98a3c', x, y + 2, 18, 7, 's') + r('#fff3d6', x - 7, y - 46, 14, 48, 4, 's') + p('#ffb23e', `M${x} ${y - 76}C${x + 13} ${y - 58} ${x + 8} ${y - 48} ${x} ${y - 48}C${x - 8} ${y - 48} ${x - 13} ${y - 58} ${x} ${y - 76}Z`, 's') + e('#fff2b0', x, y - 55, 3.6, 6, '');
  const table = r('#5f3820', 116, 330, 22, 92, 5) + r('#5f3820', 822, 330, 22, 92, 5) + p('#f4e8cf', 'M130 190H830L874 300H86Z', 'm') + p('#e4d3b2', 'M86 298H874L866 366Q838 384 812 368Q784 386 756 368Q728 386 700 368Q672 386 644 368Q616 386 588 368Q560 386 532 368Q504 386 476 368Q448 386 420 368Q392 386 364 368Q336 386 308 368Q280 386 252 368Q224 386 196 368Q168 386 140 368Q116 384 94 366Z', 'm') + l('#c25a6a', 4, 'M92 312H868', '', 'opacity=".75"');
  const bread = p('#c98442', 'M250 250C240 216 280 200 318 206C358 204 380 226 368 250Q310 264 250 250Z', 'm') + l('#f0c68a', 6, 'M282 216L272 236M308 212L300 236M336 214L330 238');
  const soup = l('#4b4654', 9, 'M430 214C408 206 410 238 434 238M546 214C568 206 566 238 542 238', 's') + p('#5f5969', 'M430 204H546L536 256Q488 274 440 256Z', 'm') + e('#746d80', 488, 204, 60, 18, 's') + e('#d98a3a', 488, 204, 49, 12.5, '') + e('#f0b35c', 474, 202, 10, 4, '') + e('#7fae58', 504, 206, 7, 3, '') + e('#e9dcb0', 492, 198, 6, 2.6, '');
  const vase = image('herb_03', 710, 128, 84) + p('#5d86b0', 'M714 196C704 216 708 240 722 246H744C758 240 762 216 752 196Z', 's');
  const food = [[190, 224], [330, 282], [600, 284], [420, 286], [780, 280]].map((q) => plate(...q)).join('') + bread + soup + vase + candle(404, 238) + candle(590, 240) + pear(640, 252, '#b8bf4c') + pear(664, 262, '#d9b34a') + pear(622, 268, '#a9b545') + [[164, 262], [250, 284], [520, 282], [700, 280]].map((q) => cup(...q)).join('');
  const crimson = g('translate(912 300)', r('#7c2238', 26, 16, 12, 92, 4, 's') + r('#7c2238', -34, 24, 12, 92, 4, 's') + p('#cf4a63', 'M-44 4H34L44 32H-34Z', 's') + r('#b8354f', 26, -100, 14, 124, 5, 's') + r('#b8354f', -2, -112, 13, 116, 5, 's') + p('#cf4a63', 'M0 -110L38 -98V-72L0 -84Z', 's') + p('#cf4a63', 'M2 -70L36 -58V-40L2 -52Z', 's') + p('#f2c04c', 'M19 -99l3 7 7 1-5 5 1 7-6-4-6 3 1-7-5-5 7-1Z', 's'));
  return { file: '14_supper', w: 1000, h: 500, svg: [232, 398, 562, 728].map((x) => chair(x, 196, '#8f5a34', '#5f3820')).join('') + table + food + crimson + [270, 480, 690].map((x) => front(x, 404)).join('') };
}

// What the crafts quarter grows, grinds and bakes.
function goods() {
  const ear = (x, y, a, k = 1) => g(`translate(${x} ${y}) rotate(${a}) scale(${k})`, l('#c99a3a', 5, 'M0 0V130') + [0, 1, 2, 3].map((i) => e('#efbf4e', -9, 8 + i * 17, 9, 13, '', `transform="rotate(-24 -9 ${8 + i * 17})"`) + e('#dda53a', 9, 8 + i * 17, 9, 13, '', `transform="rotate(24 9 ${8 + i * 17})"`)).join('') + e('#f7d06a', 0, -8, 8, 14, ''));
  const wheat = `<g filter="url(#s)">${[[84, 74, -26], [122, 50, -13], [160, 40, 0], [198, 50, 13], [236, 74, 26]].map(([x, y, a]) => ear(x, y, a, 1.12)).join('')}<path d="M112 296L146 196H174L208 296Q160 312 112 296Z" fill="#cf9f3c"/></g>` + l('#e6bf62', 4, 'M134 286L152 210M160 292V210M186 286L168 210') + r('#b23a48', 128, 190, 64, 22, 9, 's');
  const flour = p('#e9dcc0', 'M82 128C50 190 52 280 92 294H228C268 280 270 190 238 128Q160 104 82 128Z', 'v') + p('#f4ead2', 'M92 118C70 70 104 58 126 76C140 50 180 50 194 76C216 58 250 70 228 118Q160 98 92 118Z', 'm') + l('#a8743c', 11, 'M90 124Q160 104 230 124', 's') + `<g transform="translate(160 172) scale(.62)" filter="url(#s)">${[-20, 0, 20].map((a) => g(`rotate(${a} 0 130)`, ear(0, 0, 0))).join('')}</g>`;
  const bread = p('#b9702f', 'M34 214C24 132 100 92 164 92C234 92 300 136 286 214C278 250 44 252 34 214Z', 'v') + p('#dd9c50', 'M50 196C48 136 108 106 164 106C224 106 276 142 270 196C230 214 92 216 50 196Z', 'm') + l('#f8dfae', 13, 'M106 134L88 186M160 122L150 188M216 134L212 186', 's') + l('#f8dfae', 3, 'M66 228Q160 244 256 228', '', 'opacity=".5"');
  const leaf = (x, y, a, k = 1) => g(`translate(${x} ${y}) rotate(${a}) scale(${k})`, p('#6da544', 'M0 0C-26 -30 -20 -74 0 -92C20 -74 26 -30 0 0Z', 's') + l('#43742f', 3, 'M0 -6V-76'));
  const carrot = (x, y, a, c) => g(`translate(${x} ${y}) rotate(${a})`, leaf(-8, 6, -24, 0.8) + leaf(8, 6, 24, 0.8) + leaf(0, 6, 0, 0.95) + p(c, 'M-26 4C-24 -12 24 -12 26 4C26 50 8 112 0 128C-8 112 -26 50 -26 4Z', 'm') + l('#c25e1c', 3, 'M-20 26H-4M4 48H16M-12 70H0'));
  const veg = carrot(96, 142, 24, '#ee8a35') + carrot(228, 142, -24, '#e67c2a') + carrot(162, 130, 0, '#f59a45') + cabbage(110, 244, 0.66) + cabbage(212, 246, 0.6);
  const soup = l('#ffffff', 9, 'M124 96C108 72 140 60 126 34M168 90C152 66 184 54 170 28M212 96C196 72 228 60 214 34', '', 'opacity=".55"') + p('#9c5230', 'M36 158H284C284 226 240 270 208 278H112C80 270 36 226 36 158Z', 'v') + e('#bd6a40', 160, 158, 124, 36, 's') + e('#dd8c36', 160, 160, 106, 27, '') + e('#f0b35c', 124, 154, 20, 8, '') + e('#ee8a35', 176, 150, 13, 8, 's') + e('#ee8a35', 206, 166, 13, 8, 's') + e('#7fae58', 148, 170, 13, 6, 's') + e('#7fae58', 98, 166, 10, 5, 's') + e('#f6ecc8', 226, 152, 12, 6, 's') + r('#7c3d22', 116, 270, 88, 18, 7, 's');
  return { file: '23_goods', w: 1600, h: 320, svg: [wheat, flour, bread, veg, soup].map((q, i) => g(`translate(${i * 320} 0)`, g('translate(16 10) scale(.9)', q))).join('') };
}
const cabbage = (x, y, k) => g(`translate(${x} ${y}) scale(${k})`, p('#5c9440', 'M-62 14C-78 -26 -40 -58 -20 -44C-8 -66 34 -62 38 -40C70 -44 78 0 58 20C48 46 -44 48 -62 14Z', 's') + p('#8fc062', 'M-40 14C-48 -20 -20 -44 2 -40C30 -42 48 -14 38 12C26 36 -28 36 -40 14Z', 's') + p('#b5d987', 'M-18 10C-24 -12 -6 -28 8 -24C26 -20 26 4 16 14C6 24 -12 22 -18 10Z', 's') + l('#dcefb8', 3, 'M-46 18Q-34 -10 -26 -22M44 16Q42 -8 32 -22'));

// A strip of wheat and a box of vegetables: full, half taken, empty.
function fields() {
  const soil = p('#4a2c1a', 'M22 210Q14 192 40 184H300Q326 192 318 210L328 290Q326 308 300 308H40Q14 308 12 290Z', 'm') + [208, 238, 268, 296].map((y) => l('#6b4328', 9, `M34 ${y}Q170 ${y - 5} 306 ${y}`, 's')).join('');
  const ear = (x, y, h, a) => g(`translate(${x} ${y}) rotate(${a})`, l('#a98a34', 3.4, `M0 0V${-h}`) + l('#8f9a3c', 3, `M0 ${-h * 0.35}q-9 -8 -11 -20`) + [0, 1, 2, 3].map((i) => e('#e9b844', -4.2, -h + i * 10, 4.8, 7, '', `transform="rotate(-24 -4.2 ${-h + i * 10})"`) + e('#d69c34', 4.2, -h + i * 10, 4.8, 7, '', `transform="rotate(24 4.2 ${-h + i * 10})"`)).join('') + e('#f8d673', 0, -h - 7, 4, 7, ''));
  const wheat = (part) => soil + [222, 250, 278, 304].map((y, j) => `<g filter="url(#s)">${Array.from({ length: 16 }, (_, i) => { const x = 38 + i * 17.6 + (j % 2) * 7, k = Math.sin(i * 7.3 + j * 3.1); return part === 2 || (part === 1 && i < 8) ? ear(x, y, 104 + k * 11, k * 5) : l('#c9a24a', 4, `M${x} ${y}v-13M${x + 6} ${y}v-9`); }).join('')}</g>`).join('');
  const [w] = size('garden_empty'), box = image('garden_empty', (340 - w) / 2, 330 - 24 - size('garden_empty')[1], w);
  const top = (x, y) => g(`translate(${x} ${y})`, l('#5f9a3c', 5, 'M0 0C-4 -22 -16 -30 -22 -40M0 0C0 -26 0 -34 0 -52M0 0C4 -22 16 -30 22 -40', 's') + e('#ee8a35', 0, 2, 11, 7, 's'));
  const all = [[96, 150, 0], [150, 146, 1], [204, 150, 0], [254, 148, 1], [78, 186, 1], [132, 190, 0], [190, 190, 1], [248, 190, 0]], veg = (n) => box + all.filter((q) => n === 2 || (n === 1 && q[0] < 170)).map(([x, y, c]) => (c ? top(x, y) : cabbage(x, y - 8, 0.44))).join('');
  return { file: '24_fields', w: 2040, h: 330, svg: [wheat(2), wheat(1), wheat(0), veg(2), veg(1), veg(0)].map((q, i) => g(`translate(${i * 340} 0)`, q)).join('') };
}

// Beyond the bridge: raspberries of the forest, water lilies of the bog, edelweiss of the mountains.
const berry = (x, y, k) => g(`translate(${x} ${y}) scale(${k})`, p('#c92f4f', 'M-15 -8C-16 -18 16 -18 15 -8C15 8 6 18 0 20C-6 18 -15 8 -15 -8Z', 's') + [[-8, -7], [0, -9], [8, -7], [-5, 1], [5, 1], [0, 9]].map(([a, b]) => e('#ee5f78', a, b, 3.6, 3.6, '')).join('') + p('#6da544', 'M0 -12L-12 -18L-4 -20L0 -27L4 -20L12 -18Z', 's'));
const sheetLeaf = (x, y, a, k, c = '#4f8f45') => g(`translate(${x} ${y}) rotate(${a}) scale(${k})`, p(c, 'M0 0C-24 -16 -26 -44 0 -70C26 -44 24 -16 0 0Z', 's') + l('#2f6335', 2.6, 'M0 -4V-58M0 -22L-11 -32M0 -22L11 -32M0 -38L-8 -46M0 -38L8 -46'));
const petals = (n, rx, ry, d, c, turn = 0) => Array.from({ length: n }, (_, i) => `<ellipse cx="0" cy="${-d}" rx="${rx}" ry="${ry}" fill="${c}" transform="rotate(${turn + i * 360 / n})"/>`).join('');
const lily = (x, y, k) => g(`translate(${x} ${y}) scale(${k} ${k * 0.78})`, `<g filter="url(#s)">${petals(9, 13, 30, 30, '#e79ab8')}</g><g filter="url(#s)">${petals(8, 11, 24, 21, '#f8c9d9', 20)}</g><g filter="url(#s)">${petals(6, 8, 15, 12, '#fff0f3', 10)}</g>` + e('#f2c04c', 0, 0, 9, 9));
const pad = (x, y, k, a = 0) => g(`translate(${x} ${y}) scale(${k} ${k * 0.55}) rotate(${a})`, p('#4b9a68', 'M0 0L46 -14A48 48 0 1 0 46 14Z', 's') + l('#8cc795', 3, 'M0 0L-40 0M0 0L-24 -30M0 0L-24 30M0 0L10 -40M0 0L10 40'));
const edel = (x, y, k) => g(`translate(${x} ${y}) scale(${k})`, `<g filter="url(#s)">${petals(8, 8, 25, 24, '#dfe6e4')}</g><g filter="url(#s)">${petals(7, 7, 19, 17, '#ffffff', 18)}</g>` + [[0, 0], [-7, -4], [7, -4], [-4, 6], [5, 6]].map(([a, b]) => e('#e8bf4a', a, b, 5, 5)).join(''));
const flame = (x, y, k) => g(`translate(${x} ${y}) scale(${k})`, p('#e8622c', 'M0 0C-52 -10 -46 -62 -22 -92C-22 -70 -10 -66 -6 -78C-2 -104 -12 -122 -2 -146C10 -116 44 -92 46 -48C46 -18 26 0 0 0Z', 'm') + p('#ffad3b', 'M0 -4C-32 -10 -30 -44 -12 -64C-10 -50 0 -52 2 -66C6 -84 4 -90 6 -100C18 -76 32 -58 30 -34C28 -14 16 -4 0 -4Z', 's') + p('#fff0ac', 'M0 -8C-14 -12 -14 -30 -2 -44C2 -34 14 -34 14 -22C14 -14 8 -8 0 -8Z', 's'));

function lands() {
  const rasp = sheetLeaf(108, 160, -52, 1.25) + sheetLeaf(212, 160, 52, 1.25) + sheetLeaf(160, 120, 0, 1.25) + l('#6a4a2c', 7, 'M160 290C164 230 158 180 160 110M160 190L112 206M160 180L210 204', 's') + berry(110, 222, 1.75) + berry(212, 222, 1.75) + berry(161, 176, 1.9);
  const water = pad(150, 224, 2.5, 16) + lily(164, 172, 1.75);
  const star = l('#7d9a72', 8, 'M160 170C156 220 160 260 158 300', 's') + sheetLeaf(154, 270, -62, 1, '#9db492') + sheetLeaf(162, 264, 60, 1, '#9db492') + edel(160, 128, 2.15);
  const horn = p('#d8b27a', 'M44 96C54 190 128 262 262 236C290 230 300 206 288 188C270 160 236 176 206 178C150 180 104 146 88 82C78 66 44 72 44 96Z', 'v') + e('#5a3622', 272, 211, 21, 28, 's', 'transform="rotate(-20 272 211)"') + l('#a8701a', 15, 'M92 164Q112 142 122 134M176 230Q176 200 172 176', 's') + e('#8a5230', 64, 82, 22, 12, 's') + l('#b23a48', 9, 'M104 158C150 70 230 90 214 178', 's');
  const stones = [[90, 268, 40, 26], [160, 276, 46, 28], [232, 268, 40, 26], [112, 232, 38, 25], [208, 232, 38, 25], [160, 236, 40, 26]].map(([x, y, a, b], i) => p(['#8d8796', '#7d778a', '#97909c'][i % 3], `M${x - a} ${y}C${x - a} ${y - b * 1.2} ${x + a} ${y - b * 1.2} ${x + a} ${y}C${x + a} ${y + b} ${x - a} ${y + b} ${x - a} ${y}Z`, 's')).join('');
  const logs = l('#6a4326', 17, 'M96 206L214 176M224 206L106 176M160 214V166', 's'), beacon = stones + logs, lit = stones + logs + flame(160, 206, 1.3);
  const pine = r('#6a4326', 146, 250, 28, 48, 6, 's') + [[258, 92], [204, 78], [150, 62], [98, 44]].map(([y, w], i) => p(['#29584a', '#306553', '#38735c', '#428266'][i], `M160 ${y - 86}C${160 + w * 0.4} ${y - 44} ${160 + w * 0.8} ${y - 14} ${160 + w} ${y}Q${160 + w * 0.7} ${y + 16} ${160 + w * 0.5} ${y + 5}Q${160 + w * 0.25} ${y + 20} 160 ${y + 7}Q${160 - w * 0.25} ${y + 20} ${160 - w * 0.5} ${y + 5}Q${160 - w * 0.7} ${y + 16} ${160 - w} ${y}C${160 - w * 0.8} ${y - 14} ${160 - w * 0.4} ${y - 44} 160 ${y - 86}Z`, 'm')).join('');
  const white = pine + [[258, 92], [204, 78], [150, 62], [98, 44]].map(([y, w]) => p('#eef4fb', `M160 ${y - 84}C${160 + w * 0.3} ${y - 48} ${160 + w * 0.6} ${y - 30} ${160 + w * 0.68} ${y - 20}Q${160 + w * 0.36} ${y - 30} ${160 + w * 0.2} ${y - 22}Q160 ${y - 36} ${160 - w * 0.24} ${y - 20}Q${160 - w * 0.4} ${y - 30} ${160 - w * 0.68} ${y - 20}C${160 - w * 0.6} ${y - 30} ${160 - w * 0.3} ${y - 48} 160 ${y - 84}Z`, 's')).join('');
  return { file: '29_lands', w: 2560, h: 320, svg: [rasp, water, star, horn, beacon, lit, pine, white].map((q, i) => g(`translate(${i * 320} 0)`, q)).join('') };
}
// Plants that grow by themselves: full, half picked, bare.
function wild() {
  const bush = (n) => p('#2f6335', 'M44 292C30 246 70 206 108 212C128 172 212 172 232 212C272 206 310 246 296 292C280 312 60 312 44 292Z', 'v') + [[70, 262, -46], [270, 262, 46], [104, 226, -24], [236, 226, 24], [170, 214, 0], [130, 280, -14], [210, 280, 14], [170, 286, 0], [60, 296, -66], [280, 296, 66]].map(([x, y, a], i) => sheetLeaf(x, y + 18, a, 1.25, ['#3f7d42', '#4f8f45', '#5b9c4c'][i % 3])).join('') + [[100, 220], [228, 214], [166, 190], [140, 254], [206, 260], [70, 264], [270, 260], [172, 292]].slice(0, n).map(([x, y]) => berry(x, y, 1.15)).join('');
  const pads = (n) => [[92, 226, 1.25, 20], [236, 218, 1.35, 160], [160, 268, 1.5, 60], [280, 280, 1, 200], [54, 286, 0.95, 300]].map((q) => pad(...q)).join('') + [[104, 208, 0.95], [236, 200, 1.05], [164, 250, 1.1], [286, 266, 0.75]].slice(0, n).map((q) => lily(...q)).join('');
  const rock = (n) => p('#8d8a9a', 'M26 296C14 252 54 218 92 226C112 188 186 184 208 218C256 200 322 244 316 296C300 314 44 314 26 296Z', 'v') + p('#a8a5b4', 'M58 262C66 240 92 232 108 238C126 208 176 206 192 230C176 244 120 252 58 262Z', 's') + p('#eef4fb', 'M60 254C70 232 92 230 106 234C126 202 180 202 196 224C176 232 158 226 140 238C112 236 92 250 60 254Z', 's') + [[84, 272], [150, 284], [224, 276], [278, 284], [184, 252]].map(([x, y]) => sheetLeaf(x, y + 14, -30, 0.55, '#9db492') + sheetLeaf(x, y + 14, 30, 0.55, '#9db492')).join('') + [[84, 250], [152, 262], [226, 250], [280, 266], [186, 222]].slice(0, n).map(([x, y]) => edel(x, y, 0.82)).join('');
  return { file: '28_wild', w: 3060, h: 330, svg: [...[8, 3, 0].map((n) => g('translate(26 46) scale(.85)', bush(n))), pads(4), pads(2), pads(0), rock(5), rock(2), rock(0)].map((q, i) => g(`translate(${i * 340} 0)`, q)).join('') };
}

// ---- in the page: things that need pixels ----
const PAGE = {
  // The head of the cat out of its portrait: the violet behind it goes, the collar and the bell stay.
  async head(src) {
    const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'), n = c.width = c.height = 421, x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, n, n), a = d.data, out = new Uint8Array(n * n), todo = [];
    const back = (i) => a[i * 4 + 3] < 250 || (a[i * 4 + 2] > 63 && a[i * 4 + 2] > a[i * 4] + 7 && a[i * 4] < 112 && a[i * 4 + 2] > a[i * 4 + 1] + 14);
    for (let i = 0; i < n; i++) todo.push(i, i * n, i * n + n - 1); while (todo.length) { const i = todo.pop(); if (i < 0 || i >= n * n || out[i] || !back(i)) continue; out[i] = 1; if (i % n) todo.push(i - 1); if (i % n < n - 1) todo.push(i + 1); todo.push(i - n, i + n); }
    for (let i = 0; i < n * n; i++) if (out[i]) a[i * 4 + 3] = 0; x.putImageData(d, 0, 0);
    const o = document.createElement('canvas'); o.width = o.height = n; const y = o.getContext('2d'); y.beginPath(); y.moveTo(60, 0); y.lineTo(421, 0); y.lineTo(421, 250); y.lineTo(330, 262); y.lineTo(306, 274); y.lineTo(304, 306); y.quadraticCurveTo(230, 330, 166, 312); y.lineTo(166, 276); y.lineTo(60, 250); y.closePath(); y.moveTo(303, 333); y.arc(277, 333, 26, 0, 7); y.clip('nonzero'); y.drawImage(c, 0, 0); return o.toDataURL();
  },
  // The garden: the front board is the approved one, the inside is painted anew, the plants that stay are the approved plants.
  async garden(srcs, svg) {
    const load = async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; }, W = 340, H = 330, c = document.createElement('canvas'); c.width = W * 3; c.height = H * 2; const x = c.getContext('2d'), im = await Promise.all(srcs.map(load)), back = await load(svg);
    const box = im[2], base = 24; // the box of the lavender for all: they differ by a pixel or two
    for (let k = 0; k < 6; k++) {
      const X = (k % 3) * W + Math.round((W - box.width) / 2), Y = Math.floor(k / 3) * H + H - base - box.height; x.drawImage(back, X, Y); x.drawImage(box, 0, 199, box.width, box.height - 199, X, Y + 199, box.width, box.height - 199);
      if (!k) continue; const q = im[k - 1], o = document.createElement('canvas'); o.width = q.width; o.height = q.height; const y = o.getContext('2d'); y.drawImage(q, 0, 0); const d = y.getImageData(0, 0, q.width, q.height), a = d.data, dy = box.height - q.height;
      for (let j = 0; j < q.height; j++) for (let i = 0; i < q.width; i++) {
        const n = (j * q.width + i) * 4, R = a[n], G = a[n + 1], B = a[n + 2], wood = R > G * 1.22 && G > B * 1.05 && R < 205 && !(B > 90 && R > 150);
        if (wood || j + dy > 200) a[n + 3] = 0;
      }
      y.putImageData(d, 0, 0); const z = 0.64; x.drawImage(o, 0, 0, q.width, 200 - dy, X + 22, Y + 196 - (200 - dy) * z, q.width * z, (200 - dy) * z); // the same plants, fewer of them: a smaller clump to one side
    }
    return c.toDataURL();
  },
  // Six textures that repeat without a seam: everything is drawn wrapped around the edges.
  texture(kind) {
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); let seed = 7 + kind.length * 31; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), css = (q, a = 1) => `rgba(${q.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join()},${a})`;
    const wrap = (X, Y, R, f) => { for (const i of [-N, 0, N]) for (const j of [-N, 0, N]) if (X + i > -R && X + i < N + R && Y + j > -R && Y + j < N + R) { x.save(); x.translate(X + i, Y + j); f(); x.restore(); } };
    const fill = (q) => { x.fillStyle = css(q); x.fillRect(0, 0, N, N); };
    const clouds = (n, R, dark, light, a) => { for (let i = 0; i < n; i++) { const q = rnd() < 0.5 ? dark : light, k = R * (0.6 + rnd()), sx = 1 + rnd(); wrap(rnd() * N, rnd() * N, k * 2, () => { x.scale(sx, 1); const m = x.createRadialGradient(0, 0, 0, 0, 0, k); m.addColorStop(0, css(q, a)); m.addColorStop(1, css(q, 0)); x.fillStyle = m; x.fillRect(-k, -k, k * 2, k * 2); }); } };
    // A stone: an uneven rounded shape, lit from the upper left. pts are kept so that every wrapped copy is the same.
    const stone = (X, Y, w, h, q, round, rough) => { const n = 16, pts = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, C = Math.cos(t), S = Math.sin(t), k = Math.pow(Math.pow(Math.abs(C), round) + Math.pow(Math.abs(S), round), -1 / round) * (1 - rnd() * rough); pts.push([C * k * w / 2, S * k * h / 2]); }
      const shape = () => { x.beginPath(); for (let i = 0; i <= n; i++) { const a = pts[i % n], b = pts[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (i) x.quadraticCurveTo(a[0], a[1], m[0], m[1]); else x.moveTo(m[0], m[1]); } x.closePath(); };
      wrap(X, Y, Math.max(w, h), () => { shape(); x.fillStyle = css(mix(q, [20, 16, 40], 0.22)); x.fill(); x.save(); x.translate(-w * 0.012 - 1, -h * 0.02 - 2); x.scale(0.965, 0.95); shape(); const m = x.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); m.addColorStop(0, css(mix(q, [255, 244, 220], 0.1))); m.addColorStop(0.5, css(q)); m.addColorStop(1, css(mix(q, [30, 20, 50], 0.08))); x.fillStyle = m; x.fill(); x.restore(); }); };
    const slabs = (base, gap, rows, cols, spread, other) => { fill(gap); for (let j = 0; j < rows; j++) { const h = N / rows; let at = (j % 2) * N / cols / 2; for (let i = 0; i < cols; i++) { const w = N / cols * (i % 2 === (j >> 1) % 2 ? 1.12 : 0.88); const q = mix(mix(base, other, rnd() * spread), rnd() < 0.5 ? [255, 250, 235] : [30, 24, 40], rnd() * 0.05); stone(at + w / 2, j * h + h / 2, w - 9, h - 9, q, 7, 0.035); at += w; } } };
    const grain = (n) => { const d = x.getImageData(0, 0, N, N), a = d.data; for (let i = 0; i < a.length; i += 4) { const k = (rnd() - 0.5) * n; a[i] += k; a[i + 1] += k; a[i + 2] += k; } x.putImageData(d, 0, 0); };
    if (kind === 'floor_warm') { slabs([170, 154, 138], [124, 110, 102], 8, 6, 0.6, [158, 138, 126]); clouds(90, 110, [120, 96, 84], [214, 196, 166], 0.07); }
    if (kind === 'floor_cold') { slabs([82, 80, 104], [56, 55, 76], 8, 6, 0.7, [72, 76, 98]); clouds(90, 110, [48, 48, 74], [112, 110, 136], 0.08); for (let i = 0; i < 7; i++) { const X = rnd() * N, Y = rnd() * N, q = []; let a = rnd() * 6; for (let j = 0; j < 4; j++) { a += (rnd() - 0.5) * 1.3; q.push([Math.cos(a) * 26, Math.sin(a) * 20]); } wrap(X, Y, 130, () => { x.beginPath(); x.moveTo(0, 0); let u = 0, v = 0; for (const [m, n] of q) x.lineTo(u += m, v += n); x.strokeStyle = 'rgba(38,36,56,.5)'; x.lineWidth = 2.4; x.lineJoin = 'round'; x.stroke(); }); } }
    if (kind === 'grass') { fill([57, 87, 77]); clouds(120, 130, [44, 72, 68], [74, 106, 84], 0.13); for (let i = 0; i < 1500; i++) { const X = rnd() * N, Y = rnd() * N, h = 9 + rnd() * 9, q = mix([50, 80, 70], [84, 118, 90], rnd()), t = rnd() * 4 - 2; wrap(X, Y, 30, () => { x.strokeStyle = css(q, 0.55); x.lineWidth = 3; x.lineCap = 'round'; for (const k of [-1, 0, 1]) { x.beginPath(); x.moveTo(k * 2, 0); x.quadraticCurveTo(k * 3, -h * 0.6, k * 6 + t, -h * (k ? 0.85 : 1.1)); x.stroke(); } }); } }
    if (kind === 'cobbles') { fill([52, 51, 66]); const R = 12, K = 9; for (let j = 0; j < R; j++) for (let i = 0; i < K; i++) { const w = N / K, h = N / R, q = mix(mix([73, 73, 92], [82, 77, 98], rnd()), [66, 74, 92], rnd() * 0.6); stone((i + 0.5 + (j % 2) * 0.5) * w + (rnd() - 0.5) * 7, (j + 0.5) * h + (rnd() - 0.5) * 6, w - 11 - rnd() * 7, h - 10 - rnd() * 6, q, 3.6, 0.07); } clouds(70, 120, [44, 42, 62], [98, 94, 122], 0.08); }
    if (kind === 'path') { fill([112, 105, 101]); clouds(170, 90, [92, 85, 84], [136, 126, 116], 0.14); for (let i = 0; i < 70; i++) { const w = 38 + rnd() * 46; stone(rnd() * N, rnd() * N, w, w * (0.55 + rnd() * 0.2), mix([122, 115, 112], [136, 128, 121], rnd()), 2.5, 0.08); } for (let i = 0; i < 500; i++) { const k = 2 + rnd() * 3, q = rnd() < 0.5 ? [90, 83, 82] : [146, 137, 128]; wrap(rnd() * N, rnd() * N, 9, () => { x.fillStyle = css(q, 0.55); x.beginPath(); x.ellipse(0, 0, k, k * 0.7, 0, 0, 7); x.fill(); }); } clouds(60, 120, [92, 85, 84], [140, 130, 118], 0.1); }
    if (kind === 'water') { fill([36, 86, 110]); clouds(110, 140, [26, 68, 94], [50, 108, 130], 0.16); for (let i = 0; i < 150; i++) { const w = 60 + rnd() * 120, h = 3 + rnd() * 4, q = rnd() < 0.55 ? [70, 132, 154] : [26, 66, 92]; wrap(rnd() * N, rnd() * N, 200, () => { x.fillStyle = css(q, 0.34); x.beginPath(); x.moveTo(-w / 2, 0); x.quadraticCurveTo(0, -h * 2.2, w / 2, 0); x.quadraticCurveTo(0, h * 0.4, -w / 2, 0); x.fill(); }); } }
    if (kind === 'forest') { fill([58, 82, 66]); clouds(130, 130, [46, 66, 58], [80, 102, 70], 0.15); for (let i = 0; i < 2600; i++) { const a = rnd() * 6.3, h = 7 + rnd() * 8, q = mix([92, 74, 50], [70, 100, 66], rnd()); wrap(rnd() * N, rnd() * N, 18, () => { x.strokeStyle = css(q, 0.5); x.lineWidth = 2.2; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * h, Math.sin(a) * h); x.stroke(); }); } }
    if (kind === 'bog') { fill([40, 72, 72]); clouds(120, 130, [30, 56, 62], [66, 98, 78], 0.17); for (let i = 0; i < 90; i++) { const w = 30 + rnd() * 60, q = rnd() < 0.5 ? [78, 112, 82] : [30, 58, 64]; wrap(rnd() * N, rnd() * N, 100, () => { x.fillStyle = css(q, 0.28); x.beginPath(); x.ellipse(0, 0, w, w * 0.34, 0, 0, 7); x.fill(); }); } for (let i = 0; i < 700; i++) { const k = 2 + rnd() * 3; wrap(rnd() * N, rnd() * N, 9, () => { x.fillStyle = 'rgba(126,158,98,.42)'; x.beginPath(); x.ellipse(0, 0, k * 1.5, k, 0, 0, 7); x.fill(); }); } }
    if (kind === 'snow') { fill([176, 190, 212]); clouds(140, 140, [150, 166, 196], [206, 216, 232], 0.2); for (let i = 0; i < 130; i++) { const w = 60 + rnd() * 110, h = 6 + rnd() * 8; wrap(rnd() * N, rnd() * N, 190, () => { x.fillStyle = 'rgba(222,231,244,.4)'; x.beginPath(); x.moveTo(-w / 2, 0); x.quadraticCurveTo(0, -h * 2, w / 2, 0); x.quadraticCurveTo(0, -h * 0.4, -w / 2, 0); x.fill(); }); } }
    grain(7); return c.toDataURL();
  },
};

const BACK = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${DEFS}${p('#9a5a2a', 'M22 79H278Q283 79 284 85L294 204H6L16 85Q17 79 22 79Z', 's')}${p('#5a3218', 'M42 98H258L270 204H30Z', 's')}${p('#3a2114', 'M46 124H254L270 206H30Z', 's')}
${[[70, 150], [120, 142], [172, 150], [224, 144], [92, 178], [150, 172], [206, 180], [246, 172], [56, 190]].map(([x, y]) => e('#5a3622', x, y, 15, 6, 's')).join('')}${[[84, 156], [138, 186], [190, 158], [232, 188], [216, 134]].map(([x, y]) => l('#7fae58', 5, `M${x} ${y}v-11M${x} ${y - 5}l-7 -7M${x} ${y - 5}l7 -7`, 's')).join('')}</svg>`;

(async () => {
  const only = process.argv.slice(2), want = (n) => !only.length || only.includes(n); fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const jobs = [], save = (file, url) => { fs.writeFileSync(path.join(OUT, file + '.png'), Buffer.from(url.split(',')[1], 'base64')); console.log(file); };
  const run = async (fn, ...a) => { const page = await browser.newPage(); const v = await page.evaluate(`(${('' + PAGE[fn]).replace(/^(async )?\w+/, '$1function')})(${a.map((q) => JSON.stringify(q)).join()})`); await page.close(); return v; };
  const sheet = async ({ file, w, h, svg }) => { const page = await browser.newPage({ viewport: { width: w, height: h } }); await page.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="display:block">${DEFS}${svg}</svg>`); await page.evaluate(() => Promise.all([...document.querySelectorAll('image')].map((i) => i.decode && i.decode()))); await page.screenshot({ path: path.join(OUT, file + '.png'), omitBackground: true }); await page.close(); console.log(file); };
  if (want('10')) jobs.push(sheet(lostThings()));
  if (want('11')) { const [w, h] = size('garden_03'); jobs.push(run('garden', [1, 2, 3, 4, 5].map((i) => sprite('garden_0' + i)), 'data:image/svg+xml;base64,' + Buffer.from(BACK(w, h)).toString('base64')).then((u) => save('11_garden_states', u))); }
  if (want('12')) jobs.push(sheet(infirmary()));
  if (want('13')) jobs.push(run('head', sprite('face_cat')).then((u) => sheet(cat(u))));
  if (want('14')) jobs.push(sheet(supper()));
  if (want('23')) jobs.push(sheet(goods()));
  if (want('24')) jobs.push(sheet(fields()));
  if (want('15')) ['floor_warm', 'floor_cold', 'grass', 'cobbles', 'path', 'water'].forEach((k, i) => jobs.push(run('texture', k).then((u) => save(`${15 + i}_${k}`, u))));
  if (want('25')) ['forest', 'bog', 'snow'].forEach((k, i) => jobs.push(run('texture', k).then((u) => save(`${25 + i}_${k}`, u))));
  if (want('28')) jobs.push(sheet(wild()));
  if (want('29')) jobs.push(sheet(lands()));
  await Promise.all(jobs); await browser.close();
})();
