import { expect, it } from 'vitest';
import { LIMBS, NODES } from '../src/data/tree.js';
import { ALL_REPAIRS, REPAIRS } from '../src/data/club.js';
import { FINDS, FINISHED, LETTERS } from '../src/data/letters.js';
import { COURSES, BUILDINGS } from '../src/data/course.js';
import { GRAFTS, GRAFT_AT } from '../src/data/grafts.js';
import { buy, byId, cost, deriveStats, graft, graftOpen, limbLevels, nodeState } from '../src/sim/upgrades.js';
import { createGame } from '../src/sim/game.js';
import { ICONS } from '../src/ui/icons.js';

const free = () => { const g = createGame(); for (const d of g.course.holes) g.logOf(d.id).finished = true; for (const r of ALL_REPAIRS) g.built[r.id] = true; g.refresh(); g.cash = 1e15; return g; };
it('is well formed', () => {
  expect(new Set(NODES.map((n) => n.id)).size).toBe(NODES.length); const repairs = new Set(ALL_REPAIRS.map((r) => r.id));
  for (const n of NODES) {
    if (n.id !== 'root') { expect(byId.get(n.req), n.id).toBeTruthy(); expect((byId.get(n.req).needs ?? 0) <= (n.needs ?? 0), `${n.id} opens before its parent`).toBe(true); expect(LIMBS[n.limb]).toBeTruthy(); expect(cost(n, 0)).toBeGreaterThan(0); }
    expect(n.joke.length).toBeGreaterThan(5); expect(ICONS[n.icon], n.icon).toBeTruthy(); expect(n.needs ?? 0).toBeLessThanOrEqual(18); if (n.repair) expect(repairs.has(n.repair)).toBe(true);
    for (let r = 0; r <= n.ranks; r++) expect(String(n.show(r)), n.id).not.toMatch(/undefined|NaN|null/);
  }
});
it('can be bought in full, and every rank changes something unless it is only for show', () => {
  const g = free(); let ranks = 0; const stat = () => JSON.stringify(deriveStats(g.owned, g.built));
  for (let pass = 0; pass < 14; pass++) for (const n of NODES) while (nodeState(g, n) === 'ready') { const before = stat(); expect(buy(g, n.id)).toBe(true); ranks++; if (!n.cosmetic) expect(stat(), `${n.id} did nothing`).not.toBe(before); }
  expect(ranks).toBeGreaterThan(180); for (const n of NODES) expect(nodeState(g, n), n.id).toBe('full');
});
it('refuses what you cannot afford, cannot reach or already have', () => {
  const g = createGame(); g.cash = 0; expect(buy(g, 'blade')).toBe(false); g.cash = 1e9; expect(buy(g, 'nothing')).toBe(false); expect(buy(g, 'deck')).toBe(false);
  while (buy(g, 'blade')); expect(g.owned.blade).toBe(byId.get('blade').ranks); const c = g.cash; expect(buy(g, 'blade')).toBe(false); expect(g.cash).toBe(c);
  Object.assign(g.owned, { grease: 1, engine: 1, throttle: 1 }); g.refresh(); expect(nodeState(g, byId.get('ride'))).toBe('gated'); g.logOf(1).finished = g.logOf(2).finished = true; g.refresh(); expect(buy(g, 'ride')).toBe(true); expect(g.stats.grade).toBe(3);
});
it('has a mower for every kind of growth and a tool for every job', () => { const s = deriveStats(Object.fromEntries(NODES.map((n) => [n.id, n.ranks]))); expect(s.grade).toBeGreaterThanOrEqual(Math.max(...COURSES[0].holes.map((h) => h.tough))); for (const t of [3, 4, 5, 6, 7, 8]) expect(NODES.some((n) => n.tool === t), `tool ${t}`).toBe(true); });
it('has words for every hole and a place for every building', () => {
  for (const d of COURSES[0].areas) { if (d.path) continue; expect(FINDS[d.id], d.name).toHaveLength(5); expect(FINISHED[d.id]).toBeTruthy(); expect(LETTERS[d.id].length).toBeGreaterThan(3); }
  for (const id in REPAIRS) { expect(BUILDINGS[id]).toBeTruthy(); const c = REPAIRS[id].jobs.map((j) => j.cost); expect([...c].sort((a, b) => a - b)).toEqual(c); }
});

it('lets each limb carry one graft of two, swapped freely, and each does something', () => {
  const g = free(); expect(Object.keys(GRAFTS).sort()).toEqual(Object.keys(LIMBS).sort()); expect(graft(g, 'mowing', 'hare')).toBe(false);
  for (let pass = 0; pass < 14; pass++) for (const n of NODES) while (nodeState(g, n) === 'ready') buy(g, n.id);
  for (const limb in GRAFTS) {
    expect(GRAFTS[limb]).toHaveLength(2); expect(limbLevels(g, limb)).toBeGreaterThan(GRAFT_AT); const seen = new Set([JSON.stringify(g.stats)]);
    for (const q of GRAFTS[limb]) { expect(ICONS[q.icon], q.icon).toBeTruthy(); const cash = g.cash; expect(graft(g, limb, q.id)).toBe(true); expect(graft(g, limb, q.id)).toBe(false); expect(g.cash).toBe(cash); seen.add(JSON.stringify(g.stats)); }
    expect(seen.size, limb).toBe(3); expect(graft(g, limb, 'nothing')).toBe(false);
  }
});
it('opens a graft at the right level', () => { const g = free(); g.owned.blade = 2; g.owned.deck = 3; g.owned.grease = 2; expect(graftOpen(g, 'mowing')).toBe(false); g.owned.stripes = 1; expect(graftOpen(g, 'mowing')).toBe(true); expect(graftOpen(g, 'leaves')).toBe(false); });
