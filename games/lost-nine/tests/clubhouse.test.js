import { describe, expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { REPAIRS } from '../src/data/club.js';
import { restore, serialize } from '../src/sim/save.js';

const JOBS = REPAIRS.club.jobs.map((j) => j.id), C = createGame().course.buildings.club;
/** A clubhouse mended up to and including a job. */
const upTo = (id) => { const g = createGame(); g.logOf(1).finished = true; for (const j of id ? JOBS.slice(0, JOBS.indexOf(id) + 1) : []) g.built[j] = true; g.refresh(); return g; };
const put = (g, x, z) => { Object.assign(g.player, { x: C.x + x, z: C.z + z, vx: 0, vz: 0 }); }, at = (g) => [g.player.x - C.x, g.player.z - C.z];
/** Walk straight at each point in turn. True if they are all reached. */
const walk = (g, pts, input = {}) => pts.every(([x, z]) => { for (let i = 0; i < 160; i++) { const [a, b] = at(g), d = Math.hypot(x - a, z - b); if (d < 0.25) return true; g.step(0.05, { x: 0, z: 1, tool: 2, ...input, yaw: Math.atan2(a - x, b - z) }); } return false; });
const SHOP = [[3.4, 7], [3.4, 2.4]], LOCKERS = [[3.4, 0], [3.4, -3]], TEA = [[-3.4, -3], [-3.4, 0.4]], HALL = [[0, 7], [0, 2.9]];
describe('the clubhouse', () => {
  it('is shut until there is a pro shop, and then you can walk in', () => { const a = upTo('windows'); put(a, 3.4, 7.5); expect(walk(a, SHOP)).toBe(false); expect(a.indoors()).toBe(false); const g = upTo('proshop'); put(g, 3.4, 7.5); expect(walk(g, SHOP)).toBe(true); expect(g.indoors()).toBe(true); });
  it('opens another room with the lockers, the veranda and the front door', () => {
    for (const [id, was, way] of [['lockers', 'paint', LOCKERS], ['veranda', 'lockers', [...LOCKERS, ...TEA]]]) { const a = upTo(was); put(a, 3.4, 2.4); expect(walk(a, way), `before ${id}`).toBe(false); const g = upTo(id); put(g, 3.4, 2.4); expect(walk(g, way), id).toBe(true); }
    const a = upTo('clock'); put(a, 0, 8); expect(walk(a, HALL)).toBe(false); const g = upTo('door'); put(g, 0, 8); expect(walk(g, HALL)).toBe(true); expect(walk(g, [[1.4, 1.2], [1.4, -0.4], [0, -0.6], [0, -3]])).toBe(true);
  });
  it('has the counter inside, with room to stand at it', () => { const g = upTo('proshop'), [x, z] = g.course.counter; put(g, 3.4, 2.4); expect(walk(g, [[x - C.x, z - C.z]])).toBe(true); g.step(0.05, { yaw: 0 }); expect(g.action?.id).toBe('counter'); expect(g.shopAt().d).toBe(0); });
  it('never asks you to pay for building work while you look round', () => { const g = upTo('proshop'); g.cash = 1e6; put(g, 3.4, 2.8); g.step(0.05, { yaw: 0 }); expect(g.action?.id).not.toBe('repair'); });
  it('keeps mowers and carts out', () => { const g = upTo('proshop'); Object.assign(g.owned, { shears: 1, mower: 1, engine: 1, ride: 1 }); g.built.doors = true; g.refresh(); put(g, 3.4, 2.4); for (let i = 0; i < 40; i++) g.step(0.05, { x: 0, z: 0, yaw: 0, tool: 1, sprint: true }); expect(g.player.cart).toBeLessThan(0.1); expect(g.stats.ride > 0 ? g.player.off : true).toBe(true); });
  it('lets you ride up to the door, get off by itself, and still mow the grass beside it', () => {
    const g = upTo('proshop'); Object.assign(g.owned, { shears: 1, mower: 1, engine: 1, ride: 1 }); g.refresh(); expect(g.stats.ride).toBeGreaterThan(0); put(g, 3.4, 10); expect(walk(g, SHOP, { tool: 1 })).toBe(true); expect(g.player.off).toBe(true);
    put(g, 6, 7.6); g.step(0.05, { yaw: 0, x: 0, z: 0, tool: 1, using: true }); expect(g.player.off).toBe(false);
  });
  it('has a floor to stand on, a step up from the grass', () => { const g = upTo('proshop'); expect(g.world.deck(C.x + 3.4, C.z + 1)).toBeGreaterThan(g.world.y(C.x + 3.4, C.z + 1)); expect(g.world.deck(C.x, C.z + 9)).toBeNull(); });
  it('lets you out again from every room, whatever is built', () => { const g = upTo('door'); put(g, -3.4, 0.4); expect(walk(g, [[-3.4, -3], [3.4, -3], [3.4, 2.4], [3.4, 7]])).toBe(true); expect(g.indoors()).toBe(false); });
  it('leaves a finished lawn finished when an old game is opened', () => { const g = createGame(), lawn = g.holes[g.course.lawn - 1]; g.logOf(g.course.lawn).finished = true; expect(createGame(restore(serialize(g))).percent(g.course.lawn)).toBe(100); expect(lawn.def.grounds).toBe(true); });
  it('never leaves you walled in by an old save', () => {
    for (const x of [-5, 0, 5]) for (const z of [-4, 1, 3]) for (const id of ['windows', 'proshop', 'lockers', 'veranda', 'door']) {
      const g = upTo(id); put(g, x, z); const b = createGame(restore(serialize(g))); b.step(0.05, { yaw: 0 }); if (!b.indoors()) { const [u, v] = at(b); expect(Math.abs(u) > 7 || v > 3.5 || v < -5.3, `${id} ${x} ${z}`).toBe(true); continue; }
      expect(walk(b, at(b)[1] < -1 ? [...(x > 2 ? [[2.4, -4.35]] : []), [3.4, -3], [3.4, 2.4], [3.4, 7]] : at(b)[0] < -2.4 ? [[-4, 0.9], [-3.4, 0.4], [-3.4, -3], [3.4, -3], [3.4, 2.4], [3.4, 7]] : at(b)[0] < 2.4 ? [[1.4, 1.2], [0.8, 2.6], [0, 2.9], [0, 7]] : [[3.4, 2.4], [3.4, 7]]), `${id} ${x} ${z}`).toBe(true);
    }
  });
});
