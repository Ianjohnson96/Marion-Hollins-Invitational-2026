import { expect, it } from 'vitest';
import { play } from './bot.js';

// A simulated player goes round all nine. Slow, so it runs once and everything is read off it.
it('all nine holes can be finished at a good pace', () => {
  const { game, out } = play({ holes: 9, limit: 45 * 60 }), mins = out.reduce((a, o) => a + o.minutes, 0);
  for (const o of out) { expect(o.done, `hole ${o.hole}`).toBe(true); expect(o.minutes, `hole ${o.hole}`).toBeGreaterThan(2.5); expect(o.minutes, `hole ${o.hole}`).toBeLessThan(26); expect(o.staff, `hole ${o.hole} plays itself`).toBeLessThan(0.45); }
  expect(out[0].first).toBeLessThan(45); expect(out[0].gap).toBeLessThan(170); for (const o of out) expect(o.gap, `longest wait for an upgrade on hole ${o.hole}`).toBeLessThan(240);
  expect(mins).toBeGreaterThan(55); expect(mins).toBeLessThan(150); expect(Object.values(game.owned).reduce((a, b) => a + b, 0)).toBeGreaterThan(130);
});
