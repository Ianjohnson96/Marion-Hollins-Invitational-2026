import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame, toolsOwned } from '../src/sim/game.js';
import { CARRY, CHOPPERS, CUTTERS, LEAFERS, look } from '../src/data/ladders.js';
import { byId } from '../src/sim/upgrades.js';
import { K, OBJECTS } from '../src/sim/hole.js';
import { makeRng } from '../src/sim/rng.js';
import { KEY, OLD_KEY, loadFrom, saveTo } from '../src/sim/save.js';

/** The same dice every time, and never low enough for a lucky clean cut, which would make one tool look better than the next. */
beforeEach(() => { const r = makeRng(7); vi.spyOn(Math, 'random').mockImplementation(() => 0.1 + r() * 0.9); }); afterEach(() => vi.restoreAllMocks());

const own = (...ids) => { const g = createGame(); for (const id of ids) g.owned[id] = 1; g.refresh(); return g; };
const go = (g, secs, i) => { for (let t = 0; t < secs; t += 0.05) g.step(0.05, { x: 0, z: 0, yaw: g.player.yaw, using: false, ...i }); };
/** Work across open lawn for a while, never held up by a full bag. @returns {number} cells cleared */
const work = (g, tool, secs = 7) => { Object.assign(g.player, { x: 2, z: 16, vx: 0, vz: 0 }); const h = g.hole, was = h.stage.reduce((a, b) => a + b, 0); for (let t = 0; t < secs; t += 0.05) { g.bag.units = 0; g.step(0.05, { z: 1, yaw: -1.5 + t * 0.25, using: true, tool, aim: 1.4 }); } return was - h.stage.reduce((a, b) => a + b, 0); };

describe('a very small start', () => {
  it('is a pair of scissors, two hands and nail clippers', () => { const g = createGame(); expect(toolsOwned(g)).toEqual([1, 2, 3]); expect([1, 2, 3].map((n) => look(g, n).key)).toEqual(['scissors', 'hands', 'clippers']); });
  it('snips a few cells at a time, and two handfuls is soon full', () => {
    const g = createGame(); go(g, 0.1, { using: true, tool: 1, aim: 1.3 }); const cut = g.events.filter((e) => e.type === 'cut'); expect(cut).toHaveLength(1); expect(cut[0].n).toBeGreaterThan(1); expect(cut[0].n).toBeLessThan(9);
    let t = 0; while (!g.bagFull() && t < 60) { go(g, 0.5, { z: 0.4, yaw: t * 0.05, using: true, tool: 1, aim: 1.3 }); t += 0.5; } expect(t).toBeGreaterThan(5); expect(t).toBeLessThan(25);
  });
  it('finds the nearest tuft by itself when you miss', () => {
    const g = createGame(), h = g.hole, p = g.player; Object.assign(p, { x: 2, z: 16 }); h.clearCircle([K.WEED, K.TALL], 2, 14.7, 0.45, 9, 0); go(g, 0.1, { yaw: 0, using: true, tool: 1, aim: 1.3 }); expect(g.events.find((e) => e.type === 'cut')?.n).toBeGreaterThan(0);
  });
});
describe('every ladder', () => {
  it.each([['cutting', CUTTERS, 1], ['leaves', LEAFERS, 2], ['clearing', CHOPPERS, 3], ['carrying', CARRY, 0]])('%s: each step but the first is bought, and says what it is', (_, list) => { list.forEach((q, i) => { if (i) expect(byId.get(q.id), q.id).toBeTruthy(); expect(q.name.length).toBeGreaterThan(3); }); });
  it('cuts faster with every new cutter', () => { let was = 0; for (let i = 0; i < CUTTERS.length; i++) { const n = work(own(...CUTTERS.slice(1, i + 1).map((q) => q.id)), 1, 3); expect(n, CUTTERS[i].name).toBeGreaterThan(was * 1.45); was = n; } });
  it('gathers leaves faster with every new thing', () => {
    let was = 0; for (let i = 0; i < LEAFERS.length; i++) { const g = own(...LEAFERS.slice(1, i + 1).map((q) => q.id)), L = g.hole.leaves; let t = 0; for (; t < 30; t += 0.05) { let b = -1, bd = 1e9; for (let k = 0; k < L.n; k++) if (L.state[k] !== 2) { const d = (L.x[k] - g.player.x) ** 2 + (L.z[k] - g.player.z) ** 2; if (d < bd) { bd = d; b = k; } } g.bag.units = 0; g.step(0.05, { z: bd > 0.6 ? 0.8 : 0, yaw: Math.atan2(g.player.x - L.x[b], g.player.z - L.z[b]), using: true, tool: 2, aim: Math.sqrt(bd) }); }
      const n = g.totals.leaves; expect(n, LEAFERS[i].name).toBeGreaterThan(was * 1.15); was = n; }
  });
  it('carries more with every new container', () => { let was = 0; for (let i = 0; i < CARRY.length; i++) { const s = own(...CARRY.slice(1, i + 1).map((q) => q.id)).stats; expect(s.bag).toBeGreaterThan(was * 1.6); expect(s.carry).toBe(i); was = s.bag; } });
  it('fells a tree in fewer blows with every new blade', () => {
    let was = 1e9; for (let i = 0; i < CHOPPERS.length; i++) { const g = own(...CHOPPERS.slice(1, i + 1).map((q) => q.id)), o = g.hole.objects.find((q) => q.type === 'log'); let t = 0; for (; o.hp > 0 && t < 90; t += 0.05) { Object.assign(g.player, { x: o.x, z: o.z + o.r + 0.6, vx: 0, vz: 0 }); g.bag.units = 0; g.step(0.05, { yaw: 0, using: true, tool: 3 }); } expect(t, CHOPPERS[i].name).toBeLessThan(was * 0.85); was = t; }
  });
  it('has small starts for sand, ponds, paths and junk too', () => {
    const g = own('fork', 'teacup', 'toothbrush', 'shoe'); expect(toolsOwned(g)).toEqual([1, 2, 3, 4, 5, 6, 7]); expect([4, 5, 6, 7].map((n) => look(g, n).key)).toEqual(['fork', 'teacup', 'toothbrush', 'shoe']);
    const big = own('fork', 'sandrake', 'teacup', 'pondnet', 'toothbrush', 'mop', 'garden', 'washer', 'shoe', 'hammer'); for (const k of ['sandWidth', 'scoop', 'washWidth', 'hammer']) expect(big.stats[k], k).toBeGreaterThan(g.stats[k] * 2); expect([4, 5, 6, 7].map((n) => look(big, n).key)).toEqual(['sandrake', 'net', 'washer', 'hammer']);
  });
});
describe('more to cut', () => {
  it('has bushes and saplings on every hole, which the first clippers can cut', () => {
    const g = createGame(); for (const h of g.holes) if (!h.def.path) expect(h.objects.filter((o) => OBJECTS[o.type].tool === 'cut').length, h.def.name).toBeGreaterThan(4);
    const o = g.hole.objects.find((q) => q.type === 'bush'), left = g.hole.jobs.logs.left; Object.assign(g.player, { x: o.x, z: o.z + o.r + 0.6 }); for (let t = 0; t < 30 && o.hp > 0; t += 0.05) g.step(0.05, { yaw: 0, using: true, tool: 3 }); expect(o.hp).toBeLessThanOrEqual(0); expect(g.hole.jobs.logs.left).toBe(left - 1); expect(g.bag.value).toBeGreaterThan(0);
  });
  it('keeps every bush on its hole, out of water and off the tee', () => { const g = createGame(); for (const h of g.holes) for (const o of h.objects) if (o.type === 'bush' || o.type === 'sapling') { expect(h.inside(o.x, o.z), h.def.name).toBe(true); expect(h.surfaceAt(o.x, o.z)).not.toBe(6); if (!h.def.grounds) expect(Math.hypot(o.x - h.def.tee[0], o.z - h.def.tee[1])).toBeGreaterThan(4); } });
});
it('starts afresh, and leaves an old game exactly where it was', () => {
  const m = new Map([[OLD_KEY, '{"v":3,"cash":5}']]), s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; expect(KEY).not.toBe(OLD_KEY);
  const r = loadFrom(s); expect(r.data).toBeNull(); expect(r.notice).toMatch(/scissors/); saveTo(s, createGame()); expect(m.get(OLD_KEY)).toBe('{"v":3,"cash":5}'); expect(loadFrom(s).data).toBeTruthy();
});
