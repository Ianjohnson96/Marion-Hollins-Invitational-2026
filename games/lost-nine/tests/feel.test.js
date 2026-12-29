import { describe, expect, it } from 'vitest';
import { NODES } from '../src/data/upgrades.js';
import { ALL_REPAIRS } from '../src/data/club.js';
import { CARRY } from '../src/data/ladders.js';
import { byId, buy, deriveStats } from '../src/sim/upgrades.js';
import { createGame } from '../src/sim/game.js';
import { restore, serialize } from '../src/sim/save.js';

const built = Object.fromEntries(ALL_REPAIRS.map((r) => [r.id, true]));
/** The biggest thing one more level changes, as a ratio. Anything switched on counts as enormous. */
function jump(id, r) {
  const o = {}; for (let n = byId.get(byId.get(id).req); n; n = byId.get(n.req)) o[n.id] = 1;
  const a = deriveStats({ ...o, [id]: r - 1 }, built), b = deriveStats({ ...o, [id]: r }, built); let most = 1;
  for (const k in b) { const u = a[k], v = b[k]; if (u === v) continue; if (typeof v !== 'number' || !u || !v) return Infinity; most = Math.max(most, u / v, v / u); } return most;
}
describe('every upgrade is one you can feel', () => {
  it.each(NODES.filter((n) => n.id !== 'root' && !n.cosmetic).map((n) => [n.id, n]))('%s, at every level', (id, n) => { for (let r = 1; r <= n.ranks; r++) expect(jump(id, r), `level ${r}`).toBeGreaterThanOrEqual(1.17); });
  it('doubles what you carry, or nearly, each time', () => { for (let i = 1; i < CARRY.length; i++) expect(CARRY[i].holds / CARRY[i - 1].holds).toBeGreaterThan(1.9); for (const c of CARRY.slice(1)) expect(deriveStats({ [c.id]: 1 }).bag, c.id).toBe(c.holds); });
});
describe('a new toy', () => {
  const g = () => { const q = createGame(); q.cash = 1e5; return q; };
  it('pays half as much again while it is new', () => { const q = g(); buy(q, 'pockets'); expect(q.toy.left).toBeGreaterThan(30); expect(q.toy.id).toBe('pockets'); const fresh = q.payNow(); q.toy.left = 0; expect(fresh / q.payNow()).toBeCloseTo(1.5); });
  it('wears off with work, not with waiting', () => { const q = g(); buy(q, 'pockets'); const was = q.toy.left; for (let i = 0; i < 100; i++) q.step(0.05, { yaw: 0 }); expect(q.toy.left).toBe(was); q.player.working = true; });
  it('is only for the big ones', () => { const q = g(); buy(q, 'sharp'); expect(q.toy.left).toBe(0); });
});
describe('a game saved before the upgrades grew', () => {
  const old = (owned, legacy = 0) => { const q = JSON.parse(serialize(createGame())); q.v = 4; q.owned = { root: 1, ...owned }; q.legacy = legacy; return restore(JSON.stringify(q)); };
  it('keeps at least what you had, and never more than there is', () => { const d = old({ sharp: 6, quick: 1, bag: 5, tin: 20, kevin: 3 }, 8); expect(d.owned.sharp).toBe(byId.get('sharp').ranks); expect(d.owned.quick).toBe(1); expect(d.owned.kevin).toBe(3); expect(d.owned.tin).toBe(byId.get('tin').ranks); expect(d.legacy).toBe(2); for (const id in d.owned) expect(d.owned[id]).toBeLessThanOrEqual(byId.get(id).ranks); });
  it('is only done once', () => { const d = old({ sharp: 3 }); const g2 = createGame(d); expect(restore(serialize(g2)).owned.sharp).toBe(d.owned.sharp); });
});
it('puts the brakes on when you hold E beside something broken, however fast the machine', () => {
  const g = createGame(); Object.assign(g.owned, { mower: 1, engine: 1, ride: 1, gang: 1 }); g.refresh(); const h = g.holes.find((q) => q.mends.some((o) => o.type === 'sprinkler')), o = h.mends.find((q) => q.type === 'sprinkler'), p = g.player;
  Object.assign(p, { x: o.x, z: o.z + 1, vx: 0, vz: 0, tool: 1 }); for (let i = 0; i < 60 && !o.done; i++) g.step(0.05, { z: 1, yaw: 0, holding: true, tool: 1 }); expect(o.done).toBe(true);
});
