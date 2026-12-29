import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/course.js';
import { createWorld } from '../src/sim/world.js';
import { createHole, JOBS, K, S, greenOf } from '../src/sim/hole.js';

describe.each(COURSES.map((c) => [c.name, c]))('%s', (_course, course) => {
const world = createWorld(course), reach = (x, z) => world.edge(x, z) > -3;
describe.each(world.holes.map((h) => [h.def.name, h]))('%s', (_, hole) => {
  const { def } = hole;
  it('keeps everything the player must reach inside the playable area', () => {
    for (const [x, z] of def.finds) expect(hole.inside(x, z), `find ${x},${z}`).toBe(true);
    for (const o of hole.objects) expect(hole.inside(o.x, o.z), `${o.type} ${o.x},${o.z}`).toBe(true);
    expect(hole.inside(...def.trailer)).toBe(true); expect(def.finds).toHaveLength(def.path ? 0 : 5);
    if (!def.grounds && !def.path) { expect(hole.inside(...def.tee)).toBe(true); expect(hole.inside(...greenOf(def))).toBe(true); }
    for (let i = 0; i < hole.leaves.n; i++) expect(hole.inside(hole.leaves.x[i], hole.leaves.z[i])).toBe(true);
  });
  it('starts overgrown, with real work in every job', () => { expect(hole.overall()).toBeLessThan(0.02); expect(Object.keys(hole.jobs).length).toBeGreaterThan(def.path ? 0 : 1); for (const j in hole.jobs) { expect(JOBS[j]).toBeTruthy(); expect(hole.progress(j)).toBeLessThan(0.02); } });
  it('grows the same way every time', () => { expect(Buffer.compare(Buffer.from(createHole(def, null).kind), Buffer.from(hole.kind))).toBe(0); });
});
it('joins every hole to the lawn and to each other on open ground', () => {
  const main = [course.areas[course.lawn - 1], ...course.holes, course.legs[4]]; for (const a of main) for (const b of main) {
    const r = world.route(...a.trailer, ...b.trailer); expect(r.length).toBeGreaterThan(0);
    for (let i = 1; i < r.length; i++) for (let t = 0; t <= 1; t += 0.25) { const x = r[i - 1][0] + (r[i][0] - r[i - 1][0]) * t, z = r[i - 1][1] + (r[i][1] - r[i - 1][1]) * t; expect(reach(x, z), `${a.name} to ${b.name} at ${x.toFixed(0)},${z.toFixed(0)}`).toBe(true); }
  }
});
it('does not overlap two holes anywhere, and keeps buildings off the paths out', () => {
  const taken = new Set(); let both = 0; for (const h of world.holes) for (let j = 0; j < h.H; j++) for (let i = 0; i < h.W; i++) if (h.surface[j * h.W + i]) { const k = `${h.x0 * 4 + i},${h.z0 * 4 + j}`; if (taken.has(k)) both++; taken.add(k); } expect(both).toBe(0);
  for (const t of course.legs) for (const [x, z] of t.line) for (const b of world.boxes) expect(Math.abs(x - b.x) > b.hw + 0.8 || Math.abs(z - b.z) > b.hd + 0.8, `path through a building at ${x.toFixed(0)},${z.toFixed(0)}`).toBe(true);
});
it('clears cells once and never outside the hole', () => {
  const h = createHole(course.holes[0], null), [x, z] = h.def.spine[1], a = h.clearRect([K.WEED, K.TALL], x, z, 0, 2, 1, 9, 1);
  expect(a.cells).toBeGreaterThan(10); expect(h.clearRect([K.WEED, K.TALL], x, z, 0, 2, 1, 9, 2).cells).toBe(0);
  expect(h.clearRect([K.WEED], 900, 900, 0, 4, 4, 9, 3).cells).toBe(0); expect(h.progress('weeds')).toBeGreaterThan(0);
});
it('has water only on the pond holes', () => { for (const h of world.holes) expect([...h.surface].includes(S.WATER)).toBe(!!h.def.pond); });
it('finds a way round a building', () => { const b = course.buildings.club; let [x, z] = [b.x, b.z - b.hd - 1]; const to = [b.x + 1, b.z + b.hd + 2]; for (let i = 0; i < 400 && Math.hypot(x - to[0], z - to[1]) > 0.3; i++) { const [nx, nz] = world.around(x, z, ...to), d = Math.hypot(nx - x, nz - z); x += (nx - x) / d * 0.1; z += (nz - z) / d * 0.1; expect(Math.abs(x - b.x) < b.hw && Math.abs(z - b.z) < b.hd).toBe(false); } expect(Math.hypot(x - to[0], z - to[1])).toBeLessThan(0.4); });

it('puts every hole a short walk from the next, with nothing but open ground between', () => {
  expect(course.holes).toHaveLength(18);
  for (let n = 1; n < 18; n++) { if (n === 9) continue; const [gx, gz] = greenOf(course.holes[n - 1]), [tx, tz] = course.holes[n].tee; expect(Math.hypot(tx - gx, tz - gz), `green ${n} to tee ${n + 1}`).toBeLessThan(50); }
});
it('routes the cart paths as one loop past every hole, clear of all of them', () => {
  const { legs } = course; expect(legs).toHaveLength(18); const by = Array(19).fill(1e9);
  legs.forEach((l, i) => { const end = l.line.at(-1), next = legs[(i + 1) % 18].line[0]; if (i % 9 !== 8) expect(Math.hypot(end[0] - next[0], end[1] - next[1]), `${l.name} meets the next`).toBeLessThan(3); for (const [x, z] of l.line) for (const h of course.holes) by[h.id] = Math.min(by[h.id], Math.hypot(x - h.tee[0], z - h.tee[1])); });
  for (let n = 1; n <= 18; n++) expect(by[n], `hole ${n} tee to a path`).toBeLessThan(22);
});
});
