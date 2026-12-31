'use strict';
// Every Russian string of «Лекарь» has a Romanian translation.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WEB = path.join(__dirname, '..', '..', 'web');
const I18n = require(path.join(WEB, 'i18n.js'));
globalThis.I18n = I18n;
require(path.join(WEB, 'healer', 'lang.js'));
const C = require(path.join(WEB, 'healer', 'core.js'));

function untranslated(keys) {
  I18n._use('ro'); I18n.missing.clear();
  for (const k of keys) I18n.t(k);
  I18n._use('ru');
  return [...I18n.missing];
}
const read = (f) => fs.readFileSync(path.join(WEB, 'healer', f), 'utf8');

test('plots, herbs and the stories of the helpers are translated', () => {
  assert.deepEqual(untranslated([...C.HERBS, ...C.GOODS, ...Object.values(C.PLOTS).flatMap((p) => [p.name, p.who]).filter(Boolean)]), []);
});

test('every line of the helpers is translated', () => {
  const S = require(path.join(WEB, 'healer', 'story.js')), keys = Object.values(S.NAMES);
  for (const q of Object.values(S.QUESTS).flat()) keys.push(q.task, q.perk, ...q.ask.map((l) => l[1]), ...q.done.map((l) => l[1]));
  assert.deepEqual(untranslated(keys), []);
});

test('the page is translated: text and labels', () => {
  const body = read('index.html').replace(/<script[\s\S]*?<\/script>/g, '');
  const text = [...body.matchAll(/>([^<>]*[А-Яа-яЁё][^<>]*)</g)].map((m) => m[1].trim());
  const attrs = [...body.matchAll(/(?:aria-label|title|placeholder|alt)="([^"]*[А-Яа-яЁё][^"]*)"/g)].map((m) => m[1]);
  assert.ok(text.length > 1 && attrs.length > 1);
  assert.deepEqual(untranslated([...text, ...attrs]), []);
});

test('strings in the script are translated', () => {
  const src = read('game.js'), why = src.match(/const WHY = \{(.*?)\};/)[1];
  const keys = [...[...src.matchAll(/\bt\('([^']+)'[,)]/g)].map((m) => m[1]), ...[...why.matchAll(/'([^']+)'/g)].map((m) => m[1])];
  assert.ok(keys.length > 10);
  assert.deepEqual(untranslated(keys), []);
});
