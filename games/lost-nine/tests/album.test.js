import { describe, expect, it } from 'vitest';
import { CHAPTERS, STAMPS } from '../src/data/album.js';
import { FINDS } from '../src/data/letters.js';
import { THINGS } from '../src/data/things.js';
import { STAMP } from '../src/sim/album.js';
import { createGame } from '../src/sim/game.js';
import { restore, serialize } from '../src/sim/save.js';

const run = (g, s = 1) => { for (let i = 0; i < s * 30; i++) g.step(1 / 30, { x: 0, z: 0, yaw: 0, using: false, tool: 1 }); };
const find = (g, n, many = 5) => { g.logOf(n).finds = [0, 1, 2, 3, 4].slice(0, many); };
const of = (g, type) => g.events.filter((e) => e.type === type);

describe('the album', () => {
  it('starts empty, and says nothing', () => { const g = createGame(); run(g); expect(g.album.count).toBe(0); expect(of(g, 'stamp')).toHaveLength(0); expect(of(g, 'chapter')).toHaveLength(0); });

  it('stamps a milestone once, and everything you earn goes up for good', () => {
    const g = createGame(), was = g.stats.income; g.totals.cells = 600; run(g);
    expect(of(g, 'stamp').map((e) => e.id)).toEqual(['cut1']); expect(g.stats.income).toBeCloseTo(was * (1 + STAMP), 6);
    g.events.length = 0; run(g, 2); expect(of(g, 'stamp')).toHaveLength(0); expect(g.album.count).toBe(1);
  });

  it('stamps a hole when all five of its lost things are in', () => {
    const g = createGame(); find(g, 3, 4); run(g); expect(g.album.stamps['set3']).toBeUndefined(); find(g, 3); run(g); expect(g.album.stamps['set3']).toBe(1); expect(of(g, 'stamp').at(-1).name).toContain(g.holes[2].def.name);
  });

  it('uncovers 1987 a chapter at a time as things turn up', () => {
    const g = createGame(); expect(g.album.chapters).toBe(0); find(g, 1, 1); run(g); expect(g.album.chapters).toBe(1); expect(of(g, 'chapter').map((e) => e.i)).toEqual([0]);
    for (let n = 1; n < 20; n++) find(g, n); run(g); expect(g.album.chapters).toBe(CHAPTERS.length);
  });

  it('keeps its stamps and what you have not looked at yet in the save', () => {
    const g = createGame(); g.totals.cells = 600; find(g, 1, 1); run(g); const h = createGame(restore(serialize(g))); expect(h.album.count).toBe(1); expect(h.stats.income).toBeCloseTo(g.stats.income, 6); expect(h.album.fresh).toEqual(g.album.fresh);
    h.events.length = 0; run(h); expect(of(h, 'stamp')).toHaveLength(0); expect(of(h, 'chapter')).toHaveLength(0);
  });

  it('fills itself in quietly for a game that began before there was an album', () => {
    const g = createGame(); g.totals.cells = 30000; g.totals.bags = 30; find(g, 1); const d = JSON.parse(serialize(g)); delete d.album; const h = createGame(restore(JSON.stringify(d))); run(h);
    expect(h.album.count).toBeGreaterThan(4); expect(of(h, 'stamp')).toHaveLength(0); expect(of(h, 'chapter')).toHaveLength(0); expect(of(h, 'album')).toHaveLength(1); expect(h.stats.income).toBeGreaterThan(1.08);
  });

  it('counts what is new until you turn to that page', () => { const g = createGame(); g.totals.cells = 600; run(g); expect(g.album.fresh.stamps).toBe(1); expect(g.album.news).toBe(1); g.album.look('stamps'); expect(g.album.news).toBe(0); });

  it('says how far along every milestone is', () => { const g = createGame(); g.totals.cells = 2100; const q = g.album.list().find((s) => s.id === 'cut2'); expect(q.done).toBe(false); expect(q.part).toBeCloseTo(0.5, 1); });
});

describe('what is in it', () => {
  it('has names and words for every stamp, none used twice', () => { expect(STAMPS.length).toBeGreaterThan(40); expect(new Set(STAMPS.map((s) => s.id)).size).toBe(STAMPS.length); expect(new Set(STAMPS.map((s) => s.name)).size).toBe(STAMPS.length); for (const s of STAMPS) { expect(s.want).toBeGreaterThan(0); expect(s.how.length).toBeGreaterThan(5); expect(s.says.length).toBeGreaterThan(8); } });
  it('has a picture for every lost thing', () => { for (const n in FINDS) { expect(THINGS[n], n).toHaveLength(FINDS[n].length); } });
  it('tells the story in order, and can always be finished', () => { const all = Object.values(FINDS).flat().length; CHAPTERS.forEach((c, i) => { expect(c.at).toBeGreaterThan(i ? CHAPTERS[i - 1].at : 0); expect(c.at).toBeLessThanOrEqual(all * 0.8); expect(c.text.length).toBeGreaterThan(80); }); });
});
