import { KEVIN_DID } from '../data/letters.js';
import { K, S, greenOf, toSheet } from './hole.js';
import { turn } from './rng.js';

const R = () => Math.random(), FONT = { K: '10001100101010011000101001001010001', E: '11111100001000011110100001000011111', V: '10001100011000110001100010101000100', I: '11111001000010000100001000010011111', N: '10001110011010110011100011000110001' };

/**
 * Things that happen: the gopher, geese, Kevin discovering speed, traffic cones, a cart in the pond.
 * One at a time, never while you are building, and nothing you have finished is ever undone.
 * Nothing here needs you: every one sorts itself out and pays up anyway, a little more if you join in.
 */
export function createShows(game) {
  const spot = (h, near = 8, far = 15) => {
    const p = game.player; for (let i = 0; i < 80; i++) { const a = R() * 6.28, d = near + R() * (far - near), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (h.edge(x, z) > 1.5 && h.inside(x, z) && h.surfaceAt(x, z) !== S.WATER && game.world.edge(x, z) > 1.5) return [x, z]; }
    return null;
  };
  const pay = (h, n, why, x, z) => game.earnCash(n * game.payOf(h) * game.stats.income * Math.sqrt(game.stats.price), why, x, z);
  const news = (text, title = '') => game.events.push({ type: 'news', text, title });
  const away = (q) => Math.hypot(q.x - game.player.x, q.z - game.player.z);

  const KINDS = {
    /** Pops up, takes a bow, and wants bonking. */
    gopher(h, boss = false) {
      const at = boss ? h.moleSpot() : spot(h); if (!at) return null;
      const n = Math.floor(game.seen.gopher ?? 0); if (!boss) { game.seen.gopher = n + 1; news(game.course.words.gopher[n % game.course.words.gopher.length], 'He is back'); }
      return {
        kind: 'gopher', boss, look: n % game.course.words.gopher.length, hole: h, x: at[0], z: at[1], up: 0, t: boss ? 5 : 4.5, hits: 0, goal: boss ? 8 : 3, left: boss ? 12 : 9, shake: 0,
        step(dt) {
          this.t -= dt; this.shake = Math.max(0, this.shake - dt * 3); const want = this.t > 0.35 ? 1 : 0; this.up += (want - this.up) * (1 - Math.exp(-12 * dt));
          if (boss && away(this) > 70) return false; // He waits. Come back and he starts again.
          if (!game.stats.smasher && this.up > 0.6 && away(this) < 1.7 && game.player.speed > 0.5) this.bonk(1);
          if (this.t > 0) return true;
          if (--this.left <= 0) { if (boss) { this.win(); return false; } news('He has gone. He took the moral high ground, and a teaspoon.'); return false; }
          return this.hop();
        },
        hop() { const q = spot(h, 5, boss ? 13 : 10) ?? h.moleSpot(); this.x = q[0]; this.z = q[1]; this.t = boss ? 2.6 - this.hits * 0.12 : 3.4; this.up = 0; game.events.push({ type: 'mole', x: this.x, z: this.z }); return true; },
        bonk(n) {
          if (this.up < 0.4 || this.over) return false;
          this.hits += Math.min(n, boss ? 2 : 1); this.shake = 1; this.up = 0.3; game.totals.bonks++; game.events.push({ type: 'bonk', x: this.x, z: this.z, boss }); pay(h, boss ? 9 : 3, 'bonk', this.x, this.z);
          if (this.hits < this.goal) { this.t = Math.min(this.t, 0.25); return true; }
          this.win(); return true;
        },
        win() {
          this.over = true; this.left = 0; this.t = -1; pay(h, boss ? 150 : 12, 'bonk', this.x, this.z);
          if (boss) { game.seen.boss = true; news(`The gopher has surrendered ${h.def.name}. He has kept the hat, and voting rights.`, 'Peace'); } else news('He is seeing stars. He has asked them to leave.');
        },
      };
    },
    geese(h) {
      const at = spot(h, 10, 16); if (!at) return null; news('Geese. They say they booked.', 'An invasion');
      const flock = Array.from({ length: 7 + Math.min(8, game.done * 2) }, (_, i) => { const a = i * 2.4, d = 0.8 + Math.sqrt(i) * 1.1; return { x: at[0] + Math.cos(a) * d, z: at[1] + Math.sin(a) * d, yaw: R() * 6.28, state: 'land', t: 0.6 + R(), y: 7 + R() * 3, wait: R() * 3 }; }), total = flock.length;
      return {
        kind: 'geese', hole: h, x: at[0], z: at[1], flock, left: 60, gone: 0,
        step(dt) {
          this.left -= dt; const p = game.player, scare = (game.stats.horn && p.tool === 1 && p.working ? 7 : 2.6) + (p.cart > 0.5 ? 1.5 : 0);
          for (const g of flock) {
            if (g.state === 'land') { g.y = Math.max(0, g.y - dt * 5); if (!g.y) g.state = 'strut'; }
            else if (g.state === 'strut') { g.wait -= dt; if (g.wait < 0) { g.wait = 1 + R() * 3; g.yaw += (R() - 0.5) * 2.4; g.peck = R() < 0.4; } if (!g.peck) { g.x -= Math.sin(g.yaw) * 0.5 * dt; g.z -= Math.cos(g.yaw) * 0.5 * dt; } if (away(g) < scare || this.left < 0) this.shoo(g, this.left >= 0); }
            else if (g.state === 'fly') { g.t += dt; g.y += dt * (2 + g.t * 2); g.x -= Math.sin(g.yaw) * 7 * dt; g.z -= Math.cos(g.yaw) * 7 * dt; if (g.t > 5) g.state = 'gone'; }
          }
          return flock.some((g) => g.state !== 'gone');
        },
        shoo(g, paid) {
          if (g.state !== 'strut') return; g.state = 'fly'; g.t = 0; g.yaw = Math.atan2(game.player.x - g.x, game.player.z - g.z) + (R() - 0.5); game.events.push({ type: 'honk', x: g.x, z: g.z }); if (!paid) return;
          this.gone++; game.totals.geese++; pay(h, 1.6, 'goose', g.x, g.z);
          if (this.gone === total) { pay(h, 14, 'goose', g.x, g.z); news('All gone. One of them left a tip. We are not touching it.'); }
        },
      };
    },
    /** Goes like a rocket, and mows everything he passes. No need to catch him. */
    runaway(h) {
      const k = game.helpers.kevins.find((q) => !q.big && !q.away), at = spot(h, 9, 15); if (!at || !k) return null; k.away = true; k.x = at[0]; k.z = at[1]; news(KEVIN_DID[2], 'Zoom'); k.yaw = R() * 6.28;
      const end = () => { k.away = false; k.wild = false; k.busy = false; k.think = 0; };
      return {
        kind: 'runaway', hole: h, k, x: at[0], z: at[1], left: 14, bend: 0,
        step(dt) {
          this.left -= dt; k.wild = true; this.bend += (R() - 0.5) * 9 * dt; this.bend *= 1 - 0.6 * dt; k.yaw += this.bend * dt * 1.6;
          const e = h.edge(k.x - Math.sin(k.yaw) * 2.5, k.z - Math.cos(k.yaw) * 2.5); if (e < 1.6) { const c = h.def.spine.reduce((m, q) => (Math.hypot(q[0] - k.x, q[1] - k.z) < Math.hypot(m[0] - k.x, m[1] - k.z) ? q : m)); k.yaw = turn(k.yaw, Math.atan2(k.x - c[0], k.z - c[1]), 1 - Math.exp(-7 * dt)); }
          k.x -= Math.sin(k.yaw) * 6.2 * dt; k.z -= Math.cos(k.yaw) * 6.2 * dt; this.x = k.x; this.z = k.z;
          if (h.def.tough <= game.stats.grade) { const r = h.clearRect([K.WEED, K.TALL], k.x, k.z, k.yaw, 1.9, 1.1, 2, game.time, 0.4); if (r.cells) game.earn(r.units, h, 'staff', k.x, k.z); }
          if (away(k) < 1.6) { end(); game.events.push({ type: 'caught', x: k.x, z: k.z }); pay(h, 22, 'caught', k.x, k.z); news('You have caught Kevin. He says it was the best day of his life.'); return false; }
          if (this.left > 0) return true;
          end(); game.events.push({ type: 'thunk', x: k.x, z: k.z }); pay(h, 12, 'caught', k.x, k.z); news('Kevin has stopped. A tree helped. He got a lot done.'); return false;
        },
        cancel: end,
      };
    },
    cones(h) {
      const p = game.player, at = spot(h, 7, 13); if (!at) return null; news(KEVIN_DID[1], 'A delivery'); const cones = [], a = Math.atan2(at[0] - p.x, at[1] - p.z);
      for (let i = 0; i < 14; i++) { const u = (i - 6.5) * 0.95, w = Math.sin(i * 0.9) * 1.4, x = at[0] + Math.cos(a) * u + Math.sin(a) * w, z = at[1] - Math.sin(a) * u + Math.cos(a) * w; if (h.inside(x, z)) cones.push({ x, z, y: 0, vx: 0, vz: 0, vy: 0, down: false, spin: 0 }); }
      return {
        kind: 'cones', hole: h, x: at[0], z: at[1], cones, left: 50, hit: 0,
        step(dt) {
          this.left -= dt;
          for (const c of cones) {
            if (!c.down && away(c) < (p.cart > 0.5 || (p.tool === 1 && game.stats.ride) ? 1.5 : 0.8) && p.speed > 0.8) this.knock(c, p.vx, p.vz);
            if (c.vy || c.y > 0) { c.vy -= 14 * dt; c.y += c.vy * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.spin += dt * 9; if (c.y <= 0) { c.y = 0; c.vy = Math.abs(c.vy) > 2 ? -c.vy * 0.4 : 0; c.vx *= 0.5; c.vz *= 0.5; } }
          }
          return this.left > 0;
        },
        knock(c, vx, vz) { c.down = true; const v = Math.hypot(vx, vz) || 1; c.vx = vx / v * (3 + v); c.vz = vz / v * (3 + v); c.vy = 4 + R() * 3; this.hit++; game.events.push({ type: 'cone', x: c.x, z: c.z }); pay(h, 1.1, 'cone', c.x, c.z); if (this.hit === cones.length) { pay(h, 10, 'cone', c.x, c.z); news('Every last one. The cones have been refunded.'); this.left = 4; } },
      };
    },
    /** Two golfers, one pond. */
    dunk() {
      const h = game.holes.filter((q) => q.def.pond && game.logOf(q.def.id).finished).sort((a, b) => Math.hypot(a.def.pond[0] - game.player.x, a.def.pond[1] - game.player.z) - Math.hypot(b.def.pond[0] - game.player.x, b.def.pond[1] - game.player.z))[0]; if (!h) return null;
      const [px, pz, pr] = h.def.pond, a = R() * 6.28, x = px + Math.cos(a) * pr * 0.62, z = pz + Math.sin(a) * pr * 0.62; news(`Two golfers have parked in the pond on ${h.def.name}. They say the sign was unclear.`, 'Ah');
      return { kind: 'dunk', hole: h, x, z, yaw: a + 1, left: 35, pulled: 0, step(dt) { this.left -= dt; if (this.left < 3) this.pulled = Math.max(this.pulled, 1 - this.left / 3); if (this.left > 0) return true; if (!this.helped) { game.events.push({ type: 'pulled', x, z }); pay(h, 25, 'thanks', x, z); news('They have paddled it out with a putter. They would like it to count as a birdie.'); } return false; }, pull(dt) { this.pulled += dt / 1.6; if (this.pulled < 1) return; this.helped = true; this.left = 0; game.events.push({ type: 'pulled', x, z }); pay(h, 45, 'thanks', x, z); news('They are out. They have asked for a towel, and a different pond.'); } };
    },
  };

  /** Written in the stripes, on a hole that is already finished. It is only a mowing pattern. */
  function sign() {
    const h = game.hole; if (!game.rec.finished || h.def.grounds || game.seen[`sign${h.def.id}`]) return false; game.seen[`sign${h.def.id}`] = true;
    const mid = h.def.spine[Math.floor(h.def.spine.length / 2)], [mx, mz] = toSheet(h.def, mid[0], mid[1]), px = Math.min(0.62, mid[2] * 1.5 / 29);
    for (let j = 0; j < h.H; j++) for (let i = 0; i < h.W; i++) {
      const c = j * h.W + i; if (h.surface[c] !== S.FAIRWAY) continue;
      const [ax, az] = toSheet(h.def, h.x0 + (i + 0.5) / 4, h.z0 + (j + 0.5) / 4), u = Math.floor((ax - mx) / px + 14.5), v = Math.floor((az - mz) / (px * 1.5) + 3.5); if (v < -1 || v > 7 || u < -1 || u > 29) continue;
      const on = v >= 0 && v < 7 && u >= 0 && u < 29 && u % 6 < 5 && FONT['KEVIN'[Math.floor(u / 6)]][v * 5 + (u % 6)] === '1', base = Math.round(h.def.turn / 6.2832 * 256);
      h.dir[c] = (base + (on ? 128 : 0)) & 255;
    }
    h.touched = true; h.markAll(); news(KEVIN_DID[0], 'Somebody has been busy'); return true;
  }

  return {
    now: /** @type {any} */ (null), next: 95, last: '', KINDS, sign,
    start(kind, h = game.hole, ...a) { this.stop(); this.now = KINDS[kind](h, ...a); if (this.now) { this.last = kind; game.events.push({ type: 'show', kind, x: this.now.x, z: this.now.z }); } return this.now; },
    stop() { this.now?.cancel?.(); this.now = null; },
    step(dt, input) {
      const h = game.hole, s = game.stats, p = game.player;
      if (this.now) {
        if (this.now.kind === 'dunk' && input.holding && away(this.now) < 9) this.now.pull(dt);
        if (this.now.kind !== 'dunk' && !this.now.boss && away(this.now) > 80) this.now.left = Math.min(this.now.left, 0.1);
        if (!this.now.step(dt)) { this.now = null; this.next = 80 + R() * 70; }
        return;
      }
      if (h.def.moles > 20 && h.jobs.moles?.done && !game.seen.boss && h.inside(p.x, p.z)) { news('The last molehill is moving. It is wearing a helmet.', 'Oh no'); this.start('gopher', h, true); return; }
      if ((this.next -= dt) > 0) return;
      if (h.def.path || !h.inside(p.x, p.z) || game.hammering || game.totals.time < 240) { this.next = 5; return; }
      const can = [!s.gopher && 'gopher', game.done > 0 && 'geese', s.kevins > 1 && 'runaway', s.kevins > 0 && 'cones', game.guests.list.length > 1 && 'dunk', s.kevins > 0 && 'sign'].filter((k) => k && k !== this.last);
      const kind = can[Math.floor(R() * can.length)]; this.next = 20;
      if (kind === 'sign') { if (sign()) this.next = 70; } else if (kind) this.start(kind);
    },
    /** Hammer blows land on him first. */
    bonk(x, z, reach, n) {
      const q = this.now; if (!q) return false;
      if (q.kind === 'gopher' && Math.hypot(q.x - x, q.z - z) < reach + 0.5) return q.bonk(Math.max(1, n / 2));
      if (q.kind === 'cones') { const c = q.cones.find((o) => !o.down && Math.hypot(o.x - x, o.z - z) < reach); if (c) { q.knock(c, x - game.player.x, z - game.player.z); return true; } }
      return false;
    },
    blow(x, z, fx, fz, reach, dt) {
      const q = this.now; if (!q) return; const hit = (o) => { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); return d < reach && (dx * fx + dz * fz) / d > 0.75; };
      if (q.kind === 'geese') { for (const g of q.flock) if (g.state === 'strut' && hit(g)) q.shoo(g, true); } else if (q.kind === 'cones') for (const c of q.cones) if (!c.down && hit(c)) q.knock(c, fx * 5, fz * 5);
    },
    bang(x, z, r) { const q = this.now; if (!q) return; if (q.kind === 'geese') for (const g of q.flock) q.shoo(g, true); if (q.kind === 'gopher' && Math.hypot(q.x - x, q.z - z) < r + 1) q.bonk(2); if (q.kind === 'cones') for (const c of q.cones) if (!c.down && Math.hypot(c.x - x, c.z - z) < r) q.knock(c, c.x - x, c.z - z); },
    action() { const q = this.now; return q?.kind === 'dunk' && away(q) < 9 ? { id: 'pull', done: q.pulled } : null; },
  };
}
export { greenOf };
