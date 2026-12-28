import { expect, it } from 'vitest';
import { play } from './bot.js';

// A simulated player restores the whole course. Slow, so it runs once and everything is read off it.
it('the whole course takes a couple of hours, with something to buy all the way', () => {
  const { game, done, why, gaps, buys, minutes } = play({ limit: 4 * 3600 }), at = Object.fromEntries(done.map((d) => [d.hole, d.at])), total = Object.values(why).reduce((a, b) => a + b, 0);
  expect(game.ready()).toBe(true); expect(minutes).toBeGreaterThan(95); expect(minutes).toBeLessThan(175);
  expect(Object.keys(at)).toHaveLength(10); expect(at[1]).toBeGreaterThan(10); expect(at[1]).toBeLessThan(35);
  expect(buys[0].t).toBeLessThan(75); for (const [gap, t] of gaps) expect(gap, `longest wait for an upgrade, ${Math.round(t / 60)} minutes in`).toBeLessThan(t < at[9] * 60 ? 330 : 720);
  expect(why.staff / total, 'plays itself').toBeLessThan(0.45); expect(buys.length).toBeGreaterThan(150);
}, 120000);
