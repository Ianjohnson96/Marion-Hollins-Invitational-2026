import { expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { BROKEN, KEY, loadFrom, pack, restore, saveTo, serialize, unpack } from '../src/sim/save.js';
import { makeBot } from './bot.js';

const shelf = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };
it('packs long and short runs', () => { const a = Uint8Array.from([...Array(700).fill(3), 1, 2, 2]); expect([...unpack(pack(a))]).toEqual([...a]); expect(unpack(pack(new Uint8Array(0)))).toHaveLength(0); });
it('comes back where you left it, half-mown', () => {
  const g = createGame(), bot = makeBot(g); for (let i = 0; i < 2400; i++) { bot.tick(0.05); g.events.length = 0; }
  g.log[1].spent = 77; const s = shelf(); expect(saveTo(s, g)).toBe(true); const b = createGame(loadFrom(s).data);
  expect(b.cash).toBeCloseTo(g.cash, 5); expect(b.owned).toEqual(g.owned); expect(b.stats).toEqual(g.stats); expect(b.bag).toEqual(g.bag); expect(b.overall()).toBeCloseTo(g.overall(), 5); expect(b.leaves.n).toBe(g.leaves.n - [...g.leaves.state].filter((x) => x === 2).length); expect(b.rec.spent).toBe(77); expect(b.rec.letters).toBe(g.rec.letters);
});
it('remembers finished holes and other holes', () => {
  const g = createGame(); g.open = 3; g.hole.clearRect([1, 2], 0, -5, 0, 4, 4, 9, 1); const p = g.overall(); g.enter(2); const b = createGame(restore(serialize(g))); expect(b.at).toBe(2); b.enter(1); expect(b.overall()).toBeCloseTo(p, 5);
});
it('keeps a finished hole finished, and does not pay for it twice', () => {
  const g = createGame(); g.log[1].letters = 4; for (const j in g.hole.jobs) if (j !== 'leaves') g.hole.finishJob(j); for (let i = 0; i < g.leaves.n; i++) { g.leaves.state[i] = 2; g.leafGone(); } g.step(0.05, { yaw: 0 }); expect(g.rec.finished).toBe(true); expect(g.open).toBe(2);
  const b = createGame(restore(serialize(g))); expect(b.overall()).toBeGreaterThan(0.99); const cash = b.cash; b.step(0.05, { yaw: 0 }); expect(b.events.some((e) => e.type === 'holedone')).toBe(false); expect(b.cash).toBe(cash);
  expect(b.growBack()).toBe(true); expect(b.overall()).toBeLessThan(0.02); expect(b.open).toBe(2);
});
it.each(['', '{', 'null', '[]', '{"v":1}', '{"v":1,"cash":"x","owned":{},"log":{}}'])('survives a broken save: %s', (t) => { const s = shelf(); s.setItem(KEY, t); const r = loadFrom(s); expect(r.data).toBeNull(); if (t) { expect(r.notice).toMatch(/could not be read/); expect(s.getItem(BROKEN)).toBe(t); } expect(() => createGame(r.data)).not.toThrow(); });
it('plays on when storage is blocked or full', () => { const bad = { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() {} }; expect(loadFrom(bad).notice).toMatch(/not letting/); expect(saveTo(bad, createGame())).toBe(false); });
