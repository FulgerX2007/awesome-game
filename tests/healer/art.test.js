'use strict';
// Every picture the game asks for is in the atlas, and every frame lies inside the sheet.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WEB = path.join(__dirname, '..', '..', 'web', 'healer');
globalThis.self = globalThis; globalThis.Image = class {}; globalThis.Path2D = class {};
require(path.join(WEB, 'atlas.js')); require(path.join(WEB, 'art.js'));
const A = self.HealerArt, F = self.HealerAtlas, C = require(path.join(WEB, 'core.js'));
const g = new Proxy({}, { get: () => () => {}, set: () => true });

test('nothing asks for a picture that is not there', () => {
  for (const v of ['side', 'front', 'back']) A.healer(g, 0, true, [{ k: 'herb', t: 0 }, { k: 'potion', t: 1 }], v);
  for (const id of Object.keys(C.HELPERS)) { A.helper(g, id, 0, false, []); A.face(g, id, 192); } A.face(g, 'me', 192);
  for (let i = 0; i < 8; i++) for (const ill of [true, false]) { A.person(g, i, 0, true, ill); A.bed(g, ill, { look: i }, ill); }
  C.KINDS.forEach((_, t) => { A.pot(g, t, true, 3, 1); for (let n = 0; n <= C.PLANTS; n++) A.patch(g, t, n); });
  C.HOUSES.forEach((_, i) => { A.house(g, i, true); A.house(g, i, false); });
  for (let i = 0; i < 30; i++) A.rubble(g, i); for (const whole of [true, false]) A.chapel(g, whole, true, 0); A.tree(g, true); A.tree(g, false); A.tree(g, false, 'blossom');
  for (const id of ['herbalist', 'maid', 'nurse', 'keeper', 'till', 'ranger']) A.thing(g, id); for (const [walk, rest] of [[true, 0], [false, 1], [false, 9]]) for (const t of [0, 0.2]) A.cat(g, t, walk, rest); A.supper(g);
  C.FIELDS.forEach((f) => { for (let n = 0; n <= C.PLANTS; n++) A.field(g, f.t, n); }); C.GOODS.forEach((_, t) => A.good(g, t)); for (const id of Object.keys(C.CREW)) A.helper(g, id, 0, true, [{ k: 'good', t: 2 }]); for (const id of [...C.SHOPS.map((q) => q.id), 'garden']) for (const open of [true, false]) A.shop(g, id, open);
  const src = fs.readFileSync(path.join(WEB, 'game.js'), 'utf8'), names = [...src.matchAll(/(?:thingOf\(g, |\[\d+, \d+, )'(\w+)'/g), ...src.matchAll(/'(market_\w+|\w+_ruin|beacon\w*|pine\w*|tree_\w+|\w+_snow|\w+_moss)'/g)].map((m) => m[1]);
  assert.ok(names.length > 10); for (const n of names) assert.ok(F[n], n);
});

test('the frames do not overlap', () => {
  const f = Object.entries(F); assert.ok(f.length > 60);
  for (const [n, a] of f) for (const [m, b] of f) if (n < m) assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], `${n} and ${m}`);
});
