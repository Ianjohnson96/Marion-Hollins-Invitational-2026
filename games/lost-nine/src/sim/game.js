import { PLAN, ROOMS, roomAt } from '../data/clubhouse.js';
import { DAYS, dayOf } from '../data/golf.js';
import { BAYS, BOARD, COURSES, frontOf, spotOf } from '../data/course.js';
import { LETTERS } from '../data/letters.js';
import { REPAIRS } from '../data/club.js';
import { MENDS, greenOf, JOBS, OBJECTS, S, doneAt } from './hole.js';
import { stepMends, swingPlanks } from './mends.js';
import { createWorld, WOODS } from './world.js';
import { stepLeaves } from './leaves.js';
import { createHelpers, stepHelpers } from './helpers.js';
import { createShows } from './shows.js';
import { createGags } from './gags.js';
import { createGuests } from './guests.js';
import { createHire } from './carts.js';
import { createMechanic } from './mechanic.js';
import { createAlbum } from './album.js';
import { createBoard } from './board.js';
import { FULL, MOW, blasts, DECK, objectsNear, pickUp, pull, damage, useTool } from './tools.js';
import { deriveStats, nextPrice } from './upgrades.js';
import { clamp, lerp, turn } from './rng.js';
import { CUTTERS, ON_WHEELS, byHand } from '../data/ladders.js';

export { toolsOwned, leafModes } from './tools.js';
const ALONE = /** how fast a job goes with nobody helping, against one person hammering */ 0.22, AHEAD = 2, PATH_PAY = 0.45, HOLE_BONUS = 150, LEG_BONUS = 45, LAWN = 1.33, FIND_PAY = 12, /** how close to a station, or to a locker, counts as being there */ STATION_NEAR = 2.9, LOCKER_NEAR = 6, CART = [0, 8.5, 11.5];

/** How much brisker you step out behind a mower with nothing to sit on. */
const PUSH = 1.25;
/** With the tube fitted nothing is ever emptied, so whoever celebrates that does it every so many seconds instead. */
const PARADE = 40;
export function createGame(data = null) {
  const courses = data?.courses ?? 0, course = COURSES[courses % COURSES.length], log = data?.log ?? {}, world = createWorld(course, log);
  // Somewhere that has since had a wall put round it is no place to wake up.
  const club = course.buildings.club, [ox, oz] = data?.spot ?? course.start, room = roomAt(ox - club.x, oz - club.z), shut = Math.abs(ox - club.x) < PLAN.x + 0.4 && oz - club.z > PLAN.back - 0.4 && oz - club.z < PLAN.front + 0.4 && !(room && data?.built?.[ROOMS[room].job]), [sx, sz] = shut ? course.start : [ox, oz];
  const game = {
    world, course, holes: world.holes, courses,
    cash: data?.cash ?? 0, owned: { root: 1, ...(data?.owned ?? {}) }, built: data?.built ?? {}, /** the special fitted at each station */ specials: data?.specials ?? {}, /** building work paid for: { id: seconds done } */ sites: data?.sites ?? {},
    stats: deriveStats({}), at: clamp(data?.at ?? course.lawn, 1, world.holes.length), done: 0,
    bag: { units: 0, value: 0, ...(data?.bag ?? {}) }, combo: { level: 0, idle: 9 }, /** the newest big thing from the yard, and how many seconds of work it stays exciting for */ toy: { id: '', left: 0 },
    /** per hole: { finished, finds, letters, jobsDone, putt, grid, leaves } */
    log, totals: { earned: 0, time: 0, cells: 0, bags: 0, leaves: 0, putts: 0, golfers: 0, bonks: 0, geese: 0, ...(data?.totals ?? {}) },
    /** levels of the biscuit tin from courses before this one */ legacy: data?.legacy ?? 0, seen: data?.seen ?? {}, ended: data?.ended ?? false,
    time: 0, /** an armful of planks */ arms: 0, /** the broken thing in reach */ mend: /** @type {any} */ (null), mending: /** @type {any} */ (null), rolling: false, events: /** @type {any[]} */ ([]), helpers: createHelpers(), shows: /** @type {any} */ (null), guests: /** @type {any} */ (null), hire: /** @type {any} */ (null), /** Grubb, who runs the yard */ grubb: /** @type {any} */ (null), /** the club album */ album: /** @type {any} */ (null), /** the jobs board */ board: /** @type {any} */ (null), paths: 0,
    player: { x: sx, z: sz, vx: 0, vz: 0, yaw: data?.yaw ?? 0.95, tool: 1, leafMode: 0, mowYaw: data?.yaw ?? 0.95, load: 0, working: false, speed: 0, cart: 0 },
    /** Gerald and his cart. The bins on each hole are always there; Gerald is the one that comes to you. */
    trailer: { x: 0.6, z: 8.2, yaw: 0.4, path: /** @type {number[][]} */ ([]), moving: false },
    cool: 0, stroke: 0, straight: 0, lastYaw: 0, bombs: /** @type {any[]} */ ([]), site: /** @type {any} */ (null), action: /** @type {any} */ (null), jobLook: 0,

    get hole() { return this.holes[this.at - 1]; },
    get leaves() { return this.hole.leaves; },
    logOf(n) { return (this.log[n] ??= { finished: false, finds: [], letters: 0 }); },
    get rec() { return this.logOf(this.at); },
    refresh() { this.stats = deriveStats(this.owned, this.built, this.courses, this.specials, this.legacy, this.album?.count ?? 0); this.world?.open(this.built); this.count(); },
    count() { this.done = this.course.holes.filter((d) => this.logOf(d.id).finished).length; this.paths = this.course.legs.filter((d) => this.logOf(d.id).finished).length; },
    /** How far along a hole is, and the whole course, as whole percents. 100 means finished. */
    percent(n) { return this.logOf(n).finished ? 100 : Math.min(99, Math.floor(this.holes[n - 1].share() * 100)); },
    total() { let v = 0; for (const h of this.holes) v += (h.def.path ? 0.25 : 1) * this.percent(h.def.id); return Math.floor(v / (this.course.holes.length + 1 + this.course.legs.length * 0.25)); },
    /** What work pays this second, against a slow and unexcited start: the streak, and whatever you have just bought. */
    payNow() { return this.comboNow() * (this.toy.left > 0 ? 1.5 : 1); },
    comboNow() { return 1 + (this.stats.comboMax - 1) * this.combo.level; },
    /** The most any work pays yet: what the hole two on from your next one is worth. A far corner is no use to somebody with scissors. */
    get ceiling() { const H = this.course.holes; return H[Math.min(H.length - 1, this.done + AHEAD)].pay; },
    /** What work is worth on a hole. The lawn keeps up with the rest of the course, and a cart path is quick to cut, so it pays less. */
    payOf(h) { return h.def.grounds ? h.def.pay * LAWN ** this.done : Math.min(h.def.pay, this.ceiling) * (h.def.path ? PATH_PAY : 1); },
    rate(h) { return this.payOf(h) * this.stats.price * this.stats.income; },
    leafValue(h) { return h.def.leafPay * this.rate(h) * this.stats.leafPay; },
    /** Holes a circle might touch. */
    near(x, z, r) { return this.holes.filter((h) => x > h.x0 - r && z > h.z0 - r && x < h.x0 + h.W / 4 + r && z < h.z0 + h.H / 4 + r); },
    /** Underfoot. A mended bridge keeps your feet dry. */
    surfaceAt(x, z) { if (this.world.deck(x, z) !== null) return S.PATH; for (const h of this.holes) { const s = h.surfaceAt(x, z); if (s) return s; } return S.OUT; },

    earnCash(v, why, x = 0, z = 0) {
      if (!(v > 0)) return;
      this.cash += v; this.totals.earned += v;
      this.events.push({ type: 'cash', v, why, x, z });
    },
    earn(units, h, why, x, z) { this.earnCash(units * this.rate(h), why, x, z); },
    worked() { this.combo.idle = 0; this.player.working = true; },
    bagFull() { return !this.stats.pipe && this.bag.units >= this.stats.bag; },
    toBag(units, value) {
      if (this.stats.pipe) {
        const v = value * (this.stats.secret > 0 && Math.random() < this.stats.secret ? 2 : 1), T = this.tube ??= { v: 0, t: this.time }; this.earnCash(v, 'pipe', this.player.x, this.player.z); T.v += v;
        if (this.time - T.t >= PARADE) { this.events.push({ type: 'parade', v: T.v }); T.v = 0; T.t = this.time; } return;
      }
      const was = this.bagFull(); this.bag.units = Math.min(this.stats.bag, this.bag.units + units); this.bag.value += value;
      if (this.bagFull() && !was) this.events.push({ type: 'full' });
    },
    leafGone(h) { const j = h.jobs.leaves; if (j) j.left = Math.max(0, j.left - 1); },

    /** Every place a bag can be emptied, nearest first. */
    bins() {
      const p = this.player, out = this.holes.filter((h) => !h.def.noBin).map((h) => ({ x: h.def.trailer[0], z: h.def.trailer[1], goat: false })); if (this.stats.gerald) out.push({ x: this.trailer.x, z: this.trailer.z, goat: true });
      const [hx, hz] = this.counter('hauling'); out.push({ x: hx, z: hz, goat: false, heap: true });
      for (const b of out) b.d = Math.hypot(b.x - p.x, b.z - p.z);
      return out.sort((a, b) => a.d - b.d);
    },
    emptyBag(how = 'hand', bin = this.bin) {
      if (this.bag.units <= 0) return false;
      const lucky = this.stats.secret > 0 && Math.random() < this.stats.secret, full = !this.stats.pipe && this.bag.units >= this.stats.bag * 0.985, v = this.bag.value * (lucky ? 2 : 1) * (full ? FULL : 1);
      this.events.push({ type: 'empty', v, lucky, full, how, units: this.bag.units, x: bin.x, z: bin.z });
      this.bag.units = 0; this.bag.value = 0; this.totals.bags++;
      this.earnCash(v, 'bag', bin.x, bin.z); this.combo.idle = Math.min(this.combo.idle, 0.5);
      return true;
    },
    complain() { if (this.time - (this.lastMoan ?? -9) > 6) { this.lastMoan = this.time; this.events.push({ type: 'moan' }); } },
    /** After a dry minute, notice when the money for the next upgrade is sitting in the bag. */
    watchBag() {
      const price = nextPrice(this), v = this.bag.value;
      this.broke = this.cash >= price ? 0 : (this.broke ?? 0) + 1; this.bagWorth = this.broke > 60 && this.cash + v >= price;
    },

    /** Where you stand to use a station. */
    counter(limb) { return frontOf(this.course.stations[limb], 1.5); },
    /** The station in front of you, or null. */
    station() { const p = this.player; let best = null, bd = STATION_NEAR; for (const limb in this.course.stations) { const [x, z] = this.counter(limb), d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; best = limb; } } return best; },
    /**
     * The nearest place that sells upgrades: anywhere in the yard, or the pro shop; later a locker at any tee, later anywhere at all.
     * All of them sell everything. `limb` is only which station to point at. d is metres still to walk, 0 if you are there.
     */
    shopAt(limb = null) {
      const p = this.player, near = (x, z, room, extra) => ({ d: Math.max(0, Math.hypot(x - p.x, z - p.z) - room), x, z, ...extra }), [x0, z0] = this.counter(limb ?? 'mowing'); if (this.stats.shopRange > 1) return { d: 0, x: x0, z: z0, all: true };
      const Y = this.course.yard, C = this.course.counter; if (Math.abs(p.x - Y.x) < Y.hw + 0.8 && Math.abs(p.z - Y.z) < Y.hd + 0.8) return { d: 0, x: x0, z: z0, limb: limb ?? 'mowing', yard: true };
      let best = near(x0, z0, STATION_NEAR, { limb: limb ?? 'mowing' }); const see = (q) => { if (q.d < best.d || (q.all && !q.d)) best = q; };
      if (!limb) for (const l in this.course.stations) see(near(...this.counter(l), STATION_NEAR, { limb: l }));
      if (this.stats.golf && (this.indoors() || Math.hypot(C[0] - p.x, C[1] - p.z) < 3)) return { d: 0, x: C[0], z: C[1], all: true };
      if (this.stats.shopRange) for (const d of this.course.holes) see(near(...this.locker(d), LOCKER_NEAR, { all: true })); return best;
    },
    /** Where the tool locker stands beside a tee. */
    locker(def) { const c = Math.cos(def.turn), s = Math.sin(def.turn); return [def.tee[0] - 3.6 * c + 1.5 * s, def.tee[1] + 3.6 * s + 1.5 * c]; },
    /** The mowers standing in the yard: every one you own, except the one you are using. */
    parked() { const s = this.stats, now = s.cutter < ON_WHEELS ? -1 : s.ride ? s.ride + 1 : s.engine ? 1 : 0, out = []; for (let i = 0; i <= now; i++) if (i < now || (this.player.tool !== 1 || this.player.cart > 0.5 || this.player.off || byHand(this))) out.push(i); return out; },

    // ---- Building work
    /** The next job on a building, or null when it is finished. */
    nextRepair(b) { return REPAIRS[b].jobs.find((j) => !this.built[j.id]) ?? null; },
    /** Who plays today, or null before there is a pro shop. */
    day() { return this.stats.golf ? dayOf(this.specials) : null; },
    pickDay(id) { const d = DAYS.find((q) => q.id === id); if (!d || !this.stats.golf || d.needs > this.done || this.day() === d) return false; this.specials.day = id; this.refresh(); this.events.push({ type: 'day', day: d }); return true; },
    siteNear() {
      if (this.indoors()) return null; const p = this.player; let best = null, bd = 3.4;
      for (const id in REPAIRS) { const b = this.course.buildings[id], front = frontOf(b), d = Math.min(Math.hypot(front[0] - p.x, front[1] - p.z), Math.max(Math.abs(p.x - b.x) - b.hw, Math.abs(p.z - b.z) - b.hd) + 1.2); if (d < bd) { bd = d; best = { id, b, front, job: this.nextRepair(id) }; } }
      return best?.job ? best : null;
    },
    startWork(site) {
      const j = site.job; if (this.sites[j.id] !== undefined) return true;
      if (j.needs > this.done || this.cash < j.cost) return false;
      this.cash -= j.cost; this.sites[j.id] = 0; this.events.push({ type: 'scaffold', building: site.id, job: j }); return true;
    },
    /** Order the next job on a building from the book, without the walk. */
    order(building) {
      const job = this.nextRepair(building), b = this.course.buildings[building]; if (!job || this.shopAt().d > 0 || this.sites[job.id] !== undefined) return false;
      return this.startWork({ id: building, b, front: frontOf(b), job });
    },
    workOn(site, seconds) {
      const j = site.job; if (this.built[j.id] || this.sites[j.id] === undefined) return;
      this.sites[j.id] += seconds;
      if (this.sites[j.id] < j.work) return;
      delete this.sites[j.id]; this.built[j.id] = true; this.refresh(); this.events.push({ type: 'built', building: site.id, job: j, x: site.b.x, z: site.b.z });
    },

    step(dt, input) {
      let t = Math.min(dt, 0.1);
      while (t > 0) { const d = Math.min(t, 0.034); this.tick(d, input); t -= d; input = { ...input, interact: false, whistle: false }; }
    },

    tick(dt, input) {
      const p = this.player, s = this.stats;
      this.time += dt; this.totals.time += dt; this.cool -= dt; this.stroke -= dt;
      p.working = false; p.yaw = input.yaw; p.aim = input.aim ?? 0; if (input.tool) p.tool = input.tool;
      this.move(dt, input);
      // The hole you stand on is the one on the scorecard. The edges of two may touch, so it takes a clear step.
      // Brushing or crossing a cart path does not count, only setting off along one.
      const off = this.hole.edge(p.x, p.z);
      if (!(off > 0)) { const h = this.world.at(p.x, p.z), on = h && h !== this.hole && h.edge(p.x, p.z) > 0.6; this.onPath = on && h.def.path ? (this.onPath ?? 0) + dt : 0; if (on && (!h.def.path || this.hole.def.path || off < -5 || this.onPath > 2)) { this.at = h.def.id; this.events.push({ type: 'enter', n: this.at, finished: this.rec.finished }); } }
      this.bin = this.bins()[0];
      if (input.using && p.cart < 0.5) useTool(this, dt); else p.load = lerp(p.load, 0, 1 - Math.exp(-8 * dt));

      // Hot streak. It waits for you while you deal with a full bag.
      const c = this.combo;
      if (p.working && this.toy.left > 0) this.toy.left -= dt;
      if (p.working) c.level = Math.min(1, c.level + dt * 0.045 * s.comboRate);
      else { c.idle += dt; if (c.idle > s.comboHold && !this.bagFull() && this.bin.d > 6) c.level = Math.max(0, c.level - dt * 0.2); }

      this.haul(dt, input);
      for (const h of this.holes) if (h.leaves.loose) stepLeaves(h.leaves, h, this.stats.gerald ? [{ x: h.def.trailer[0], z: h.def.trailer[1] }, this.trailer] : [{ x: h.def.trailer[0], z: h.def.trailer[1] }], s.netReach, dt, (i, how) => {
        this.leafGone(h); this.totals.leaves++;
        this.earnCash(this.leafValue(h) * this.payNow() * (how === 'net' ? s.netPay : s.neighbour), how, h.leaves.x[i], h.leaves.z[i]);
      });
      this.siteTick(dt, input); stepMends(this, dt, input); swingPlanks(this, dt, p.yaw);
      stepHelpers(this, dt); blasts(this, dt); this.guests.step(dt); this.hire.step(dt); this.grubb.step(dt); this.board.step(dt); this.album.step(dt); if (s.magnet && (this.tug = (this.tug ?? 0) - dt) < 0) { this.tug = 0.5; pull(this); } this.shows.step(dt, input); this.gags.step(dt);
      pickUp(this); this.lookAround(); this.act(input);
      if ((this.jobLook -= dt) <= 0) { this.jobLook = 0.2; this.checkJobs(); if ((this.bagTick = (this.bagTick ?? 0) + 1) % 5 === 0) this.watchBag(); }
    },

    siteTick(dt, input) {
      // Whatever is paid for gets built sooner or later. All but the front door, which is yours.
      for (const id in REPAIRS) { const job = this.nextRepair(id); if (job && job.id !== 'door' && this.sites[job.id] !== undefined) this.workOn({ id, b: this.course.buildings[id], job }, dt * ALONE); }
      const site = this.siteNear(); this.site = site;
      if (!site && this.stats.hats) { for (const id in REPAIRS) { const j = this.nextRepair(id); if (j && this.sites[j.id] !== undefined) { this.site = { id, b: this.course.buildings[id], front: frontOf(this.course.buildings[id]), job: j, far: true }; break; } } }
      this.hammering = false;
      if (!site || this.sites[site.job.id] === undefined || !(input.holding || (input.using && !this.player.working))) return;
      this.hammering = true; this.worked(); this.workOn(site, dt * this.stats.build);
      if ((this.knock = (this.knock ?? 0) - dt) <= 0) { this.knock = 0.34 / this.stats.build; this.events.push({ type: 'knock', x: site.b.x, z: site.b.z, building: site.id }); }
    },

    /** What E does here, in order of how much you would mean it. */
    act(input) {
      const p = this.player, s = this.stats, list = [];
      const show = this.shows.action(); if (show) list.push(show);
      const C = this.course.counter; if (s.golf && this.sites[this.site?.job.id] === undefined && Math.hypot(C[0] - p.x, C[1] - p.z) < 1.9) list.push({ id: 'counter', do: () => this.events.push({ type: 'opencounter' }) });
      if (this.site && !this.site.far) {
        const j = this.site.job, going = this.sites[j.id] !== undefined;
        list.push(going ? { id: 'build', job: j, done: this.sites[j.id] / j.work } : { id: 'repair', job: j, building: this.site.id, ok: j.needs <= this.done && this.cash >= j.cost, locked: j.needs > this.done, do: () => this.startWork(this.site) });
      }
      const m = this.mend; if (m) list.push(m.pile ? { id: 'planks', do: () => { this.arms = 1; this.events.push({ type: 'planks', x: p.x, z: p.z }); } } : m.turf ? { id: 'turf', done: m.h.progress('turf') } : { id: 'mend', what: m.o.type, need: m.need, done: m.o.t / MENDS[m.o.type].work });
      if (this.bag.units > 0 && this.bin.d < s.throwRange) list.push({ id: 'bin', do: () => this.emptyBag(this.bin.d > 3.4 ? 'throw' : 'hand') });
      if (this.board.near()) list.push({ id: 'board', do: () => this.events.push({ type: 'openboard' }) });
      const limb = this.station(), shop = limb ? null : this.shopAt(); if (limb || shop?.yard || (s.shopRange === 1 && shop.all && !shop.d && Math.hypot(shop.x - p.x, shop.z - p.z) < 3.4)) list.push({ id: 'shop', limb, do: () => this.events.push({ type: 'openshop', limb }) });
      if (this.rec.finished && !this.hole.def.grounds && !this.hole.def.path) { const [gx, gz, gr] = greenOf(this.hole.def); if (Math.hypot(gx - p.x, gz - p.z) < gr - 1) list.push({ id: 'putt', best: this.rec.putt, do: () => this.events.push({ type: 'putt' }) }); }
      this.action = list[0] ?? null;
      if (input.interact && this.action?.do) this.action.do();
    },

    /** Anything big waits at its stand while you are in the yard, and comes back at the gate. If there is still something to cut in there, ask and it comes in. */
    /** Inside the clubhouse, or on its veranda, on foot. */
    indoors(room = 0) { const p = this.player, c = this.course.buildings.club; return !!this.built.proshop && Math.abs(p.x - c.x) < PLAN.x + room && p.z < c.z + PLAN.front + room && p.z > c.z + PLAN.back; },
    /** Which room you are in: shop, lockers, tea, hall, or null. */
    room() { const p = this.player, c = this.course.buildings.club; return this.indoors() ? roomAt(p.x - c.x, p.z - c.z) : null; },
    valet(dt, input) {
      // Nothing with wheels comes into the clubhouse. It waits on the grass, unless you are cutting right up to the step.
      if (this.stats.ride && this.built.proshop) { const q = this.player, c = this.course.buildings.club, x = q.x - c.x, z = q.z - c.z; if ((Math.abs(x) < PLAN.x && z < PLAN.porch && z > PLAN.back) || (x > -1 && x < 4.6 && z > 0 && z < PLAN.porch + 1.2 && !(input.using && this.toCut(2.6)))) { q.off = !byHand(this); this.sent = 0; return; } }
      const p = this.player, Y = this.course.yard, room = p.off ? 0.6 : 0, big = this.stats.ride > 1 && p.tool === 1 && !byHand(this) && p.cart < 0.5 && Math.abs(p.x - Y.x) < Y.hw + room && Math.abs(p.z - Y.z) < Y.hd + room;
      if (!big) { p.off = false; return; } this.sent = input.using && (!p.off || this.toCut(2.6)) ? 0.8 : (this.sent ?? 0) - dt; const was = p.off; p.off = this.sent <= 0;
      if (p.off && !was) this.events.push({ type: 'valet', x: p.x, z: p.z });
    },
    /** Is there anything left to mow within r metres? */
    toCut(r) { const p = this.player, h = this.hole; for (let z = -r; z <= r; z += 0.25) for (let x = -r; x <= r; x += 0.25) { const c = h.idx(p.x + x, p.z + z); if (c >= 0 && h.stage[c] && MOW.includes(h.kind[c])) return true; } return false; },

    move(dt, input) {
      this.valet(dt, input); const p = this.player, s = this.stats, w = this.world, wet = this.surfaceAt(p.x, p.z) === S.WATER;
      const carting = s.cart > 0 && input.sprint && !input.using && !wet && !this.indoors(1); p.cart += ((carting ? 1 : 0) - p.cart) * (1 - Math.exp(-9 * dt));
      const hand = p.tool === 1 && byHand(this), riding = p.tool === 1 && s.ride > 0 && !carting && !hand && !p.off; let speed = s.walk;
      if (carting) speed = CART[s.cart] + s.walk * 0.4 + (this.hole.def.path && this.rec.finished && this.hole.inside(p.x, p.z) ? 3.5 + s.lane : 0); // Smooth going on a path you have cleared
      else if (hand && input.using) speed *= CUTTERS[Math.min(s.cutter, ON_WHEELS - 1)].walk;
      else if (p.tool === 1 && input.using) speed *= s.mowSpeed * (s.ride ? 1 : PUSH) * lerp(1, s.drag, p.load);
      else if (riding) speed *= Math.max(1.35, s.mowSpeed) * (input.sprint ? 1.4 : 1);
      else if (input.sprint) speed *= 1.5;
      if (wet) speed *= s.wade; if (input.holding && this.mend?.o && !this.mend.need && !this.mend.pile) speed *= 0.12; // Holding E is also the brake
      const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw); let ix = input.x ?? 0, iz = input.z ?? 0;
      const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
      if (riding || carting) ix *= 0.35;
      // Forward is -z at yaw 0.
      const wx = (ix * cos - iz * sin) * speed, wz = (-ix * sin - iz * cos) * speed;
      const grip = 1 - Math.exp(-(carting ? 3 : riding ? 4.5 : l > 0 ? 13 : 16) * dt);
      p.vx += (wx - p.vx) * grip; p.vz += (wz - p.vz) * grip;
      this.slide(dt);
      const push = (x, z, r) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < r && d > 1e-4) { p.x = x + dx / d * r; p.z = z + dz / d * r; } };
      for (const [o] of objectsNear(this, p.x, p.z, 0.3)) { if (!OBJECTS[o.type].solid) continue; if (s.swallow > 1 && riding) damage(this, o, 99); else push(o.x, o.z, o.r + 0.3); }
      for (const b of this.near(p.x, p.z, 1)) if (!b.def.noBin) push(b.def.trailer[0], b.def.trailer[1], 1.1);
      if (s.gerald) this.makeWay(dt);
      if (Math.abs(p.x + 12) < 14) for (const i of this.parked()) if (BAYS[i][3]) { const [x, z, r] = spotOf(BAYS[i]); push(x, z, r + 0.3); }
      if (Math.abs(p.x + 12) < 14) push(BOARD.x, BOARD.z, 0.75);
      w.collide(p, carting || riding ? 0.45 : 0.3, !riding && p.cart < 0.5);
      p.speed = Math.hypot(p.vx, p.vz);
      p.mowYaw = turn(p.mowYaw, p.yaw, 1 - Math.exp(-(s.ride > 2 ? 3 : riding ? 5 : 12) * dt));
      // Straight lines, for the striping roller.
      const turned = Math.abs(turn(0, p.mowYaw - this.lastYaw, 1)); this.lastYaw = p.mowYaw;
      this.straight = turned / dt < 0.35 && p.speed > 0.8 ? Math.min(3, this.straight + dt) : 0;
    },

    /** Gerald brings the cart to you, so it must never pin you. Lean on it and it rolls aside. */
    makeWay(dt) {
      const p = this.player, t = this.trailer, dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1, over = 1.25 - d;
      if (t.moving || over <= 0) return;
      const ux = dx / d, uz = dz / d, go = Math.min(over, 2.5 * dt);
      for (const [x, z] of [[ux, uz], [-uz, ux], [uz, -ux]]) { const nx = t.x + x * go, nz = t.z + z * go; if (this.world.edge(nx, nz) > -4 && this.surfaceAt(nx, nz) !== S.WATER) { t.x = nx; t.z = nz; this.world.walls(t, 1); break; } }
      p.vx *= 1 - 2 * dt; p.vz *= 1 - 2 * dt;
    },

    /** Walk anywhere, a little way into the woods, and slide along where they get too thick. */
    slide(dt) {
      const p = this.player, edge = (x, z) => this.world.edge(x, z) + WOODS, e = 0.5; let nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
      if (edge(nx, nz) < 0.3) {
        let gx = edge(nx + e, nz) - edge(nx - e, nz), gz = edge(nx, nz + e) - edge(nx, nz - e); const l = Math.hypot(gx, gz) || 1; gx /= l; gz /= l;
        const out = p.vx * gx + p.vz * gz; if (out < 0) { p.vx -= out * gx; p.vz -= out * gz; }
        nx = p.x + p.vx * dt; nz = p.z + p.vz * dt; const fix = Math.min(0.3 - edge(nx, nz), 6 * dt); if (fix > 0) { nx += gx * fix; nz += gz * fix; }
      }
      if (edge(nx, nz) > 0 || edge(nx, nz) > edge(p.x, p.z)) { p.x = nx; p.z = nz; } else { p.vx *= 0.5; p.vz *= 0.5; }
    },

    ahead(d) { const p = this.player; return [p.x - Math.sin(p.yaw) * d, p.z - Math.cos(p.yaw) * d]; },
    deck() { const p = this.player, d = byHand(this) ? 1.2 : DECK[this.stats.ride]; return [p.x - Math.sin(p.mowYaw) * d, p.z - Math.cos(p.mowYaw) * d]; },
    damage(o, n) { damage(this, o, n); },

    /** Lost things are picked up by walking over them. */
    lookAround() {
      const p = this.player;
      for (const h of this.near(p.x, p.z, 1.5)) {
        const rec = this.logOf(h.def.id);
        h.def.finds.forEach(([x, z], i) => {
          if (rec.finds.includes(i) || Math.hypot(x - p.x, z - p.z) > 1.4) return;
          rec.finds.push(i); this.totals.finds = (this.totals.finds ?? 0) + 1; this.earnCash(FIND_PAY * this.payOf(h) * this.stats.findPay * this.stats.income, 'find', x, z);
          this.events.push({ type: 'find', i, x, z, hole: h.def.id });
        });
      }
    },

    haul(dt, input) {
      const t = this.trailer, p = this.player, s = this.stats, d = Math.hypot(p.x - t.x, p.z - t.z);
      const call = s.gerald && ((input.whistle && !!this.events.push({ type: 'whistle' })) || (s.gerald === 2 && !t.moving && d > 6));
      if (call || (t.moving && d > 6 && (t.look = (t.look ?? 0) - dt) < 0)) { t.look = 0.6; t.moving = true; t.path = d > 45 ? this.world.route(t.x, t.z, p.x, p.z) : [[p.x, p.z]]; }
      if (t.moving) {
        const q = t.path[0]; if (!q || d < 2.5) { t.moving = false; }
        else {
          const [nx, nz] = this.world.around(t.x, t.z, q[0], q[1], 0.9), dx = nx - t.x, dz = nz - t.z, l = Math.hypot(dx, dz) || 1, straight = nx === q[0] && nz === q[1], last = straight && t.path.length === 1;
          if (straight && l < (last ? 2.6 : 1)) { t.path.shift(); if (last) t.moving = false; }
          // Far behind, he gallops.
          else { t.yaw = turn(t.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-4 * dt)); const go = Math.min(l, s.geraldSpeed * (d > 25 ? 3.2 : d > 12 ? 1.6 : 1) * dt); t.x += dx / l * go; t.z += dz / l * go; this.world.walls(t, 0.6); t.gallop = d > 25; }
        }
      }
      if (this.bag.units > 0) {
        if (s.pipe || (s.cannon && this.bagFull())) this.emptyBag('cannon');
        // A full bag goes at once. A part load waits until you stop working, so a long throw never costs you the full-load bonus.
        else if ((this.bagFull() || (this.bag.units > s.bag * 0.3 && this.combo.idle > 1)) && this.bin.d < s.throwRange * 0.85) this.emptyBag(this.bin.d > 3.4 ? 'throw' : 'hand');
      }
    },

    checkJobs() {
      for (const h of this.holes) {
        const n = h.def.id, rec = this.logOf(n); if (rec.finished && !(n === this.at)) continue;
        const next = (LETTERS[n] ?? [])[rec.letters];
        if (next && h.overall() >= next.at) {
          rec.letters++; const v = next.cheque * this.stats.letters * this.stats.income * (h.def.grounds ? 1 : 0.5 + 0.5 * h.def.pay);
          this.earnCash(v, 'letter'); this.events.push({ type: 'letter', text: next.text, v });
        }
        if (rec.finished) continue;
        let all = true;
        for (const id in h.jobs) {
          const j = h.jobs[id]; if (j.done) continue;
          if (h.progress(id) < doneAt(id) - 1e-9) { all = false; continue; }
          j.done = true; let v = 0;
          if (JOBS[id].mends) { /* paid for as each was done */ } else if (JOBS[id].kinds) v = h.finishJob(id) * this.rate(h);
          else if (id === 'leaves') { const L = h.leaves; for (let i = 0; i < L.n; i++) if (L.state[i] !== 2) { L.drop(i); v += this.leafValue(h); } h.jobs.leaves.left = 0; }
          else for (const o of h.objects) if (o.hp > 0 && JOBS[id].types.includes(o.type)) { o.hp = 0; v += OBJECTS[o.type].pay * this.rate(h); this.events.push({ type: 'broke', what: o.type, x: o.x, z: o.z }); }
          if (id === 'moles') h.spareMoles = 0;
          this.earnCash(v, 'job', this.player.x, this.player.z); this.events.push({ type: 'job', id, name: JOBS[id].name, hole: n });
        }
        if (!all) continue;
        rec.finished = true; this.refresh();
        if (h.def.path) {
          const v = LEG_BONUS * this.payOf(h) * this.stats.letters * this.stats.income; this.earnCash(v, 'hole');
          this.events.push({ type: 'legdone', n, leg: h.def.leg, bonus: v, joined: this.hire.joined().has(h.def.leg), loop: this.hire.ways.find((w) => w.loop && w.legs.includes(h.def.leg)) ? 1 : 0 }); continue;
        }
        const bonus = HOLE_BONUS * this.payOf(h) * this.stats.letters * this.stats.income; this.earnCash(bonus, 'hole');
        this.events.push({ type: 'holedone', n, bonus, done: this.done, all: this.done === this.course.holes.length });
      }
    },
    /** The ending waits for every hole and for the clubhouse door. */
    ready() { return this.done === this.course.holes.length && !!this.built.door; },
  };
  for (const h of game.holes) for (const id of game.logOf(h.def.id).jobsDone ?? []) if (h.jobs[id]) h.jobs[id].done = true;
  game.shows = createShows(game); game.gags = createGags(game); game.guests = createGuests(game); game.hire = createHire(game); game.grubb = createMechanic(game);
  game.album = createAlbum(game, data?.album, !!data && !data.album); game.refresh(); game.board = createBoard(game, data?.job); game.bin = game.bins()[0]; game.act({});
  return game;
}
export { greenOf };
