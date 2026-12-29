import { expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { frontOf } from '../src/data/course.js';

const after = (n) => { const g = createGame(); for (let i = 1; i <= n; i++) g.logOf(i).finished = true; g.refresh(); return g; };

it('nowhere pays a fortune to somebody with scissors', () => { const g = after(0), first = g.payOf(g.holes[0]); for (const h of g.holes) expect(g.payOf(h) / first, h.def.name).toBeLessThan(2); });
it('a hole is worth its full price by the time you get to it in order, and always from then on', () => { for (let n = 0; n < 18; n++) { const g = after(n); for (let i = 0; i <= n; i++) expect(g.payOf(g.holes[i]), `hole ${i + 1} after ${n}`).toBe(g.holes[i].def.pay); } });
it('a cart path pays less to cut than the hole beside it', () => { const g = after(18); for (const d of g.course.legs) expect(g.payOf(g.holes[d.id - 1])).toBeLessThan(d.pay * 0.7); });
it('hire carts do not make a fortune out of the last path on the first day', () => { const g = after(0); g.built.hire = true; g.logOf(g.course.legs[17].id).finished = true; g.refresh(); const last = g.hire.fare(18); expect(last).toBeLessThan(g.hire.fare(1) * 2); expect(after(18).hire.fare(18)).toBeGreaterThan(last * 50); });
