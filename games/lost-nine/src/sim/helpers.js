import { K } from './hole.js';
import { turn } from './rng.js';

const MOW = [K.WEED, K.TALL, K.SNOW, K.DRIFT];
const GRAZE = [K.TALL, K.BRAMBLE];
const GRAZE_ANY = [K.TALL, K.BRAMBLE, K.WEED];

export const KEVIN_NAMES = ['Kevin', 'Also Kevin', 'New Kevin', 'Kevin (Regional)', 'Kevin, Intern', 'Kevin, Acting'];
export const GOAT_NAMES = ['Susan', 'Brian', 'The Other Brian', 'Goat, Intern', 'Goat, Temp'];

export function createHelpers() {
  return { kevins: [], goats: [], drones: [] };
}

function fit(list, count, make) {
  while (list.length > count) list.pop();
  while (list.length < count) list.push(make(list.length));
}

/** Drive a walker towards its target. Returns the distance left. */
function drive(a, speed, dt) {
  const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
  if (d > 0.05) {
    a.yaw = turn(a.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-7 * dt));
    const go = Math.min(d, speed * dt);
    a.x += (dx / d) * go; a.z += (dz / d) * go;
  }
  return d;
}

export function stepHelpers(game, dt) {
  const { helpers: H, stats: s, hole, leaves: L, trailer } = game;
  const home = (i) => ({ x: trailer.x + 1.5 + i * 0.8, z: trailer.z + 1.5, yaw: 0, tx: trailer.x, tz: trailer.z, wait: 0, busy: false });
  fit(H.kevins, s.kevins, home); fit(H.goats, s.goats, home);
  fit(H.drones, s.drones, (i) => ({ ...home(i), y: 2.4, load: 0, value: 0, leaf: -1 }));

  // Spread out: blocks another worker is heading for look further away.
  const others = (me) => (i, j) => {
    let p = 0;
    for (const o of H.kevins) if (o !== me && Math.abs((o.tx - hole.x0) / 2 - i) < 2 && Math.abs((o.tz - hole.z0) / 2 - j) < 2) p += 30;
    for (const o of H.goats) if (o !== me && Math.abs((o.tx - hole.x0) / 2 - i) < 2 && Math.abs((o.tz - hole.z0) / 2 - j) < 2) p += 30;
    return p;
  };
  const need = (a, kinds, any = kinds) => {
    a.wait -= dt;
    const c = hole.idx(a.tx, a.tz);
    const stale = c < 0 || !hole.stage[c] || !any.includes(hole.kind[c]);
    if (a.wait > 0 || !(stale || Math.hypot(a.tx - a.x, a.tz - a.z) < 0.2)) return;
    const t = hole.nearestWork(kinds, a.x, a.z, others(a)) ?? (any !== kinds ? hole.nearestWork(any, a.x, a.z, others(a)) : null);
    a.wait = t ? 0.15 : 2.5; a.busy = !!t;
    if (t) [a.tx, a.tz] = t;
  };

  for (const k of H.kevins) {
    need(k, MOW);
    if (!k.busy) continue;
    drive(k, s.kevinSpeed * s.staff, dt);
    const r = hole.clearRect(MOW, k.x, k.z, k.yaw, s.kevinWidth, 0.6, s.cutPower ? 1 : 0, game.time, 0.7);
    if (r.cells) game.earn(r.units, 'staff', k.x, k.z);
    k.cut = r.cells;
  }
  for (const g of H.goats) {
    need(g, GRAZE, GRAZE_ANY);
    if (!g.busy) { g.chew = 0; continue; }
    const d = drive(g, 1.5 * s.staff, g.chew > 0 ? 0 : dt);
    g.chew = Math.max(0, (g.chew ?? 0) - dt);
    if (d < 0.5 && g.chew <= 0) {
      const r = hole.clearCircle(GRAZE_ANY, g.tx, g.tz, s.goatBite, 1, game.time);
      g.chew = 0.75 / s.staff;
      if (r.cells) { game.earn(r.units, 'staff', g.x, g.z); game.events.push({ type: 'munch', x: g.x, z: g.z, n: r.cells }); }
    }
  }
  for (const d of H.drones) {
    const speed = s.droneSpeed * s.staff;
    d.wait -= dt;
    if (d.load >= 14 || (d.load > 0 && d.leaf < 0 && !d.pond)) {
      d.tx = trailer.x; d.tz = trailer.z;
      if (drive(d, speed, dt) < 0.6) { game.earnCash(d.value, 'staff', d.x, d.z); d.load = 0; d.value = 0; d.leaf = -1; }
      continue;
    }
    if (d.leaf < 0 || L.state[d.leaf] === 2) {
      d.leaf = -1;
      if (d.wait > 0) continue;
      let bd = 1e9;
      for (let i = 0; i < L.n; i += 1) {
        if (L.state[i] !== 0) continue;
        const q = (L.x[i] - d.x) ** 2 + (L.z[i] - d.z) ** 2;
        if (q < bd && !H.drones.some((o) => o !== d && o.leaf >= 0 && (L.x[o.leaf] - L.x[i]) ** 2 + (L.z[o.leaf] - L.z[i]) ** 2 < 9)) { bd = q; d.leaf = i; }
      }
      if (d.leaf < 0) {
        const t = hole.jobs.pond ? hole.nearestWork([K.ALGAE], d.x, d.z) : null;
        d.pond = !!t; d.wait = t ? 0.35 : 2;
        if (t) {
          [d.tx, d.tz] = t;
          if (Math.hypot(d.tx - d.x, d.tz - d.z) < 0.8) {
            const r = hole.clearCircle([K.ALGAE], d.tx, d.tz, 0.55, 0, game.time);
            if (r.cells) game.earn(r.units, 'staff', d.x, d.z);
          } else d.wait = 0;
          drive(d, speed, dt * 3);
        }
        continue;
      }
      d.pond = false; d.wait = 0.2;
    }
    d.tx = L.x[d.leaf]; d.tz = L.z[d.leaf];
    if (drive(d, speed, dt) < 0.4) {
      for (let i = 0; i < L.n && d.load < 14; i++) {
        if (L.state[i] !== 2 && (L.x[i] - d.x) ** 2 + (L.z[i] - d.z) ** 2 < 1.1) { L.state[i] = 2; L.moved = true; d.load++; d.value += game.leafValue(); game.leafGone(); }
      }
      d.leaf = -1;
    }
  }
}
