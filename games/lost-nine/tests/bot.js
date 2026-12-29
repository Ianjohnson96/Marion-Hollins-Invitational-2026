import { createGame, toolsOwned, leafModes } from '../src/sim/game.js';
import { K, JOBS } from '../src/sim/hole.js';
import { DECK } from '../src/sim/tools.js';
import { NODES } from '../src/data/upgrades.js';
import { REPAIRS } from '../src/data/club.js';
import { frontOf } from '../src/data/course.js';
import { buy, cost, fitSpecial, nodeState } from '../src/sim/upgrades.js';
import { SPECIALS } from '../src/data/specials.js';
import { byHand } from '../src/data/ladders.js';
import { turn } from '../src/sim/rng.js';
import { reachOf, readyForFlag, undone } from '../src/sim/mends.js';

const MOW = [K.WEED, K.TALL, K.MOSS];
const HAND = { brambles: 3, sand: 4, drifts: 4, pond: 5, paths: 6, logs: 3, junk: 7, moles: 7, growth: 1, holes: 7 };

/** A steady, slightly dim player. It walks between holes, goes to the yard to spend, and does the nearest mess. */
export function makeBot(game, { pause = 0.12, order = null } = {}) {
  const LAWN = game.course.lawn, LEGS = game.course.legs, plan = order ?? [1, LAWN, ...game.course.holes.slice(1).map((d) => d.id)];
  let yaw = 0, rest = 0, job = null, hold = 0, target = null, stuck = 0, best = 1e9, path = null, pathTo = null, errand = 0, lanes = [], lane = 0, laneHole = 0, here = 0, arrived = false;
  const buys = [], skip = new Map();
  /** The way out of the clubhouse, one doorway at a time, for when it has wandered in. */
  const OUT = { shop: [3.4, 8], lockers: [3.4, 0.4], tea: [-3.4, -3], hall: [0, 8] }, C = game.course.buildings.club;
  const go = (tx, tz, dt, stop = 0.4) => {
    const room = game.room(); if (room) { const [a, b] = OUT[room], x = game.player.x - C.x, z = game.player.z - C.z; if (room === 'lockers' && Math.abs(x - 3.4) > 0.22) { tx = C.x + 3.4; tz = C.z - (x > 1.5 && z < -4.2 ? 4.35 : 2.6); } else if (room === 'shop' && Math.abs(x - 3.4) > 0.22) { tx = C.x + 3.4; tz = C.z + 2.4; } else { tx = C.x + a; tz = C.z + b; } const want = Math.atan2(game.player.x - tx, game.player.z - tz); yaw = turn(yaw, want, 0.4); return { d: 9, diff: 0, z: 1 }; }
    const p = game.player, d = Math.hypot(tx - p.x, tz - p.z), [ax, az] = game.world.around(p.x, p.z, tx, tz), want = Math.atan2(p.x - ax, p.z - az), diff = Math.abs(turn(0, want - yaw, 1));
    yaw = turn(yaw, want, Math.min(1, 3.2 * dt / Math.max(diff, 1e-3)));
    return { d, diff, z: d > stop ? (diff > 1.2 ? 0.25 : 1) : 0 };
  };
  let crossing = false, jam = 0, jx = 0, jz = 0;
  /** Follow the paths to somewhere far, then walk straight. */
  const travel = (x, z, dt, near) => {
    const p = game.player, d = Math.hypot(x - p.x, z - p.z); let q = [x, z];
    if (d > 24) {
      if (!pathTo || Math.hypot(pathTo[0] - x, pathTo[1] - z) > 6 || !path?.length) { path = game.world.route(p.x, p.z, x, z); pathTo = [x, z]; }
      while (path.length > 1 && Math.hypot(path[0][0] - p.x, path[0][1] - p.z) < 4) path.shift(); q = path[0];
    } else path = null;
    const m = go(q[0], q[1], dt, path?.length > 1 ? 0.2 : near); jam += dt; if (Math.hypot(p.x - jx, p.z - jz) > 1) { jam = 0; jx = p.x; jz = p.z; }
    const i = { z: m.z, x: jam > 2 ? Math.sin(jam * 1.5) : 0, yaw, sprint: m.diff < 0.7, tool: 1 }; if (jam > 9) { jam = 0; path = null; } return [i, d];
  };
  // Mow in lanes up and down the hole, as people do.
  function planLanes() {
    const g = game, H = g.holes[here - 1], sp = H.def.spine, w = g.stats.cutWidth * 0.86, pts = [];
    for (let i = 0; i + 1 < sp.length; i++) {
      const [ax, az, ar] = sp[i], [bx, bz, br] = sp[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 2.5);
      for (let k = 0; k < n; k++) { const t = k / n; pts.push([ax + (bx - ax) * t, az + (bz - az) * t, ar + (br - ar) * t, -(bz - az) / l, (bx - ax) / l]); }
    }
    const last = pts[pts.length - 1], R = sp[sp.length - 1][2], dx = last[4], dz = -last[3];
    for (let q = H.def.grounds ? -R : 2; q < R + 1; q += 2) pts.push([last[0] + dx * q, last[1] + dz * q, Math.sqrt(Math.max(1, (R + 1) ** 2 - q * q)), last[3], last[4]]);
    lanes = []; lane = 0; laneHole = here; const max = Math.max(...sp.map((q) => q[2])) + 1.4; let flip = false;
    for (let o = -max; o <= max; o += w) {
      const run = pts.filter((q) => Math.abs(o) <= q[2] + 1.2).map((q) => [q[0] + q[3] * o, q[1] + q[4] * o]).filter((q) => H.inside(q[0], q[1]));
      if (flip) run.reverse(); flip = !flip; lanes.push(...run);
    }
  }
  const messNear = (x, z) => { const h = game.holes[here - 1]; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = h.idx(x + a * 0.5, z + b * 0.5); if (c >= 0 && h.stage[c] && MOW.includes(h.kind[c])) return true; } return false; };
  const near = (h) => { // The next bit of path still to do, not where it shares ground with the last leg
    if (!h.def.path) return h.def.trailer; const p = game.player, o = h.objects.filter((q) => q.hp > 0).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    return h.nearestWork([K.MOSS], p.x, p.z) ?? (o ? [o.x, o.z] : h.def.trailer);
  };
  const can = (h, id) => { const s = game.stats, t = toolsOwned(game); if (h.jobs[id].done) return false; if (id === 'flag') return readyForFlag(h); if (JOBS[id].mends || id === 'turf') return true; return id === 'weeds' ? h.def.tough <= s.grade : id === 'leaves' ? true : t.includes(HAND[id]); };
  const todo = (h) => (game.logOf(h.def.id).finished ? [] : Object.keys(h.jobs).filter((id) => can(h, id)));
  function pick(h) {
    const list = todo(h); if (!list.length) return null;
    if (list.includes('weeds') && !(list.includes('leaves') && h.progress('leaves') + 0.15 < h.progress('weeds'))) return 'weeds';
    if (list.includes('growth')) return 'growth'; if (list.includes('leaves')) return 'leaves';
    return ['sand', 'drifts', 'brambles', 'pond', 'paths', 'logs', 'junk', 'moles', 'holes', 'turf', 'sprinklers', 'repairs', 'flag'].find((id) => list.includes(id)) ?? null;
  }
  const choose = () => {
    if (byHand(game) && todo(game.holes[LAWN - 1]).length) return LAWN; // With scissors you stay by the yard, where the bins and the counters are
    if (here === LAWN && !game.done && !game.stats.engine) here = 0;
    if (todo(game.holes[here - 1] ?? game.hole).length && here) return here;
    // After each hole it clears the next stretch of path or two, once cart hire is open
    const leg = LEGS.find((d) => todo(game.holes[d.id - 1]).length); if (leg && game.built.hire && game.paths < game.done + (game.done > 2 ? 2 : 1)) return leg.id;
    return plan.find((n) => todo(game.holes[n - 1]).length) ?? leg?.id ?? 0;
  };
  const shopping = () => {
    const g = game, price = (n) => cost(n, g.owned[n.id] ?? 0) * (n.big ? 0.3 : 1);
    // Cheapest first, but a new machine that is nearly affordable is worth saving for.
    const list = NODES.filter((n) => !n.cosmetic && nodeState(g, n, Infinity) === 'ready').sort((a, b) => price(a) - price(b)); return list.find((n) => nodeState(g, n) === 'ready' && !(list[0].big && cost(list[0], g.owned[list[0].id] ?? 0) < g.cash * 1.6 && n !== list[0]));
  };
  const repair = () => { let b = null; for (const id in REPAIRS) { const j = game.nextRepair(id); if (j && (game.sites[j.id] !== undefined || (j.needs <= game.done && j.cost < game.cash * 0.8)) && (!b || j.cost < b.j.cost)) b = { id, j }; } return b; };
  return {
    buys, get state() { return { here, job, errand, stuck, target }; },
    tick(dt) {
      const g = game, p = g.player, s = g.stats; hold -= dt; errand -= dt;
      if (rest > 0) { rest -= dt; g.step(dt, { yaw, using: false }); return; }
      if (Math.random() < pause * dt) rest = 1;
      const next = errand <= 0 ? shopping() : null;
      if (next) {
        const shop = g.shopAt(next.limb);
        if (shop.d <= 0) { for (const limb in SPECIALS) if (!g.specials[limb] && g.shopAt(limb).d <= 0) fitSpecial(g, limb, SPECIALS[limb][0].id); for (let n = next, k = 0; n && k < 6 && g.shopAt(n.limb).d <= 0; n = shopping(), k++) { buy(g, n.id); buys.push({ t: g.totals.time, id: n.id }); } errand = shopping() && g.shopAt(shopping().limb).d < 25 ? 0 : s.shopRange > 1 ? 6 : 12; } else { // A real player waits until it is worth the walk
          const worth = shop.d < 30 || errand < -45 || g.cash > 3 * cost(next, g.owned[next.id] ?? 0); if (worth) { g.step(dt, travel(shop.x, shop.z, dt, 0.8)[0]); return; } }
      }
      if (!g.board.now && g.shopAt().d <= 0) { const i = g.board.notes.findIndex((n) => ['clip', 'bags', 'leaves', 'hole'].includes(n.id)); if (i >= 0) g.board.take(i); } // It takes whichever odd job it was going to do anyway
      const fix = repair();
      if (fix && (g.site?.id === fix.id && !g.site.far || errand < 0 || Math.hypot(p.x, p.z) < 34)) {
        const f = frontOf(g.course.buildings[fix.id]); if (g.site?.id === fix.id && !g.site.far) { g.step(dt, { yaw, interact: g.action?.id === 'repair', holding: true, using: false }); if (g.built[fix.j.id]) buys.push({ t: g.totals.time, id: fix.j.id }); return; }
        if (Math.hypot(p.x, p.z) < 34 || Object.values(g.sites).length || g.cash > fix.j.cost * 2) { g.step(dt, travel(f[0], f[1], dt, 0.8)[0]); return; }
      }
      if (g.bagFull() || g.bagWorth) { // It does what the prompt says
        const [i, d] = travel(g.bin.x, g.bin.z, dt, 0.4); g.step(dt, { ...i, whistle: s.gerald === 1 && !g.trailer.moving && d > 7, interact: d < s.throwRange }); return;
      }
      const was = here; here = choose(); if (was !== here) { job = null; hold = 0; lanes = []; arrived = false; }
      if (!here) { // Waiting for money: help the staff by standing about on the lawn
        g.step(dt, travel(...g.course.start, dt, 1)[0]); return; }
      const h = g.holes[here - 1];
      if (g.at === here) arrived = true;
      if (h.edge(p.x, p.z) < -10 && !crossing) arrived = false; crossing = false;
      if (g.at !== here && !arrived) { const q = near(h); if (h.def.path && Math.hypot(q[0] - p.x, q[1] - p.z) <= 4) arrived = true; else { g.step(dt, travel(...q, dt, 1)[0]); return; } }
      if (hold <= 0 || !job || !can(h, job)) { job = pick(h); hold = 14; target = null; }
      if (!job) { here = 0; g.step(dt, { yaw }); return; }
      let input = { x: 0, z: 0, yaw, using: false, tool: p.tool };
      const reach = (kinds, tool, near) => {
        const hand = tool === 1 && byHand(g), mow = tool === 1 && !hand, lead = { 1: hand ? 1.2 : DECK[s.ride], 4: s.sander > 1 ? 1.35 : 1.1, 6: s.washer > 1 ? 1.9 : 1.4, 3: 1.25, 5: 1.7 }[tool], c = target ? h.idx(...target) : -1;
        if (!target || !h.stage[c]) { const from = tool === 1 ? g.deck() : g.ahead(lead); target = h.nearestWork(kinds, from[0], from[1], (i, j) => (skip.get(`${i},${j}`) > g.time ? 500 : 0)); stuck = 0; best = 1e9; }
        stuck += dt; if (!target) { hold = 0; return; }
        const m = go(target[0], target[1], dt, near); if (m.d < best - 0.3) { best = m.d; stuck = 0; } // A long walk is not the same as being stuck
        input = { ...input, tool, z: m.z, yaw, using: mow ? true : m.d < near + 1.3 };
        if (m.d < lead - 0.25) input.z = -0.8; else if (!mow) input.z = m.d > lead + 0.15 ? 1 : 0;
        if (tool === 6 || tool === 5 || hand) input.aim = m.d;
        if (stuck > (hand ? 2 : 5)) { input.x = Math.sin(stuck * 2); input.z = stuck % 3 < 1.5 ? 1 : -1; }
        if (stuck > (hand ? 5 : 14)) { skip.set(`${Math.floor((target[0] - h.x0) / 2)},${Math.floor((target[1] - h.z0) / 2)}`, g.time + 60); target = null; }
      };
      if ((job === 'weeds' || job === 'growth') && byHand(g)) reach(MOW, 1, 0.9);
      else if (job === 'weeds' || job === 'growth') {
        crossing = true; if (laneHole !== here || !lanes.length) planLanes();
        const d = g.deck(); while (lane < lanes.length && (Math.hypot(lanes[lane][0] - d[0], lanes[lane][1] - d[1]) < 0.9 || !messNear(...lanes[lane]))) { lane++; stuck = 0; }
        if (lane >= lanes.length) { if (h.progress(job) < 0.86 && !h.def.path) { planLanes(); stuck = 0; } reach(MOW, 1, 0.3); } else {
          if (Math.hypot(lanes[lane][0] - p.x, lanes[lane][1] - p.z) > (h.def.path ? 14 : 45)) { g.step(dt, travel(...lanes[lane], dt, 1)[0]); return; }
          stuck += dt; const m = go(lanes[lane][0], lanes[lane][1], dt, 0.2); input = { ...input, tool: 1, z: m.z, yaw, using: true }; if (stuck > 6) { lane++; stuck = 0; }
        }
      } else if (job === 'leaves') {
        const L = h.leaves; let b = -1, bd = 1e9;
        for (let i = 0; i < L.n; i++) if (L.state[i] === 0 || (L.state[i] === 1 && leafModes(s)[p.leafMode] !== 'blower')) { const d = (L.x[i] - p.x) ** 2 + (L.z[i] - p.z) ** 2; if (d < bd) { bd = d; b = i; } }
        if (b < 0) hold = 0; else { const m = go(L.x[b], L.z[b], dt, 0.3); if (s.vac) p.leafMode = 1; stuck += dt; input = { ...input, tool: 2, x: stuck % 9 > 8 ? 1 : 0, z: m.z, yaw, using: m.d < 5, aim: m.d }; if (!s.blower && s.leafer < 2) { input.z = m.d > 1.1 ? 1 : 0; input.x = 0; } }
      } else if (job === 'turf') {
        const q = h.nearestWork([K.BARE], p.x, p.z); if (!q) hold = 0; else { const m = go(q[0], q[1], dt, 0.6); input = { ...input, z: m.d < 1.6 ? 0.5 : m.z, yaw, holding: m.d < 3 }; }
      } else if (JOBS[job].mends) {
        const o = undone(h).filter((q) => JOBS[job].mends.includes(q.type)).sort((a, b) => reachOf(a, p.x, p.z) - reachOf(b, p.x, p.z))[0];
        if (!o) hold = 0; else if (g.mend?.o && !g.mend.pile && !g.mend.need) input = { ...input, yaw, holding: true }; else {
          const fetch = o.pile && !g.arms && !s.belt, end = o.type === 'bridge' ? [1, -1].map((k) => [o.x + Math.sin(o.rot) * k * (o.len / 2 + 0.8), o.z + Math.cos(o.rot) * k * (o.len / 2 + 0.8)]).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))[0] : [o.x, o.z], q = fetch ? o.pile : end, m = go(q[0], q[1], dt, 0.8);
          stuck += dt; input = { ...input, z: m.z, x: stuck % 9 > 8 ? 1 : 0, yaw, interact: g.action?.id === 'planks' };
        }
      } else if (JOBS[job].kinds) reach(JOBS[job].kinds, HAND[job], { brambles: 1.1, sand: 0.6, drifts: 0.6, pond: 1.5, paths: 1.6 }[job]);
      else {
        let b = null, bd = 1e9; for (const o of h.objects) if (o.hp > 0 && JOBS[job].types.includes(o.type)) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; b = o; } }
        if (!b) hold = 0; else { const m = go(b.x, b.z, dt, b.r + 0.9); stuck += dt; input = { ...input, tool: HAND[job], x: stuck % 9 > 7.5 ? 1 : 0, z: m.z, yaw, using: m.d < b.r + 1.8 }; }
      }
      g.step(dt, input);
    },
  };
}

/** Play from the start until the club door opens, or time runs out. */
export function play({ limit = 5 * 3600, data = null, watch = null } = {}) {
  const game = createGame(data), bot = makeBot(game), done = [], why = {}; let last = 0;
  while (!game.ready() && game.totals.time < limit) {
    bot.tick(0.05);
    for (const e of game.events) { if (e.type === 'cash') why[e.why] = (why[e.why] ?? 0) + e.v; if (e.type === 'holedone') done.push({ hole: e.n, at: game.totals.time / 60, cash: game.cash, buys: bot.buys.length }); }
    game.events.length = 0;
    if (watch && game.totals.time - last > (+process.env.EVERY||60)) { last = game.totals.time; watch(game, bot); }
  }
  const times = [0, ...bot.buys.map((b) => b.t)], gaps = times.slice(1).map((t, i) => [t - times[i], t]).sort((a, b) => b[0] - a[0]);
  return { game, done, why, buys: bot.buys, gaps, minutes: game.totals.time / 60 };
}
