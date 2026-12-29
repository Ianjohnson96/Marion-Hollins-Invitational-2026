import { describe, expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { gains, comboHints } from '../src/sim/gains.js';
import { pour } from '../src/ui/format.js';
import { change } from '../src/ui/change.js';
import { NODES } from '../src/data/upgrades.js';
import { byId } from '../src/sim/upgrades.js';

const row = (g, id, name) => gains(g, id).find((q) => q.name === name);
describe('before and after', () => {
  it('says how many blades a better cutter takes, now and next', () => {
    const g = createGame(), q = row(g, 'shears', 'Blades a snip'); expect(q).toEqual({ name: 'Blades a snip', from: '8', to: '25' });
  });
  it('says how much more you can carry, in clippings', () => { expect(row(createGame(), 'pockets', 'Carries')).toEqual({ name: 'Carries', from: '30 clippings', to: '80 clippings' }); });
  it('tells the truth: only what the upgrade really changes', () => { expect(row(createGame(), 'pockets', 'Blades a snip')).toBeUndefined(); expect(gains(createGame(), 'quick').map((q) => q.name)).toEqual(['Snips a second']); });
  it('counts what you already own', () => {
    const g = createGame(); g.owned.sharp = 3; g.refresh(); const a = +row(g, 'shears', 'Blades a snip').to; expect(a).toBeGreaterThan(25);
  });
  it('has something to say about most of what is for sale, and never breaks', () => {
    let some = 0; for (const n of NODES) if (n.id !== 'root') {
      const g = createGame(); for (let q = byId.get(n.req); q && q.id !== 'root'; q = byId.get(q.req)) g.owned[q.id] = q.ranks; g.owned[n.id] = n.ranks - 1; g.refresh(); const l = gains(g, n.id); if (l.length) some++;
      expect(l.length).toBeLessThanOrEqual(3); for (const q of l) { expect(q.from, n.id).not.toBe(q.to); expect(`${q.from}${q.to}`, n.id).not.toMatch(/NaN|undefined|Infinity/); }
    }
    expect(some).toBeGreaterThan(NODES.length * 0.65);
  });
});
describe('one line for a level', () => {
  it('puts both numbers in when only the numbers differ', () => { expect(change('Hand cutters bite 12% wider', 'Hand cutters bite 24% wider')).toBe('Hand cutters bite <s>12%</s> <b>24%</b> wider'); });
  it('leaves words alone', () => { expect(change('You walk', 'You ride: faster')).toBe('You ride: faster'); });
  it('marks only the number that moved', () => { expect(change('2 goats eat 0.5 m', '2 goats eat 0.7 m')).toBe('2 goats eat <s>0.5 m</s> <b>0.7 m</b>'); });
});
describe('combos are teased', () => {
  it('names the other half once you own something, but not what they make', () => {
    const g = createGame(), all = NODES.flatMap((n) => comboHints(g, n.id)); expect(all.length).toBeGreaterThan(0);
    const h = all[0]; expect(h.found).toBe(false); expect(h.with.length).toBeGreaterThan(0); expect(h.name).toBeUndefined();
  });
});
describe('a load of coins', () => {
  it('goes on longer and rings more coins for a bigger load, within reason', () => {
    const a = pour(3), b = pour(300), c = pour(3e6), d = pour(1e30); expect(a.secs).toBeGreaterThan(0.3); expect(b.secs).toBeGreaterThan(a.secs); expect(c.coins).toBeGreaterThan(b.coins); expect(d.secs).toBeLessThanOrEqual(2); expect(d.coins).toBeLessThanOrEqual(40);
  });
});
