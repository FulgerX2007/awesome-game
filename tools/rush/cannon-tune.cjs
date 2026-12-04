'use strict';
// Числовой забег: picks the side cannon's numbers before they go into web/rush/core.js.
//   node tools/rush/cannon-tune.cjs
// A cannon fires every `every` s at where the crowd is, measured in its free room: u = x / (1 − r), so −1 and 1
// are the farthest its centre can go. The shell lands `delay` s later and hits if the centre is still within w/2
// of that u, taking `share` of the crowd (whole soldiers, the fractions carried over like falling off a platform).
// The script plays a 30 m zone at 60 ticks a second for crowds of several sizes and three players:
//   still  — never moves (the price of ignoring the cannon);
//   smart  — sees every shell and at once runs to the side farther from the nearest landing;
//   casual — does the same but thinks only every 0.25 s.
// Goal: still loses 10–20 % over a zone, smart nothing, casual at most 4 %; for every crowd size.
// Finding: measured in its free room every crowd crosses it in a fraction of a second, so a player who reacts
// always gets away; the cannon is a tax on standing still, and a shorter delay with shots more often than the
// flight time (two shells in the air) is what keeps it lively. Chosen (in core.js, by level from 17 to 35):
//   every 0.6 → 0.45 s, delay 0.8 → 0.6 s, w 0.7 → 0.9, share 0.05 (0.035 here, raised because the Shield
//   upgrade a player has by level 17–30 takes off 36–60 %: standing still then costs 10–16 % a zone).

const HZ = 60;
const SPEED = 12;
const STEER = 2.5;
const radius = (n) => Math.min(0.9, 0.08 * Math.sqrt(n));

function zone({ every, delay, w, share }, count, player, lenM = 30) {
  const r = radius(count);
  const room = 1 - r;
  let x = 0;
  let target = 0;
  let wait = 0;
  let n = count;
  let acc = 0;
  const shells = [];
  const ticks = Math.round((lenM / SPEED) * HZ);
  const everyT = Math.max(1, Math.round(every * HZ));
  const delayT = Math.max(1, Math.round(delay * HZ));
  for (let t = 0; t < ticks + delayT; t++) {
    if (t < ticks && t % everyT === 0) shells.push({ u: x / room, land: t + delayT });
    if (player !== 'still') {
      if (player === 'casual' && wait > 0) wait--;
      else {
        if (player === 'casual') wait = 14;
        const next = shells.filter((s) => s.land > t).sort((a, b) => a.land - b.land)[0];
        if (next && Math.abs(x / room - next.u) < w / 2 + 0.05) target = next.u > 0 ? -room : room;
      }
    }
    const d = target - x;
    x += Math.max(-STEER / HZ, Math.min(STEER / HZ, d));
    x = Math.max(-room, Math.min(room, x));
    for (const s of shells) {
      if (s.land === t && Math.abs(x / room - s.u) < w / 2) {
        acc += n * share;
        const lost = Math.floor(acc + 1e-9);
        acc -= lost;
        n -= lost;
      }
    }
  }
  return 1 - n / count;
}

const SIZES = [12, 30, 90, 150, 300];
const pct = (v) => `${(v * 100).toFixed(0).padStart(3)}%`;
const rows = [];
for (const every of [0.45, 0.5, 0.6]) {
  for (const delay of [0.6, 0.7, 0.8]) {
    for (const w of [0.7, 0.9]) {
      for (const share of [0.03, 0.035, 0.04]) {
        const p = { every, delay, w, share };
        const loss = (who) => SIZES.map((c) => zone(p, c, who));
        const still = loss('still');
        const smart = loss('smart');
        const casual = loss('casual');
        const ok = still.every((v) => v >= 0.1 && v <= 0.2) && smart.every((v) => v <= 0.01) && casual.every((v) => v <= 0.04);
        rows.push({ p, still, smart, casual, ok });
      }
    }
  }
}
console.log(`crowds ${SIZES.join(' / ')}`);
for (const { p, still, smart, casual, ok } of rows) {
  if (!ok) continue;
  console.log(`every ${p.every} delay ${p.delay} w ${p.w} share ${p.share}:  still ${still.map(pct).join(' ')} | smart ${smart.map(pct).join(' ')} | casual ${casual.map(pct).join(' ')}`);
}
console.log(`${rows.filter((x) => x.ok).length} of ${rows.length} settings meet the goal`);
