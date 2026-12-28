import { describe, expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { edgeDistance, greenOf, K, MENDS, pondEdge, S } from '../src/sim/hole.js';
import { mendOn, readyForFlag, reachOf, undone } from '../src/sim/mends.js';
import { restore, serialize } from '../src/sim/save.js';
import { BROKEN } from '../src/data/mends.js';

const go = (g, secs, i) => { for (let t = 0; t < secs; t += 0.05) g.step(0.05, { x: 0, z: 0, yaw: g.player.yaw, using: false, ...i }); };
const put = (g, x, z) => { Object.assign(g.player, { x, z, vx: 0, vz: 0 }); go(g, 0.1); };
const type = (g, t) => g.events.filter((e) => e.type === t), find = (h, t) => h.mends.find((o) => o.type === t);
/** Everything on a hole except the cup. */
const nearly = (g, n) => { const h = g.holes[n - 1]; for (const id in h.jobs) if (!['leaves', 'flag'].includes(id)) h.finishJob(id); for (const o of h.objects) o.hp = 0; for (const o of h.mends) if (o.type !== 'cup') mendOn(g, h, o, 99); h.leaves.state.fill(2); h.recount(); h.jobs.leaves.left = 0; go(g, 0.4); return h; };

describe('where things are broken', () => {
  const g = createGame();
  it.each(g.course.holes.map((d) => [d.id, d]))('hole %i has its share, on open ground, in reach', (n, d) => {
    for (const t in BROKEN[n]) expect(t === 'turf' ? d.bare.length : d.mends.filter((m) => m[0] === t).length).toBe(BROKEN[n][t]);
    for (const [t, x, z, , pile] of d.mends) { expect(!!pile).toBe(!!MENDS[t].wood); expect(edgeDistance(d, x, z)).toBeGreaterThan(0); if (d.pond && t !== 'bridge') expect(pondEdge(d.pond, x, z, d.seed)).toBeLessThan(0); if (pile) { expect(edgeDistance(d, ...pile)).toBeGreaterThan(0.5); expect(g.surfaceAt(...pile)).not.toBe(S.WATER); } }
    expect(d.mends.at(-1)[0]).toBe('cup'); if (d.bare.length) expect(g.holes[n - 1].jobs.turf.total).toBeGreaterThan(40 * d.bare.length);
  });
});
it('a sprinkler takes no tool: hold E, get wet, and it works', () => {
  const g = createGame(), h = g.holes[1], o = find(h, 'sprinkler'); put(g, o.x + 1, o.z); expect(g.action).toMatchObject({ id: 'mend', what: 'sprinkler' }); expect(h.progress('sprinklers')).toBe(0);
  go(g, 1.2, { holding: true }); expect(type(g, 'burst')).toHaveLength(1); expect(h.progress('sprinklers')).toBeGreaterThan(0.1); go(g, 1.5, { holding: true }); expect(o.done).toBe(true); expect(type(g, 'mended')).toHaveLength(1); expect(g.cash).toBeGreaterThan(0); expect(h.progress('sprinklers')).toBeCloseTo(0.5, 5);
});
it('wood wants planks first, and one armful does one job', () => {
  const g = createGame(), o = find(g.holes[0], 'fence'); put(g, o.x, o.z); expect(g.action).toMatchObject({ id: 'mend', need: true }); go(g, 4, { holding: true }); expect(o.done).toBe(false);
  put(g, ...o.pile); expect(g.action.id).toBe('planks'); g.step(0.05, { yaw: 0, interact: true }); expect(g.arms).toBe(1); put(g, o.x, o.z); go(g, 3, { holding: true }); expect(o.done).toBe(true); expect(g.arms).toBe(0);
  g.owned.trousers = 1; g.refresh(); const b = find(g.holes[0], 'bench'); put(g, b.x, b.z); go(g, 3, { holding: true }); expect(b.done).toBe(true);
});
it('turf rolls out as you walk over a bare patch, and nothing grows there meanwhile', () => {
  const g = createGame(), h = g.holes[1], [x, z, r] = h.def.bare[0]; expect(h.kind[h.idx(x, z)]).toBe(K.BARE); put(g, x, z + r); expect(g.action.id).toBe('turf'); go(g, 2.4, { yaw: 0, z: 1, holding: true }); expect(h.progress('turf')).toBeGreaterThan(0.2); expect(h.stage[h.idx(x, z)]).toBe(0);
});
it('a mended bridge keeps you dry, and a broken one does not', () => {
  for (const q of createGame().world.bridges.map((b) => b.o)) {
    const g = createGame(), b = g.world.bridges.find((w) => w.o.x === q.x), o = b.o; expect(g.surfaceAt(o.x, o.z)).toBe(S.WATER); expect(g.world.deck(o.x, o.z)).toBeNull(); o.done = true; expect(g.surfaceAt(o.x, o.z)).toBe(S.PATH);
    for (const k of [-1, 1]) { const v = k * (b.l - 0.05), e = [o.x + b.s * v, o.z + b.c * v]; expect(Math.abs(g.world.deck(...e) - g.world.y(...e))).toBeLessThan(0.35); expect(reachOf(o, ...e)).toBeLessThan(MENDS.bridge.r); }
    put(g, o.x - b.s * (b.l + 1), o.z - b.c * (b.l + 1)); go(g, 4, { yaw: Math.atan2(-b.s, -b.c), z: 1 }); expect(Math.hypot(g.player.x - o.x, g.player.z - o.z)).toBeGreaterThan(1.5); expect((g.player.x - o.x) * b.s + (g.player.z - o.z) * b.c).toBeGreaterThan(0);
  }
});
it('the cup is cut last, and that is what finishes a hole', () => {
  const g = createGame(), h = g.holes[0], [x, z] = greenOf(h.def); expect(readyForFlag(h)).toBe(false); put(g, x, z); expect(g.action?.what).toBeUndefined(); expect(undone(h).some((o) => o.type === 'cup')).toBe(false);
  nearly(g, 1); expect(readyForFlag(h)).toBe(true); expect(g.logOf(1).finished).toBe(false); expect(g.percent(1)).toBeLessThan(100); put(g, x, z); expect(g.action).toMatchObject({ id: 'mend', what: 'cup' }); go(g, 3, { holding: true }); expect(g.logOf(1).finished).toBe(true); expect(type(g, 'holedone')).toHaveLength(1);
});
it('mending survives a save, and a hole finished before any of this stays finished', () => {
  const g = createGame(), h = g.holes[1], o = find(h, 'sprinkler'); mendOn(g, h, o, 99); const b = createGame(restore(serialize(g))); expect(b.holes[1].mends.map((q) => q.done)).toEqual(h.mends.map((q) => q.done)); expect(b.holes[1].progress('sprinklers')).toBeCloseTo(0.5, 5);
  const old = JSON.parse(serialize(g)); delete old.log[2].grid.mends; expect(createGame(restore(JSON.stringify(old))).holes[1].progress('sprinklers')).toBe(0);
  nearly(g, 1); put(g, ...greenOf(g.holes[0].def)); go(g, 3, { holding: true }); const c = createGame(restore(serialize(g))); expect(c.logOf(1).finished).toBe(true); expect(c.holes[0].mends.every((q) => q.done)).toBe(true); expect(c.holes[0].overall()).toBeGreaterThan(0.99);
});
it('Nigel mends things and lays turf without being asked, but leaves the cup to you', () => {
  const g = createGame(); g.owned.nephew = 1; g.refresh(); const h = g.holes[1]; put(g, ...h.def.spine[2]); go(g, 170); expect(h.progress('sprinklers')).toBe(1); expect(h.progress('turf')).toBeGreaterThan(0.9); expect(find(h, 'cup').done).toBe(false);
});
it('swinging round with planks catches whoever is behind you, and does no harm', () => {
  const g = createGame(); g.arms = 1; g.player.x = g.grubb.x + 1; g.player.z = g.grubb.z + 1; const cash = g.cash; for (let i = 0; i < 20; i++) g.step(0.05, { yaw: i * 0.4 }); expect(type(g, 'thwack')).toHaveLength(1); expect(g.grubb.say).toBeTruthy(); expect(g.cash).toBe(cash); expect(g.arms).toBe(1);
});
it('can see every last scrap of bare ground, wherever it is', () => {
  const g = createGame(), h = g.holes[4], left = []; for (let c = 0; c < h.kind.length; c++) if (h.kind[c] === K.BARE) left.push(c);
  for (const c of left.slice(0, 40)) { for (const k of left) h.stage[k] = k === c ? 1 : 0; h.recount(); const x = h.x0 + (c % h.W + 0.5) / 4, z = h.z0 + (Math.floor(c / h.W) + 0.5) / 4; expect(h.workNear([K.BARE], x, z + 1, 0), String(c)).not.toBeNull(); }
});
it('lays turf on a scrap right at your feet, not only an arm\'s length ahead', () => {
  const g = createGame(), h = g.holes[4], [bx, bz, br] = h.def.bare[0], at = (c) => [h.x0 + (c % h.W + 0.5) / 4, h.z0 + (Math.floor(c / h.W) + 0.5) / 4]; let keep = -1;
  for (let c = 0; c < h.kind.length; c++) if (h.kind[c] === K.BARE) { const [x, z] = at(c); if (Math.hypot(x - bx, z - bz) > br + 2) continue; if (keep < 0 && Math.hypot(x - bx, z - bz) < 0.4) keep = c; else h.stage[c] = 0; }
  h.recount(); const [x, z] = at(keep); Object.assign(g.player, { x: x + 0.3, z }); g.step(0.05, { yaw: 0, holding: true }); g.step(0.05, { yaw: 0, holding: true }); expect(h.jobs.turf.done).toBe(false); expect(h.stage[keep]).toBe(0);
});
