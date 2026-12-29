import { expect, it } from 'vitest';
import { makeRng } from '../src/sim/rng.js';
import { play } from './bot.js';

// A simulated player who never stops restores the whole course. A person is about a third slower, which makes it about
// four hours. Slow, so it runs once, on fixed dice (the unluckiest of eight sets tried), and everything is read off it.
it('the whole course takes about four hours, with something to buy all the way', () => {
  const real = Math.random; Math.random = makeRng(2); let run; try { run = play({ limit: 6 * 3600 }); } finally { Math.random = real; }
  const { game, done, why, gaps, buys, minutes } = run, total = Object.values(why).reduce((a, b) => a + b, 0), at = (id) => buys.find((b) => b.id === id)?.t / 60, share = (k) => (why[k] ?? 0) / total;
  expect(game.ready()).toBe(true); expect(minutes).toBeGreaterThan(150); expect(minutes).toBeLessThan(215); expect(done).toHaveLength(19);
  // Quick at first, then slower, and never a long wait
  expect(buys[0].t).toBeLessThan(75); expect(buys.filter((b) => b.t < 600).length, 'buys in the first ten minutes').toBeGreaterThan(30); expect(buys.length).toBeGreaterThan(230);
  for (const [gap, t] of gaps) expect(gap, `longest wait for an upgrade, ${Math.round(t / 60)} minutes in`).toBeLessThan(t < 1800 ? 130 : t < 3600 ? 240 : 360);
  // The ladder is climbed in order, and help turns up within the hour
  const climb = ['shears', 'scythe', 'trimmer', 'mower', 'engine', 'kevin', 'ride'].map(at); expect(climb).toEqual([...climb].sort((a, b) => a - b)); expect(at('mower')).toBeGreaterThan(6); expect(at('mower')).toBeLessThan(14); expect(at('kevin')).toBeGreaterThan(28); expect(at('kevin')).toBeLessThan(80);
  // The best toy in the yard has to arrive while there is still something to play with
  expect(at('colossus'), 'the Colossus').toBeLessThan(minutes - 6);
  expect(share('staff'), 'plays itself').toBeLessThan(0.45); expect(share('fare'), 'hire carts are worth having').toBeGreaterThan(0.03); expect(share('fare'), 'and are not the whole game').toBeLessThan(0.45); expect(game.paths).toBeGreaterThan(9);
  // Golf opens after the first hole and a pro shop, and grows into the biggest earner without being the only one
  expect(at('proshop'), 'the pro shop').toBeGreaterThan(done.find((d) => d.hole === 1).at); expect(at('proshop')).toBeLessThan(75); expect(share('fee'), 'golf is worth opening').toBeGreaterThan(0.2); expect(share('fee'), 'and is not the whole game').toBeLessThan(0.6);
}, 280000);
