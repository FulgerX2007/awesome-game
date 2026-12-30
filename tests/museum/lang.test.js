'use strict';
// Every Russian string of «Музей чудес» has a Romanian translation.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WEB = path.join(__dirname, '..', '..', 'web');
const I18n = require(path.join(WEB, 'i18n.js'));
globalThis.I18n = I18n;
require(path.join(WEB, 'museum', 'lang.js'));
const C = require(path.join(WEB, 'museum', 'core.js'));

function untranslated(keys) {
  I18n._use('ro'); I18n.missing.clear();
  for (const k of keys) I18n.t(k);
  I18n._use('ru');
  return [...I18n.missing];
}
const read = (f) => fs.readFileSync(path.join(WEB, 'museum', f), 'utf8');

test('finds, halls, upgrades and goals are translated', () => {
  const keys = [...Object.values(C.FINDS).flatMap((f) => [f.name, f.fact]), ...C.HALLS.map((h) => h.name), ...Object.values(C.UPGRADES).map((u) => u.name), ...C.GOALS.map((q) => q.text)];
  assert.deepEqual(untranslated(keys), []);
});

test('the page is translated: text and labels', () => {
  const body = read('index.html').replace(/<script[\s\S]*?<\/script>/g, '');
  const text = [...body.matchAll(/>([^<>]*[А-Яа-яЁё][^<>]*)</g)].map((m) => m[1].trim());
  const attrs = [...body.matchAll(/(?:aria-label|title|placeholder|alt)="([^"]*[А-Яа-яЁё][^"]*)"/g)].map((m) => m[1]);
  assert.ok(text.length > 4 && attrs.length > 1);
  assert.deepEqual(untranslated([...text, ...attrs]), []);
});

test('strings in the script are translated', () => {
  const keys = [...read('game.js').matchAll(/\b(?:t|fillT)\('([^']+)'[,)]/g)].map((m) => m[1]).filter((k) => /[А-Яа-яЁё]/.test(k));
  assert.ok(keys.length >= 3);
  assert.deepEqual(untranslated(keys), []);
});
