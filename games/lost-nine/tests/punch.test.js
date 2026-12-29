import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { K } from '../src/sim/hole.js';
import { FULL, PILE, PILE_PAY } from '../src/sim/tools.js';

afterEach(() => vi.restoreAllMocks());
const own = (g, ...ids) => { for (const id of ids) g.owned[id] = 1; g.refresh(); return g; }, sum = (g, why) => g.events.filter((e) => e.type === 'cash' && e.why === why).reduce((a, e) => a + e.v, 0);
/** Stand on the lawn with so many leaves at your feet and none anywhere near. */
function heap(n, ...ids) { const g = own(createGame(), 'grip', 'dustpan', 'raker', ...ids), h = g.hole, L = h.leaves; for (let i = 0; i < L.n; i++) { const a = i * 2.4, near = i < n; L.x[i] = near ? g.player.x + Math.cos(a) * 0.4 : g.player.x + 14; L.z[i] = near ? g.player.z + Math.sin(a) * 0.4 : g.player.z; } g.stats.bag = 1e6; return g; }

describe('a full load', () => {
  const load = (part) => { const g = createGame(); g.player.x = g.bin.x; g.player.z = g.bin.z + 1; g.bag.units = g.stats.bag * part; g.bag.value = 100; g.events.length = 0; g.emptyBag(); return g.events.find((e) => e.type === 'empty'); };
  it('pays a bit more than two halves', () => { expect(load(1).v).toBeCloseTo(100 * FULL); expect(load(1).full).toBe(true); expect(load(0.6).v).toBeCloseTo(100); expect(load(0.6).full).toBe(false); expect(FULL).toBeGreaterThan(1.05); });
});

describe('a heap of leaves', () => {
  const scoop = (g) => { g.events.length = 0; for (let i = 0; i < 40; i++) g.step(0.05, { yaw: 0, tool: 2, using: i < 4 }); return g; };
  it('pays extra when you take a big one all at once, and says how big it was', () => { const g = scoop(heap(30)), e = g.events.filter((q) => q.type === 'pile'); expect(e).toHaveLength(1); expect(e[0].n).toBe(30); expect(sum(g, 'pile')).toBeCloseTo(e[0].v); expect(e[0].v).toBeGreaterThan(0); expect(e[0].v).toBeLessThan(g.bag.value * PILE_PAY * 1.6); });
  it('is only a heap from so many leaves up', () => { const g = scoop(heap(PILE - 3)); expect(g.totals.leaves).toBe(PILE - 3); expect(g.events.some((q) => q.type === 'pile')).toBe(false); });
});

describe('a clean cut', () => {
  function snip(luck, tool = 1) { const g = createGame(), h = g.hole, kind = tool === 1 ? [K.WEED, K.TALL] : [K.BRAMBLE], [x, z] = h.nearestWork(kind, g.player.x, g.player.z); g.player.x = x; g.player.z = z + 1; g.step(0.02, { yaw: 0 }); vi.spyOn(Math, 'random').mockReturnValue(luck); g.stats.bag = 1e6; g.events.length = 0; g.bag.value = 0; g.step(0.02, { yaw: 0, using: true, tool, aim: 1 }); return g; }
  it('comes now and then, takes a bigger bite and pays double', () => { const lucky = snip(0.001), plain = snip(0.9), e = lucky.events.find((q) => q.type === 'cut'), f = plain.events.find((q) => q.type === 'cut'); expect(e.clean).toBe(true); expect(f.clean).toBeFalsy(); expect(e.n).toBeGreaterThan(f.n); expect(lucky.bag.value / lucky.bag.units).toBeCloseTo(plain.bag.value / plain.bag.units * 2, 1); });
  it('happens to brambles too', () => { const g = snip(0.001, 3); expect(g.events.some((q) => q.type === 'snip' && q.clean)).toBe(true); });
  it('is not common enough to be the plan', () => { const g = createGame(); g.stats.bag = 1e9; g.album.step = () => {}; /* a stamp works the numbers out afresh */ let n = 0, clean = 0; for (let i = 0; i < 6000; i++) { g.stroke = 0; g.events.length = 0; g.step(0.02, { yaw: i * 0.01, using: true, tool: 1, aim: 1, z: 1 }); for (const e of g.events) if (e.type === 'cut' && e.n) { n++; if (e.clean) clean++; } } expect(n).toBeGreaterThan(150); expect(clean / n).toBeGreaterThan(0.02); expect(clean / n).toBeLessThan(0.14); });
});
