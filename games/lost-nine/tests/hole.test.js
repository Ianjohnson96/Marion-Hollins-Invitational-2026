import { describe, expect, it } from 'vitest';
import { HOLES } from '../src/data/holes.js';
import { createHole, JOBS, K, S, greenOf } from '../src/sim/hole.js';

describe.each(HOLES.map((h) => [h.id, h]))('hole %i', (id, def) => {
  const hole = createHole(def, null);
  it('keeps everything the player must reach inside the playable area', () => {
    for (const [x, z] of def.finds) expect(hole.inside(x, z), `find ${x},${z}`).toBe(true);
    for (const o of hole.objects) expect(hole.inside(o.x, o.z), `${o.type} ${o.x},${o.z}`).toBe(true);
    expect(hole.inside(...def.trailer)).toBe(true); expect(hole.inside(0, 1.5)).toBe(true); expect(hole.inside(...greenOf(def))).toBe(true);
    expect(def.finds).toHaveLength(5);
  });
  it('starts overgrown, with real work in every job', () => { expect(hole.overall()).toBeLessThan(0.02); expect(Object.keys(hole.jobs).length).toBeGreaterThan(1); for (const j in hole.jobs) { expect(JOBS[j]).toBeTruthy(); expect(hole.progress(j)).toBeLessThan(0.02); } });
  it('grows the same way every time', () => { expect(Buffer.compare(Buffer.from(createHole(def, null).kind), Buffer.from(hole.kind))).toBe(0); });
});
it('clears cells once, records the mowing direction and never leaves the hole', () => {
  const h = createHole(HOLES[0], null), a = h.clearRect([K.WEED, K.TALL], 0, -6, 0, 2, 1, 9, 1);
  expect(a.cells).toBeGreaterThan(10); expect(h.clearRect([K.WEED, K.TALL], 0, -6, 0, 2, 1, 9, 2).cells).toBe(0);
  expect(h.clearRect([K.WEED], 900, 900, 0, 4, 4, 9, 3).cells).toBe(0); expect(h.progress('weeds')).toBeGreaterThan(0);
});
it('has water only on the pond holes', () => { for (const d of HOLES) expect([...createHole(d, null).surface].includes(S.WATER)).toBe(!!d.pond); });
