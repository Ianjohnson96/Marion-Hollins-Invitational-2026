import { afterEach, describe, expect, it, vi } from 'vitest';
import { NODES } from '../src/data/upgrades.js';
import { ALL_REPAIRS } from '../src/data/club.js';
import { COMBOS } from '../src/data/combos.js';
import { byId, deriveStats, levels, nextPrice, nodeState, polish, total, wants } from '../src/sim/upgrades.js';
import { createGame } from '../src/sim/game.js';

afterEach(() => vi.restoreAllMocks());
const all = Object.fromEntries(NODES.map((n) => [n.id, n.ranks])), built = Object.fromEntries(ALL_REPAIRS.map((r) => [r.id, true])), own = (o) => { const g = createGame(); Object.assign(g.owned, o); g.refresh(); return g; };
/** Everything a node needs before it, at one level each. */
const upTo = (id) => { const o = {}; for (let n = byId.get(id); n; n = byId.get(n.req)) o[n.id] = 1; return o; };

describe('a bonus is worth what it says, however much else you own', () => {
  it.each([['throttle', 'mowSpeed', 0.07], ['turbo', 'mowSpeed', 0.07], ['gears', 'mowSpeed', 0.06], ['trolley', 'fees', 0.17], ['trolley', 'fares', 0.17], ['gifts', 'income', 0.09], ['tin', 'income', 0.02], ['trophy', 'income', 0.5], ['royal', 'income', 0.5], ['telly', 'fees', 1], ['pipe', 'price', 0.25], ['compost', 'price', 0.35], ['seats', 'fares', 0.3], ['fees', 'fees', 0.5], ['coffee', 'rate', 0.11], ['whistle', 'comboRate', 0.35], ['biscuits', 'letters', 0.3], ['union', 'staff', 0.5]])('upgrade %s: %s', (id, stat, each) => {
    const r = byId.get(id).ranks, pair = (o) => deriveStats(o, built)[stat], combo = COMBOS.filter((c) => c.of.some(([q]) => q === id)).map((c) => c.of.find(([q]) => q !== id)[0]), rest = { ...all }; for (const q of combo) rest[q] = 0; // Pairs are measured below
    expect(pair({ ...rest, [id]: r }) / pair({ ...rest, [id]: 0 })).toBeCloseTo(1 + each * r, 5);
  });
  it.each([['roof', 'income', 1.1], ['gift', 'income', 1.2], ['paint', 'fees', 1.25], ['lockers', 'crowd', 1.5], ['terrace', 'fees', 1.2], ['shutter', 'fees', 1.15], ['fleet', 'fees', 1.25], ['windows', 'letters', 1.25], ['bench', 'rate', 1.15], ['forge', 'mowSpeed', 1.1], ['kitchen', 'staff', 1.2], ['clock', 'comboRate', 2], ['awning', 'fares', 1.5]])('building work %s: %s', (id, stat, by) => { const without = { ...built }; delete without[id]; expect(deriveStats(all, built)[stat] / deriveStats(all, without)[stat]).toBeCloseTo(by, 5); if (by !== 2 && id !== 'lockers') expect(ALL_REPAIRS.find((r) => r.id === id).gives).toContain(`${Math.round(by * 100 - 100)}%`); });
  it.each([['blackgold', 'price', 1.15], ['reaper', 'comboRate', 1.5], ['teabreak', 'income', 1.05], ['hightea', 'fees', 1.25]])('pair %s: %s', (id, stat, by) => { const s = deriveStats(all, built), t = { ...s }; COMBOS.find((c) => c.id === id).fx(t); expect(t[stat] / s[stat]).toBeCloseTo(by, 5); });
  it('keeps the secret ingredient working once the bag has gone', () => { const g = own({ ...upTo('pipe'), ...upTo('secret') }), sell = (luck) => { vi.spyOn(Math, 'random').mockReturnValue(luck); const was = g.cash; g.toBag(1, 100); return g.cash - was; }; expect(sell(0.01)).toBeCloseTo(sell(0.99) * 2); });
});

describe('what you have outgrown', () => {
  const s = (g, id) => nodeState(g, byId.get(id), Infinity);
  it('stops selling scissor upgrades once there is a mower, until the gold ones', () => { const g = own({ ...upTo('trimmer'), quick: 1 }); for (const id of ['sharp', 'quick', 'lean', 'string']) expect(s(g, id), id).toBe('ready'); g.owned.mower = 1; g.refresh(); for (const id of ['sharp', 'quick', 'lean', 'string']) expect(s(g, id), id).toBe('past'); Object.assign(g.owned, upTo('gilt')); g.refresh(); expect(s(g, 'sharp')).toBe('ready'); });
  it('does the same for handfuls, rakes, blades and bags', () => {
    let g = own(upTo('raker')); expect(s(g, 'grip')).toBe('past'); expect(s(g, 'rake')).toBe('ready'); g = own({ ...upTo('blower'), wrists: 1 }); expect(s(g, 'rake')).toBe('past'); expect(s(g, 'wrists')).toBe('past');
    g = own(upTo('engine')); expect(s(g, 'blade')).toBe('past'); g = own({ ...upTo('pipe'), pockets: 1, bag: 1, stripes: 1, deck: 1 }); for (const id of ['bucket', 'bag', 'arm', 'oats', 'mulch']) expect(['past', 'bud'], id).toContain(s(g, id)); expect(s(g, 'compost')).toBe('ready');
  });
  it('never counts them, saves for them, or holds a station back for them', () => {
    const g = own({ ...upTo('mower') }); g.cash = 30; expect(wants(g).mowing).toBeUndefined(); expect(nextPrice(own(upTo('mower')))).toBeGreaterThan(0); expect(total(g, 'mowing')).toBe(total(createGame(), 'mowing') - 17);
    const big = own({ ...all, sharp: 1, quick: 1, lean: 0, string: 0, gilt: 0 }); expect(levels(big, 'mowing') + 1).toBe(total(big, 'mowing')); expect(polish(big, 'mowing')).toBe(3);
  });
  it('never blocks the way to anything', () => { for (const n of NODES) if (n.past) for (const m of NODES) if (m.req === n.id && !m.past) expect(own({ ...upTo(m.id) }).owned[n.id], m.id).toBe(1); });
});
