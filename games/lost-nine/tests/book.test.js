import { describe, expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { frontOf } from '../src/data/course.js';
import { golfPreview } from '../src/sim/golf.js';

const put = (g, x, z) => { g.player.x = x; g.player.z = z; g.player.vx = g.player.vz = 0; }, go = (g, t, input = {}) => { for (let i = 0; i < t * 20; i++) g.step(0.05, { yaw: 0, ...input }); };
const inYard = (cash = 1e6) => { const g = createGame(); g.cash = cash; put(g, -12, 1); return g; };
describe('one book for everything', () => {
  it('sells every kind of upgrade from anywhere in the yard', () => { const g = inYard(); for (const [x, z] of [[-12, 1], [-6, -2], [-17, 8]]) { put(g, x, z); for (const l in g.course.stations) expect(g.shopAt(l).d, `${l} from ${x},${z}`).toBe(0); } });
  it('still wants you to walk to the yard at first', () => { const g = inYard(); put(g, ...g.course.holes[4].tee); for (const l in g.course.stations) expect(g.shopAt(l).d).toBeGreaterThan(10); });
  it('orders building work without the walk, and takes the money once', () => { const g = inYard(1000); expect(g.order('club')).toBe(true); expect(g.cash).toBe(720); expect(g.sites.windows).toBe(0); expect(g.order('club')).toBe(false); expect(g.cash).toBe(720); });
  it('will not take an order from the far side of the course, or for what you cannot pay', () => { const g = inYard(100); expect(g.order('club')).toBe(false); g.cash = 1e6; put(g, ...g.course.holes[4].tee); expect(g.order('club')).toBe(false); expect(g.sites).toEqual({}); });
  it('builds what is ordered by itself, and quicker if you lend a hand', () => {
    const g = inYard(1000); g.order('club'); go(g, 20); expect(g.built.windows).toBeFalsy(); go(g, 25); expect(g.built.windows).toBe(true);
    const q = inYard(1000); q.order('club'); put(q, ...frontOf(q.course.buildings.club)); go(q, 10, { holding: true }); expect(q.built.windows).toBe(true);
  });
  it('leaves the front door for you', () => { const g = inYard(1e9); for (const h of g.course.holes) g.logOf(h.id).finished = true; for (const j of ['windows', 'proshop', 'roof', 'paint', 'lockers', 'veranda', 'terrace', 'clock']) g.built[j] = true; g.refresh(); expect(g.order('club')).toBe(true); go(g, 5); expect(g.sites.door).toBe(0); });
  it('says what golf will be worth before there is any', () => { const g = createGame(); const before = golfPreview(g); expect(before).toBeGreaterThan(100); g.logOf(1).finished = true; g.built.windows = g.built.proshop = true; g.refresh(); expect(golfPreview(g)).toBeCloseTo(g.guests.rate(), 0); });
});

const { bestBuys } = await import('../src/sim/advice.js'); const { byId } = await import('../src/sim/upgrades.js');
describe('best buys', () => {
  it('starts small, and shows what to save for', () => { const g = inYard(6), q = bestBuys(g); for (const o of q.now) expect(o.price).toBeLessThanOrEqual(6); expect(q.now.length).toBeGreaterThan(0); expect(q.soon.length).toBeGreaterThan(0); for (const o of q.soon) expect(o.price).toBeGreaterThan(6); });
  it('never lists ornaments, nor more than two of a kind', () => { const g = inYard(1e5); for (let i = 1; i < 6; i++) g.logOf(i).finished = true; g.refresh(); const { now } = bestBuys(g), n = {}; for (const o of now) if (o.id) { expect(byId.get(o.id).cosmetic).toBeFalsy(); n[o.limb] = (n[o.limb] ?? 0) + 1; } expect(Math.max(...Object.values(n))).toBeLessThanOrEqual(2); });
  it('puts the pro shop at the top when golfers are waiting', () => { const g = inYard(2000); g.logOf(1).finished = true; g.built.windows = true; g.refresh(); expect(bestBuys(g).now[0]).toMatchObject({ building: 'club' }); });
  it('says what each would add from golfers', () => { const g = inYard(1e4); g.logOf(1).finished = true; g.built.windows = g.built.proshop = true; g.refresh(); const all = [...bestBuys(g).now, ...bestBuys(g).soon]; expect(all.some((o) => o.gain > 0)).toBe(true); });
});
