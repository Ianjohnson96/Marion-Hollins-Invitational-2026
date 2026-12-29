import { expect, test } from 'vitest';
import { dayAt, PARTS } from '../src/sim/day.js';
import { createGame } from '../src/sim/game.js';
import { K } from '../src/sim/hole.js';
import { STRIPE_MAX } from '../src/sim/tools.js';

test('the day goes round, changes smoothly and never jumps in or out of rain', () => {
  const seen = new Set(); let was = dayAt(0), wet = 0, bows = 0;
  for (let s = 1; s < 9000; s++) { const d = dayAt(s); seen.add(d.now); expect(Math.abs(d.rain - was.rain)).toBeLessThan(0.2); expect(Math.abs(d.bow - was.bow)).toBeLessThan(0.2); if (d.now === was.now) expect(Math.abs(d.k - was.k)).toBeLessThan(0.05); else expect(was.k).toBeGreaterThan(0.99); wet += d.rain > 0.5 ? 1 : 0; bows += d.bow > 0.5 ? 1 : 0; was = d; }
  expect([...seen].sort()).toEqual([...PARTS].sort()); expect(was.day).toBeGreaterThan(5); expect(wet).toBeGreaterThan(300); expect(wet).toBeLessThan(9000 * 0.15); expect(bows).toBeGreaterThan(100);
});

const patch = () => { const g = createGame(); const h = g.hole; h.objects.length = 0; for (let i = 0; i < h.kind.length; i++) if (h.surface[i] && h.surface[i] !== 6) { h.kind[i] = K.WEED; h.stage[i] = 1; } g.shows.next = g.gags.next = 1e9; g.stats.bag = 1e9; g.stats.cutPower = 9; g.stats.cutter = 4; g.album.step = () => {}; /* a stamp works the numbers out afresh */ return g; };
const drive = (g, seconds, yaw) => { const out = []; for (let t = 0; t < seconds; t += 1 / 30) { g.step(1 / 30, { x: 0, z: 1, yaw: typeof yaw === 'function' ? yaw(t) : yaw, using: true }); out.push(...g.events.splice(0)); } return out.filter((e) => e.type === 'stripe'); };

test('straight unbroken mowing makes clean stripes that count up and pay a little more', () => {
  const g = patch(), got = drive(g, 22, g.hole.def.turn); expect(got.length).toBeGreaterThan(1); expect(got[1].n).toBe(2); expect(got[1].v).toBeGreaterThan(got[0].v); for (const e of got) expect(e.n).toBeLessThanOrEqual(STRIPE_MAX);
});
test('weaving about earns no stripe and costs nothing', () => {
  const g = patch(), cash = g.cash; expect(drive(g, 8, (t) => g.hole.def.turn + Math.sin(t * 5) * 1.2)).toHaveLength(0); expect(g.cash).toBeGreaterThanOrEqual(cash);
});
