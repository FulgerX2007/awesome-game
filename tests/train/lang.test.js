'use strict';
// Every Russian string of «Дальний поезд» has a Romanian translation.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WEB = path.join(__dirname, '..', '..', 'web');
const I18n = require(path.join(WEB, 'i18n.js'));
globalThis.I18n = I18n;
require(path.join(WEB, 'train', 'lang.js'));
const C = require(path.join(WEB, 'train', 'core.js'));

function untranslated(keys) {
  I18n._use('ro'); I18n.missing.clear();
  for (const k of keys) I18n.t(k);
  I18n._use('ru');
  return [...I18n.missing];
}
const read = (f) => fs.readFileSync(path.join(WEB, 'train', f), 'utf8');

test('things and lands are translated', () => {
  assert.deepEqual(untranslated([...Object.values(C.CATALOG), ...C.LANDS].map((x) => x.name)), []);
});

test('passengers, stations and every line of the meetings are translated', () => {
  const S = require(path.join(WEB, 'train', 'story.js'));
  const keys = Object.values(S.PEOPLE).flatMap((p) => [p.name, p.about]);
  for (const m of S.MEETINGS) keys.push(m.title, m.hint, ...m.lines.map((l) => l[1]));
  assert.deepEqual(untranslated([...keys, ...C.CARS, ...C.LANDS.map((_, i) => C.haltName(i))]), []);
});

test('the page is translated: text and labels', () => {
  const body = read('index.html').replace(/<script[\s\S]*?<\/script>/g, '');
  const text = [...body.matchAll(/>([^<>]*[А-Яа-яЁё][^<>]*)</g)].map((m) => m[1].trim());
  const attrs = [...body.matchAll(/(?:aria-label|title|placeholder|alt)="([^"]*[А-Яа-яЁё][^"]*)"/g)].map((m) => m[1]);
  assert.ok(text.length > 8 && attrs.length > 2);
  assert.deepEqual(untranslated([...text, ...attrs]), []);
});

test('strings in the script are translated', () => {
  const keys = [...read('game.js').matchAll(/\bt\('([^']+)'[,)]/g)].map((m) => m[1]).filter((k) => /[А-Яа-яЁё]/.test(k));
  assert.ok(keys.length >= 3);
  assert.deepEqual(untranslated(keys), []);
});
