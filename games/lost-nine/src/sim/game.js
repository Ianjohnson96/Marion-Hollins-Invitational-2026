import { HOLES } from '../data/holes.js';
import { LETTERS } from '../data/letters.js';
import { createHole, greenOf, JOBS, K, OBJECTS, S, doneAt } from './hole.js';
import { createLeaves, stepLeaves } from './leaves.js';
import { createHelpers, stepHelpers } from './helpers.js';
import { deriveStats, nextPrice } from './upgrades.js';
import { clamp, lerp, turn } from './rng.js';

export const TOOLS = { mower: 1, leaves: 2, cutters: 3, sand: 4, net: 5, washer: 6, hammer: 7, dynamite: 8 };
const EVERYTHING = [1, 2, 3, 4, 5, 6, 7, 8];
const MOW = [K.WEED, K.TALL, K.SNOW, K.DRIFT];
const HOLE_BONUS = 160, FIND_PAY = 14, COIN_PAY = 3.5, FEE = 0.1;

/** Which tools a player holds. Each hole hands over the basic tool its new chore needs. */
export function toolsOwned(game) {
  const o = game.open;
  return [1, 2, ...(o >= 2 ? [3, 4] : []), ...(o >= 3 ? [5] : []), ...(o >= 4 ? [7] : []), ...(o >= 6 ? [6] : []), ...(game.stats.dynamite ? [8] : [])].sort();
}

export function leafModes(stats) {
  const list = [stats.blower ? 'blower' : 'rake'];
  if (stats.vac) list.push('vac');
  return list;
}

/** Slow jobs also pay on the spot, or the income dries up the moment the grass is done. */
const SKILLED = { bramble: 2, sand: 1.5 };

export function createGame(data = null) {
  const owned = { root: 1, ...(data?.owned ?? {}) };
  const game = {
    cash: data?.cash ?? 0, owned, stats: deriveStats(owned),
    open: clamp(data?.open ?? 1, 1, HOLES.length), at: clamp(data?.at ?? 1, 1, HOLES.length),
    bag: { units: 0, value: 0, ...(data?.bag ?? {}) }, combo: { level: 0, idle: 9 },
    /** per hole: { done, finds, letters, grid, leaves, again } */
    log: data?.log ?? {}, totals: { earned: 0, time: 0, cells: 0, bags: 0, leaves: 0, putts: 0, ...(data?.totals ?? {}) },
    seen: data?.seen ?? {}, ended: data?.ended ?? false,
    time: 0, events: /** @type {any[]} */ ([]), helpers: createHelpers(),
    player: { x: 0, z: 1.5, vx: 0, vz: 0, yaw: 0, tool: 1, leafMode: 0, mowYaw: 0, load: 0, working: false, speed: 0 },
    trailer: { x: 0, z: 0, yaw: 0, tx: 0, tz: 0, moving: false },
    cool: 0, stroke: 0, sincePaid: 0, straight: 0, lastYaw: 0, bombs: /** @type {any[]} */ ([]), celebrating: false,
    hole: /** @type {ReturnType<typeof createHole>} */ (/** @type {any} */ (null)), leaves: /** @type {any} */ (null),

    get rec() { return (this.log[this.at] ??= { done: false, finds: [], letters: 0 }); },
    comboNow() { return 1 + (this.stats.comboMax - 1) * this.combo.level; },
    baseRate() { return this.hole.def.pay * this.stats.price * this.stats.income; },
    leafValue() { return this.hole.def.leafPay * this.baseRate(); },

    earnCash(v, why, x = 0, z = 0) {
      if (!(v > 0)) return;
      this.cash += v; this.totals.earned += v;
      this.events.push({ type: 'cash', v, why, x, z });
    },
    earn(units, why, x, z) { this.earnCash(units * this.baseRate(), why, x, z); },
    /** Work by hand: builds the streak and goes in the bag, or straight to cash. */
    worked() { this.combo.idle = 0; this.player.working = true; },
    bagFull() { return this.bag.units >= this.stats.bag; },
    toBag(units, value) {
      this.bag.units = Math.min(this.stats.bag, this.bag.units + units); this.bag.value += value;
      if (this.bagFull()) this.events.push({ type: 'full' });
    },
    leafGone() { const j = this.hole.jobs.leaves; if (j) j.left = Math.max(0, j.left - 1); },

    enter(n, fresh = false) {
      if (this.hole) this.stash();
      this.at = n;
      const rec = this.rec;
      const def = HOLES[n - 1];
      this.hole = createHole(def, fresh ? null : rec.grid ?? null);
      this.leaves = createLeaves(this.hole, fresh ? null : rec.leaves ?? null);
      for (const id of (fresh ? [] : rec.jobsDone ?? [])) if (this.hole.jobs[id]) { this.hole.jobs[id].done = true; }
      this.player = { ...this.player, x: 0, z: 1.5, vx: 0, vz: 0, yaw: 0, mowYaw: 0 };
      const [tx, tz] = def.trailer;
      this.trailer = { x: tx, z: tz, yaw: 0.4, tx, tz, moving: false };
      this.helpers = createHelpers(); this.bombs = []; this.time = 0; this.lastMoan = -9;
      this.events.push({ type: 'enter', n });
    },
    stash() {
      const h = this.hole, L = this.leaves, rec = this.rec;
      const pts = [];
      for (let i = 0; i < L.n; i++) if (L.state[i] !== 2) pts.push(L.x[i], L.z[i]);
      const base = (h.def.objects?.length ?? 0) + (h.def.moles ?? 0);
      rec.grid = { stage: h.stage.slice(), dir: h.dir.slice(), hp: h.objects.map((o) => o.hp), moles: h.objects.slice(base).map((o) => [o.x, o.z]) };
      rec.leaves = pts; rec.jobsDone = Object.keys(h.jobs).filter((id) => h.jobs[id].done);
    },
    /** Let a finished hole overgrow so it can be cleared again. */
    growBack() {
      const rec = this.rec;
      if (!rec.done) return false;
      delete rec.grid; delete rec.leaves; rec.jobsDone = []; rec.again = true; rec.finished = false; delete rec.pending;
      this.hole = /** @type {any} */ (null);
      this.enter(this.at, true);
      return true;
    },
    overall() { return this.hole.overall(); },

    emptyBag(how = 'hand') {
      if (this.bag.units <= 0) return false;
      const lucky = this.stats.secret > 0 && Math.random() < this.stats.secret;
      const v = this.bag.value * (lucky ? 2 : 1);
      this.events.push({ type: 'empty', v, lucky, how, units: this.bag.units, x: this.trailer.x, z: this.trailer.z });
      this.bag.units = 0; this.bag.value = 0; this.totals.bags++;
      this.earnCash(v, 'bag', this.trailer.x, this.trailer.z);
      this.combo.idle = Math.min(this.combo.idle, 0.5);
      return true;
    },
    nearTrailer(r = this.stats.throwRange) { return Math.hypot(this.player.x - this.trailer.x, this.player.z - this.trailer.z) < r; },

    /** After a dry minute, notice when the money for the next upgrade is sitting in the bag. */
    watchBag(dt) {
      if ((this.bagLook = (this.bagLook ?? 0) - dt) > 0) return;
      this.bagLook = 1;
      const price = nextPrice(this), v = this.bag.value;
      this.broke = this.cash >= price ? 0 : (this.broke ?? 0) + 1;
      this.bagWorth = this.broke > 60 && this.cash + v >= price;
    },

    step(dt, input) {
      let t = Math.min(dt, 0.1);
      while (t > 0) { const d = Math.min(t, 0.034); this.tick(d, input); t -= d; input = { ...input, interact: false, whistle: false }; }
    },

    tick(dt, input) {
      const p = this.player, s = this.stats;
      this.time += dt; this.totals.time += dt;
      this.cool -= dt; this.stroke -= dt;
      this.watchBag(dt);
      p.working = false;
      p.yaw = input.yaw; p.aim = input.aim ?? 0; if (input.tool) p.tool = input.tool;
      this.move(dt, input);
      if (input.using && !this.celebrating) this.useTool(dt);
      else p.load = lerp(p.load, 0, 1 - Math.exp(-8 * dt));

      // Hot streak. It waits for you while you deal with a full bag.
      const c = this.combo;
      if (p.working) c.level = Math.min(1, c.level + dt * 0.045 * s.comboRate);
      else {
        c.idle += dt;
        if (c.idle > s.comboHold && !this.bagFull() && !this.nearTrailer(6)) c.level = Math.max(0, c.level - dt * 0.2);
      }

      this.haul(dt, input);
      stepLeaves(this.leaves, this.hole, this.trailer, s.netReach, dt, (i, how) => {
        this.leafGone(); this.totals.leaves++;
        const v = this.leafValue() * this.comboNow() * (how === 'net' ? s.netPay : s.neighbour);
        this.earnCash(v, how, this.leaves.x[i], this.leaves.z[i]);
      });
      stepHelpers(this, dt);
      this.blasts(dt);

      if (s.fees) {
        let f = 0;
        for (const n in this.log) if (this.log[n].done) f += HOLES[+n - 1].pay;
        this.cash += f * FEE * s.fees * s.income * dt; this.totals.earned += f * FEE * s.fees * s.income * dt;
      }
      this.lookAround();
      this.checkJobs();
    },

    move(dt, input) {
      const p = this.player, s = this.stats, hole = this.hole;
      const riding = p.tool === 1 && s.ride > 0;
      const wet = hole.surfaceAt(p.x, p.z) === S.WATER;
      let speed = s.walk;
      if (p.tool === 1 && input.using) speed *= s.mowSpeed * lerp(1, s.drag, p.load);
      else if (riding) speed *= Math.max(1.35, s.mowSpeed);
      else if (input.sprint) speed *= 1.5;
      if (wet) speed *= s.wade;
      const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
      let ix = input.x ?? 0, iz = input.z ?? 0;
      const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
      if (riding) ix *= 0.35;
      // Forward is -z at yaw 0.
      const wx = (ix * cos - iz * sin) * speed, wz = (-ix * sin - iz * cos) * speed;
      const grip = 1 - Math.exp(-(riding ? 4.5 : l > 0 ? 13 : 16) * dt);
      p.vx += (wx - p.vx) * grip; p.vz += (wz - p.vz) * grip;
      this.slide(dt);
      const push = (x, z, r) => {
        const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
        if (d < r && d > 1e-4) { const qx = x + dx / d * r, qz = z + dz / d * r; if (hole.inside(qx, qz)) { p.x = qx; p.z = qz; } }
      };
      for (const o of hole.objects) if (o.hp > 0 && OBJECTS[o.type].solid) push(o.x, o.z, o.r + 0.3);
      if (s.gerald) this.makeWay(dt); else push(this.trailer.x, this.trailer.z, 1.25);
      p.speed = Math.hypot(p.vx, p.vz);
      p.mowYaw = turn(p.mowYaw, p.yaw, 1 - Math.exp(-(riding ? 5 : 12) * dt));
      // Straight lines, for the striping roller.
      const turned = Math.abs(turn(0, p.mowYaw - this.lastYaw, 1)); this.lastYaw = p.mowYaw;
      this.straight = turned / dt < 0.35 && p.speed > 0.8 ? Math.min(3, this.straight + dt) : 0;
    },

    /** Gerald brings the cart to you, so it must never pin you. Lean on it and it rolls aside. */
    makeWay(dt) {
      const p = this.player, t = this.trailer, dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1, over = 1.25 - d;
      if (t.moving || over <= 0) return;
      const ux = dx / d, uz = dz / d, go = Math.min(over, 2.5 * dt);
      for (const [x, z] of [[ux, uz], [-uz, ux], [uz, -ux]]) {
        const nx = t.x + x * go, nz = t.z + z * go;
        if (this.hole.inside(nx, nz) && this.hole.surfaceAt(nx, nz) !== S.WATER) { t.x = nx; t.z = nz; break; }
      }
      p.vx *= 1 - 2 * dt; p.vz *= 1 - 2 * dt;
    },

    /** Walk, sliding along the edge of the hole instead of sticking to it. */
    slide(dt) {
      const p = this.player, hole = this.hole, room = 0.25, e = 0.3;
      let nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
      const d = hole.edge(nx, nz);
      if (d < room) {
        let gx = hole.edge(nx + e, nz) - hole.edge(nx - e, nz), gz = hole.edge(nx, nz + e) - hole.edge(nx, nz - e);
        const l = Math.hypot(gx, gz) || 1; gx /= l; gz /= l;
        const out = p.vx * gx + p.vz * gz;
        if (out < 0) { p.vx -= out * gx; p.vz -= out * gz; }
        nx = p.x + p.vx * dt; nz = p.z + p.vz * dt;
        const fix = Math.min(room - hole.edge(nx, nz), 6 * dt);
        if (fix > 0) { nx += gx * fix; nz += gz * fix; }
      }
      if (hole.edge(nx, nz) > 0 || hole.edge(nx, nz) > hole.edge(p.x, p.z)) { p.x = nx; p.z = nz; } else { p.vx *= 0.5; p.vz *= 0.5; }
    },

    ahead(d) { const p = this.player; return [p.x - Math.sin(p.yaw) * d, p.z - Math.cos(p.yaw) * d]; },
    deck() {
      const p = this.player, d = this.stats.ride === 2 ? 2.3 : this.stats.ride ? 0.9 : 1.25;
      return [p.x - Math.sin(p.mowYaw) * d, p.z - Math.cos(p.mowYaw) * d];
    },

    useTool(dt) {
      const p = this.player, s = this.stats, hole = this.hole;
      const value = (u, extra = 1) => u * this.baseRate() * this.comboNow() * extra;
      if (p.tool === 1) {
        if (this.bagFull()) { p.load = 0; this.complain(); return; }
        const [x, z] = this.deck();
        const r = hole.clearRect(MOW, x, z, p.mowYaw, s.cutWidth, s.ride ? 1.1 : 0.6, s.cutPower, this.time);
        p.load = lerp(p.load, r.touched ? clamp(r.tall / r.touched + r.cells / r.touched, 0, 1) : 0, 1 - Math.exp(-7 * dt));
        if (r.cells) {
          this.worked(); this.totals.cells += r.cells;
          const neat = s.straight && this.straight > 1.2 ? 1 + s.straight : 1;
          this.toBag(r.units * s.mulch, value(r.units, neat));
          this.events.push({ type: 'cut', x, z, n: r.cells, tall: r.tall, kind: r.kind, neat: neat > 1 });
          if (s.coins && Math.random() < s.coins * r.cells / 4) {
            this.earnCash(COIN_PAY * this.baseRate() * this.comboNow(), 'coin', x, z);
          }
        }
      } else if (p.tool === 2) this.useLeaves(dt);
      else if (p.tool === 3) {
        const [x, z] = this.ahead(1.25);
        const saw = s.chainsaw;
        if (saw || this.stroke <= 0) {
          if (!saw) this.stroke = 0.42 / s.rate;
          let did = false;
          if (this.bagFull()) this.complain();
          else {
            const r = hole.clearCircle([K.BRAMBLE], x, z, saw ? s.sawReach + 0.25 : s.snipReach, saw ? 3 : [0, 1, 1, 3][s.snipPower], this.time);
            if (r.cells) { did = true; this.toBag(r.units, value(r.units)); this.earnCash(value(r.units, SKILLED.bramble), 'skill', x, z); this.events.push({ type: 'cut', x, z, n: r.cells, tall: 0, kind: K.BRAMBLE }); }
          }
          const o = this.hitObject('cut', x, z, saw ? s.sawReach : s.snipReach, saw ? 6 * dt * s.rate : 1 + s.snipPower * 0.9);
          if (did || o) this.worked();
          this.events.push({ type: saw ? 'saw' : 'snip', hit: did || o, x, z });
        }
      } else if (p.tool === 4) {
        if (this.bagFull()) { this.complain(); return; }
        const [x, z] = this.ahead(1.35);
        const r = hole.clearRect([K.SAND], x, z, p.yaw, s.sandWidth, 0.4, s.sandPower, this.time, 0.5);
        p.load = 0;
        if (r.cells) { this.worked(); this.toBag(r.units, value(r.units)); this.earnCash(value(r.units, SKILLED.sand), 'skill', x, z); this.events.push({ type: 'cut', x, z, n: r.cells, tall: 0, kind: K.SAND }); }
      } else if (p.tool === 5) {
        if (this.stroke > 0) return;
        this.stroke = 1 / (s.scoopRate * s.rate);
        if (this.bagFull()) { this.complain(); return; }
        const [x, z] = this.ahead(p.aim ? clamp(p.aim, 1.1, 3.2) : 1.7);
        const r = hole.clearCircle([K.ALGAE], x, z, s.scoop, 0, this.time);
        if (r.cells) { this.worked(); this.toBag(r.units, value(r.units)); }
        this.events.push({ type: 'scoop', x, z, n: r.cells, wet: hole.surfaceAt(x, z) === S.WATER });
      } else if (p.tool === 6) {
        const [x, z] = this.ahead(p.aim ? clamp(p.aim, 1, 4.8) : 1.9);
        const r = hole.clearRect([K.DIRT], x, z, p.yaw, s.washWidth, 0.7, s.washPower, this.time, 0.13);
        if (r.cells) { this.worked(); this.earnCash(value(r.units), 'wash', x, z); }
        this.events.push({ type: 'spray', x, z, n: r.cells });
      } else if (p.tool === 7) {
        if (this.stroke > 0) return;
        this.stroke = 1 / (s.hammerRate * s.rate);
        const [x, z] = this.ahead(1.1);
        const hit = this.hitObject('hammer', x, z, s.hammerReach, s.hammer);
        if (hit) this.worked();
        this.events.push({ type: 'swing', hit, x, z });
      } else if (p.tool === 8) {
        if (this.cool > 0) return;
        this.cool = s.fuse;
        const [x, z] = this.ahead(2.4);
        this.bombs.push({ x, z, t: 1.7 });
        this.events.push({ type: 'fuse', x, z });
      }
    },

    useLeaves(dt) {
      const p = this.player, s = this.stats, L = this.leaves;
      const mode = leafModes(s)[p.leafMode] ?? 'rake';
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      let hit = 0;
      if (mode === 'rake') {
        if (this.stroke > 0) return;
        this.stroke = 1 / (s.rakeRate * s.rate);
        for (let i = 0; i < L.n; i++) {
          if (L.state[i] === 2) continue;
          const dx = L.x[i] - p.x, dz = L.z[i] - p.z, d = Math.hypot(dx, dz);
          if (d > s.rakeReach + 0.5 || d < 0.05) continue;
          const f = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
          if (f < -0.2 || side > s.rakeReach * 0.62) continue;
          const v = 1.6 + d * 2.2;
          L.vx[i] = -dx / d * v + (Math.random() - 0.5) * 0.5; L.vz[i] = -dz / d * v + (Math.random() - 0.5) * 0.5; L.vy[i] = 0.7 + Math.random() * 0.6;
          L.state[i] = 1; hit++;
        }
        this.events.push({ type: 'rake', n: hit });
      } else {
        const suck = mode === 'vac';
        const reach = suck ? s.vacReach : s.blowReach;
        const cone = s.jet && !suck ? 0.55 : 0.8;
        for (let i = 0; i < L.n; i++) {
          if (L.state[i] === 2) continue;
          const dx = L.x[i] - p.x, dz = L.z[i] - p.z, d = Math.hypot(dx, dz);
          if (d > reach || d < 0.05) continue;
          const f = (dx * fx + dz * fz) / d;
          if (f < cone && d > 0.9) continue;
          const k = (1 - d / reach) * 0.75 + 0.25, a = (suck ? -s.blowForce * 1.7 : s.blowForce) * k * dt * 3.2;
          L.vx[i] += (dx / d * 0.65 + fx * (suck ? 0 : 0.5)) * a; L.vz[i] += (dz / d * 0.65 + fz * (suck ? 0 : 0.5)) * a;
          if (L.y[i] < this.hole.y(L.x[i], L.z[i]) + 0.5) L.vy[i] += Math.random() * 13 * dt * k * 3;
          L.state[i] = 1; hit++;
        }
        // The jet pushes back.
        if (s.jet && !suck) { p.vx -= fx * 7 * dt; p.vz -= fz * 7 * dt; }
        this.events.push({ type: suck ? 'vac' : 'blow', n: hit });
      }
      if (hit) this.worked();
      p.load = lerp(p.load, hit ? 1 : 0, 0.1);
    },

    /** Leaves at your feet go in the bag while you hold a leaf tool. Lost things are picked up. */
    lookAround() {
      const p = this.player, s = this.stats, L = this.leaves;
      if (p.tool === 2 && !this.bagFull()) {
        const r = leafModes(s)[p.leafMode] === 'vac' ? 1.1 : 0.85;
        let n = 0;
        for (let i = 0; i < L.n; i++) {
          if (L.state[i] === 2) continue;
          const dx = L.x[i] - p.x, dz = L.z[i] - p.z;
          if (dx * dx + dz * dz > r * r) continue;
          L.state[i] = 2; L.moved = true; n++; this.leafGone();
          this.toBag(0.09, this.leafValue() * this.comboNow());
          if (this.bagFull()) break;
        }
        if (n) { this.totals.leaves += n; this.worked(); this.events.push({ type: 'leafbag', n }); }
      }
      const rec = this.rec;
      this.hole.def.finds.forEach(([x, z], i) => {
        if (rec.finds.includes(i) || Math.hypot(x - p.x, z - p.z) > 1.3) return;
        rec.finds.push(i);
        this.earnCash(FIND_PAY * this.hole.def.pay * s.findPay * s.income, 'find', x, z);
        this.events.push({ type: 'find', i, x, z, hole: this.at });
      });
    },

    hitObject(tool, x, z, reach, damage) {
      let best = null, bd = 1e9;
      for (const o of this.hole.objects) {
        if (o.hp <= 0 || OBJECTS[o.type].tool !== tool) continue;
        const d = Math.hypot(o.x - x, o.z - z) - o.r;
        if (d < reach && d < bd) { bd = d; best = o; }
      }
      if (best) this.damage(best, damage);
      return !!best;
    },
    damage(o, amount) {
      if (o.hp <= 0) return;
      o.hp -= amount; o.shake = 1;
      if (o.hp > 0) return;
      o.hp = 0;
      this.earnCash(OBJECTS[o.type].pay * this.baseRate() * this.comboNow(), 'smash', o.x, o.z);
      this.events.push({ type: 'broke', what: o.type, x: o.x, z: o.z });
      const id = Object.keys(JOBS).find((j) => JOBS[j].types?.includes(o.type));
      if (id && this.hole.jobs[id]) this.hole.jobs[id].left--;
      if (o.type === 'mole' && this.hole.spareMoles > 0 && (Math.random() < 0.5 || !this.hole.objects.some((q) => q.type === 'mole' && q.hp > 0))) {
        const [x, z] = this.hole.moleSpot();
        this.hole.spareMoles--;
        this.hole.objects.push({ type: 'mole', x, z, rot: 0, hp: OBJECTS.mole.hp, r: OBJECTS.mole.r, v: Math.random(), fresh: this.time });
        this.events.push({ type: 'mole', x, z });
      }
    },

    blasts(dt) {
      for (const b of this.bombs) {
        b.t -= dt;
        if (b.t > 0) continue;
        const R = this.stats.blast, hole = this.hole, L = this.leaves;
        const r = hole.clearCircle(EVERYTHING, b.x, b.z, R, 9, this.time);
        this.earnCash(r.units * this.baseRate() * this.comboNow(), 'blast', b.x, b.z);
        for (const o of [...hole.objects]) if (o.hp > 0 && Math.hypot(o.x - b.x, o.z - b.z) < R + o.r) this.damage(o, 99);
        for (let i = 0; i < L.n; i++) {
          if (L.state[i] === 2) continue;
          const dx = L.x[i] - b.x, dz = L.z[i] - b.z, d = Math.hypot(dx, dz) || 0.1;
          if (d > R * 1.8) continue;
          L.state[i] = 1; L.vx[i] = dx / d * 16; L.vz[i] = dz / d * 16; L.vy[i] = 4 + Math.random() * 5;
        }
        this.worked();
        this.events.push({ type: 'boom', x: b.x, z: b.z, r: R, n: r.cells });
      }
      this.bombs = this.bombs.filter((b) => b.t > 0);
    },

    complain() { if (this.time - (this.lastMoan ?? -9) > 6) { this.lastMoan = this.time; this.events.push({ type: 'moan' }); } },

    haul(dt, input) {
      const t = this.trailer, p = this.player, s = this.stats;
      const d = Math.hypot(p.x - t.x, p.z - t.z);
      if (s.gerald && input.whistle) { t.tx = p.x; t.tz = p.z; t.moving = true; this.events.push({ type: 'whistle' }); }
      if (s.gerald === 2 && d > 5.5) { t.tx = p.x; t.tz = p.z; t.moving = true; }
      if (t.moving) {
        const dx = t.tx - t.x, dz = t.tz - t.z, l = Math.hypot(dx, dz);
        if (l < 2.6 || d < 2.4) t.moving = false;
        else {
          t.yaw = turn(t.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-4 * dt));
          const go = Math.min(l - 2.5, s.geraldSpeed * dt);
          t.x += dx / l * go; t.z += dz / l * go;
        }
      }
      if (this.bag.units > 0) {
        if (s.cannon && this.bagFull()) this.emptyBag('cannon');
        else if (this.nearTrailer() && (input.interact || (this.bag.units > s.bag * 0.3 && this.nearTrailer(s.throwRange * 0.85)))) this.emptyBag(d > 3.4 ? 'throw' : 'hand');
      }
    },

    checkJobs() {
      const hole = this.hole, rec = this.rec;
      const letters = LETTERS[this.at] ?? [];
      const next = letters[rec.letters];
      if (next && hole.overall() >= next.at) {
        rec.letters++;
        const v = next.cheque * this.stats.letters * this.stats.income * (this.at > 1 ? Math.sqrt(hole.def.pay) : 1);
        this.earnCash(v, 'letter');
        this.events.push({ type: 'letter', text: next.text, v });
      }
      let all = true;
      for (const id in hole.jobs) {
        const j = hole.jobs[id];
        if (j.done) continue;
        if (hole.progress(id) < doneAt(id) - 1e-9) { all = false; continue; }
        j.done = true;
        let v = 0;
        if (JOBS[id].kinds) v = hole.finishJob(id) * this.baseRate();
        else if (id === 'leaves') {
          const L = this.leaves;
          for (let i = 0; i < L.n; i++) if (L.state[i] !== 2) { L.state[i] = 2; v += this.leafValue(); }
          L.moved = true; hole.jobs.leaves.left = 0;
        }
        else for (const o of hole.objects) if (o.hp > 0 && JOBS[id].types.includes(o.type)) { o.hp = 0; v += OBJECTS[o.type].pay * this.baseRate(); this.events.push({ type: 'broke', what: o.type, x: o.x, z: o.z }); }
        if (id === 'moles') hole.spareMoles = 0;
        this.earnCash(v, 'job');
        this.events.push({ type: 'job', id, name: JOBS[id].name });
      }
      if (all && !this.celebrating && !rec.finished) {
        rec.finished = true;
        const first = !rec.done;
        rec.done = true; this.celebrating = true;
        this.emptyBag('hand');
        const bonus = HOLE_BONUS * hole.def.pay * this.stats.letters * this.stats.income * (first ? 1 : 0.4);
        this.earnCash(bonus, 'hole');
        if (first && this.at === this.open && this.open < HOLES.length) this.open++;
        // Kept in the save until the player has seen it, so closing the game mid-celebration loses nothing.
        rec.pending = { n: this.at, bonus, first, last: this.at === HOLES.length };
        this.events.push({ type: 'holedone', ...rec.pending });
      }
    },
  };
  game.enter(game.at);
  game.events.length = 0;
  return game;
}
export { greenOf, HOLES };
