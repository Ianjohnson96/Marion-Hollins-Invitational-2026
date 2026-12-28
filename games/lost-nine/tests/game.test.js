import { deriveStats } from '../src/sim/upgrades.js';
import { describe, expect, it } from 'vitest';
import { createGame, toolsOwned } from '../src/sim/game.js';
import { HOLES } from '../src/data/holes.js';
import { NODES } from '../src/data/tree.js';
import { buy } from '../src/sim/upgrades.js';
import { restore, serialize } from '../src/sim/save.js';
import { createPutt, MAX_PUTTS, puttBonus } from '../src/sim/putting.js';

const go = (g, secs, i) => { for (let t = 0; t < secs; t += 0.05) g.step(0.05, { x: 0, z: 0, yaw: 0, using: false, ...i }); };
const rich = (hole) => { const g = createGame(); g.open = 9; g.cash = 1e15; for (let k = 0; k < 12; k++) for (const n of NODES) while (buy(g, n.id)); g.cash = 0; if (hole) g.enter(hole); g.events.length = 0; return g; };
it('mowing fills the bag, a full bag stops the mower, the trailer pays', () => {
  const g = createGame(); go(g, 8, { z: 1, using: true, tool: 1 }); expect(g.bag.units).toBeGreaterThan(3); expect(g.cash).toBe(0);
  g.bag.units = g.stats.bag; const p = g.overall(); go(g, 3, { z: 1, using: true, tool: 1 }); expect(g.overall()).toBe(p); expect(g.events.some((e) => e.type === 'moan')).toBe(true);
  g.player.x = g.trailer.x; g.player.z = g.trailer.z + 1.5; go(g, 0.2, {}); expect(g.bag.units).toBe(0); expect(g.cash).toBeGreaterThan(0);
});
it('cannot be walked out of, in any direction, on any hole', () => { for (const h of HOLES) { const g = createGame(); g.open = 9; g.enter(h.id); for (let i = 0; i < 24; i++) { go(g, 4, { z: 1, yaw: i * 0.9, sprint: true, tool: 2 }); expect(g.hole.edge(g.player.x, g.player.z), `hole ${h.id}`).toBeGreaterThan(-0.35); expect(Number.isFinite(g.player.x)).toBe(true); } } });
it('a long pause or odd input does no harm', () => { const g = createGame(); g.step(30, { yaw: NaN === NaN ? 0 : 1e6, z: 50, x: -50, using: true, tool: 1 }); expect(Number.isFinite(g.player.x + g.player.z + g.cash)).toBe(true); expect(g.player.speed).toBeLessThan(12); g.step(0, { yaw: 0 }); });
it('hands over tools as holes open', () => { const g = createGame(); expect(toolsOwned(g)).toEqual([1, 2]); g.open = 6; expect(toolsOwned(g)).toEqual([1, 2, 3, 4, 5, 6, 7]); expect(toolsOwned(rich())).toContain(8); });
it('dynamite clears a circle, pays once and always goes off', () => { const g = rich(9); go(g, 0.1, { tool: 8, using: true }); expect(g.bombs).toHaveLength(1); go(g, 2.2, { tool: 8 }); expect(g.bombs).toHaveLength(0); const b = g.events.find((e) => e.type === 'boom'); expect(b.n).toBeGreaterThan(20); });
it('staff earn while you stand still, and stay in bounds', () => { const g = rich(1); go(g, 40, {}); expect(g.totals.earned).toBeGreaterThan(0); expect(g.overall()).toBeGreaterThan(0.05); for (const k of [...g.helpers.kevins, ...g.helpers.goats]) expect(g.hole.edge(k.x, k.z)).toBeGreaterThan(-0.6); });
it('Gerald comes when whistled for', () => { const g = rich(1); g.player.z = -5; const d0 = Math.hypot(g.trailer.x - g.player.x, g.trailer.z - g.player.z); g.step(0.05, { yaw: 0, whistle: true }); go(g, 12, {}); expect(Math.hypot(g.trailer.x - g.player.x, g.trailer.z - g.player.z)).toBeLessThan(Math.min(d0, 5)); });
it('finds and letters pay once', () => { const g = createGame(), [x, z] = HOLES[0].finds[0]; g.player.x = x; g.player.z = z; go(g, 0.2, {}); const c = g.cash; expect(c).toBeGreaterThan(0); go(g, 0.5, {}); expect(g.cash).toBe(c); expect(g.rec.finds).toEqual([0]); });
describe('putting', () => {
  const g = createGame();
  it.each(HOLES.map((h) => h.id))('hole %i can always be finished', (n) => { g.enter(n); for (let k = 0; k < 6; k++) { const p = createPutt(g.hole, () => k / 6); expect(g.hole.inside(p.ball.x, p.ball.z)).toBe(true); let i = 0; while (!p.holed && i++ < 20) { p.hit(Math.random() * 6.28, Math.random()); let t = 0; while (p.moving && t++ < 2000) p.step(0.05); expect(p.moving, 'ball stops').toBe(false); } expect(p.holed).toBe(true); expect(p.putts).toBeLessThanOrEqual(MAX_PUTTS); } });
  it('a good putt drops', () => { g.enter(1); let best = 9; for (let q = 0.3; q < 1; q += 0.02) for (const o of [-0.06, -0.03, 0, 0.03, 0.06]) { const p = createPutt(g.hole, () => 0.5), b = p.ball; p.hit(Math.atan2(-(p.cup.x - b.x), -(p.cup.z - b.z)) + o, q); while (p.moving) p.step(0.05); if (p.holed) best = 1; } expect(best).toBe(1); });
  it('pays less for more', () => { for (let i = 2; i <= 6; i++) expect(puttBonus(i)).toBeLessThan(puttBonus(i - 1)); });
});
it('keeps the finish waiting until it has been seen, and clears stray molehills', () => {
  const g = createGame(); g.open = 5; g.enter(5); const moles = g.hole.objects.filter((o) => o.type === 'mole'); g.hole.spareMoles = 0; for (const o of moles.slice(1)) g.damage(o, 99);
  g.hole.jobs.moles.left = 1; g.hole.jobs.moles.total && (g.hole.jobs.moles.total = Math.max(g.hole.jobs.moles.total, 21)); g.step(0.05, { yaw: 0 }); expect(g.hole.objects.filter((o) => o.type === 'mole' && o.hp > 0)).toHaveLength(0);
  for (const id in g.hole.jobs) if (!g.hole.jobs[id].done) { if (id === 'leaves') for (let i = 0; i < g.leaves.n; i++) { g.leaves.state[i] = 2; g.leafGone(); } else g.hole.finishJob(id); } g.step(0.05, { yaw: 0 });
  expect(g.rec.pending).toMatchObject({ n: 5, first: true, last: false }); const b = createGame(restore(serialize(g))); expect(b.rec.pending.bonus).toBeCloseTo(g.rec.pending.bonus, 5);
});
it('says the bag is full again on the next hole', () => { const g = createGame(); g.open = 2; g.bag.units = g.stats.bag; go(g, 40, { using: true, tool: 1 }); g.enter(2); g.bag.units = g.stats.bag; g.events.length = 0; go(g, 1, { using: true, tool: 1 }); expect(g.events.some((e) => e.type === 'moan')).toBe(true); });
it('points at the bag once the next upgrade is sitting in it', () => {
  const g = createGame(); g.enter(1); g.cash = 0; go(g, 70); expect(g.bagWorth).toBe(false);
  g.bag.units = 3; g.bag.value = 500; go(g, 2); expect(g.bagWorth).toBe(true);
  g.cash = 500; go(g, 2); expect(g.bagWorth).toBe(false);
});
it('pays for brambles and bunkers on the spot as well as in the bag', () => {
  const g = createGame(); g.open = 2; g.enter(2); const [x, z] = g.hole.def.bunkers[0]; Object.assign(g.player, { x, z: z + 1.35 }); g.events.length = 0;
  let paid = 0; for (let i = 0; i < 60; i++) { g.step(0.05, { yaw: 0, tool: 4, using: true }); for (const e of g.events) if (e.type === 'cash' && e.why === 'skill') paid += e.v; g.events.length = 0; }
  expect(paid).toBeGreaterThan(0); expect(g.bag.value).toBeGreaterThan(0);
});
it('Gerald never pins the player, wherever he parks', () => {
  const g = createGame(); g.open = 5; g.enter(5); Object.assign(g.owned, { gerald: 1, follow: 1 }); g.stats = deriveStats(g.owned); expect(g.stats.gerald).toBe(2);
  for (const [x, z, tx, tz, yaw] of [[-1.3, -125.8, -0.2, -125.1, Math.atan2(-1.1, -0.7)], [0, -40, 0, -41.2, 0], [0, -40, 0.01, -38.8, Math.PI]]) {
    Object.assign(g.player, { x, z, vx: 0, vz: 0 }); Object.assign(g.trailer, { x: tx, z: tz, moving: false });
    let far = 0; for (let i = 0; i < 100; i++) { g.step(0.05, { yaw, z: 1 }); far = Math.max(far, Math.hypot(g.player.x - x, g.player.z - z)); }
    expect(far, `from ${x},${z}`).toBeGreaterThan(3); expect(g.hole.inside(g.player.x, g.player.z)).toBe(true); expect(g.hole.inside(g.trailer.x, g.trailer.z)).toBe(true);
  }
});
