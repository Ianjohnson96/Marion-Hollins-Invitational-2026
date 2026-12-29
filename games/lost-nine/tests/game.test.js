import { describe, expect, it } from 'vitest';
import { createGame, toolsOwned } from '../src/sim/game.js';
import { NODES } from '../src/data/upgrades.js';
import { ALL_REPAIRS } from '../src/data/club.js';
import { frontOf } from '../src/data/course.js';
import { buy } from '../src/sim/upgrades.js';
import { K, S } from '../src/sim/hole.js';
import { restore, serialize } from '../src/sim/save.js';
import { createPutt, puttBonus } from '../src/sim/putting.js';

const go = (g, secs, i) => { for (let t = 0; t < secs; t += 0.05) g.step(0.05, { x: 0, z: 0, yaw: g.player.yaw, using: false, ...i }); };
const put = (g, x, z) => Object.assign(g.player, { x, z, vx: 0, vz: 0 });
const on = (g, n) => { put(g, ...g.course.areas[n - 1].spine[n === g.course.lawn ? 0 : 1]); go(g, 0.1); return g.holes[n - 1]; };
const finish = (g, n) => { const h = g.holes[n - 1]; for (const id in h.jobs) { if (id === 'leaves') { for (let i = 0; i < h.leaves.n; i++) if (h.leaves.state[i] !== 2) { h.leaves.drop(i); g.leafGone(h); } } else if (!h.finishJob(id)) { for (const o of h.objects) o.hp = 0; h.jobs[id].left = 0; } } go(g, 0.3); };
const rich = () => { const g = createGame(); for (const d of g.course.holes) g.logOf(d.id).finished = true; for (const r of ALL_REPAIRS) g.built[r.id] = true; g.refresh(); g.cash = 1e15; for (let k = 0; k < 14; k++) for (const n of NODES) while (buy(g, n.id)); for (const d of g.course.holes) g.logOf(d.id).finished = false; g.count(); g.cash = 0; g.events.length = 0; return g; };
const type = (g, t) => g.events.filter((e) => e.type === t);

it('mowing fills the bag, a full bag stops the mower, and a bin pays', () => {
  const g = createGame(); g.owned.mower = 1; g.refresh(); g.stats.bag = 40; go(g, 8, { z: 1, yaw: 0.9, using: true, tool: 1 }); expect(g.bag.units).toBeGreaterThan(3); expect(g.cash).toBe(0);
  g.bag.units = g.stats.bag; const p = g.hole.overall(); go(g, 3, { z: 1, using: true, tool: 1 }); expect(g.hole.overall()).toBe(p); expect(type(g, 'moan')).toHaveLength(1);
  put(g, g.bin.x, g.bin.z + 1.5); go(g, 0.2); expect(g.bag.units).toBe(0); expect(g.cash).toBeGreaterThan(0);
});
it('lets you walk from any hole to any other, and never out of the woods or into a wall', () => {
  const g = createGame(); for (const h of g.holes) { on(g, h.def.id); for (let i = 0; i < 10; i++) { go(g, 4, { z: 1, yaw: i * 2.1, sprint: true, tool: 2 }); expect(g.world.edge(g.player.x, g.player.z)).toBeGreaterThan(-13); for (const b of g.world.boxes) expect(Math.abs(g.player.x - b.x) < b.hw && Math.abs(g.player.z - b.z) < b.hd).toBe(false); } }
});
it('changes the scorecard as you walk from one hole to the next, with no loading', () => { const g = createGame(); expect(g.at).toBe(g.course.lawn); on(g, 1); expect(g.at).toBe(1); on(g, 2); expect(g.at).toBe(2); expect(type(g, 'enter').map((e) => e.n)).toEqual([1, 2]); });
it('keeps every hole as you left it', () => { const g = createGame(), h = g.holes[3]; h.clearRect([K.WEED, K.TALL], ...h.def.spine[1].slice(0, 2), 0, 4, 4, 9, 1); const p = h.overall(); expect(p).toBeGreaterThan(0); on(g, 1); on(g, 4); expect(g.hole.overall()).toBe(p); });
it('needs a strong enough mower, and says so', () => { const g = createGame(), h = on(g, 3); go(g, 2, { z: 1, using: true, tool: 1 }); expect(h.progress('weeds')).toBe(0); expect(type(g, 'tough')[0]).toMatchObject({ need: 2 }); g.owned.engine = 1; g.refresh(); go(g, 3, { z: 1, yaw: 2, using: true, tool: 1 }); expect(h.progress('weeds')).toBeGreaterThan(0); });
it('hands over tools as they are bought', () => { const g = createGame(); expect(toolsOwned(g)).toEqual([1, 2, 3]); go(g, 1, { tool: 7, using: true }); expect(type(g, 'swing')).toHaveLength(0); expect(toolsOwned(rich())).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); });
it('a long pause or odd input does no harm', () => { const g = createGame(); g.step(30, { yaw: 0, z: 50, x: -50, using: true, tool: 1 }); expect(Number.isFinite(g.player.x + g.player.z + g.cash)).toBe(true); expect(g.player.speed).toBeLessThan(12); });
it('sells each kind of upgrade at its own station, then everything at tees, then anywhere', () => {
  const g = createGame(); for (const limb in g.course.stations) { put(g, ...g.counter(limb)); expect(g.station()).toBe(limb); expect(g.shopAt(limb).d).toBe(0); go(g, 0.1); expect(g.action).toMatchObject({ id: 'shop', limb }); g.events.length = 0; g.step(0.05, { yaw: 0, interact: true }); expect(type(g, 'openshop')[0].limb).toBe(limb); }
  put(g, ...g.counter('mowing')); expect(g.shopAt('club').d).toBeGreaterThan(5); put(g, ...g.course.holes[4].tee); expect(g.station()).toBeNull(); expect(g.shopAt().d).toBeGreaterThan(10);
  g.owned.cuttings = 1; g.refresh(); expect(g.shopAt('leaves').d).toBe(0); put(g, ...g.course.holes[4].spine[3]); expect(g.shopAt().d).toBeGreaterThan(10); g.owned.twig = 1; g.refresh(); expect(g.shopAt('staff').d).toBe(0);
});
it('lets you reach every station on foot, and parks machines where they pin nobody', () => {
  const g = rich(); g.player.tool = 2; expect(g.parked()).toHaveLength(6); expect(createGame().parked()).toEqual([]);
  for (const limb in g.course.stations) { put(g, -2, -1); let t = 0; const [x, z] = g.counter(limb); while (t++ < 400 && g.station() !== limb) { const [ax, az] = g.world.around(g.player.x, g.player.z, x, z); g.step(0.05, { x: 0, z: 1, tool: 2, yaw: Math.atan2(g.player.x - ax, g.player.z - az) }); } expect(g.station(), limb).toBe(limb); }
});
it('has Grubb walk to where you are, talk about what you buy, and never stand in your way', () => {
  const g = createGame(); g.cash = 1e6; put(g, ...g.counter('leaves')); go(g, 14); const [x, z] = g.counter('leaves'); expect(Math.hypot(g.grubb.x - x, g.grubb.z - z)).toBeLessThan(3.5);
  g.owned.mower = 1; g.refresh(); buy(g, 'blade'); expect(g.grubb.say).toMatch(/hammer/); expect(g.grubb.sayFor).toBeGreaterThan(2); for (let i = 0; i < 40; i++) { put(g, g.grubb.x + 0.2, g.grubb.z); go(g, 0.3); expect(Math.hypot(g.grubb.x - g.player.x, g.grubb.z - g.player.z)).toBeGreaterThan(0.5); for (const b of g.world.boxes) expect(Math.abs(g.grubb.x - b.x) < b.hw - 0.2 && Math.abs(g.grubb.z - b.z) < b.hd - 0.2).toBe(false); }
});
it('building work costs money once, takes work, and changes something', () => {
  const g = createGame(); put(g, ...frontOf(g.course.buildings.barn)); go(g, 0.1); expect(g.action).toMatchObject({ id: 'repair', ok: false }); g.step(0.05, { yaw: 0, interact: true }); expect(g.sites).toEqual({});
  g.cash = ALL_REPAIRS.find((r) => r.id === 'doors').cost + 100; go(g, 0.1); g.step(0.05, { yaw: 0, interact: true }); expect(g.cash).toBeCloseTo(100, 0); expect(g.action.id).toBe('build'); go(g, 5, { holding: true }); expect(g.built.doors).toBeUndefined(); go(g, 8, { holding: true }); expect(g.built.doors).toBe(true); expect(g.stats.cart).toBe(1);
  put(g, ...frontOf(g.course.buildings.club)); g.cash = 1e9; go(g, 0.1); for (let i = 0; i < 9; i++) { g.step(0.05, { yaw: 0, interact: true }); go(g, 30, { holding: true }); } expect(g.nextRepair('club').id).toBe('proshop'); // Needs a finished hole
});
it('finishing a hole pays once, opens it, and play goes straight on', () => {
  const g = createGame(); on(g, 1); g.events.length = 0; finish(g, 1); expect(type(g, 'holedone')).toMatchObject([{ n: 1, done: 1, all: false }]); expect(g.done).toBe(1); const x = g.player.x; go(g, 1, { z: 1, yaw: 0 }); expect(g.player.x !== x || g.player.speed > 0).toBe(true);
  g.built.proshop = true; g.refresh(); g.events.length = 0; go(g, 3); expect(type(g, 'holedone')).toHaveLength(0); expect(g.guests.list.length).toBe(2); go(g, 14); expect(type(g, 'cash').some((e) => e.why === 'fee')).toBe(true);
});
it('opens the course when all eighteen are done and the door is fixed', () => { const g = createGame(); for (let n = 1; n <= 18; n++) finish(g, n); expect(g.done).toBe(18); expect(g.ready()).toBe(false); g.built.door = true; expect(g.ready()).toBe(true); });
it('makes the next course a little quicker', () => { const a = createGame(), b = createGame({ courses: 1 }); expect(b.stats.walk).toBeGreaterThan(a.stats.walk); expect(b.stats.income).toBeCloseTo(1.25); });
it('dynamite clears a circle and always goes off', () => { const g = rich(); on(g, 9); go(g, 0.1, { tool: 8, using: true }); expect(g.bombs).toHaveLength(5); go(g, 2.8, { tool: 8 }); expect(g.bombs).toHaveLength(0); expect(type(g, 'boom')).toHaveLength(5); });
it('the biggest machine eats everything in front of it', () => { const g = rich(), h = on(g, 9); g.owned.kevin = 0; g.refresh(); const n = h.objects.filter((o) => o.hp > 0).length; for (const o of h.objects.slice(0, 6)) { put(g, o.x, o.z + 6); g.player.yaw = g.player.mowYaw = 0; go(g, 2, { z: 1, yaw: 0, using: true, tool: 1 }); } expect(h.objects.filter((o) => o.hp > 0).length).toBeLessThan(n); expect(g.bag.units).toBe(0); });
it('staff earn while you stand still, go to other holes, and stay out of walls', () => {
  const g = rich(); on(g, 1); go(g, 40); expect(g.totals.earned).toBeGreaterThan(0); expect(g.holes[0].overall()).toBeGreaterThan(0.05); expect(g.helpers.kevins.length).toBeGreaterThan(20); expect(new Set(g.helpers.kevins.map((k) => k.hole.def.id)).size).toBeGreaterThan(2);
  for (const k of g.helpers.kevins) { expect(Number.isFinite(k.x + k.z)).toBe(true); for (const b of g.world.boxes) expect(Math.abs(k.x - b.x) < b.hw - 0.4 && Math.abs(k.z - b.z) < b.hd - 0.4).toBe(false); }
});
it('Gerald comes when whistled for, from the far end of the course', () => { const g = createGame(); g.owned.gerald = 1; g.refresh(); on(g, 8); g.step(0.05, { yaw: 0, whistle: true }); go(g, 45); expect(Math.hypot(g.trailer.x - g.player.x, g.trailer.z - g.player.z)).toBeLessThan(8); });
it('Gerald never pins the player, wherever he parks', () => {
  const g = createGame(); Object.assign(g.owned, { gerald: 1, follow: 1 }); g.refresh(); const [sx, sz] = g.course.holes[4].spine[3];
  for (const [dx, dz] of [[0.8, 0.6], [0, -1.2], [-1, 0.1], [0.01, 1.1]]) { put(g, sx, sz); Object.assign(g.trailer, { x: sx + dx, z: sz + dz, moving: false }); const yaw = Math.atan2(-dx, -dz); let far = 0; for (let i = 0; i < 100; i++) { g.step(0.05, { yaw, z: 1 }); far = Math.max(far, Math.hypot(g.player.x - sx, g.player.z - sz)); } expect(far).toBeGreaterThan(3); }
});
it('finds and letters pay once', () => { const g = createGame(); put(g, ...g.course.holes[0].finds[0]); go(g, 0.2); const c = g.cash; expect(c).toBeGreaterThan(0); go(g, 0.5); expect(g.cash).toBe(c); expect(g.logOf(1).finds).toEqual([0]); });
it('points at the bag once the next upgrade is sitting in it', () => { const g = createGame(); g.gags.step = () => {}; /* they drop money */ g.cash = 0; go(g, 70); expect(g.bagWorth).toBe(false); g.bag.units = 1; g.bag.value = 500; go(g, 2); expect(g.bagWorth).toBe(true); g.cash = 500; go(g, 2); expect(g.bagWorth).toBe(false); });
it('pays for bunkers on the spot as well as in the bag', () => {
  const g = createGame(); g.owned.loppers = g.owned.sandrake = 1; g.refresh(); const [x, z] = g.course.holes[1].bunkers[0]; put(g, x, z + 1.35); g.events.length = 0; go(g, 3, { yaw: 0, tool: 4, using: true });
  expect(type(g, 'cash').some((e) => e.why === 'skill')).toBe(true); expect(g.bag.value).toBeGreaterThan(0);
});
describe('things that happen', () => {
  const each = ['gopher', 'geese', 'runaway', 'cones', 'dunk'];
  it.each(each)('%s starts, ends by itself, and never undoes any work', (kind) => {
    const g = createGame(); Object.assign(g.owned, { kevin: 2 }); g.refresh(); finish(g, 3); on(g, 3); const before = g.holes[2].stage.reduce((a, b) => a + b, 0); expect(g.shows.start(kind)).toBeTruthy(); g.guests.step = () => {};
    let t = 0; while (g.shows.now && t < 200) { go(g, 1, { yaw: t }); t++; g.shows.next = 999; } expect(g.shows.now).toBeNull(); expect(g.holes[2].stage.reduce((a, b) => a + b, 0)).toBe(before); expect(g.rec.finished).toBe(true); expect(g.helpers.kevins.every((k) => !k.away)).toBe(true);
  });
  it('pays for bonking the gopher, scaring geese and pulling out the cart', () => {
    const g = createGame(); g.owned.loppers = g.owned.hammer = 1; g.refresh(); finish(g, 3); on(g, 3); const pay = (why) => type(g, 'cash').filter((e) => e.why === why).length;
    const q = g.shows.start('gopher'); for (let i = 0; i < 40 && g.shows.now === q; i++) { put(g, q.x, q.z + 1.1); go(g, 0.6, { yaw: 0, tool: 7, using: true }); } expect(pay('bonk')).toBeGreaterThan(2);
    const f = g.shows.start('geese'); go(g, 4); for (const b of f.flock) { put(g, b.x + 1, b.z); go(g, 0.2); } expect(pay('goose')).toBeGreaterThan(5);
    const d = g.shows.start('dunk'); put(g, d.x, d.z); go(g, 4, { holding: true }); expect(pay('thanks')).toBe(1);
  });
  it('sends a boss once the moor is clear, and only once', () => { const g = createGame(); g.owned.loppers = g.owned.hammer = 1; g.refresh(); finish(g, 5); on(g, 5); go(g, 1); const b = g.shows.now; expect(b?.boss).toBe(true); for (let i = 0; i < 200 && g.shows.now === b; i++) { put(g, b.x, b.z + 1.1); go(g, 0.5, { yaw: 0, tool: 7, using: true }); } expect(g.seen.boss).toBe(true); g.shows.next = 999; go(g, 2); expect(g.shows.now).toBeNull(); });
  it('lets Kevin sign a finished hole without spoiling it', () => { const g = createGame(); finish(g, 2); on(g, 2); expect(g.shows.sign()).toBe(true); expect(g.shows.sign()).toBe(false); expect(g.hole.overall()).toBeGreaterThan(0.99); });
});
describe('putting', () => {
  const g = createGame();
  it.each(g.course.holes.map((h) => [h.name, h.id]))('%s can always be finished', (_, n) => { const h = g.holes[n - 1]; for (let k = 0; k < 6; k++) { const p = createPutt(h, () => k / 6); expect(h.inside(p.ball.x, p.ball.z)).toBe(true); let i = 0; while (!p.holed && i++ < 20) { p.hit(Math.atan2(-(p.cup.x - p.ball.x), -(p.cup.z - p.ball.z)), 0.5); for (let t = 0; t < 400 && p.moving; t++) p.step(0.05); expect(h.surfaceAt(p.ball.x, p.ball.z)).not.toBe(S.OUT); } expect(p.holed).toBe(true); } });
  it('a good putt drops', () => { let holed = false; for (let q = 0.2; q < 1; q += 0.02) for (const o of [-0.06, -0.03, 0, 0.03, 0.06]) { const p = createPutt(g.holes[0], () => 0.5), b = p.ball; p.hit(Math.atan2(-(p.cup.x - b.x), -(p.cup.z - b.z)) + o, q); for (let t = 0; t < 400 && p.moving; t++) p.step(0.05); if (p.holed && p.putts === 1) holed = true; } expect(holed).toBe(true); });
  it('pays less for more', () => { for (let i = 2; i <= 6; i++) expect(puttBonus(i)).toBeLessThan(puttBonus(i - 1)); });
});
it('a finished game can be saved and carried on', () => { const g = createGame(); finish(g, 1); g.built.windows = true; const b = createGame(restore(serialize(g))); expect(b.done).toBe(1); expect(b.stats.letters).toBeCloseTo(1.25); });

describe('cart paths and percentages', () => {
  const open = (g, ...legs) => { for (const l of legs) { put(g, ...g.course.legs[l - 1].line[2]); go(g, 0.1); finish(g, g.course.legs[l - 1].id); } };
  it('counts up from nothing to all of it, and only says 100 when a hole is done', () => {
    const g = createGame(); expect(g.percent(1)).toBe(0); expect(g.total()).toBe(0); on(g, 1); const h = g.holes[0], seen = [];
    for (let i = 0; i < 40; i++) { h.clearRect([K.WEED, K.TALL], ...h.def.spine[1].slice(0, 2), 0, 1 + i, 1 + i, 9, i); seen.push(g.percent(1)); } expect([...seen].sort((a, b) => a - b)).toEqual(seen); expect(seen.at(-1)).toBeGreaterThan(10); expect(seen.at(-1)).toBeLessThan(100);
    finish(g, 1); expect(g.percent(1)).toBe(100); expect(g.total()).toBeGreaterThan(0); expect(g.total()).toBeLessThan(12); for (const d of g.course.areas) if (d.id > 1) finish(g, d.id); expect(g.total()).toBe(100);
  });
  it('mows clear with the first mower, pays, and counts as a path, not a hole', () => {
    const g = createGame(); g.owned.mower = 1; g.refresh(); open(g, 1); expect(type(g, 'legdone')).toHaveLength(1); expect(g.paths).toBe(1); expect(g.done).toBe(0); expect(type(g, 'holedone')).toHaveLength(0);
    const p = g.course.legs[1]; put(g, ...p.line[4]); go(g, 0.1); expect(g.at).toBe(p.id); go(g, 4, { z: 1, using: true, tool: 1, yaw: Math.atan2(p.line[4][0] - p.line[9][0], p.line[4][1] - p.line[9][1]) }); expect(g.percent(p.id)).toBeGreaterThan(0);
  });
  it('earns nothing until the hire stand is open, then more for more path, and most for a loop', () => {
    const g = createGame(); open(g, 1, 2); go(g, 30); expect(type(g, 'cash').some((e) => e.why === 'fare')).toBe(false); expect(g.hire.list).toHaveLength(0);
    g.built.hire = true; g.refresh(); go(g, 9); expect(g.hire.list).toHaveLength(2); g.events.length = 0; go(g, 90); expect(type(g, 'cash').filter((e) => e.why === 'fare').length).toBeGreaterThan(1); const two = g.hire.rate();
    open(g, 3, 4); const four = g.hire.rate(); expect(four).toBeGreaterThan(two); open(g, 5, 6, 7, 8, 9); expect(g.hire.rate()).toBeGreaterThan(four); g.events.length = 0; g.stats.hireSpeed = 18; go(g, 150); expect(type(g, 'loop').length).toBeGreaterThan(0);
  });
  it('only uses path that joins up, and stays on it, out of walls', () => {
    const g = createGame(); g.built.hire = true; g.refresh(); open(g, 5); go(g, 5); expect(g.hire.list.every((c) => Math.hypot(c.x, c.z) < 60)).toBe(true); open(g, 1, 2, 3, 4, 10);
    for (let i = 0; i < 120; i++) { go(g, 1); for (const c of g.hire.list) { expect(Number.isFinite(c.x + c.z + c.yaw)).toBe(true); for (const b of g.world.boxes) expect(Math.abs(c.x - b.x) < b.hw && Math.abs(c.z - b.z) < b.hd).toBe(false); } }
  });
  it('keeps the paths through a save', () => { const g = createGame(); open(g, 1, 2); g.built.hire = true; const b = createGame(restore(serialize(g))); expect(b.paths).toBe(2); expect(b.percent(b.course.legs[0].id)).toBe(100); go(b, 9); expect(b.hire.list).toHaveLength(2); expect(type(b, 'legdone')).toHaveLength(0); });
});
