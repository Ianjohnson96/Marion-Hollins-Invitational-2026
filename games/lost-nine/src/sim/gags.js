import { GAGS, GNOME_NEWS } from '../data/gags.js';
import { S } from './hole.js';

const R = () => Math.random(), HALF = 15;

/**
 * Funny things that wander past. They walk through you, take nothing, ask for nothing and leave by themselves.
 * Brushing against one earns a small tip, once.
 */
export function createGags(game) {
  let bag = /** @type {string[]} */ ([]);
  const w = () => game.world, away = (q) => Math.hypot(q.x - game.player.x, q.z - game.player.z);
  const free = (x, z) => { const q = { x, z }; w().collide(q, 0.5); return Math.hypot(q.x - x, q.z - z) < 0.02 && game.surfaceAt(x, z) !== S.WATER; };
  const tall = (x, z) => { const h = w().at(x, z); return h ? Math.min(1, h.stage[h.idx(x, z)]) : 0.6; };
  const tip = (n) => { const p = game.player; game.earnCash(n * game.payOf(game.hole) * game.stats.income * Math.sqrt(game.stats.price), 'gag', p.x, p.z); };
  /** A straight line across what you are looking at, through as little long grass as possible. */
  const across = (fly) => {
    const p = game.player; let best = null, low = 1e9;
    for (let i = 0; i < 26; i++) {
      const a = p.yaw + (R() - 0.5) * 0.9, d = 7 + R() * 6, cx = p.x - Math.sin(a) * d, cz = p.z - Math.cos(a) * d, t = a + (R() < 0.5 ? 1 : -1) * (Math.PI / 2) + (R() - 0.5) * 0.7, sx = -Math.sin(t), sz = -Math.cos(t); let score = 0;
      if (!fly) for (let u = -HALF; u <= HALF && score < 1e9; u += 1) score = free(cx + sx * u, cz + sz * u) ? score + tall(cx + sx * u, cz + sz * u) : 1e9;
      if (score < low) { low = score; best = { x: cx - sx * HALF, z: cz - sz * HALF, yaw: t }; if (!score) break; }
    }
    return best;
  };
  const beside = (from, to, ahead) => { const p = game.player; let rough = null; for (let i = 0; i < 24; i++) { const a = p.yaw + (ahead ? 0 : Math.PI) + (R() - 0.5) * 0.9, d = from + R() * (to - from), x = p.x - Math.sin(a) * d, z = p.z - Math.cos(a) * d; if (!free(x, z)) continue; const q = { x, z, yaw: Math.atan2(x - p.x, z - p.z) }; if (tall(x, z) < 1) return q; rough = q; } return rough; };

  return {
    now: /** @type {any} */ (null), next: 50,
    start(kind) {
      const k = GAGS[kind], n = (game.seen.gags ??= {})[kind] ?? 0, at = kind === 'gnome' ? beside(5, 8, false) : k.v ? across(!!k.up) : beside(6, 9, true); if (!at) return null; game.seen.gags[kind] = n + 1;
      this.now = { kind, ...at, u: 0, t: 0, life: k.v ? HALF * 2 / k.v : k.life, v: k.v, up: k.up ?? 0, size: k.size, lines: k.say[n % k.say.length], line: 0, say: '', sayFor: 0, tipped: false, seen: 0, moves: 0, hidden: 0 };
      game.events.push({ type: 'gag', kind, x: at.x, z: at.z }); return this.now;
    },
    step(dt) {
      const q = this.now;
      if (!q) {
        if ((this.next -= dt) > 0) return; this.next = 6; if (game.totals.time < 45 || game.shows.now || game.hammering) return;
        if (!bag.length) bag = Object.keys(GAGS).sort(() => R() - 0.5); const kind = /** @type {string} */ (bag.pop()); if (!this.start(kind)) bag.unshift(kind); return;
      }
      const g = GAGS[q.kind]; q.t += dt; q.u = q.t / q.life; q.sayFor -= dt; q.x -= Math.sin(q.yaw) * q.v * dt; q.z -= Math.cos(q.yaw) * q.v * dt;
      if (q.line < q.lines.length && q.u >= q.lines[q.line][0]) { q.say = q.lines[q.line++][1]; q.sayFor = 1.3 + q.say.length * 0.05; if (q.kind === 'goat') game.events.push({ type: 'goat', x: q.x, z: q.z }); }
      if (q.kind === 'gnome') this.creep(q, dt);
      if (q.up && !q.tipped && q.u > 0.45) { q.tipped = true; tip(8); game.events.push({ type: 'gagdrop', x: q.x, z: q.z, up: q.up }); }
      if (!q.up && !q.tipped && away(q) < 1.6 && (q.kind !== 'gnome' || q.seen > 0)) { q.tipped = true; tip(5); game.events.push({ type: 'news', text: g.touch, title: '' }); if (q.kind === 'gnome') q.t = Math.max(q.t, q.life - 1); }
      if (q.u >= 1 || away(q) > 60) { if (q.kind === 'gnome' || q.kind === 'spin') game.events.push({ type: 'gagend', x: q.x, z: q.z }); this.now = null; this.next = 38 + R() * 34; }
    },
    /** He only ever moves when you are not looking. */
    creep(q, dt) {
      const p = game.player, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), looking = (dx * -Math.sin(p.yaw) + dz * -Math.cos(p.yaw)) / (d || 1) > 0.45;
      if (looking && d < 26) { q.seen += dt; q.hidden = 0; if (q.seen > 0.3 && !q.told) { q.told = true; const n = game.seen.gags.gnome - 1; game.events.push({ type: 'news', text: GNOME_NEWS[n % GNOME_NEWS.length], title: '' }); } return; }
      q.hidden += dt; if (q.hidden < 1.6 || (q.moves && !q.told && d < 9)) return; q.hidden = 0; const near = Math.max(2.4, 7 - q.moves * 1.3), at = beside(near, near + 1.5, false); if (at) { Object.assign(q, at); q.moves++; }
    },
  };
}
