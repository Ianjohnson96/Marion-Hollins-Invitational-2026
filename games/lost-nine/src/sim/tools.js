import { K, OBJECTS, JOBS, S } from './hole.js';
import { clamp, lerp } from './rng.js';
import { CHOPPERS, CUTTERS, LEAFERS, ON_WHEELS, byHand } from '../data/ladders.js';

export const TOOLS = { mower: 1, leaves: 2, cutters: 3, sand: 4, net: 5, washer: 6, hammer: 7, dynamite: 8 };
/** What the bunker tools clear. */
export const SANDY = [K.SAND, K.DRIFT];
export const MOW = [K.WEED, K.TALL, K.MOSS];
const BRAMBLES = [K.BRAMBLE], EVERYTHING = [1, 2, 3, 4, 5, 6, 7, K.DRIFT], MOW_MORE = [...MOW, K.BRAMBLE], COIN_PAY = 3.5;
/** Slow jobs also pay on the spot, or the income dries up the moment the grass is done. */
const SKILLED = { bramble: 2, sand: 1.5, pond: 0.4 };

/** Which tools a player holds. They are bought in the yard. */
export function toolsOwned({ stats: s }) {
  return [1, 2, 3, s.sander && 4, s.net && 5, s.washer && 6, s.smasher && 7, s.dynamite && 8].filter(Boolean);
}
export function leafModes(stats) {
  const list = [stats.blower ? 'blower' : LEAFERS[stats.leafer].key ?? LEAFERS[stats.leafer].id];
  if (stats.vac) list.push('vac');
  return list;
}
/** How far ahead of you each machine cuts, by `ride`. */
export const DECK = [1.25, 0.9, 1.9, 2.6, 4];

/** Clear on every hole the tool overlaps, each at its own pay. @returns totals, or null if nothing was even touched */
function clear(game, x, z, r, run, extra = 1) {
  const out = { cells: 0, units: 0, value: 0, tall: 0, touched: 0, kind: 0 };
  for (const h of game.near(x, z, r)) {
    const q = run(h); if (!q) continue;
    out.cells += q.cells; out.units += q.units; out.tall += q.tall; out.touched += q.touched; if (q.kind) out.kind = q.kind;
    out.value += q.units * game.rate(h) * game.payNow() * extra;
    if (q.patches) for (const [px, pz] of q.patches) game.events.push({ type: 'patch', x: px, z: pz });
  }
  return out;
}

/** If you miss, your eye is drawn to the nearest thing standing. @returns {number[]} somewhere worth aiming, or where you already were */
function aimAt(game, kinds, x, z, r, reach) {
  const p = game.player; let best = null, bd = reach;
  for (const h of game.near(x, z, reach)) {
    const i0 = Math.max(0, Math.floor((x - reach - h.x0) * 4)), i1 = Math.min(h.W - 1, Math.floor((x + reach - h.x0) * 4)), j0 = Math.max(0, Math.floor((z - reach - h.z0) * 4)), j1 = Math.min(h.H - 1, Math.floor((z + reach - h.z0) * 4));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = j * h.W + i; if (!h.stage[c] || !kinds.includes(h.kind[c])) continue; const cx = h.x0 + (i + 0.5) / 4, cz = h.z0 + (j + 0.5) / 4, d = Math.hypot(cx - x, cz - z);
      if (d < r * 0.6) return [x, z]; if (d < bd && Math.hypot(cx - p.x, cz - p.z) < reach + 1.4) { bd = d; best = [cx, cz]; }
    }
  }
  return best ?? [x, z];
}
/** Can this grass be cut at all with what you have? Tells you once in a while if not. */
function tooTough(game, h, x, z) {
  const c = h.idx(x, z); if (c < 0 || !h.stage[c] || !MOW.includes(h.kind[c])) return 0;
  const now = game.time; if (now - (game.lastBlunt ?? -9) > 5) { game.lastBlunt = now; game.events.push({ type: 'tough', need: h.def.tough }); } return h.def.tough;
}
const GILT_PAY = 20;
/** Now and then a stroke lands just right: a bigger bite, paid double. Only with things you swing by hand. */
const CLEAN = 0.07, CLEAN_WIDE = 1.5, CLEAN_PAY = 2, clean = () => Math.random() < CLEAN;
/** What a load is worth extra when the bag is properly full. */
export const FULL = 1.1;
/** Leaves taken in one go that count as a heap, how long a pause ends it, and what is paid again on top. */
export const PILE = 14, PILE_PAY = 0.25, PILE_GAP = 0.45;

/** Tool 1 before there is a mower: scissors, shears, scythe, string. One bite at a time, wherever you look. */
function cutByHand(game, dt) {
  const p = game.player, s = game.stats, gold = s.cutter >= ON_WHEELS, T = CUTTERS[Math.min(s.cutter, ON_WHEELS - 1)], Q = gold ? CUTTERS[0] : T; p.load = 0;
  if (game.bagFull()) { game.complain(); return; }
  if (Q.rate) { if (game.stroke > 0) return; game.stroke = 1 / (Q.rate * s.handRate * s.rate); }
  const lucky = !!Q.rate && clean(), r = (gold ? 0.6 : Q.r) * s.handWide * (lucky ? CLEAN_WIDE : 1), far = s.arm + (Q.long ?? 0) * 0.4; let [x, z] = game.ahead(clamp(p.aim || far, 0.7, far)); if (Q.rate && !Q.long) [x, z] = aimAt(game, MOW, x, z, r, 1);
  const q = clear(game, x, z, r, (h) => (h.def.tough > s.grade ? (tooTough(game, h, x, z), null) : Q.long ? h.clearRect(MOW, x, z, p.yaw, r * 2, Q.long, Q.deep, game.time, 0.2) : h.clearCircle(MOW, x, z, r, Q.deep, game.time, Q.rate ? 0 : 0.3)), (gold ? GILT_PAY : 1) * (lucky ? CLEAN_PAY : 1));
  game.events.push({ type: 'cut', x, z, n: q.cells, tall: q.tall, kind: q.kind, hand: gold ? 'gilt' : Q.id, r, clean: lucky && q.cells > 0 }); if (!q.cells) return;
  game.worked(); game.totals.cells += q.cells; game.toBag(q.units * (q.kind === K.MOSS ? 0.3 : 1), q.value);
  if (s.coins && Math.random() < s.coins * q.cells) game.earnCash(COIN_PAY * game.rate(game.hole) * game.payNow(), 'coin', x, z);
}

/** Metres of straight cutting that make one clean stripe, and how much of it is paid again for each stripe in a row. */
export const STRIPE = 9, STRIPE_PAY = 0.03, STRIPE_MAX = 6, STRIPE_REST = 7;

/** Counts clean stripes: straight, unbroken cutting. Turning round at the end is fine. There is nothing to lose. */
function stripe(game, r, x, z) {
  const p = game.player, now = game.time, q = game.stripes ??= { run: 0, value: 0, n: 0, last: -99, cut: -99, x, z }; if (r.cells) { if (now - q.cut > 0.7) { q.run = 0; q.value = 0; } q.cut = now; }
  if (game.straight <= 0) { q.run = 0; q.value = 0; } else if (now - q.cut < 0.5) q.run += Math.min(1.5, Math.hypot(x - q.x, z - q.z));
  q.x = x; q.z = z; q.value += r.value; if (q.run < STRIPE) return; if (now - q.last > STRIPE_REST + STRIPE / Math.max(1, p.speed)) q.n = 0;
  q.n = Math.min(STRIPE_MAX, q.n + 1); q.last = now; const v = q.value * STRIPE_PAY * q.n; q.run = 0; q.value = 0; game.totals.stripes = (game.totals.stripes ?? 0) + 1; game.toBag(0, v); game.events.push({ type: 'stripe', x, z, n: q.n, v });
}

export function useTool(game, dt) {
  const p = game.player, s = game.stats, now = game.time;
  const skilled = (r, extra, x, z) => { game.toBag(r.units, r.value); game.earnCash(r.value * extra, 'skill', x, z); game.worked(); game.events.push({ type: 'cut', x, z, n: r.cells, tall: 0, kind: r.kind }); };
  if (p.tool === 1 && p.off) return;
  if (p.tool === 1 && byHand(game)) cutByHand(game, dt);
  else if (p.tool === 1) {
    if (game.bagFull()) { p.load = 0; game.complain(); return; }
    const [x, z] = game.deck(), len = s.ride > 2 ? 1.6 : s.ride ? 1.1 : 0.6; let blunt = 0;
    const neat = s.straight && game.straight > 1.2 ? 1 + s.straight : 1;
    const r = clear(game, x, z, s.cutWidth, (h) => {
      if (h.def.tough > s.grade) { blunt = tooTough(game, h, x, z); return null; }
      return h.clearRect(s.swallow ? MOW_MORE : MOW, x, z, p.mowYaw, s.cutWidth, len, s.swallow ? 3 : s.cutPower, now);
    }, neat);
    p.load = lerp(p.load, r.touched ? clamp(r.tall / r.touched + r.cells / r.touched, 0, 1) : blunt ? 1 : 0, 1 - Math.exp(-7 * dt));
    if (s.swallow) swallow(game, x, z);
    stripe(game, r, x, z); if (!r.cells) return;
    game.worked(); game.totals.cells += r.cells; game.toBag(r.units * s.mulch * (r.kind === K.MOSS ? 0.3 : 1), r.value); // Moss squashes flat, and there is no bin on a path
    game.events.push({ type: 'cut', x, z, n: r.cells, tall: r.tall, kind: r.kind, neat: neat > 1 });
    if (s.coins && Math.random() < s.coins * r.cells / 4) game.earnCash(COIN_PAY * game.rate(game.hole) * game.payNow(), 'coin', x, z);
  } else if (p.tool === 2) useLeaves(game, dt);
  else if (p.tool === 3) {
    const T = CHOPPERS[s.chop], saw = !T.rate; let R = T.r * s.snipReach; if (!saw && game.stroke > 0) return;
    if (!saw) game.stroke = 1 / (T.rate * s.rate);
    let [x, z] = game.ahead(1.25), did = false; const lucky = !saw && clean(); if (lucky) R *= CLEAN_WIDE;
    if (game.bagFull()) game.complain();
    else {
      [x, z] = aimAt(game, BRAMBLES, x, z, R, 0.8); const r = clear(game, x, z, R, (h) => h.clearCircle(BRAMBLES, x, z, R, T.deep + s.snipPower, now), lucky ? CLEAN_PAY : 1);
      if (r.cells) { did = true; skilled(r, SKILLED.bramble, x, z); }
      const o = hitObject(game, 'cut', x, z, Math.max(0.6, R), T.hit * s.chopHit * (saw ? dt * s.rate : lucky ? CLEAN_PAY : 1)); if (o) { did = true; if (o.hp > 0) game.events.push({ type: 'chop', x: o.x, z: o.z, what: o.type }); }
    }
    if (did) game.worked();
    game.events.push({ type: saw ? 'saw' : 'snip', hit: did, x, z, by: T.id, clean: lucky && did });
  } else if (p.tool === 4 && s.sander) {
    if (game.bagFull()) { game.complain(); return; }
    const [x, z] = game.ahead(s.sander > 1 ? 1.35 : 1.1), r = clear(game, x, z, s.sandWidth, (h) => h.clearRect(SANDY, x, z, p.yaw, s.sandWidth, 0.4, s.sandPower, now, 0.5));
    p.load = 0;
    if (r.cells) skilled(r, SKILLED.sand, x, z);
  } else if (p.tool === 5 && s.net) {
    if (game.stroke > 0) return;
    game.stroke = 1 / (s.scoopRate * s.rate);
    if (game.bagFull()) { game.complain(); return; }
    const [x, z] = game.ahead(p.aim ? clamp(p.aim, 1.1, 3.2) : 1.7), r = clear(game, x, z, s.scoop, (h) => h.clearCircle([K.ALGAE], x, z, s.scoop, 0, now));
    if (r.cells) { game.worked(); game.toBag(r.units, r.value); game.earnCash(r.value * SKILLED.pond, 'skill', x, z); }
    game.events.push({ type: 'scoop', x, z, n: r.cells, wet: game.surfaceAt(x, z) === S.WATER });
  } else if (p.tool === 6 && s.washer) {
    const far = [0, 1.7, 2, 3.4, 4.8][s.washer], [x, z] = game.ahead(clamp(p.aim || 1.9, 0.9, far)), r = clear(game, x, z, s.washWidth, (h) => h.clearRect([K.DIRT, K.MOSS], x, z, p.yaw, s.washWidth, s.washer > 1 ? 0.7 : 0.35, s.washPower, now, 0.13));
    if (r.cells) { game.worked(); game.earnCash(r.value, 'wash', x, z); }
    game.events.push({ type: s.washer > 2 ? 'spray' : 'scrub', x, z, n: r.cells, dt });
  } else if (p.tool === 7 && s.smasher) {
    if (game.stroke > 0) return;
    game.stroke = 1 / (s.hammerRate * s.rate);
    const [x, z] = game.ahead(1.1); let hit = !!(game.shows.bonk(x, z, s.hammerReach + 0.6, s.hammer) || hitObject(game, 'hammer', x, z, s.hammerReach, s.hammer));
    if (s.quake) { for (const [o] of objectsNear(game, x, z, s.quake)) if (OBJECTS[o.type].tool === 'hammer') { damage(game, o, s.hammer); hit = true; } game.events.push({ type: 'quake', x, z, r: s.quake }); }
    if (hit) game.worked();
    game.events.push({ type: 'swing', hit, x, z });
  } else if (p.tool === 8 && s.dynamite) {
    if (game.cool > 0) return;
    game.cool = s.fuse;
    for (let i = 0; i < s.sticks; i++) {
      const side = (i - (s.sticks - 1) / 2) * s.blast * 1.25, [x, z] = game.ahead(3.2);
      game.bombs.push({ x: x + Math.cos(p.yaw) * side, z: z - Math.sin(p.yaw) * side, t: 1.7 + i * 0.12 });
    }
    game.events.push({ type: 'fuse', x: game.bombs[0].x, z: game.bombs[0].z });
  }
}

/** The biggest machines take in whatever is in front of them. */
function swallow(game, x, z) {
  const s = game.stats, r = s.cutWidth / 2 + 0.3;
  for (const h of game.near(x, z, r)) if (h.def.tough <= s.grade) takeLeaves(game, h, x, z, r, 90);
  for (const [o] of objectsNear(game, x, z, r)) if (s.swallow > 1 || o.type === 'bush') damage(game, o, 99);
}

/** Pick leaves up off the ground. @returns {number} how many */
function takeLeaves(game, h, x, z, r, max = 1e9) {
  const L = h.leaves; let n = 0;
  if (!h.jobs.leaves || h.jobs.leaves.left <= 0) return 0;
  for (let i = 0; i < L.n && n < max; i++) {
    if (L.state[i] === 2) continue;
    const dx = L.x[i] - x, dz = L.z[i] - z;
    if (dx * dx + dz * dz > r * r) continue;
    const v = game.leafValue(h) * game.payNow(), q = game.pile ??= { n: 0, v: 0, t: 0, x, z }; q.n++; q.v += v; q.t = game.time; q.x = x; q.z = z;
    L.drop(i); n++; game.leafGone(h);
    game.toBag(0.09, v);
    if (game.bagFull()) break;
  }
  if (n) { game.totals.leaves += n; game.worked(); game.events.push({ type: 'leafbag', n, x, z }); }
  return n;
}

/** By the handful, or the dustpan: whatever is nearest to where you are looking. */
function gather(game, T) {
  const p = game.player, s = game.stats; if (game.stroke > 0) return; if (game.bagFull()) { game.complain(); return; }
  game.stroke = 1 / (T.rate * s.rate); let [x, z] = game.ahead(clamp(p.aim || 1, 0.4, 1.5)), bd = 1.5 ** 2, best = null;
  for (const h of game.near(x, z, 1.5)) for (let i = 0, L = h.leaves; i < L.n; i++) { if (L.state[i] === 2) continue; const d = (L.x[i] - x) ** 2 + (L.z[i] - z) ** 2; if (d < bd) { bd = d; best = [L.x[i], L.z[i]]; } }
  if (best && bd > 0.04) [x, z] = best; let n = 0; const max = Math.round(T.grab * s.grab); for (const h of game.near(x, z, T.r)) n += takeLeaves(game, h, x, z, T.r, max - n);
  game.events.push({ type: 'grab', x, z, n, by: T.id });
}

function useLeaves(game, dt) {
  const p = game.player, s = game.stats, mode = leafModes(s)[p.leafMode] ?? leafModes(s)[0];
  if (!s.blower && s.leafer < 2) { gather(game, LEAFERS[s.leafer]); return; }
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), suck = mode === 'vac', raking = mode === 'rake'; let hit = 0;
  if (raking) { if (game.stroke > 0) return; game.stroke = 1 / (s.rakeRate * s.rate); }
  const reach = raking ? s.rakeReach + 0.5 : suck ? s.vacReach : s.blowReach, cone = s.jet && !suck ? 0.55 : 0.8;
  for (const h of game.near(p.x, p.z, reach)) {
    const L = h.leaves, was = hit;
    for (let i = 0; i < L.n; i++) {
      if (L.state[i] === 2) continue;
      const dx = L.x[i] - p.x, dz = L.z[i] - p.z; if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue;
      const d = Math.hypot(dx, dz); if (d > reach || d < 0.05) continue;
      if (raking) {
        const f = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
        if (f < -0.2 || side > s.rakeReach * 0.62) continue;
        const v = 1.6 + d * 2.2; L.stir(i);
        L.vx[i] = -dx / d * v + (Math.random() - 0.5) * 0.5; L.vz[i] = -dz / d * v + (Math.random() - 0.5) * 0.5; L.vy[i] = 0.7 + Math.random() * 0.6;
      } else {
        const f = (dx * fx + dz * fz) / d; if (f < cone && d > 0.9) continue;
        const k = (1 - d / reach) * 0.75 + 0.25, a = (suck ? -s.blowForce * 1.7 : s.blowForce) * k * dt * 3.2; L.stir(i);
        L.vx[i] += (dx / d * 0.65 + fx * (suck ? 0 : 0.5)) * a; L.vz[i] += (dz / d * 0.65 + fz * (suck ? 0 : 0.5)) * a;
        if (L.y[i] < h.y(L.x[i], L.z[i]) + 0.5) L.vy[i] += Math.random() * 13 * dt * k * 3;
      }
      hit++;
    }
    if (hit > was) { h.changes++; h.touched = true; } // So the save writes down where they went
  }
  if (!raking && !suck) { game.shows.blow(p.x, p.z, fx, fz, reach, dt); if (s.jet) { p.vx -= fx * 7 * dt; p.vz -= fz * 7 * dt; } } // The jet pushes back
  game.events.push({ type: raking ? 'rake' : suck ? 'vac' : 'blow', n: hit });
  if (hit) game.worked();
  p.load = lerp(p.load, hit ? 1 : 0, 0.1);
}

/** Leaves at your feet go in the bag while you hold a leaf tool. */
export function pickUp(game) {
  const q = game.pile; if (q && game.time - q.t > PILE_GAP) { game.pile = null; if (q.n >= PILE) { const v = q.v * PILE_PAY; game.earnCash(v, 'pile', q.x, q.z); game.events.push({ type: 'pile', n: q.n, v, x: q.x, z: q.z }); } }
  const p = game.player; if (p.tool !== 2 || game.bagFull() || (!game.stats.blower && game.stats.leafer < 2)) return;
  const r = leafModes(game.stats)[p.leafMode] === 'vac' ? 1.1 : 0.85;
  for (const h of game.near(p.x, p.z, r)) takeLeaves(game, h, p.x, p.z, r);
}

/** The scrapyard magnet works by itself. Junk near you gives up. */
export function pull(game) {
  const s = game.stats, p = game.player; for (const [o] of objectsNear(game, p.x, p.z, s.magnet)) if (OBJECTS[o.type].tool === 'hammer' && o.type !== 'mole') { damage(game, o, s.hammer, 'smash'); game.worked(); }
}

/** Everything still standing within reach: [object, hole, distance to its edge]. */
export function objectsNear(game, x, z, reach) {
  const out = [];
  for (const h of game.near(x, z, reach + 1.2)) for (const o of h.objects) if (o.hp > 0) { const d = Math.hypot(o.x - x, o.z - z) - o.r; if (d < reach) out.push([o, h, d]); }
  return out;
}
export function hitObject(game, tool, x, z, reach, amount) {
  const best = objectsNear(game, x, z, reach).filter(([o]) => OBJECTS[o.type].tool === tool).sort((a, b) => a[2] - b[2])[0];
  if (best) damage(game, best[0], amount);
  return best?.[0] ?? null;
}
export function damage(game, o, amount, by = 'smash') {
  if (o.hp <= 0) return;
  o.hp -= amount; o.shake = 1; const h = game.holes.find((q) => q.objects.includes(o)); h.changes++;
  if (o.hp > 0) return;
  o.hp = 0;
  const id = Object.keys(JOBS).find((j) => JOBS[j].types?.includes(o.type));
  const v = OBJECTS[o.type].pay * game.rate(h) * (by === 'staff' ? 1 : game.payNow()), bulk = by === 'smash' ? OBJECTS[o.type].bulk : 0;
  if (bulk) { game.toBag(bulk, v * 0.6); game.earnCash(v * 0.4, by, o.x, o.z); } else game.earnCash(v, by, o.x, o.z); // A felled bush goes in the bag
  if (o.type === 'bush' || o.type === 'sapling') game.totals.felled = (game.totals.felled ?? 0) + 1; game.events.push({ type: 'broke', what: o.type, x: o.x, z: o.z });
  if (id && h.jobs[id]) h.jobs[id].left--;
  if (o.type === 'mole' && h.spareMoles > 0 && (Math.random() < 0.5 || !h.objects.some((q) => q.type === 'mole' && q.hp > 0))) {
    const [x, z] = h.moleSpot(); h.spareMoles--;
    h.objects.push({ type: 'mole', x, z, rot: 0, hp: OBJECTS.mole.hp, r: OBJECTS.mole.r, v: Math.random(), fresh: game.time });
    game.events.push({ type: 'mole', x, z });
  }
}

export function blasts(game, dt) {
  if (!game.bombs.length) return;
  for (const b of game.bombs) {
    b.t -= dt; if (b.t > 0) continue;
    const R = game.stats.blast, r = clear(game, b.x, b.z, R, (h) => h.clearCircle(EVERYTHING, b.x, b.z, R, 9, game.time));
    game.earnCash(r.value, 'blast', b.x, b.z);
    for (const [o] of objectsNear(game, b.x, b.z, R)) damage(game, o, 99);
    for (const h of game.near(b.x, b.z, R * 1.8)) for (let i = 0, L = h.leaves; i < L.n; i++) {
      if (L.state[i] === 2) continue;
      const dx = L.x[i] - b.x, dz = L.z[i] - b.z, d = Math.hypot(dx, dz) || 0.1; if (d > R * 1.8) continue;
      L.stir(i); L.vx[i] = dx / d * 16; L.vz[i] = dz / d * 16; L.vy[i] = 4 + Math.random() * 5;
    }
    game.worked(); game.shows.bang(b.x, b.z, R);
    game.events.push({ type: 'boom', x: b.x, z: b.z, r: R, n: r.cells });
  }
  game.bombs = game.bombs.filter((b) => b.t > 0);
}
