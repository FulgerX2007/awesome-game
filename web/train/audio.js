'use strict';
// All sound is synthesised: wheels on the joints, rain, the stove, a slow tune from the radio.
// Silent until the player turns it on: nothing plays by itself.
(function (root) {
  const KEY = 'train.audio';
  let ctx = null, on = false, master, rumble, rainGain, fireGain, music, noiseBuf, timer = null;
  let nextClack = 0, nextBar = 0, bar = 0, nextCrack = 0;
  let mood = { rain: 0, fire: false, radio: false, inside: 0, speed: 1 };
  try { on = root.localStorage.getItem(KEY) === '1'; } catch { /* blocked storage */ }

  function build() {
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, freq, q) => {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(); return g;
    };
    rumble = loop('lowpass', 105, 0.5); rainGain = loop('bandpass', 2600, 0.35); fireGain = loop('bandpass', 420, 0.6);
    music = ctx.createGain(); music.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1900; music.connect(lp).connect(master);
    return true;
  }
  const to = (p, v, t) => p.setTargetAtTime(v, ctx.currentTime, t);

  function tap(at, freq, vol) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.6;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, at + 0.11);
    s.connect(f).connect(g).connect(master); s.start(at, Math.random() * 2, 0.16);
  }
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function key(at, midi, vol, len, dest) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.018); g.gain.exponentialRampToValueAtTime(0.0006, at + len); g.connect(dest);
    for (const [k, v, type] of [[1, 1, 'sine'], [2, 0.22, 'sine'], [1.003, 0.3, 'triangle']]) {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = hz(midi) * k; og.gain.value = v; o.connect(og).connect(g); o.start(at); o.stop(at + len + 0.05);
    }
  }
  const CHORDS = [[50, 57, 60, 64, 65], [43, 57, 59, 64, 65], [48, 55, 59, 62, 64], [45, 55, 60, 64, 71], [41, 57, 60, 64, 67], [52, 55, 59, 62, 66], [50, 57, 60, 64, 67], [43, 55, 59, 62, 65]];
  const TUNE = [72, 74, 76, 79, 81, 84];
  function schedule() {
    const now = ctx.currentTime, ahead = now + 0.6;
    if (nextClack < now) nextClack = now + 0.1;
    while (mood.speed > 0.12 && nextClack < ahead) { const v = 0.1 + mood.inside * 0.05; tap(nextClack, 190, v * 1.5); tap(nextClack + 0.16, 160, v * 1.7); tap(nextClack + 0.86, 180, v); tap(nextClack + 1.02, 150, v * 1.2); nextClack += 1.9 / Math.max(0.35, mood.speed); }
    if (mood.fire && nextCrack < ahead) { nextCrack = Math.max(now, nextCrack) + 0.12 + Math.random() * 0.8; tap(nextCrack, 1300 + Math.random() * 1800, (0.012 + Math.random() * 0.035) * (0.35 + mood.inside * 0.65)); }
    if (mood.radio) {
      if (nextBar < now) nextBar = now + 0.15;
      while (nextBar < ahead + 1) {
        const c = CHORDS[bar % CHORDS.length], len = 3.4;
        key(nextBar, c[0] - 0, 0.11, 3.3, music); c.slice(1).forEach((m, i) => key(nextBar + 0.05 + i * 0.045, m, 0.05, 3.1, music)); c.slice(2).forEach((m) => key(nextBar + 2.1, m, 0.024, 1.2, music));
        if (Math.random() < 0.8) { let i = Math.floor(Math.random() * 6), at = 0.42 * Math.floor(Math.random() * 3); while (at < len - 0.4) { key(nextBar + at, TUNE[i], 0.036, 1.5, music); i = Math.max(0, Math.min(5, i + Math.floor(Math.random() * 5) - 2)); at += 0.42 * (1 + Math.floor(Math.random() * 3)); } }
        nextBar += len; bar++;
      }
    }
  }
  function apply() {
    if (!ctx) return;
    to(master.gain, on ? 0.9 : 0, 0.25); to(rumble.gain, (0.3 + mood.inside * 0.12) * (0.25 + 0.75 * mood.speed), 0.6); to(rainGain.gain, mood.rain * (0.085 - mood.inside * 0.045), 0.8);
    to(fireGain.gain, mood.fire ? 0.012 + mood.inside * 0.03 : 0, 0.5); to(music.gain, mood.radio ? 0.35 + mood.inside * 0.75 : 0, 0.5);
  }
  function start() {
    if (!ctx && !build()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (!timer) timer = setInterval(() => { if (on && ctx.state === 'running') schedule(); }, 200);
    apply();
  }

  root.TrainAudio = {
    get on() { return on; },
    // Call from a click: browsers allow sound only then.
    set(v) { on = v; try { root.localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* blocked storage */ } if (v) start(); else apply(); },
    unlock() { if (on) start(); },
    mood(m) { const ch = Object.keys(m).some((k) => Math.abs(Number(mood[k]) - Number(m[k])) > 0.01); if (!ch) return; mood = m; apply(); },
    thud(soft) { if (on && ctx) { tap(ctx.currentTime + 0.01, soft ? 260 : 130, 0.35); } },
    click() { if (on && ctx) tap(ctx.currentTime + 0.01, 2400, 0.12); },
    note(i) { if (on && ctx) key(ctx.currentTime + 0.01, TUNE[i % 6], 0.16, 1.8, master); },
    whistle() {
      if (!on || !ctx) return;
      const t = ctx.currentTime + 0.02, g = ctx.createGain(); g.connect(master);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.12); g.gain.setValueAtTime(0.05, t + 0.95); g.gain.linearRampToValueAtTime(0, t + 1.5);
      for (const f of [392, 494, 587]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.94, t); o.frequency.linearRampToValueAtTime(f, t + 0.16); o.frequency.setValueAtTime(f, t + 0.95); o.frequency.linearRampToValueAtTime(f * 0.93, t + 1.5); o.connect(g); o.start(t); o.stop(t + 1.55); }
    },
  };
})(self);
