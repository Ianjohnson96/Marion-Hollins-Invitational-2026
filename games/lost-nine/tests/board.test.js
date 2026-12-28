import { describe, expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { BOARD } from '../src/data/course.js';
import { ODD } from '../src/data/oddjobs.js';
import { restore, serialize } from '../src/sim/save.js';

const stand = (g) => { g.player.x = BOARD.x - 1.3; g.player.z = BOARD.z; g.step(0.05, { yaw: 0 }); return g; };
const take = (g, id) => { g.board.notes = [g.board.make(id), ...g.board.notes.slice(1)]; return g.board.take(0); };

describe('the jobs board', () => {
  it('has three different jobs on it from the very start, all of them possible with a pair of scissors', () => {
    const g = createGame(), ids = g.board.notes.map((n) => n.id); expect(ids).toHaveLength(3); expect(new Set(ids).size).toBe(3);
    for (const n of g.board.notes) { expect(n.pay).toBeGreaterThan(0); expect(n.n).toBeGreaterThan(0); expect(n.text).not.toMatch(/undefined|NaN|\{/); }
  });
  it('is read by walking up to it', () => { const g = stand(createGame()); expect(g.action.id).toBe('board'); g.step(0.05, { yaw: 0, interact: true }); expect(g.events.some((e) => e.type === 'openboard')).toBe(true); });
  it('counts only what you do after taking the job, pays once in cash, and pins up something new', () => {
    const g = createGame(); g.totals.bags = 9; const job = take(g, 'bags'); expect(g.board.progress()).toBe(0);
    g.totals.bags += job.n - 1; g.board.step(0.3); expect(g.board.now).toBe(job); expect(g.board.progress()).toBeCloseTo((job.n - 1) / job.n);
    const cash = g.cash; g.totals.bags += 1; g.board.step(0.3); expect(g.cash - cash).toBeCloseTo(job.pay); expect(g.board.now).toBe(null); expect(g.events.filter((e) => e.type === 'oddjob')).toHaveLength(1);
    g.board.step(0.3); expect(g.cash - cash).toBeCloseTo(job.pay); expect(g.board.notes).toHaveLength(3); expect(g.board.notes).not.toContain(job);
  });
  it('lets you change your mind for nothing, and keeps the one you put back', () => {
    const g = createGame(), a = g.board.take(0), cash = g.cash, b = g.board.take(1); expect(g.board.now).toBe(b); expect(g.board.notes).toContain(a); expect(g.board.notes).toHaveLength(3); expect(g.cash).toBe(cash); g.board.drop(); expect(g.board.now).toBe(null); expect(g.board.notes).toContain(b);
  });
  it('asks for more, and pays more, as you get quicker', () => {
    const slow = createGame(), quick = createGame(); for (let i = 0; i < 200; i++) { quick.totals.cells += 400; quick.totals.earned += 90; quick.board.step(1); slow.totals.cells += 4; slow.totals.earned += 0.1; slow.board.step(1); }
    const a = slow.board.make('clip'), b = quick.board.make('clip'); expect(b.n).toBeGreaterThan(a.n * 5); expect(b.pay).toBeGreaterThan(a.pay * 20);
  });
  it('does not count its own wages as a reason to pay more', () => { const g = createGame(); for (let i = 0; i < 60; i++) { g.totals.earned += 1; g.board.step(1); } const was = g.board.make('bags').pay; take(g, 'bags').pay = 1e6; g.totals.bags += 99; g.board.step(1); for (let i = 0; i < 30; i++) { g.totals.earned += 1; g.board.step(1); } expect(g.board.make('bags').pay).toBeLessThan(was * 4); });
  it('never asks for what cannot be done', () => {
    const g = createGame(); for (const h of g.holes) { if (h.jobs.leaves) { h.jobs.leaves.done = true; h.jobs.leaves.left = 0; } for (const o of h.objects) o.hp = 0; for (const o of h.mends) o.done = true; g.logOf(h.def.id).finds = [0, 1, 2, 3, 4]; }
    for (const id of ['leaves', 'fell', 'mend', 'finds']) expect(ODD[id].can(g), id).toBe(false); for (let i = 0; i < 20; i++) { g.board.reshuffle(); expect(g.board.notes.every((n) => ODD[n.id].can(g))).toBe(true); }
  });
  it('remembers the job in hand and what else was pinned up', () => {
    const g = createGame(); g.totals.bags = 3; const job = take(g, 'bags'); g.totals.bags += 1; const h = createGame(restore(serialize(g))); expect(h.board.now.id).toBe('bags'); expect(h.board.progress()).toBeCloseTo(1 / job.n); expect(h.board.notes.map((n) => n.id)).toEqual(g.board.notes.map((n) => n.id));
  });
  it('survives a save from before there was a board', () => { const d = restore(serialize(createGame())); delete d.job; expect(createGame(d).board.notes).toHaveLength(3); });
  it('swaps old notes for new ones while nobody is looking, never while you are reading them', () => {
    const g = createGame(); g.player.x = 60; const was = [...g.board.notes]; g.board.step(1); expect(g.board.notes).toEqual(was); g.totals.time += 400; g.board.step(6); expect(g.board.notes).toHaveLength(3); for (const n of was) expect(g.board.notes).not.toContain(n);
    stand(g); const now = [...g.board.notes]; g.totals.time += 400; g.board.step(6); expect(g.board.notes).toEqual(now);
  });
  it('keeps the wage of the job in your pocket up with what you earn', () => { const g = createGame(), job = take(g, 'bags'), was = job.pay; for (let i = 0; i < 200; i++) { g.totals.earned += 50; g.board.step(1); } expect(g.board.now.pay).toBeGreaterThan(was * 50); });
  it('asks for only a sliver of a hole when all you have is scissors', () => { const g = createGame(); expect(g.board.make('hole').n).toBeLessThanOrEqual(2); });
  it('finishes a job on a hole when the hole is finished', () => { const g = createGame(), job = take(g, 'hole'); job.n = 60; g.logOf(job.hole).finished = true; job.from = 90; g.board.step(1); expect(g.board.now).toBe(null); });
});
