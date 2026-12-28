import { THWACK } from '../data/mends.js';
import { JOBS, K, MENDS } from './hole.js';

/** Everything on a hole but the flag. The cup is cut last. */
export const readyForFlag = (h) => { for (const id in h.jobs) if (id !== 'flag' && !h.jobs[id].done) return false; return !!h.jobs.flag; };
const jobOf = (type) => Object.keys(JOBS).find((id) => JOBS[id].mends?.includes(type));

/** How far you are from a thing you could mend. Long things can be reached from anywhere along them, a bridge from either end. */
export function reachOf(o, x, z) {
  if (!o.len) return Math.hypot(o.x - x, o.z - z); const dx = x - o.x, dz = z - o.z, s = Math.sin(o.rot), c = Math.cos(o.rot), h = o.len / 2;
  if (o.type === 'bridge') return Math.min(...[1, -1].map((k) => Math.hypot(dx - s * (h + 0.4) * k, dz - c * (h + 0.4) * k)));
  const u = dx * c - dz * s, v = dx * s + dz * c; return Math.hypot(Math.max(0, Math.abs(u) - h), v); // A fence runs across the way it faces
}
export const undone = (h) => h.mends.filter((o) => !o.done && (o.type !== 'cup' || readyForFlag(h)));

function tally(h, type) { const id = jobOf(type), j = h.jobs[id]; if (!j) return; j.left = 0; for (const o of h.mends) if (JOBS[id].mends.includes(o.type) && !o.done) j.left += 1 - Math.min(0.99, o.t / MENDS[o.type].work); }

/** Do some work on it. @returns {boolean} whether that finished it */
export function mendOn(game, h, o, dt, by = 'mend') {
  if (o.done) return false; const m = MENDS[o.type]; o.t += dt; h.touched = true;
  if (o.type === 'sprinkler' && !o.burst && o.t > m.work * 0.4) { o.burst = true; game.events.push({ type: 'burst', x: o.x, z: o.z, you: by === 'mend' }); }
  if (o.t < m.work) { tally(h, o.type); return false; }
  o.done = true; h.changes++; tally(h, o.type); game.earnCash(m.pay * game.rate(h) * (by === 'staff' ? 1 : game.comboNow()), by, o.x, o.z);
  game.totals.mended = (game.totals.mended ?? 0) + 1; game.events.push({ type: 'mended', what: o.type, x: o.x, z: o.z, by }); return true;
}

/** Roll out turf over bare ground. @returns {number} squares covered */
export function layTurf(game, x, z, yaw, width, by = 'mend') {
  let n = 0; for (const h of game.near(x, z, width)) { if (!h.jobs.turf || h.jobs.turf.done) continue; const r = h.clearRect([K.BARE], x, z, yaw, width, 0.7, 0, game.time, 0); if (r.cells) { n += r.cells; game.earn(r.units, h, by, x, z); } }
  if (n) game.events.push({ type: 'turf', x, z, n }); return n;
}

/** What E would do to the nearest broken thing, and the doing of it. */
export function stepMends(game, dt, input) {
  const p = game.player, s = game.stats, work = input.holding || (input.using && !p.working); let best = null, bd = 1e9; game.mending = null; game.rolling = false; game.mend = null;
  if (p.cart > 0.5) return;
  for (const h of game.near(p.x, p.z, 7)) {
    if (game.logOf(h.def.id).finished) continue;
    for (const o of undone(h)) { const d = reachOf(o, p.x, p.z) - MENDS[o.type].r; if (d < 0 && d < bd) { bd = d; best = { o, h }; } }
    if (!best && !game.arms && !s.belt) for (const o of h.mends) if (o.pile && !o.done && Math.hypot(o.pile[0] - p.x, o.pile[1] - p.z) < 1.8) best = { o, h, pile: true };
    if (!best && h.jobs.turf && !h.jobs.turf.done && h.def.bare.some(([x, z, r]) => Math.hypot(x - p.x, z - p.z) < r + 1.5 && h.workNear([K.BARE], p.x, p.z, p.yaw))) best = { h, turf: true };
  }
  if (!best) return; game.mend = best; const { o, h } = best;
  if (best.turf) { if (!work) return; game.rolling = true; game.worked(); if (!layTurf(game, ...game.ahead(1.15), p.yaw, s.turf)) { const q = h.workNear([K.BARE], p.x, p.z, p.yaw); if (q && Math.hypot(q[0] - p.x, q[1] - p.z) < 1.7) layTurf(game, ...q, p.yaw, s.turf); } return; }
  best.need = !best.pile && MENDS[o.type].wood && !game.arms && !s.belt; if (best.pile || best.need || !work) return;
  game.mending = o; game.worked(); if (mendOn(game, h, o, dt * s.mend) && MENDS[o.type].wood) game.arms = 0;
  if ((game.knock = (game.knock ?? 0) - dt) <= 0) { game.knock = 0.34; game.events.push({ type: o.type === 'sprinkler' ? 'wrench' : o.type === 'cup' ? 'twist' : 'knock', x: o.x, z: o.z, mend: true }); }
}

/** Two and a half metres of plank on your shoulder, and you turn round. */
export function swingPlanks(game, dt, yaw) {
  const p = game.player, was = game.lastLook ?? yaw, rate = Math.atan2(Math.sin(yaw - was), Math.cos(yaw - was)) / dt; game.lastLook = yaw; game.thwackIn = (game.thwackIn ?? 0) - dt; if (!game.arms || game.thwackIn > 0 || Math.abs(rate) < 2.2) return;
  const who = [...game.guests.list, game.grubb, ...game.helpers.kevins].find((g) => Math.hypot(g.x - p.x, g.z - p.z) < 2.3); if (!who) return;
  game.thwackIn = 2.5; who.flop = 1.6; who.say = THWACK[Math.floor(Math.random() * THWACK.length)]; who.sayFor = 2.6; if (who === game.grubb) who.jolt = 1; game.events.push({ type: 'thwack', x: who.x, z: who.z, who });
}
