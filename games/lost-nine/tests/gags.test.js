import { expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { GAGS } from '../src/data/gags.js';
import { S } from '../src/sim/hole.js';

const go = (g, secs, i) => { for (let t = 0; t < secs; t += 0.05) g.step(0.05, { x: 0, z: 0, yaw: g.player.yaw, using: false, ...i }); };
const on = (g, n) => { const h = g.holes[n - 1], q = h.def.spine[2]; Object.assign(g.player, { x: q[0], z: q[1], vx: 0, vz: 0 }); go(g, 0.2); return h; };

it.each(Object.keys(GAGS))('%s turns up, asks for nothing, takes nothing, and leaves', (kind) => {
  const g = createGame(); g.cash = 100; on(g, 8); const work = () => g.holes.map((h) => h.stage.reduce((a, b) => a + b, 0)).join(), before = work(); let q = null; for (let i = 0; i < 12 && !q; i++) { g.player.yaw = i; q = g.gags.start(kind); } expect(q).toBeTruthy();
  let t = 0; while (g.gags.now && t < 100) { const w = [g.player.x, g.player.z]; go(g, 0.5); t += 0.5; expect([g.player.x, g.player.z]).toEqual(w); expect(g.action).toBeNull(); if (GAGS[kind].v && !GAGS[kind].up) expect(g.surfaceAt(q.x, q.z)).not.toBe(S.WATER); }
  expect(g.gags.now).toBeNull(); expect(g.cash).toBeGreaterThanOrEqual(100); expect(work()).toBe(before);
});
it('they come round every minute or so, all of them before any repeats', () => {
  const g = createGame(); on(g, 8); g.shows.next = 1e9; go(g, 900, {}); const seen = g.events.filter((e) => e.type === 'gag').map((e) => e.kind); expect(seen.length).toBeGreaterThan(9); expect(new Set(seen.slice(0, 9)).size).toBe(9);
});
it('you can still work, at full speed, while one goes past', () => {
  const far = (kind) => { const g = createGame(); on(g, 8); g.gags.next = g.shows.next = 1e9; if (kind) { g.gags.start(kind); Object.assign(g.gags.now, { x: g.player.x, z: g.player.z }); } const z = g.player.z; go(g, 2, { yaw: 0, z: 1 }); return z - g.player.z; }; expect(far('loo')).toBeCloseTo(far(null), 5);
});
it('the gnome only moves when nobody is looking', () => {
  const g = createGame(); on(g, 8); let q = null; for (let i = 0; i < 20 && !q; i++) q = g.gags.start('gnome'); expect(q).toBeTruthy(); const to = () => Math.atan2(g.player.x - q.x, g.player.z - q.z); go(g, 5, { yaw: 0 }); expect(q.moves).toBeLessThan(5); let was = [q.x, q.z]; go(g, 4, { yaw: to() }); expect([q.x, q.z]).toEqual(was); expect(q.told).toBe(true); go(g, 2.5, { yaw: to() + Math.PI }); expect([q.x, q.z]).not.toEqual(was);
});
it('a runaway Kevin sorts himself out and gets more done than he would have', () => {
  const g = createGame(); g.owned.kevin = 2; g.refresh(); const h = on(g, 1); g.gags.next = 1e9; const was = h.jobs.weeds.left; g.shows.start('runaway'); go(g, 16); expect(g.shows.now?.kind).not.toBe('runaway'); expect(h.jobs.weeds.left).toBeLessThan(was); expect(g.events.some((e) => e.type === 'cash' && e.why === 'caught')).toBe(true);
});
