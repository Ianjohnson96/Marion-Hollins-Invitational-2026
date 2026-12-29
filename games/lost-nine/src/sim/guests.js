import { worth } from './golf.js';
import { GOLFER_SAYS } from '../data/letters.js';
import { greenOf } from './hole.js';
import { turn } from './rng.js';

/** `FEE` is dollars a minute from the plainest hole, on its own. */
const MOST = 36, FEE = 350, /** a new hole opens with this many seconds in the till */ FIRST = 25, BALL = 1.6, R = () => Math.random();

/**
 * Golfers on finished holes. Once there is a pro shop, every finished hole is open and earns by the minute: the money builds up as they come
 * through the gate, and is paid over whenever somebody tees off or holes out. They play badly, lose balls worth picking up,
 * and never undo your work.
 */
export function createGuests(game) {
  const list = /** @type {any[]} */ ([]), share = () => Math.min(1 + game.stats.party, Math.max(1, Math.floor(MOST / Math.max(1, game.done)))), lost = /** @type {any[]} */ ([]);
  const say = (g, text = GOLFER_SAYS[Math.floor(R() * GOLFER_SAYS.length)]) => { g.say = text; g.sayFor = 3.2; };
  /** Stops for the ball down the hole, roughly where a hopeful person would aim. */
  const plan = (def) => {
    const pts = [], sp = def.spine; for (let i = 1; i < sp.length - 1; i += 1) { const [x, z, r] = sp[i], a = R() * 6.28, q = R() * r * 0.6; pts.push([x + Math.cos(a) * q, z + Math.sin(a) * q]); }
    const [gx, gz] = greenOf(def); pts.push([gx + (R() - 0.5) * 5, gz + (R() - 0.5) * 5], [gx, gz]); return pts;
  };
  const start = (def, i) => {
    const [tx, tz] = def.tee, g = { hole: def, i, x: tx + (R() - 0.5) * 3, z: tz + 1 + i * 0.9, yaw: 0, look: Math.floor(R() * 1000), stops: plan(def), state: 'wait', t: 2 + i * 7 + R() * 5, ball: /** @type {any} */ (null), say: '', sayFor: 0, swing: 0 };
    g.ball = { x: tx, z: tz - 0.5, y: 0, rest: true }; return g;
  };
  /** Dollars a minute from one hole, or from the whole course. However many of a group there is room to draw, they all pay. */
  const isOpen = (def) => game.stats.golf && !def.grounds && !def.path && !!game.logOf(def.id).finished, basic = (def) => FEE * def.pay ** 0.05, of = (def) => (isOpen(def) ? basic(def) * worth(game.stats, game.done) : 0);
  const rate = (n = 0) => (n ? of(game.holes[n - 1].def) : game.course.holes.reduce((a, d) => a + of(d), 0)), till = /** @type {Record<number, number>} */ ({});
  const fee = (def) => of(def) / 3, pay = (g) => { const v = till[g.hole.id] ?? 0; till[g.hole.id] = 0; game.earnCash(v, 'fee', g.x, g.z); };
  /** Whoever was out when the game was saved has paid. */
  let back = game.totals.time > 0;
  return {
    list, lost, rate, /** what a hole is worth a minute before anything makes it better */ basic,
    step(dt) {
      const s = game.stats, p = game.player, fleet = s.fleet ? 3.4 : 1.7;
      const most = share(); for (const def of game.course.holes) {
        if (!isOpen(def)) continue; till[def.id] = (till[def.id] ?? (back ? 0 : of(def) * FIRST / 60)) + of(def) * dt / 60;
        for (let here = list.filter((g) => g.hole === def).length; here < most && list.length < MOST; here++) list.push(Object.assign(start(def, here), back ? { paid: true } : {}));
      } back = false;
      for (let k = list.length - 1; k >= 0; k--) {
        const g = list[k], b = g.ball; g.t -= dt; g.sayFor -= dt; g.swing = Math.max(0, g.swing - dt * 1.6); g.pace = 0; g.flop = Math.max(0, (g.flop ?? 0) - dt);
        if (!b.rest) {
          b.t += dt / b.time; const u = Math.min(1, b.t); b.x = b.fx + (b.tx - b.fx) * u; b.z = b.fz + (b.tz - b.fz) * u; b.y = Math.sin(u * Math.PI) * b.high;
          if (b.aim && Math.hypot(p.x - b.x, p.z - b.z) < 1.1 && u > 0.6) { b.aim = false; game.events.push({ type: 'bonked', x: b.x, z: b.z }); game.earnCash(fee(g.hole) * 1.5, 'sorry', p.x, p.z); say(g, 'Fore! Oh. Sorry. Here, take this.'); }
          if (u >= 1) { b.rest = true; if (b.gone) { this.lose(b.x, b.z, g.hole); say(g, 'Was that mine?'); b.x = b.back[0]; b.z = b.back[1]; } }
        }
        if (g.state === 'wait') { if (g.t <= 0) { g.state = 'aim'; g.t = 1.6; if (g.hole && !g.paid) { g.paid = true; game.totals.golfers++; pay(g); } } continue; }
        const [tx, tz] = g.stops[0] ?? [g.x, g.z];
        if (g.state === 'aim') {
          g.yaw = turn(g.yaw, Math.atan2(-(tx - g.x), -(tz - g.z)), 1 - Math.exp(-6 * dt));
          if (g.t > 0) continue;
          g.swing = 1; const putt = g.stops.length === 1, luck = R();
          if (!putt && luck < 0.1) { g.flop = 1.8; g.t = 3; say(g, 'I meant to do that.'); game.events.push({ type: 'whiff', x: g.x, z: g.z }); continue; }
          game.events.push({ type: 'tock', x: g.x, z: g.z });
          const far = Math.hypot(tx - b.x, tz - b.z); Object.assign(b, { rest: false, t: 0, fx: b.x, fz: b.z, tx, tz, time: putt ? 1.1 : 0.9 + far * 0.035, high: putt ? 0 : 2 + far * 0.2, gone: false, aim: false });
          if (!putt && luck < 0.1 + 0.11 * Math.min(3, s.balls)) { const e = g.hole.spine.reduce((m, q) => (Math.hypot(q[0] - tx, q[1] - tz) < Math.hypot(m[0] - tx, m[1] - tz) ? q : m)), a = R() * 6.28; b.gone = true; b.back = [tx, tz]; b.tx = e[0] + Math.cos(a) * (e[2] + 1.5); b.tz = e[1] + Math.sin(a) * (e[2] + 1.5); }
          else if (!putt && luck > 0.8 && Math.hypot(p.x - b.x, p.z - b.z) < 45 && Math.hypot(p.x - b.x, p.z - b.z) > 8) { b.aim = true; b.tx = p.x; b.tz = p.z; b.gone = true; b.back = [tx, tz]; }
          g.stops.shift(); g.state = 'walk'; g.t = 1.4; if (R() < 0.25) say(g);
        } else if (g.state === 'walk') {
          if (g.t > 0 || !b.rest) continue;
          const dx = b.x - g.x, dz = b.z - g.z, d = Math.hypot(dx, dz);
          if (d > 0.7) { g.yaw = turn(g.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-5 * dt)); const v = d > 9 ? fleet : 1.7; g.pace = v; g.riding = s.fleet && d > 9; g.x += dx / d * v * dt; g.z += dz / d * v * dt; continue; }
          g.riding = false; if (g.stops.length) { g.state = 'aim'; g.t = 1.4 + R(); } else { g.state = 'cheer'; g.t = 3; pay(g); say(g, ['Four! Or nine.', 'Put me down for a five.', 'A personal best.', 'And that is why we play.'][Math.floor(R() * 4)]); }
        } else if (g.t <= 0) list.splice(k, 1);
      }
      for (let i = lost.length - 1; i >= 0; i--) {
        const q = lost[i]; if (Math.hypot(q.x - p.x, q.z - p.z) > 1.5) continue;
        lost.splice(i, 1); game.earnCash(BALL * q.pay * s.balls * s.income * s.fees, 'ball', q.x, q.z); game.events.push({ type: 'ball', x: q.x, z: q.z });
      }
    },
    lose(x, z, def) { if (game.world.edge(x, z) > -6 && lost.length < 24) lost.push({ x, z, pay: def.pay }); },
  };
}
