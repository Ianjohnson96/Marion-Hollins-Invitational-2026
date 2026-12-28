import { createGame, toolsOwned, leafModes } from '../src/sim/game.js';
import { K } from '../src/sim/hole.js';
import { NODES } from '../src/data/tree.js';
import { buy, cost, nodeState } from '../src/sim/upgrades.js';
import { turn } from '../src/sim/rng.js';

const MOW = [K.WEED, K.TALL, K.SNOW, K.DRIFT];

/** A steady, slightly dim player. It walks to the nearest mess and buys the cheapest upgrade it can. */
export function makeBot(game, { shop = true, pause = 0.12 } = {}) {
  let yaw = 0, rest = 0, job = null, hold = 0, target = null, think = 0, stuck = 0, best = 1e9;
  const buys = [];
  const go = (tx, tz, dt, stop = 0.4) => {
    const p = game.player, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    const want = Math.atan2(-dx, -dz), diff = Math.abs(turn(0, want - yaw, 1));
    yaw = turn(yaw, want, Math.min(1, 3.2 * dt / Math.max(diff, 1e-3)));
    return { d, z: d > stop ? (diff > 1.2 ? 0.25 : 1) : 0 };
  };
  // Mow in lanes up and down the hole, as people do.
  let lanes = [], lane = 0;
  function planLanes() {
    const g = game, sp = g.hole.def.spine, w = g.stats.cutWidth * 0.86, pts = [];
    for (let i = 0; i + 1 < sp.length; i++) {
      const [ax, az, ar] = sp[i], [bx, bz, br] = sp[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 2.5);
      for (let k = 0; k < n; k++) { const t = k / n; pts.push([ax + (bx - ax) * t, az + (bz - az) * t, ar + (br - ar) * t, -(bz - az) / l, (bx - ax) / l]); }
    }
    const last = pts[pts.length - 1], R = sp[sp.length - 1][2];
    const dx = last[4], dz = -last[3];
    for (let q = 2; q < R + 1; q += 2) pts.push([last[0] + dx * q, last[1] + dz * q, Math.sqrt(Math.max(1, (R + 1) ** 2 - q * q)), last[3], last[4]]);
    lanes = []; lane = 0;
    const max = Math.max(...sp.map((q) => q[2])) + 1.4;
    let flip = false;
    for (let o = -max; o <= max; o += w) {
      const run = pts.filter((q) => Math.abs(o) <= q[2] + 1.2).map((q) => [q[0] + q[3] * o, q[1] + q[4] * o]).filter((q) => g.hole.inside(q[0], q[1]));
      if (flip) run.reverse();
      flip = !flip; lanes.push(...run);
    }
  }
  const messNear = (x, z) => { const h = game.hole; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = h.idx(x + a * 0.5, z + b * 0.5); if (c >= 0 && h.stage[c] && MOW.includes(h.kind[c])) return true; } return false; };
  function pick() {
    const h = game.hole, left = (id) => h.jobs[id] && !h.jobs[id].done;
    if (left('weeds') || left('snow')) { if (!(left('leaves') && h.progress('leaves') + 0.15 < h.progress(left('weeds') ? 'weeds' : 'snow'))) return 'mow'; }
    if (left('leaves')) return 'leaves';
    for (const id of ['sand', 'brambles', 'pond', 'paths', 'logs', 'junk', 'moles']) if (left(id)) return id;
    return 'mow';
  }
  return {
    buys,
    tick(dt) {
      const g = game, p = g.player, h = g.hole, s = g.stats;
      think -= dt; hold -= dt;
      if (shop && think <= 0) {
        think = 4;
        const list = NODES.filter((n) => nodeState(g.owned, n, g.open, g.cash) === 'ready' && !n.cosmetic).sort((a, b) => cost(a, g.owned[a.id] ?? 0) - cost(b, g.owned[b.id] ?? 0));
        if (list[0]) { buy(g, list[0].id); buys.push({ t: g.totals.time, id: list[0].id }); }
      }
      if (rest > 0) { rest -= dt; g.step(dt, { yaw, using: false }); return; }
      if (Math.random() < pause * dt) rest = 1;
      let input = { x: 0, z: 0, yaw, using: false, sprint: false, tool: p.tool, whistle: false, interact: false };
      if (g.bagFull() || g.bagWorth) { // It does what the prompt says
        const m = go(g.trailer.x, g.trailer.z, dt);
        input = { ...input, z: m.z, yaw, sprint: true, whistle: s.gerald === 1 && !g.trailer.moving && m.d > 7, interact: m.d < s.throwRange };
        g.step(dt, input); return;
      }
      if (hold <= 0 || !job) { job = pick(); hold = 14; target = null; }
      const reach = (kinds, tool, near) => {
        const c = target ? h.idx(...target) : -1;
        if (!target || !h.stage[c]) { const from = tool === 1 ? g.deck() : g.ahead({ 4: 1.35, 6: 1.9, 3: 1.25, 5: 1.7 }[tool]); target = h.nearestWork(kinds, from[0], from[1]); stuck = 0; best = 1e9; }
        stuck += dt;
        if (!target) { hold = 0; return; }
        const m = go(target[0], target[1], dt, near);
        if (m.d < best - 0.3) { best = m.d; stuck = 0; } // A long walk is not the same as being stuck
        input = { ...input, tool, z: m.z, yaw, using: tool === 1 ? true : m.d < near + 1.3 };
        const lead = { 1: s.ride === 2 ? 2.3 : s.ride ? 0.9 : 1.25, 4: 1.35, 6: 1.9, 3: 1.25, 5: 1.7 }[tool];
        if (m.d < lead - 0.25) input.z = -0.8; else if (tool !== 1) input.z = m.d > lead + 0.15 ? 1 : 0;
        if (tool === 6 || tool === 5) input.aim = m.d;
        if (stuck > 5) { input.x = Math.sin(stuck * 2); input.z = stuck % 3 < 1.5 ? 1 : -1; }
      };
      if (job === 'mow') {
        const d = g.deck();
        while (lane < lanes.length && (Math.hypot(lanes[lane][0] - d[0], lanes[lane][1] - d[1]) < 0.9 || !messNear(...lanes[lane]))) { lane++; stuck = 0; }
        if (lane >= lanes.length) {
          const id = h.jobs.snow ? 'snow' : 'weeds';
          if (h.progress(id) < 0.88) { planLanes(); stuck = 0; }
          reach(MOW, 1, 0.3);
        } else {
          stuck += dt;
          const m = go(lanes[lane][0], lanes[lane][1], dt, 0.2);
          input = { ...input, tool: 1, z: m.z, yaw, using: true };
          if (stuck > 6) { lane++; stuck = 0; }
        }
      }
      else if (job === 'brambles') reach([K.BRAMBLE], 3, 1.1);
      else if (job === 'sand') reach([K.SAND], 4, 0.6);
      else if (job === 'pond') reach([K.ALGAE], 5, 1.5);
      else if (job === 'paths') reach([K.DIRT], 6, 1.6);
      else if (job === 'leaves') {
        const L = g.leaves; let b = -1, bd = 1e9;
        for (let i = 0; i < L.n; i++) if (L.state[i] === 0 || (L.state[i] === 1 && leafModes(s)[p.leafMode] !== 'blower')) { const d = (L.x[i] - p.x) ** 2 + (L.z[i] - p.z) ** 2; if (d < bd) { bd = d; b = i; } }
        if (b < 0) hold = 0; else { const m = go(L.x[b], L.z[b], dt, 0.3); if (s.vac) p.leafMode = 1; input = { ...input, tool: 2, z: m.z, yaw, using: m.d < 5 }; }
      } else {
        const type = { logs: ['log'], junk: null, moles: ['mole'] }[job];
        let b = null, bd = 1e9;
        for (const o of h.objects) if (o.hp > 0 && (type ? type.includes(o.type) : !['log', 'mole'].includes(o.type))) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; b = o; } }
        if (!b) hold = 0; else { const m = go(b.x, b.z, dt, b.r + 0.9); input = { ...input, tool: job === 'logs' ? 3 : 7, z: m.z, yaw, using: m.d < b.r + 1.8 }; }
      }
      if (!toolsOwned(g).includes(input.tool)) input.using = false;
      g.step(dt, input);
    },
  };
}

/** Play from the start. Returns minutes per hole and when things were bought. */
export function play({ shop = true, holes = 9, limit = 90 * 60, only = 0, data = null } = {}) {
  const game = createGame(data);
  const out = [];
  for (let n = only || 1; n <= (only || holes); n++) {
    if (only) game.open = Math.max(game.open, n);
    if (game.at !== n) game.enter(n);
    const bot = makeBot(game, { shop });
    const t0 = game.totals.time, cash0 = game.totals.earned; let staff = 0, all = 0;
    while (!game.celebrating && game.totals.time - t0 < limit) {
      bot.tick(0.05);
      for (const e of game.events) if (e.type === 'cash') { all += e.v; if (e.why === 'staff') staff += e.v; }
      game.events.length = 0;
    }
    const times = [t0, ...bot.buys.map((b) => b.t)];
    let gap = 0; for (let i = 1; i < times.length; i++) gap = Math.max(gap, times[i] - times[i - 1]);
    out.push({ hole: n, minutes: (game.totals.time - t0) / 60, buys: bot.buys.length, first: (bot.buys[0]?.t ?? 1e9) - t0, gap, earned: game.totals.earned - cash0, staff: staff / all, cash: game.cash, done: game.celebrating, list: bot.buys });
    game.celebrating = false;
  }
  return { game, out };
}
