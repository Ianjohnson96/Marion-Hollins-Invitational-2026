import { expect, it } from 'vitest';
import { LIMBS, NODES } from '../src/data/tree.js';
import { HOLES } from '../src/data/holes.js';
import { buy, byId, cost, deriveStats, nodeState } from '../src/sim/upgrades.js';
import { createGame } from '../src/sim/game.js';
import { ICONS } from '../src/ui/icons.js';

it('is well formed', () => {
  expect(new Set(NODES.map((n) => n.id)).size).toBe(NODES.length);
  for (const n of NODES) {
    if (n.id !== 'root') { expect(byId.get(n.req), n.id).toBeTruthy(); expect((byId.get(n.req).hole ?? 1) <= (n.hole ?? 1), `${n.id} opens before its parent`).toBe(true); expect(LIMBS[n.limb]).toBeTruthy(); expect(cost(n, 0)).toBeGreaterThan(0); }
    expect(n.joke.length).toBeGreaterThan(5); expect(ICONS[n.icon], n.icon).toBeTruthy(); expect(n.hole ?? 1).toBeLessThanOrEqual(HOLES.length);
    for (let r = 0; r <= n.ranks; r++) expect(String(n.show(r)), n.id).not.toMatch(/undefined|NaN|null/);
  }
});
it('can be bought in full, and every rank changes something unless it is only for show', () => {
  const g = createGame(); g.open = 9; g.cash = 1e15; let ranks = 0;
  for (let pass = 0; pass < 12; pass++) for (const n of NODES) while (nodeState(g.owned, n, 9, g.cash) === 'ready') {
    const before = JSON.stringify(deriveStats(g.owned)); expect(buy(g, n.id)).toBe(true); ranks++;
    if (!n.cosmetic) expect(JSON.stringify(g.stats), `${n.id} did nothing`).not.toBe(before);
  }
  expect(ranks).toBeGreaterThan(140); for (const n of NODES) expect(nodeState(g.owned, n, 9, g.cash), n.id).toBe('full');
});
it('refuses what you cannot afford, cannot reach or already have', () => {
  const g = createGame(); g.cash = 0; expect(buy(g, 'blade')).toBe(false); g.cash = 1e9; expect(buy(g, 'nothing')).toBe(false);
  const far = NODES.find((n) => n.req && n.req !== 'root'); expect(buy(g, far.id)).toBe(false); const late = NODES.find((n) => n.req === 'root' && n.hole > 1); expect(buy(g, late.id)).toBe(false);
  while (buy(g, 'blade')); expect(g.owned.blade).toBe(byId.get('blade').ranks); const c = g.cash; expect(buy(g, 'blade')).toBe(false); expect(g.cash).toBe(c);
});
