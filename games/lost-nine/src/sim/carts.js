import { HIRE_SAYS } from '../data/letters.js';
import { turn } from './rng.js';

const FARE = 6, LOOP = 4, R = () => Math.random();

/**
 * Hire carts. They leave the buggy stand and drive every leg of cart path you have restored, as far as it joins up,
 * paying as they finish each one. Clear a whole loop and they go all the way round, for a bonus.
 */
export function createHire(game) {
  const { course } = game, legs = course.legs, list = /** @type {any[]} */ ([]);
  const open = (n) => !!game.logOf(course.lawn + n).finished;
  let key = '', ways = /** @type {any[]} */ ([]), next = 0, gap = 0;

  /** Stitch legs into one line, there and back unless it is a loop. */
  const stitch = (ns, loop, back) => {
    let pts = /** @type {number[][]} */ ([]); const stops = []; for (const n of ns) { const l = legs[n - 1].line; pts.push(...(back ? l.slice().reverse() : l)); stops.push(pts.length - 1); }
    const run = (q) => q.reduce((a, v, i) => (a.push(i ? a[i - 1] + Math.hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1]) : 0), a), []); let at = run(pts);
    const far = at[at.length - 1], D = stops.map((i) => at[i]), ends = ns.map((n, k) => [D[k], n]);
    if (!loop) { for (let k = ns.length - 1; k >= 0; k--) ends.push([2 * far - (k ? D[k - 1] : 0), ns[k]]); pts = [...pts, ...pts.slice(0, -1).reverse()]; at = run(pts); }
    return { pts, at, len: at[at.length - 1], ends, loop, legs: ns, tip: loop ? -1 : far, far: ns[ns.length - 1], back };
  };
  const plan = () => {
    const k = legs.map((l) => (open(l.leg) ? 1 : 0)).join(''); if (k === key) return; key = k; ways = [];
    for (const [a, b] of course.loops) {
      const on = [], off = []; for (let n = a; n <= b && open(n); n++) on.push(n); for (let n = b; n >= a && open(n); n--) off.push(n);
      if (on.length === b - a + 1) ways.push(stitch(on, true, false)); else { if (on.length) ways.push(stitch(on, false, false)); if (off.length) ways.push(stitch(off, false, true)); }
    }
  };
  const fare = (n) => FARE * Math.min(legs[n - 1].pay, game.ceiling) * game.stats.fares * game.stats.income;
  const put = (c) => {
    const { pts, at } = c.way; while (c.i < pts.length - 2 && at[c.i + 1] < c.s) c.i++;
    const a = pts[c.i], b = pts[c.i + 1] ?? a, l = at[c.i + 1] - at[c.i] || 1, t = Math.min(1, (c.s - at[c.i]) / l), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    // Keep left, so they can pass.
    c.x = a[0] + (b[0] - a[0]) * t + dz * 0.55; c.z = a[1] + (b[1] - a[1]) * t - dx * 0.55; c.want = Math.atan2(-dx, -dz);
  };
  return {
    list, fare, get ways() { return ways; },
    /** Legs the hire carts can get to from the stand. */
    joined() { plan(); return new Set(ways.flatMap((w) => w.legs)); },
    /** Whether a leg, once finished, would join on to what is already open. */
    joins(n) { const [a, b] = course.loops.find(([p, q]) => n >= p && n <= q); return this.joined().has(n) || n === a || n === b || this.joined().has(n - 1) || this.joined().has(n + 1); },
    /** What a full stand brings in, a second. */
    rate() { if (!ways.length || !game.stats.hire) return 0; const s = game.stats, way = ways.map((w) => w.ends.reduce((v, [, n]) => v + fare(n), 0) / (w.len / s.hireSpeed + 6)); return s.hire * way.reduce((a, b) => a + b, 0) / way.length; },
    step(dt) {
      const s = game.stats, p = game.player; plan(); gap -= dt;
      if (!s.hire || !ways.length) { list.length = 0; return; }
      if (list.length < s.hire && gap <= 0) {
        gap = 7; const way = ways[next++ % ways.length], c = { way, s: 0, i: 0, x: way.pts[0][0], z: way.pts[0][1], yaw: 0, want: 0, look: Math.floor(R() * 1000), paid: 0, wait: 0, hold: 0, say: '', sayFor: 0, speed: 0, tipped: false }; put(c); c.yaw = c.want; list.push(c); game.totals.rides = (game.totals.rides ?? 0) + 1;
      }
      for (let k = list.length - 1; k >= 0; k--) {
        const c = list[k]; c.sayFor -= dt; c.hold = Math.max(0, c.hold - dt);
        // Stop for you, politely, and then less politely.
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), ahead = d < 3.2 && (-Math.sin(c.yaw) * dx - Math.cos(c.yaw) * dz) > 0.3;
        if (ahead && c.wait < 3.5) { c.wait += dt; if (!c.beeped) { c.beeped = true; game.events.push({ type: 'beep', x: c.x, z: c.z }); c.say = 'Beep.'; c.sayFor = 2; } } else if (!ahead) { c.wait = Math.max(0, c.wait - dt); if (!c.wait) c.beeped = false; }
        const go = c.hold > 0 || (ahead && c.wait < 3.5) ? 0 : s.hireSpeed; c.speed += (go - c.speed) * (1 - Math.exp(-2.5 * dt)); c.s += c.speed * dt; put(c); c.yaw = turn(c.yaw, c.want, 1 - Math.exp(-5 * dt));
        while (c.paid < c.way.ends.length && c.s >= c.way.ends[c.paid][0] - 0.5) { const n = c.way.ends[c.paid++][1]; game.earnCash(fare(n), 'fare', c.x, c.z); if (R() < 0.3) { c.say = HIRE_SAYS[Math.floor(R() * HIRE_SAYS.length)]; c.sayFor = 3; } }
        if (c.way.tip > 0 && !c.tipped && c.s >= c.way.tip) { c.tipped = true; c.hold = 1.2; if (s.sweep) this.sweep(c); }
        if (c.s < c.way.len) continue;
        if (c.way.loop) { game.earnCash(LOOP * s.tour * fare(c.way.legs[Math.floor(c.way.legs.length / 2)]), 'loop', c.x, c.z); game.events.push({ type: 'loop', x: c.x, z: c.z }); }
        list.splice(k, 1);
      }
    },
    /** With brooms on, each cart clears a few metres of the next leg before it turns round. */
    sweep(c) {
      const n = c.way.far + (c.way.back ? -1 : 1), h = legs[n - 1] && game.world.byId(course.lawn + n); if (!h || open(n)) return;
      for (let i = 0; i < 4 * game.stats.sweep; i++) { const t = h.nearestWork([7], c.x, c.z); if (!t) return; const r = h.clearCircle([7], t[0], t[1], 1.6, 1, game.time); if (r.cells) game.earn(r.units, h, 'staff', t[0], t[1]); }
    },
  };
}
