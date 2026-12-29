import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { ODD } from '../src/data/oddjobs.js';
import { ALL_REPAIRS } from '../src/data/club.js';
import { NODES } from '../src/data/upgrades.js';
import { suggest } from '../src/ui/hints.js';
import { damage } from '../src/sim/tools.js';
import { restore, serialize } from '../src/sim/save.js';

afterEach(() => vi.restoreAllMocks());
const own = (o, data) => { const g = createGame(data); Object.assign(g.owned, o); g.refresh(); return g; }, go = (g, secs, i, dt = 0.05) => { for (let t = 0; t < secs; t += dt) g.step(dt, { x: 0, z: 0, yaw: g.player.yaw, using: false, ...i }); };
const at = (g, n) => { const [x, z] = g.holes[n - 1].def.spine[1]; Object.assign(g.player, { x, z, vx: 0, vz: 0 }); go(g, 0.1); return g.holes[n - 1]; }, finishAll = (g) => { for (const d of g.course.holes) g.logOf(d.id).finished = true; g.refresh(); };
const need = (g) => ({ ready: 0, shop: g.shopAt() }), say = (q) => q?.html.replace(/<[^>]+>/g, '');

describe('helpers', () => {
  it('do not get stuck on a thin winding cart path', () => { const g = own({ peace: 1 }), leg = g.course.areas.find((a) => a.path && g.holes[a.id - 1].objects.filter((o) => o.type === 'pothole').length > 3).id, h = at(g, leg); for (const id of ['paths', 'leaves']) if (h.jobs[id]) h.finishJob(id); g.stats.gopher = true; go(g, 90); expect(h.objects.filter((o) => o.type === 'pothole' && o.hp > 0)).toHaveLength(0); });
  it('send drones home with a proper load, not a leaf at a time', () => { const g = own({ kevin: 1, drone: 1 }); g.stats.kevins = 0; let trips = 0, n = 0; const was = g.hole.jobs.leaves.left; for (let i = 0; i < 2400; i++) { const d = g.helpers.drones[0], load = d?.load ?? 0; go(g, 0.05); if (load > 0 && g.helpers.drones[0].load === 0) trips++; } n = was - g.hole.jobs.leaves.left; expect(trips).toBeGreaterThan(1); expect(n / trips).toBeGreaterThan(7); });
  it('all find other work when told to use their initiative and yours is done', () => { const g = own({ kevin: 5, roam: 1 }); g.logOf(1).finished = true; at(g, 1); go(g, 6); expect(g.helpers.kevins.filter((k) => k.idle)).toHaveLength(0); });
});

describe('odd jobs', () => {
  it('never asks for grass where there is none', () => { const g = createGame(); for (const h of g.holes) if (!h.def.path) { h.finishJob('weeds'); if (h.jobs.growth) h.finishJob('growth'); } expect(ODD.clip.can(g)).toBe(false); });
  it('never asks for grass you cannot cut yet', () => { const g = createGame(); for (const h of g.holes) if (h.def.tough <= g.stats.grade) g.logOf(h.def.id).finished = true; expect(ODD.clip.can(g)).toBe(false); });
  it('lets go of a job somebody else has finished', () => { const g = createGame(); g.board.now = { ...g.board.make('bags'), from: 0 }; g.stats.pipe = true; g.events.length = 0; g.board.step(1); expect(g.board.now).toBe(null); expect(g.events.some((e) => e.type === 'oddgone')).toBe(true); expect(g.events.some((e) => e.type === 'oddjob')).toBe(false); });
  it('remembers how far you got when you swap', () => { const g = createGame(), B = g.board; B.notes = [B.make('bags'), B.make('leaves')]; B.take(0); g.totals.bags += 2; const was = B.progress(); expect(was).toBeGreaterThan(0.5); B.take(B.notes.findIndex((n) => n.id === 'leaves')); g.totals.bags += 9; B.take(B.notes.findIndex((n) => n.id === 'bags')); expect(B.progress()).toBeCloseTo(was); B.drop(); B.take(0); expect(B.progress()).toBeCloseTo(was); });
  it('pays the same after a reload', () => { const g = createGame(); for (let i = 0; i < 900; i++) { g.totals.earned += 100; g.totals.time += 1; g.board.step(1); } const was = g.board.make('bags').pay, h = createGame(restore(serialize(g))); for (let i = 0; i < 40; i++) { h.totals.earned += 100; h.board.step(1); } vi.spyOn(Math, 'random').mockReturnValue(0.5); expect(h.board.make('bags').pay).toBeGreaterThan(was * 0.75); });
});

it('the gopher waits for you instead of holding everything else up', () => { const g = createGame(), h = g.holes.find((q) => q.def.moles > 20); at(g, h.def.id); h.finishJob?.('moles'); for (const o of h.objects) if (o.type === 'mole') o.hp = 0; h.jobs.moles.left = 0; h.jobs.moles.done = true; go(g, 0.2); expect(g.shows.now?.boss).toBe(true); [g.player.x, g.player.z] = [0, 0]; go(g, 30); expect(g.shows.now?.boss).toBeFalsy(); expect(g.seen.boss).toBeFalsy(); at(g, h.def.id); go(g, 0.2); expect(g.shows.now?.boss).toBe(true); });

/** As if the hole had been worked on and saved before. */
const h0 = (g) => { g.hole.touched = true; g.hole.changes++; };
describe('saving', () => {
  it('writes down a mole that came straight back', () => { const g = createGame(), h = g.holes.find((q) => q.def.moles > 20); serialize(g); vi.spyOn(Math, 'random').mockReturnValue(0.1); const o = h.objects.find((q) => q.type === 'mole'); h.spareMoles = 5; damage(g, o, 0.5); serialize(g); const m = h.objects.find((q) => q.type === 'mole' && q !== o); const n = h.jobs.moles.left; damage(g, m, 99); expect(createGame(restore(serialize(g))).holes[h.def.id - 1].jobs.moles.left).toBe(n - 1); });
  it('writes down a pile of leaves you have only raked', () => { const g = own({ grip: 1, dustpan: 1, raker: 1 }), L = g.hole.leaves; for (let i = 0; i < 30; i++) { L.x[i] = g.player.x + 0.2 * (i % 5) - 0.4; L.z[i] = g.player.z - 1.8; } g.stats.bag = 0.001; g.bag.units = 1; h0(g); serialize(g); go(g, 1.2, { yaw: 0, using: true, tool: 2 }); go(g, 2); const M = createGame(restore(serialize(g))).hole.leaves, far = [...Array(30).keys()].filter((i) => Math.hypot(M.x[i] - L.x[i], M.z[i] - L.z[i]) > 0.15); expect(g.hole.jobs.leaves.left).toBe(L.n); expect(far).toHaveLength(0); });
  it('does not charge the golfers twice', () => { const g = createGame(); finishAll(g); g.built.proshop = true; g.refresh(); go(g, 60); const fees = (q) => { q.events.length = 0; go(q, 15); return q.events.filter((e) => e.type === 'cash' && e.why === 'fee').length; }; expect(fees(createGame(restore(serialize(g))))).toBeLessThan(4); });
});

it('a longer throw does not cost you the full-load bonus', () => { const g = own({ boots: 1, arm: 3 }); g.player.x = g.bin.x; g.player.z = g.bin.z + 4; go(g, 0.1); g.bag.units = g.stats.bag * 0.6; g.bag.value = 10; g.combo.idle = 0; g.haul(0.05, {}); expect(g.bag.units).toBeGreaterThan(0); g.bag.units = g.stats.bag; g.events.length = 0; g.haul(0.05, {}); expect(g.events.find((e) => e.type === 'empty')?.full).toBe(true); g.bag.units = g.stats.bag * 0.6; g.bag.value = 10; go(g, 3); expect(g.bag.units).toBe(0); });

describe('hints at the very end', () => {
  const done = () => { const g = createGame(); finishAll(g); for (const n of NODES) g.owned[n.id] = n.ranks; for (const r of ALL_REPAIRS) if (r.id !== 'door') g.built[r.id] = true; Object.assign(g.seen, { rake: 1, chop: 1, auto: 1, map: 1, board: 1 }); g.refresh(); for (const h of g.holes) for (const id in h.jobs) h.jobs[id].done = true; vi.spyOn(g, 'percent').mockReturnValue(100); return g; };
  it('saves for the front door, not for another hole', () => { const g = done(); g.cash = 5; expect(say(suggest(g, need(g)))).toMatch(/do the hinges|front door/i); });
  it('leaves you in peace after opening day', () => { const g = done(); g.built.door = true; g.ended = true; expect(say(suggest(g, need(g))) ?? '').not.toMatch(/another hole|Saving/); });
});

it('the same dice always play the same game', async () => {
  const { play } = await import('./bot.js'), { makeRng } = await import('../src/sim/rng.js'), real = Math.random;
  const go = () => { Math.random = makeRng(5); try { const { game, buys } = play({ limit: 420 }); return [game.cash, game.player.x, game.player.z, buys.length, Math.random()]; } finally { Math.random = real; } };
  const first = go(); expect(go()).toEqual(first); expect(go()).toEqual(first);
}, 60000);
