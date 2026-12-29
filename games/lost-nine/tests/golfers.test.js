import { describe, expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { DAYS, STEPS } from '../src/data/golf.js';
import { REPAIRS } from '../src/data/club.js';
import { golfLine, golfOffers } from '../src/sim/golf.js';
import { buy, byId, nodeState } from '../src/sim/upgrades.js';
import { restore, serialize } from '../src/sim/save.js';
import { suggest } from '../src/ui/hints.js';

const open = (...ns) => { const g = createGame(); g.built.windows = g.built.proshop = true; for (const n of ns) g.logOf(n).finished = true; g.refresh(); return g; };
/** Let the golfers play for so many minutes, and add up what they paid to play. */
const take = (g, mins) => { let v = 0; for (let t = 0; t < mins * 60; t += 0.1) { g.time += 0.1; g.guests.step(0.1); for (const e of g.events) if (e.type === 'cash' && e.why === 'fee') v += e.v; g.events.length = 0; } return v; };

it('a finished hole earns what its sign says, wherever you are', () => { const g = open(1), a = g.guests.rate(1); expect(a).toBeGreaterThan(200); const v = take(g, 10) / 10; expect(v).toBeGreaterThan(a * 0.9); expect(v).toBeLessThan(a * 1.15); });
it('an unfinished hole earns nothing', () => { const g = createGame(); expect(g.guests.rate(1)).toBe(0); expect(g.guests.rate()).toBe(0); expect(take(g, 2)).toBe(0); });
it('every hole you open brings more people to the others', () => { const one = open(1).guests.rate(1), g = open(1, 2, 3); expect(g.guests.rate(1)).toBeGreaterThan(one); expect(g.guests.rate()).toBeCloseTo(g.guests.rate(1) + g.guests.rate(2) + g.guests.rate(3)); expect(g.guests.rate(3)).toBeGreaterThan(g.guests.rate(1)); });
it('a full course with every group out still earns what it says', () => { const g = open(...Array.from({ length: 18 }, (_, i) => i + 1)); g.stats.party = 6; g.stats.fees = 4; const a = g.guests.rate(), v = take(g, 6) / 6; expect(v).toBeGreaterThan(a * 0.85); expect(v).toBeLessThan(a * 1.2); expect(g.guests.list.length).toBeLessThanOrEqual(36); });
it('there is somebody to see on a hole as soon as it opens', () => { const g = open(1); g.guests.step(0.1); expect(g.guests.list.length).toBe(2); });

describe('opening for play', () => {
  const shut = (n) => { const g = createGame(); for (let i = 1; i <= n; i++) g.logOf(i).finished = true; g.refresh(); return g; };
  it('takes a finished hole and a pro shop', () => {
    const j = REPAIRS.club.jobs.find((q) => q.id === 'proshop'); expect(j.needs).toBe(1); expect(REPAIRS.club.jobs.indexOf(j)).toBe(1);
    const g = shut(1); expect(g.guests.rate()).toBe(0); expect(take(g, 1)).toBe(0); expect(g.guests.list).toHaveLength(0);
    g.built.proshop = true; g.refresh(); expect(g.guests.rate()).toBeGreaterThan(0); expect(take(g, 1)).toBeGreaterThan(0);
    const none = shut(0); none.built.proshop = true; none.refresh(); expect(none.guests.rate()).toBe(0);
  });
  it('does not sell green fees before there is anywhere to pay them', () => { const g = shut(2), fees = byId.get('fees'); g.owned[fees.req] = 1; g.cash = 1e9; expect(nodeState(g, fees)).toBe('gated'); g.built.proshop = true; expect(nodeState(g, fees)).toBe('ready'); });
  it('says so: golfers are waiting for a pro shop', () => { const g = shut(1); g.totals.time = 3000; Object.assign(g.seen, { rake: 1, chop: 1, auto: 1, board: 1, map: 1 }); g.built.windows = true; expect(suggest(g, { ready: 0, shop: g.shopAt() }).key).toBe('golf'); g.built.proshop = true; g.refresh(); expect(suggest(g, { ready: 0, shop: g.shopAt() }).key).not.toBe('golf'); });
  it('jumps at certain numbers of holes', () => { for (const st of STEPS) { const a = open(...Array.from({ length: st.at - 1 }, (_, i) => i + 1)).guests.rate(1), b = open(...Array.from({ length: st.at }, (_, i) => i + 1)).guests.rate(1); expect(b / a, st.name).toBeGreaterThan(st.by); } });
  it('keeps an old game open that was already past the pro shop', () => { const g = shut(2); Object.assign(g.built, { windows: true, roof: true }); expect(restore(serialize(g)).built.proshop).toBe(true); });
});
describe('who plays today', () => {
  it('starts with everybody, and swaps for nothing', () => { const g = open(1, 2, 3); g.cash = 5; expect(g.day().id).toBe(DAYS[0].id); const d = DAYS.find((q) => q.needs === 2); expect(g.pickDay(d.id)).toBe(true); expect(g.day().id).toBe(d.id); expect(g.cash).toBe(5); expect(restore(serialize(g)).specials.day).toBe(d.id); });
  it('needs the holes, and the pro shop', () => { const g = open(1), last = DAYS[DAYS.length - 1]; expect(g.pickDay(last.id)).toBe(false); const c = createGame(); expect(c.day()).toBeNull(); expect(c.pickDay(DAYS[0].id)).toBe(false); });
  it.each(DAYS.map((d) => [d.id]))('%s changes something, and only while it is on', (id) => { const g = open(...Array.from({ length: 18 }, (_, i) => i + 1)), other = DAYS.find((d) => d.id !== id); Object.assign(g.owned, { kevin: 1 }); g.refresh(); g.pickDay(other.id); const was = JSON.stringify(g.stats); g.pickDay(id); expect(JSON.stringify(g.stats)).not.toBe(was); g.pickDay(other.id); expect(JSON.stringify(g.stats)).toBe(was); });
  it('is asked for at the counter by the clubhouse', () => { const g = open(1), [x, z] = g.course.counter; Object.assign(g.player, { x, z, vx: 0, vz: 0 }); g.step(0.05, { yaw: 0 }); expect(g.action.id).toBe('counter'); g.events.length = 0; g.step(0.05, { yaw: 0, interact: true }); expect(g.events.some((e) => e.type === 'opencounter')).toBe(true); const c = createGame(); Object.assign(c.player, { x, z }); c.step(0.05, { yaw: 0 }); expect(c.action?.id).not.toBe('counter'); });
});
it('nobody pays to play the lawn or a cart path', () => { const g = open(1); g.logOf(g.course.lawn).finished = g.logOf(g.course.legs[0].id).finished = true; g.refresh(); expect(g.guests.rate(g.course.lawn)).toBe(0); expect(g.guests.rate(g.course.legs[0].id)).toBe(0); });
it('the counter lists what would bring in more, and is right about it', () => { const g = open(1, 2); g.owned.biscuits = 1; g.cash = 1e6; g.refresh(); const list = golfOffers(g), o = list.find((q) => q.name === 'Green fees'), was = g.guests.rate(); expect(o).toBeTruthy(); expect(list.map((q) => q.price)).toEqual(list.map((q) => q.price).sort((a, b) => a - b)); buy(g, 'fees'); expect(g.guests.rate() - was).toBeCloseTo(o.gain, 3); expect(golfOffers(createGame())).toEqual([]); });

describe('making golf money obvious', () => {
  const shut = (n) => { const g = open(...Array.from({ length: n }, (_, i) => i + 1)); g.built = {}; g.refresh(); return g; };
  const calm = (g) => { g.totals.time = 3000; Object.assign(g.seen, { rake: 1, chop: 1, auto: 1, board: 1, map: 1, shop: 1 }); return g; }, tip = (g) => suggest(g, { ready: 0, shop: g.shopAt() });
  it('points at the golf page once golfers are paying, until you have read it', () => { const g = calm(open(1)); expect(tip(g).key).toBe('golfpage'); expect(tip(g).html).toMatch(/<kbd>G<\/kbd>/); g.seen.golf = 1; expect(tip(g).key).not.toBe('golfpage'); });
  it('says when you can afford something that makes golfers pay more, and by how much', () => { const g = calm(open(1, 2)); g.seen.golf = 1; g.cash = 3200; const q = tip(g); expect(q.key).toBe('golfmore'); expect(q.html).toMatch(/\$\d+ a minute/); g.cash = 1; expect(tip(g).key).not.toBe('golfmore'); });
  it('sums it up in one line for the corner of the screen', () => { expect(golfLine(shut(0))).toBeNull(); expect(golfLine(shut(1))).toMatchObject({ waiting: true }); expect(golfLine(open(1)).rate).toBeCloseTo(open(1).guests.rate(), 0); });
});
