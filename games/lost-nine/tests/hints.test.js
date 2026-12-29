import { describe, expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { lesson, suggest } from '../src/ui/hints.js';
import { REPAIRS } from '../src/data/club.js';

const now = (g, o = {}) => ({ moved: 9, ready: 0, shop: g.shopAt(), canLock: true, locked: true, ...o }), text = (q) => q?.html.replace(/<[^>]+>/g, '');

describe('the first few minutes', () => {
  it('teaches one thing at a time, in the order you need them', () => {
    const g = createGame(); expect(lesson(g, now(g, { moved: 0 })).key).toBe('walk'); expect(lesson(g, now(g)).key).toBe('cut'); g.seen.cut = 1; expect(lesson(g, now(g))).toBe(null);
    g.bag.units = g.stats.bag; expect(lesson(g, now(g)).key).toBe('bag'); g.seen.empty = 1; expect(lesson(g, now(g))).toBe(null); g.bag.units = 0;
    g.cash = 100; expect(lesson(g, now(g, { ready: 3 })).key).toBe('shop'); g.seen.shop = 1; expect(lesson(g, now(g, { ready: 3 }))).toBe(null);
  });
  it('talks about scissors while you have scissors', () => { const g = createGame(); expect(text(lesson(g, now(g)))).toMatch(/snip/); expect(text(lesson(g, now(g)))).not.toMatch(/mow/); g.bag.units = g.stats.bag; g.seen.cut = 1; expect(text(lesson(g, now(g)))).toMatch(/hands are full/i); });
});

describe('what to do next', () => {
  const g0 = () => { const g = createGame(); Object.assign(g.seen, { cut: 1, empty: 1, shop: 1, rake: 1, chop: 1, board: 1, auto: 1, map: 1 }); return g; };
  it('always has exactly one short suggestion', () => { for (const cash of [0, 12, 500, 1e6]) { const g = g0(); g.cash = cash; const s = suggest(g, now(g, { ready: cash > 5 ? 2 : 0 })); expect(s.html).toBeTruthy(); expect(text(s).length).toBeLessThan(76); expect(text(s)).not.toMatch(/undefined|NaN/); } });
  it('names the next big thing and how close it is', () => { const g = g0(); g.owned.sharp = 1; g.owned.pockets = 1; g.owned.shoe = g.owned.fork = g.owned.teacup = g.owned.toothbrush = 1; g.refresh(); g.cash = 24; const s = suggest(g, now(g)); expect(text(s)).toMatch(/Garden shears/); expect(s.part).toBeCloseTo(0.5); });
  it('points out each new chore once, and drops it when you have tried it', () => { const g = g0(); delete g.seen.rake; g.totals.time = 200; expect(suggest(g, now(g)).key).toBe('rake'); g.seen.rake = 1; expect(suggest(g, now(g)).key).not.toBe('rake'); delete g.seen.board; expect(suggest(g, now(g)).key).toBe('board'); });
  it('mentions building work you can pay for, and the opening day', () => { const g = g0(), j = REPAIRS.barn?.jobs[0] ?? Object.values(REPAIRS)[0].jobs[0]; g.cash = j.cost * 1.01; for (const h of g.course.holes.slice(0, j.needs)) g.logOf(h.id).finished = true; g.refresh(); expect(suggest(g, now(g)).key).toBe('repair'); for (const h of g.course.holes) g.logOf(h.id).finished = true; g.built.door = true; g.refresh(); expect(suggest(g, now(g)).key).toBe('open'); });
  it('tells you when a hole is nearly there', () => { const g = g0(); g.percent = () => 94; expect(suggest(g, now(g)).key).toBe('nearly'); });
});
