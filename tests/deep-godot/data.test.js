'use strict';
// Глубина on Godot (godot/deep): every species has its art, and the web export is in place.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const GODOT = path.join(__dirname, '../../godot/deep');
const WEB = path.join(__dirname, '../../web/deep-godot');
const { SPECIES } = JSON.parse(fs.readFileSync(path.join(GODOT, 'data/deep.json'), 'utf8'));

test('every species has a baked sprite and an atlas card', () => {
  const baked = JSON.parse(fs.readFileSync(path.join(GODOT, 'data/creatures.json'), 'utf8'));
  for (const sp of SPECIES) {
    assert.ok(baked[sp.id], `${sp.id}: no baked sprite`);
    assert.ok(fs.existsSync(path.join(GODOT, 'assets/creatures', `${sp.id}.png`)), `${sp.id}.png`);
    if (baked[sp.id].glow) assert.ok(fs.existsSync(path.join(GODOT, 'assets/creatures', `${sp.id}.glow.png`)), `${sp.id}.glow.png`);
    assert.ok(fs.existsSync(path.join(GODOT, 'assets/art', `${sp.id}.webp`)), `${sp.id}.webp`);
  }
  assert.deepEqual(Object.keys(baked).sort(), SPECIES.map((s) => s.id).sort());
});

test('the web export is in place: our loading page and the game pack; the engine is shared', () => {
  const html = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
  assert.match(html, /Погружаемся/, 'index.html comes from godot/deep/shell.html');
  assert.match(html, /\.\.\/godot\/engine\.js/, 'the page loads the shared engine');
  assert.ok(fs.statSync(path.join(WEB, 'index.pck')).size > 1e6);
  assert.deepEqual(fs.readdirSync(WEB).sort(), ['index.html', 'index.pck'], 'only the page and the pack: the engine lives in web/godot');
  const gz = fs.readFileSync(path.join(__dirname, '../../web/godot/engine.wasm.gz'));
  assert.deepEqual([...gz.subarray(0, 2)], [0x1f, 0x8b]);
});
