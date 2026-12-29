import { K, OBJECTS } from './hole.js';
import { MOW, SANDY, damage } from './tools.js';
import { layTurf, mendOn, reachOf, undone } from './mends.js';
import { makeRng, turn } from './rng.js';

const GRAZE = [K.TALL, K.BRAMBLE, K.WEED, K.MOSS];
/** What a Kevin can do after each training module. */
const LESSONS = [[...MOW], [...SANDY], [K.ALGAE], [K.DIRT]];

export const KEVIN_NAMES = ['Kevin', 'Also Kevin', 'New Kevin', 'Kevin (Regional)', 'Kevin, Intern', 'Kevin, Acting', 'Kevin B', 'Not Kevin (Kevin)', 'Kevin 2', 'Kevin, Night Shift'];
export const GOAT_NAMES = ['Susan', 'Brian', 'The Other Brian', 'Goat, Intern', 'Goat, Temp'];

export const createHelpers = () => ({ kevins: [], goats: [], drones: [], tornadoes: [], gophers: [], /** Nigel, Grubb's nephew */ menders: [], rng: makeRng(9), look: 0 });

function fit(list, count, make) {
  while (list.length > count) list.pop();
  while (list.length < count) list.push(make(list.length));
}

/** Head for (tx, tz). Returns the distance left. */
function drive(a, speed, dt) {
  const d = Math.hypot(a.tx - a.x, a.tz - a.z), [nx, nz] = a.y ? [a.tx, a.tz] : a.world.around(a.x, a.z, a.tx, a.tz), dx = nx - a.x, dz = nz - a.z, l = Math.hypot(dx, dz) || 1; a.pace = 0;
  if (d > 0.05) {
    a.yaw = turn(a.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-7 * dt));
    const go = Math.min(l, speed * dt); a.pace = speed;
    a.x += (dx / l) * go; a.z += (dz / l) * go;
  }
  return d;
}

export function stepHelpers(game, dt) {
  const { helpers: H, stats: s, player: p } = game;
  const home = (i) => ({ x: p.x + 2.2 + (i % 5) * 0.8, z: p.z + 2 + Math.floor(i / 5) * 0.8, yaw: 0, tx: p.x, tz: p.z, wait: i * 0.13, busy: false, hole: game.hole, world: game.world, i, big: false });
  fit(H.kevins, s.kevins + s.bigKevin, home); fit(H.goats, s.goats, home); fit(H.gophers, s.gopher ? 1 : 0, home); fit(H.menders, s.nephew ? 1 : 0, home);
  fit(H.drones, s.drones, (i) => ({ ...home(i), y: 2.4, load: 0, value: 0, leaf: -1 })); fit(H.tornadoes, s.tornado, home);
  H.kevins.forEach((k, i) => { k.big = i < s.bigKevin; });

  /** Holes with something left for these hands, where you are first. Those told to roam skip it if they can. */
  const jobsFor = (a, has) => {
    const all = game.holes.filter((h) => !game.logOf(h.def.id).finished && has(h)), here = all.includes(game.hole);
    if (s.roam && a.i % 2) { const away = all.filter((h) => h !== game.hole); if (away.length) return away[Math.floor(a.i / 2) % away.length]; }
    if (s.roam && !here && all.length && !game.site) return all[a.i % all.length];
    return here ? game.hole : null;
  };
  const kinds = (h) => LESSONS.slice(0, s.kevinJobs).flat().filter((k) => (k === K.WEED || k === K.TALL ? h.def.tough <= s.grade && !h.def.path : k === K.MOSS ? !!(h.def.path || h.def.grounds) : true));
  const left = (h, ks) => (ks.some((k) => MOW.includes(k)) && (h.jobs.weeds?.left > 0 || h.jobs.growth?.left > 0)) || (ks.includes(K.SAND) && (h.jobs.sand?.left > 0 || h.jobs.drifts?.left > 0)) || (ks.includes(K.ALGAE) && h.jobs.pond?.left > 0) || (ks.includes(K.DIRT) && h.jobs.paths?.left > 0) || (ks.includes(K.BRAMBLE) && h.jobs.brambles?.left > 0);

  /** Pick somewhere to work. Nearby first, which is cheap; the whole hole only when that runs out. */
  const need = (a, ks, list) => {
    a.wait -= dt; if (a.wait > 0) return;
    const h = a.hole, c = h.idx(a.tx, a.tz);
    if (a.busy && c >= 0 && h.stage[c] && ks.includes(h.kind[c]) && Math.hypot(a.tx - a.x, a.tz - a.z) > 0.2) return;
    let t = h.inside(a.x, a.z) ? h.workNear(ks, a.x, a.z, a.yaw) : null;
    t ??= h.nearestWork(ks, a.x, a.z, (i, j) => { let q = 0; for (const o of list) if (o !== a && o.hole === h && Math.abs((o.tx - h.x0) / 2 - i) < 2 && Math.abs((o.tz - h.z0) / 2 - j) < 2) q += 40; return q; });
    a.busy = !!t; a.wait = t ? 0.08 : 1.5 + a.i * 0.05;
    if (t) [a.tx, a.tz] = t;
  };
  /** Decide the hole now and then, and go there at a trot, through the trees if need be. */
  const post = (a, has) => {
    a.think = (a.think ?? 0) - dt;
    if (a.think <= 0) { a.think = 1.5 + (a.i % 7) * 0.1; const h = jobsFor(a, has); if (h && h !== a.hole) { a.hole = h; a.busy = false; a.wait = 0; a.there = false; } a.idle = !h; }
    if (a.idle) { a.there = false; return false; }
    // Once there, a corner cut across the rough is not a reason to start again: cart paths are thin and wind about.
    const out = a.hole.edge(a.x, a.z); if (out > -1 || a.hole.inside(a.x, a.z)) a.there = true; if (a.there && out > -40) return true;
    [a.tx, a.tz] = a.hole.def.trailer; drive(a, 9, dt); a.busy = false; return false;
  };

  for (const k of H.kevins) {
    if (k.away) continue; // Off on an adventure, see shows.js
    const ks = kinds(k.hole); k.cut = 0; k.building = false;
    if (!post(k, (h) => left(h, kinds(h)))) { if (k.idle) lounge(game, k, dt); continue; }
    need(k, ks, H.kevins);
    if (!k.busy) continue;
    drive(k, s.kevinSpeed * s.staff * (k.big ? 0.8 : 1), dt);
    const r = k.hole.clearRect(ks, k.x, k.z, k.yaw, k.big ? s.kevinWidth * 2.6 : s.kevinWidth, k.big ? 1.3 : 0.6, k.big ? 3 : s.cutPower ? 1 : 0, game.time, 0.7);
    if (r.cells) game.earn(r.units, k.hole, 'staff', k.x, k.z);
    k.cut = r.cells;
  }
  for (const g of H.goats) {
    g.chew = Math.max(0, (g.chew ?? 0) - dt);
    if (!post(g, (h) => left(h, GRAZE))) { if (g.idle) lounge(game, g, dt); continue; }
    need(g, GRAZE, H.goats);
    if (!g.busy) continue;
    const d = drive(g, 1.6 * s.staff, g.chew > 0 ? 0 : dt);
    if (d < 0.5 && g.chew <= 0) {
      const r = g.hole.clearCircle(GRAZE, g.tx, g.tz, s.goatBite, 1, game.time); g.chew = 0.7 / s.staff;
      if (r.cells) { game.earn(r.units, g.hole, 'staff', g.x, g.z); game.events.push({ type: 'munch', x: g.x, z: g.z, n: r.cells }); }
    }
  }
  for (const g of H.gophers) {
    const jobs = (h) => h.objects.some((o) => o.hp > 0 && OBJECTS[o.type].tool === 'hammer'); g.chew = Math.max(0, (g.chew ?? 0) - dt);
    if (!post(g, jobs)) { if (g.idle) lounge(game, g, dt); continue; }
    if (!g.goal || g.goal.hp <= 0) { let bd = 1e9; g.goal = null; for (const o of g.hole.objects) if (o.hp > 0 && OBJECTS[o.type].tool === 'hammer') { const d = (o.x - g.x) ** 2 + (o.z - g.z) ** 2; if (d < bd) { bd = d; g.goal = o; } } }
    if (!g.goal) continue;
    g.tx = g.goal.x; g.tz = g.goal.z;
    if (Math.hypot(g.tx - g.x, g.tz - g.z) > g.goal.r + 0.4) drive(g, 4.5 * s.staff, dt); else if (g.chew <= 0) { g.chew = 0.6 / s.staff; damage(game, g.goal, 2, 'staff'); }
  }
  for (const n of H.menders) {
    const fix = (h) => undone(h).filter((o) => o.type !== 'cup'), has = (h) => fix(h).length > 0 || (h.jobs.turf?.left > 0 && !h.jobs.turf.done), v = s.nephew > 1 ? 2 : 1; n.at = null;
    if (!post(n, has)) { if (n.idle) lounge(game, n, dt); continue; }
    const o = fix(n.hole).sort((a, b) => reachOf(a, n.x, n.z) - reachOf(b, n.x, n.z))[0];
    if (o) { const side = o.type === 'bridge' ? o.len / 2 + 0.6 : 0.8; n.tx = o.x - Math.sin(o.rot) * side; n.tz = o.z - Math.cos(o.rot) * side; if (drive(n, 3 * s.staff, dt) < 0.5) { n.at = o; n.yaw = Math.atan2(-(o.x - n.x), -(o.z - n.z)); mendOn(game, n.hole, o, dt * 0.45 * v, 'staff'); } continue; }
    need(n, [K.BARE], H.menders); if (!n.busy) continue; drive(n, 1.5 * v * s.staff, dt); layTurf(game, n.x, n.z, n.yaw, 1.1, 'staff');
  }
  for (const t of H.tornadoes) {
    if (!post(t, (h) => h.jobs.leaves?.left > 0)) { if (t.idle) lounge(game, t, dt); continue; }
    const L = t.hole.leaves; t.wait -= dt;
    if (t.wait <= 0 || Math.hypot(t.tx - t.x, t.tz - t.z) < 0.6) { t.wait = 1.2; const i = nearLeaf(L, t.x, t.z, H.tornadoes.filter((o) => o !== t)); if (i >= 0) { t.tx = L.x[i]; t.tz = L.z[i]; } }
    drive(t, 3.6 * s.staff, dt); let n = 0;
    for (let i = 0; i < L.n; i++) if (L.state[i] !== 2 && (L.x[i] - t.x) ** 2 + (L.z[i] - t.z) ** 2 < 5) { L.drop(i); game.leafGone(t.hole); n++; }
    if (n) game.earnCash(n * game.leafValue(t.hole), 'staff', t.x, t.z);
  }
  for (const d of H.drones) stepDrone(game, d, dt, post);
}

function nearLeaf(L, x, z, others) {
  let bd = 1e9, best = -1;
  for (let i = 0; i < L.n; i++) {
    if (L.state[i] !== 0) continue;
    const q = (L.x[i] - x) ** 2 + (L.z[i] - z) ** 2;
    if (q < bd && !others.some((o) => (o.tx - L.x[i]) ** 2 + (o.tz - L.z[i]) ** 2 < 9)) { bd = q; best = i; }
  }
  return best;
}

/** With nothing to do, stay near you. On the lawn, hard hats go and help with the building. */
function lounge(game, a, dt) {
  const p = game.player, site = game.stats.hats && game.helpers.kevins.includes(a) && game.site;
  if (site) {
    const [x, z] = site.front, t = a.i * 2.4; a.tx = x + Math.cos(t) * (0.8 + (a.i % 4) * 0.5); a.tz = z + Math.sin(t) * 1.1;
    if (drive(a, 5, dt) < 0.4) { a.building = true; a.yaw = Math.atan2(-(site.b.x - a.x), -(site.b.z - a.z)); game.workOn(site, dt * 0.22); }
    return;
  }
  a.wait -= dt;
  if (a.wait <= 0) { a.wait = 1.5 + game.helpers.rng() * 3; const t = game.helpers.rng() * 6.28, r = 3.5 + game.helpers.rng() * 4; a.tx = p.x + Math.cos(t) * r; a.tz = p.z + Math.sin(t) * r; }
  const d = Math.hypot(p.x - a.x, p.z - a.z); drive(a, d > 14 ? 7 : 1.1, dt);
}

function stepDrone(game, d, dt, post) {
  const s = game.stats, speed = s.droneSpeed * s.staff; d.wait -= dt;
  const bin = { x: d.hole.def.trailer[0], z: d.hole.def.trailer[1] };
  if (d.load >= 14 || (d.load > 0 && d.home)) {
    d.tx = bin.x; d.tz = bin.z;
    if (drive(d, speed, dt) < 0.6) { game.earnCash(d.value, 'staff', d.x, d.z); d.load = 0; d.value = 0; d.leaf = -1; d.home = false; }
    return;
  }
  if (!post(d, (h) => h.jobs.leaves?.left > 0 || h.jobs.pond?.left > 0)) { if (d.load > 0) d.home = true; else if (d.idle) lounge(game, d, dt); d.leaf = -1; return; }
  const hole = d.hole, L = hole.leaves;
  if (d.leaf < 0 || L.state[d.leaf] === 2) {
    d.leaf = -1; if (d.wait > 0) return;
    d.leaf = hole.jobs.leaves?.left > 0 ? nearLeaf(L, d.x, d.z, game.helpers.drones.filter((o) => o !== d && o.leaf >= 0 && o.hole === hole)) : -1;
    if (d.leaf < 0 && d.load > 0) { d.home = true; return; } // Nothing more to pick up: take these in first
    if (d.leaf < 0) {
      const t = hole.jobs.pond?.left > 0 ? hole.nearestWork([K.ALGAE], d.x, d.z) : null; d.pond = !!t; d.wait = t ? 0.35 : 2;
      if (t) {
        [d.tx, d.tz] = t;
        if (Math.hypot(d.tx - d.x, d.tz - d.z) < 0.8) { const r = hole.clearCircle([K.ALGAE], d.tx, d.tz, 0.55, 0, game.time); if (r.cells) game.earn(r.units, hole, 'staff', d.x, d.z); } else d.wait = 0;
        drive(d, speed, dt * 3);
      }
      return;
    }
    d.pond = false; d.wait = 0.2;
  }
  d.tx = L.x[d.leaf]; d.tz = L.z[d.leaf];
  if (drive(d, speed, dt) < 0.4) {
    for (let i = 0; i < L.n && d.load < 14; i++) if (L.state[i] !== 2 && (L.x[i] - d.x) ** 2 + (L.z[i] - d.z) ** 2 < 1.1) { L.drop(i); d.load++; d.value += game.leafValue(hole); game.leafGone(hole); }
    d.leaf = -1;
  }
}
