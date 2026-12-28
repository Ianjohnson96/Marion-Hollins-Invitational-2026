import { expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { BROKEN, KEY, loadFrom, pack, restore, saveTo, serialize, unpack } from '../src/sim/save.js';
import { JOBS } from '../src/sim/hole.js';
import { makeBot } from './bot.js';

const shelf = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };
it('packs long and short runs', () => { const a = Uint8Array.from([...Array(700).fill(3), 1, 2, 2]); expect([...unpack(pack(a))]).toEqual([...a]); expect(unpack(pack(new Uint8Array(0)))).toHaveLength(0); });
it('comes back where you left it, half-mown', () => {
  const g = createGame(), bot = makeBot(g); for (let i = 0; i < 6000; i++) { bot.tick(0.05); g.events.length = 0; }
  const s = shelf(); expect(saveTo(s, g)).toBe(true); const b = createGame(loadFrom(s).data);
  expect(b.cash).toBeCloseTo(g.cash, 5); expect(b.owned).toEqual(g.owned); expect(b.stats).toEqual(g.stats); expect(b.bag).toEqual(g.bag); expect(b.at).toBe(g.at); expect(Math.hypot(b.player.x - g.player.x, b.player.z - g.player.z)).toBeLessThan(0.2);
  for (const h of g.holes) { const q = b.holes[h.def.id - 1]; expect(q.overall()).toBeCloseTo(h.overall(), 5); expect(Buffer.compare(Buffer.from(q.stage), Buffer.from(h.stage))).toBe(0); expect(q.leaves.state.filter((v) => v !== 2)).toHaveLength(h.leaves.state.filter((v) => v !== 2).length); }
});
it('notices every kind of change, and saves again after more work', () => { const g = createGame(), h = g.holes[4]; serialize(g); h.objects[3].hp = 0; h.jobs.moles.left--; h.leaves.drop(5); g.leafGone(h); let b = createGame(restore(serialize(g))); expect(b.holes[4].objects[3].hp).toBe(0); expect(b.holes[4].jobs.leaves.left).toBe(h.jobs.leaves.total - 1); h.clearRect([1, 2], ...h.def.spine[1].slice(0, 2), 0, 3, 3, 9, 1); b = createGame(restore(serialize(g))); expect(b.holes[4].overall()).toBeCloseTo(h.overall(), 5); });
it('stays small enough for the browser to keep', () => { const g = createGame(); for (const h of g.holes) for (let i = 0; i < 400; i++) h.clearCircle([1, 2, 3, 4, 5, 6], h.x0 + Math.random() * h.W / 4, h.z0 + Math.random() * h.H / 4, 0.8, 0, i); expect(serialize(g).length).toBeLessThan(2.4e6); });
it('keeps a finished hole finished, and does not pay for it twice', () => {
  const g = createGame(), h = g.holes[0]; g.logOf(1).letters = 4; for (const o of h.mends) o.done = true; h.recount(); for (const j in h.jobs) if (j !== 'leaves' && JOBS[j].kinds) h.finishJob(j); for (let i = 0; i < h.leaves.n; i++) { h.leaves.drop(i); g.leafGone(h); } g.step(0.3, { yaw: 0 }); expect(g.logOf(1).finished).toBe(true);
  const b = createGame(restore(serialize(g))); expect(b.holes[0].overall()).toBeGreaterThan(0.99); expect(b.done).toBe(1); for (let i = 0; i < 9; i++) b.step(0.05, { yaw: 0 }); expect(b.events.some((e) => e.type === 'holedone')).toBe(false);
});
it.each(['', '{', 'null', '[]', '{"v":3}', '{"v":3,"cash":"x","owned":{},"log":{}}'])('survives a broken save: %s', (t) => { const s = shelf(); s.setItem(KEY, t); const r = loadFrom(s); expect(r.data).toBeNull(); if (t) { expect(r.notice).toBeTruthy(); expect(s.getItem(BROKEN)).toBe(t); } });
it('puts a save from the old course aside, and says why', () => { const s = shelf(); s.setItem(KEY, '{"v":2,"cash":5,"owned":{},"log":{}}'); const r = loadFrom(s); expect(r.data).toBeNull(); expect(r.notice).toMatch(/eighteen holes/); expect(s.getItem(BROKEN)).toContain('"cash":5'); });
it('plays on when storage is blocked or full', () => { const bad = { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() {} }; expect(loadFrom(bad).notice).toMatch(/not letting/); expect(saveTo(bad, createGame())).toBe(false); });

it('keeps specials, reads them from the days of the oak, and reads a save from before there were any', () => {
  const g = createGame(); g.specials.mowing = 'hare'; const text = serialize(g); expect(createGame(restore(text)).specials).toEqual({ mowing: 'hare' }); expect(createGame(restore(text)).stats.mowSpeed).toBeCloseTo(createGame().stats.mowSpeed * 1.2);
  const old = JSON.parse(text); delete old.specials; expect(createGame(restore(JSON.stringify(old))).specials).toEqual({}); old.grafts = { leaves: 'gale' }; expect(createGame(restore(JSON.stringify(old))).specials).toEqual({ leaves: 'gale' });
});
