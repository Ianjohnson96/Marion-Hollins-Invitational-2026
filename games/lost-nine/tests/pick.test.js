import { describe, expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { K } from '../src/sim/hole.js';
import { pickTool } from '../src/sim/pick.js';
import { suggest } from '../src/ui/hints.js';

/** An empty lawn with one thing in front of you. */
function bare(...ids) {
  const g = createGame(); for (const id of ids) g.owned[id] = 1; g.refresh(); const h = g.hole, L = h.leaves, p = g.player;
  Object.assign(p, { x: 6, z: 12, yaw: 0 }); h.stage.fill(0); for (let i = 0; i < L.n; i++) L.x[i] = 900; for (const o of h.objects) o.hp = 0; g.step(0.01, { yaw: 0 }); return { g, h, L, p };
}
const grow = (h, x, z, kind) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const c = h.idx(x + a / 4, z + b / 4); h.kind[c] = kind; h.stage[c] = 1; } };
describe('the right tool for what is in front of you', () => {
  it('is the cutter for grass, hands for leaves, clippers for brambles', () => {
    const a = bare(); grow(a.h, 6, 10.4, K.WEED); expect(pickTool(a.g, 1.5)).toBe(1);
    const b = bare(); grow(b.h, 6, 10.4, K.BRAMBLE); expect(pickTool(b.g, 1.5)).toBe(3);
    const c = bare(); c.L.x[0] = 6; c.L.z[0] = 10.6; c.L.state[0] = 0; expect(pickTool(c.g, 1.5)).toBe(2);
  });
  it('is the clippers for a bush, even with grass round it', () => { const { g, h } = bare(); grow(h, 6, 10.8, K.WEED); const o = h.objects.find((q) => q.type === 'bush'); Object.assign(o, { hp: 3, x: 6, z: 10.2 }); expect(pickTool(g, 1.8)).toBe(3); });
  it('never offers a tool you have not bought', () => { const { g, h } = bare(); grow(h, 6, 10.4, K.DIRT); expect(pickTool(g, 1.5)).toBe(0); const b = bare('toothbrush'); grow(b.h, 6, 10.4, K.DIRT); expect(pickTool(b.g, 1.5)).toBe(6); });
  it('says nothing when there is nothing to do, and ignores what is behind you', () => { const { g, h } = bare(); expect(pickTool(g, 1.5)).toBe(0); grow(h, 6, 16, K.WEED); expect(pickTool(g, 1.5)).toBe(0); });
  it('leaves you be while the tool in your hand still has something to do', () => { const { g, h, L } = bare(); grow(h, 6, 10.4, K.WEED); L.x[0] = 6; L.z[0] = 10.5; L.state[0] = 0; const best = pickTool(g, 1.5), other = best === 1 ? 2 : 1; expect(pickTool(g, 1.5, other)).toBe(other); expect(pickTool(g, 1.5, 3)).toBe(best); });
  it('ignores a bush across the lawn', () => { const { g, h } = bare(); Object.assign(h.objects.find((q) => q.type === 'bush'), { hp: 3, x: 6, z: 6.5 }); expect(pickTool(g, 1.5)).toBe(0); });
  it('is mentioned once you have a few tools', () => { const g = createGame(); Object.assign(g.seen, { cut: 1, empty: 1, shop: 1, rake: 1, chop: 1, auto: 1, board: 1 }); g.owned.toothbrush = 1; g.refresh(); g.totals.time = 300; const at = { ready: 0, shop: g.shopAt() }; expect(suggest(g, at).key).toBe('pick'); g.seen.pick = 1; expect(suggest(g, at).key).not.toBe('pick'); });
});
