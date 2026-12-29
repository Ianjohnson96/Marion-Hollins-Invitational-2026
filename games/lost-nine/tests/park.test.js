import { describe, expect, it } from 'vitest';
import { createGame } from '../src/sim/game.js';
import { BAYS, BOARD, BUILDINGS, GROUNDS, STATIONS, YARD, spotOf } from '../src/data/course.js';

const big = BAYS.slice(3).map(spotOf), gap = ([x, z, r], b) => Math.hypot(Math.max(0, Math.abs(x - b.x) - b.hw), Math.max(0, Math.abs(z - b.z) - b.hd)) - r;
describe('the big machines park outside', () => {
  it('leaves the middle of the yard clear', () => { for (const s of big) expect(gap(s, YARD)).toBeGreaterThan(0.5); });
  it('stands clear of every building and stall', () => { for (const s of big) for (const b of [...Object.values(BUILDINGS), ...Object.values(STATIONS)]) expect(gap(s, b)).toBeGreaterThan(0); });
  it('stands on bare ground, not up to its axles in weeds', () => { const h = createGame().world.byId(19); for (const [x, z, r] of big) for (let a = 0; a < 6.28; a += 0.4) for (const q of [0, 0.5, 0.95]) { const c = h.idx(x + Math.cos(a) * r * q, z + Math.sin(a) * r * q); if (c >= 0) expect(h.stage[c]).toBe(0); } });
  it('does not park on another machine, the board, or anything you have to find or clear', () => {
    big.forEach(([x, z, r], i) => { big.slice(i + 1).forEach(([a, b, q]) => expect(Math.hypot(x - a, z - b)).toBeGreaterThan(r + q)); for (const [a, b] of [...GROUNDS.finds, [BOARD.x, BOARD.z], ...GROUNDS.objects.map((o) => [o[1], o[2]])]) expect(Math.hypot(x - a, z - b), `${a} ${b}`).toBeGreaterThan(r + 0.8); });
  });
});

const rider = (ride) => { const g = createGame(); Object.assign(g.owned, { shears: 1, scythe: 1, trimmer: 1, mower: 1 }); g.refresh(); g.stats.cutter = 4; g.stats.ride = ride; g.player.tool = 1; g.player.x = -12; g.player.z = 1; return g; };
const wait = (g, t, input = {}) => { for (let i = 0; i < t * 20; i++) g.step(0.05, input); };
const mown = (g) => { const h = g.world.byId(19); h.stage.fill(0); return g; };
describe('you walk into the yard', () => {
  it('leaves a big machine at its stand', () => { const g = mown(rider(3)); wait(g, 1); expect(g.player.off).toBe(true); expect(g.parked()).toContain(4); });
  it('brings the ride-on in with you, which fits', () => { const g = mown(rider(1)); wait(g, 1); expect(g.player.off).toBeFalsy(); });
  it('gives it back at the gate', () => { const g = mown(rider(3)); wait(g, 1); g.player.x = 0; g.player.z = 0; wait(g, 0.2); expect(g.player.off).toBe(false); expect(g.parked()).not.toContain(4); });
  it('sends for it if there is still something to cut in there', () => { const g = rider(3); wait(g, 1); expect(g.player.off).toBe(true); wait(g, 0.3, { using: true }); expect(g.player.off).toBe(false); });
  it('does not when there is nothing left', () => { const g = mown(rider(3)); wait(g, 1); wait(g, 0.3, { using: true }); expect(g.player.off).toBe(true); });
});
