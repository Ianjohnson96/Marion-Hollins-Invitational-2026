import { describe, expect, it } from 'vitest';
import { money } from '../src/ui/format.js';
import { avoid } from '../src/ui/place.js';
import { HELD } from '../src/render/models.js';
import { onShow } from '../src/render/handtools.js';

it('prices say what they mean and no more', () => { expect(money(11000)).toBe('$11k'); expect(money(5e6)).toBe('$5m'); expect(money(89100)).toBe('$89.1k'); expect(money(1.25e6)).toBe('$1.2m'); expect(money(9999)).toBe('$9,999'); expect(money(4.5)).toBe('$4.5'); });

describe('markers', () => {
  const card = { left: 18, top: 16, right: 280, bottom: 260 }, tab = { left: 920, top: 0, right: 1100, bottom: 122 };
  it('are left alone where nothing is in the way', () => { expect(avoid({ x: 500, y: 300, off: false }, [card, tab])).toEqual({ x: 500, y: 300, off: false }); });
  it('slide out from under the list of jobs by the shortest way', () => { const side = avoid({ x: 270, y: 80, off: false }, [card, tab]), down = avoid({ x: 60, y: 240, off: true }, [card, tab]); expect(side.x).toBeGreaterThan(280); expect(side.y).toBe(80); expect(down.y).toBeGreaterThan(260); expect(down.x).toBe(60); expect(down.off).toBe(true); });
  it('stay on the screen on the right', () => { const p = avoid({ x: 1050, y: 60, off: true }, [card, tab]); expect(p.x).toBeLessThanOrEqual(1050); expect(p.y > 122 || p.x < 920).toBe(true); });
});

it('tools hanging up have nobody holding them', () => {
  const tris = (m) => { let n = 0; m.traverse((o) => { if (o.geometry) n += o.geometry.attributes.position.count; }); return n; }, gloves = (m) => { let n = 0; m.traverse((o) => { const c = o.geometry?.attributes.color; if (c) for (let i = 0; i < c.count; i++) if (c.getZ(i) > c.getX(i) * 2.2 && c.getZ(i) > 0.25 && c.getX(i) < 0.12) n++; }); return n; };
  for (const k of ['rake', 'axe', 'shears', 'scythe', 'hammer', 'scissors']) { const wall = onShow(HELD[k]); expect(tris(wall), k).toBeLessThan(tris(HELD[k]())); expect(gloves(wall), k).toBe(0); expect(gloves(HELD[k]()), k).toBeGreaterThan(0); }
});

it('with the tube fitted, the ticker tape and the trumpeter still get their moment now and then', async () => {
  const { createGame } = await import('../src/sim/game.js'), g = createGame(); g.owned.pipe = 1; g.refresh(); const seen = () => g.events.splice(0).filter((e) => e.type === 'parade');
  g.time = 100; g.toBag(1, 50); expect(seen()).toHaveLength(0); for (let t = 0; t < 120; t += 0.5) { g.time += 0.5; g.toBag(1, 10); } const all = seen(); expect(all).toHaveLength(3); for (const e of all) expect(e.v).toBeGreaterThan(700); const cash = g.cash; expect(cash).toBeCloseTo(50 + 240 * 10);
});
