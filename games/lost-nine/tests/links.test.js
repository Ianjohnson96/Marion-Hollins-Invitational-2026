import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/course.js';
import { createGame } from '../src/sim/game.js';
import { JOBS, K, S, jobName } from '../src/sim/hole.js';
import { SEA_Y, createWorld } from '../src/sim/world.js';
import { MARKS } from '../src/render/landmarks.js';
import { TRINKETS } from '../src/ui/trinkets.js';
import { makeRng } from '../src/sim/rng.js';
import { play } from './bot.js';
import { ALL_REPAIRS } from '../src/data/club.js';
import { NODES } from '../src/data/upgrades.js';

describe.each(COURSES.map((c) => [c.name, c]))('%s has something to say about everything', (_, c) => {
  const areas = c.areas.filter((d) => !d.path), W = c.words;
  it('has letters, a last word and five lost things for the lawn and every hole', () => {
    for (const d of areas) { expect(W.letters[d.id], d.name).toHaveLength(4); expect(W.finished[d.id], d.name).toBeTruthy(); expect(W.finds[d.id], d.name).toHaveLength(5); expect(W.things[d.id], d.name).toHaveLength(5); for (const t of W.things[d.id]) expect(TRINKETS[t], `drawing of ${t}`).toBeTruthy(); }
  });
  it('sends letters in order, for more each time', () => { for (const d of areas) W.letters[d.id].forEach((l, i, a) => { if (i) { expect(l.at).toBeGreaterThan(a[i - 1].at); expect(l.cheque).toBeGreaterThan(a[i - 1].cheque); } }); });
  it('tells its story in ten parts, the last while there are still things to find', () => { expect(W.chapters).toHaveLength(10); W.chapters.forEach((q, i, a) => { expect(TRINKETS[q.picture], q.title).toBeTruthy(); if (i) expect(q.at).toBeGreaterThan(a[i - 1].at); }); expect(W.chapters[9].at).toBeLessThan(85); });
  it('has a line for each leg, the gopher, and the way in and out', () => { expect(W.legs.length).toBeGreaterThan(5); expect(W.gopher.length).toBeGreaterThan(5); for (const k of ['year', 'from', 'title', 'closed', 'open', 'end', 'thanks', 'lure', 'mystery', 'lawn']) expect(W[k], k).toBeTruthy(); });
  it('has a landmark of its own on every hole, which somebody has built', () => { const m = c.holes.map((d) => d.landmark); expect(new Set(m).size).toBe(18); for (const q of m) expect(MARKS, q).toContain(q); });
});

describe('the second course', () => {
  const [one, two] = COURSES, next = () => createGame({ courses: 1 });
  it('shares nothing with the first but the lawn and the yard', () => {
    for (const k of ['name', 'landmark', 'note', 'sign']) for (const d of two.holes) expect(one.holes.map((q) => q[k]), `${d.name} ${k}`).not.toContain(d[k]);
    const said = JSON.stringify(one.words); for (const l of Object.values(two.words.finds).flat()) expect(said).not.toContain(l);
    for (const [i, d] of two.holes.entries()) expect(Math.hypot(d.tee[0] - one.holes[i].tee[0], d.tee[1] - one.holes[i].tee[1])).toBeGreaterThan(8);
    expect(two.buildings).toBe(one.buildings); expect(two.lawn).toBe(19);
  });
  it('is where you go next, and the one after that is the first again', () => { expect(next().course).toBe(two); expect(createGame({ courses: 2 }).course).toBe(one); expect(createGame().course).toBe(one); });
  it('has the sea all round it, and dry land wherever you can walk', () => {
    const w = createWorld(two); for (let x = w.x0 + 1; x < w.x0 + w.w - 1; x += 3) for (let z = w.z0 + 1; z < w.z0 + w.h - 1; z += 3) { const e = w.edge(x, z); if (e > -9 && !w.holes.some((h) => h.surfaceAt(x, z) === S.WATER || h.surfaceAt(x, z) === S.BUNKER)) expect(w.y(x, z), `${x},${z}`).toBeGreaterThan(SEA_Y + 0.15); }
    for (const [x, z] of [[w.x0 + 2, 0], [w.x0 + w.w - 3, 0], [0, w.z0 + 2], [0, w.z0 + w.h - 3]]) expect(w.y(x, z)).toBeLessThan(SEA_Y - 1);
  });
  it('has sand to sweep off the grass, which the first never had', () => {
    const g = next(), drifted = g.holes.filter((h) => h.jobs.drifts); expect(drifted.length).toBeGreaterThan(6); expect(createGame().holes.some((h) => h.jobs.drifts)).toBe(false);
    for (const h of drifted) for (let c = 0; c < h.n; c++) if (h.kind[c] === K.DRIFT) expect([S.FAIRWAY, S.GREEN, S.FRINGE]).toContain(h.surface[c]);
  });
  it('sweeps with the tool that does the bunkers, and pays for it', () => {
    const g = next(), h = g.holes.find((q) => q.jobs.drifts), c = h.kind.indexOf(K.DRIFT, h.kind.length >> 1) >= 0 ? h.kind.indexOf(K.DRIFT, h.kind.length >> 1) : h.kind.indexOf(K.DRIFT), x = h.x0 + (c % h.W + 0.5) / 4, z = h.z0 + (Math.floor(c / h.W) + 0.5) / 4;
    g.owned.fork = 1; g.refresh(); g.stats.sander = 2; g.stats.sandWidth = 1.4; g.player.tool = 4; g.player.x = x; g.player.z = z + 1.3; g.player.yaw = 0; const left = h.jobs.drifts.left; for (let i = 0; i < 40; i++) g.step(0.05, { x: 0, z: 0, yaw: 0, using: true }); expect(h.jobs.drifts.left).toBeLessThan(left);
  });
  it('calls things what they are by the sea', () => { const d = two.holes[0]; expect(jobName('leaves', d)).toBe('Seaweed'); expect(jobName('moles', d)).toBe('Sandcastles'); expect(jobName('leaves', one.holes[0])).toBe(JOBS.leaves.name); });
  it('has its own wreckage', () => { const t = (c) => new Set(c.holes.flatMap((d) => d.objects.map((o) => o[0]))), a = t(one); expect([...t(two)].filter((q) => !a.has(q)).length).toBeGreaterThan(4); });
});

describe('the committee is at sea', () => {
  const W = COURSES[1].words, repairs = new Set(ALL_REPAIRS.map((j) => j.id));
  it('nobody is behind the boards, under the leak or inside the door', () => { for (const id of ['windows', 'roof', 'door']) expect(W.notes[id], id).toBeTruthy(); for (const id in W.notes) expect(repairs.has(id), id).toBe(true); });
  it('knows gulls from geese', () => { expect(W.flock).toMatch(/gull/i); expect(COURSES[0].words.flock).toMatch(/geese/i); });
  it('mentions nothing from the other course in what both of them say', () => { for (const n of NODES) expect(`${n.joke} ${n.name}`, n.id).not.toMatch(/Fernhollow|1987|Saltmarram|1962/); });
});

describe('playing Saltmarram', () => {
  it('starts as slowly as the first course, and the first hole can be finished, sand and all', () => {
    const real = Math.random; Math.random = makeRng(2); let run; try { run = play({ data: { courses: 1, legacy: 1 }, limit: 1500 }); } finally { Math.random = real; }
    expect(run.game.course.id).toBe('saltmarram'); const first = run.done.find((d) => d.hole === 1); expect(first).toBeTruthy(); expect(first.at).toBeGreaterThan(10); expect(first.at).toBeLessThan(25); expect(run.game.holes[0].jobs.drifts.done).toBe(true);
  }, 60000);
});
