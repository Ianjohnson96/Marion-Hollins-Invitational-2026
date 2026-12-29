import * as THREE from 'three';
import * as M from './models.js';
import { ball, part } from './shared.js';
import { tash } from './luxuries.js';
import { crowd, kevinBody, kevinEyes, hardHat, cone, bird, flap, gopher, tornado, KEVIN_COLS } from './folk.js';
import { golfer, poseGolfer } from './people.js';
import { cart } from './machines.js';
import { S, WATER_Y } from '../sim/hole.js';
import { lerp, turn } from '../sim/rng.js';

const rand = (a = 1) => (Math.random() - 0.5) * 2 * a, near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;
/** Everyone and everything on the course that moves by itself. */
export function createCast(view, scene, world) {
  const y = (x, z) => world.y(x, z), add = (o) => { scene.add(o); return o; }, fit = (list, n, f) => { while (list.length > n) scene.remove(list.pop()); while (list.length < n) list.push(add(f(list.length))); };
  const kevins = crowd(kevinBody(), 80), eyes = crowd(kevinEyes(), 80), hats = crowd(hardHat(), 80), lips = crowd(tash(), 80), cones = crowd(cone(), 20), balls = crowd([part(ball(0.055, 10, 8), '#fbfaf4')], 64); for (const c of [kevins, eyes, hats, lips, cones, balls]) scene.add(c.mesh);
  const trailer = add(M.trailer()), gerald = add(M.goat({ coat: '#efe9da', patch: '#a87b50', hat: '#5b6a78' })), pal = add(gopher()), boss = add(gopher(true)), mate = add(gopher()); pal.visible = boss.visible = mate.visible = false; mate.userData.wear(1);
  const goats = [], drones = [], winds = [], geese = [], players = new Map(), sunk = add(cart('#7fb0c8')); sunk.visible = false;
  const nigel = add(golfer(10)); nigel.visible = false;
  const wreck = [golfer(3), golfer(8)]; for (const g of wreck) { g.visible = false; scene.add(g); }
  const ducks = world.holes.filter((h) => h.def.pond).flatMap((h) => [0, 1, 2, 3].map((i) => { const d = add(bird('duck')); d.userData.h = h; d.userData.i = i; flap(d, 0, 0); return d; }));
  const birds = Array.from({ length: 11 }, (_, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.16, -0.5, 0, 0.05, 0, 0, 0.12, 0, 0, -0.16, 0, 0, 0.12, 0.5, 0, 0.05], 3)); const b = add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: world.course.shore ? '#f7f6f0' : '#39424c', side: THREE.DoubleSide }))); b.userData = { r: 14 + i * 5, s: 0.1 + (i % 4) * 0.03, h: 15 + (i * 7) % 12, p: i * 1.7 }; b.frustumCulled = false; return b; });
  const butterflies = Array.from({ length: 14 }, (_, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.03, -0.075, 0, -0.06, -0.06, 0, 0.055, 0, 0, -0.03, 0.06, 0, 0.055, 0.075, 0, -0.06], 3)); const b = add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: ['#fff3b0', '#ff9d5c', '#a9d4ff', '#ffffff'][i % 4], side: THREE.DoubleSide }))); b.userData = { x: 0, z: 0, p: i * 2.1 }; return b; });
  const taxis = []; let tx = null, tz = 0;

  const guests = [];
  return {
    heap: 0, trailer, gerald,
    /** Opening day: everybody out on the lawn, looking at the front door. */
    party(game) { if (guests.length) return; for (let i = 0; i < 26; i++) { const a = (i / 26 - 0.5) * 2.6, r = 7 + (i % 4) * 1.7, o = add(golfer(i * 7 + 2)), x = 1.5 + Math.sin(a) * r, z = -16 + Math.cos(a) * r; o.position.set(x, y(x, z), z); o.userData.at = [x, z]; guests.push(o); } },
    frame(dt, game) {
      const t = view.t, p = game.player, s = game.stats, H = game.helpers, C = view.camera.position, P = view.particles, fx = view.fx, show = game.shows.now;
      // Gerald and his cart
      const T = game.trailer, on = game.surfaceAt(T.x, T.z), u = trailer.userData; trailer.position.set(T.x, on === S.WATER ? -0.35 : y(T.x, T.z), T.z); trailer.rotation.y = T.yaw;
      const moved = tx === null ? 0 : Math.hypot(T.x - tx, T.z - tz) / Math.max(dt, 1e-3); tx = T.x; tz = T.z; if (moved < 60) for (const w of u.wheels) w.rotation.x -= moved * dt / 0.36;
      u.net.visible = s.netReach > 3; u.fill = lerp(u.fill, 0.25 + Math.min(1, (game.totals.bags % 12) / 12) * 0.75, 1 - Math.exp(-2 * dt)); this.heap = Math.max(0, this.heap - dt * 2.4); u.heap.scale.set(1, 0.5 + u.fill * 0.8 + Math.sin(this.heap * 6.28) * 0.18, 1);
      const hired = s.gerald > 0, gd = hired ? 2.15 : 3.1, ga = T.yaw + (hired ? 0 : 0.9), gx = T.x - Math.sin(ga) * gd, gz = T.z - Math.cos(ga) * gd, hop = T.gallop && T.moving ? Math.abs(Math.sin(t * 13)) * 0.22 : 0;
      gerald.position.set(gx, (game.surfaceAt(gx, gz) === S.WATER ? -0.35 : y(gx, gz)) + hop, gz); gerald.rotation.y = hired ? T.yaw : T.yaw + 2.2; M.animateGoat(gerald, hired && T.moving ? Math.min(moved, 5) : 0, t, !hired || !T.moving, !hired); if (T.gallop && T.moving && Math.random() < dt * 25) fx.puff(T.x, y(T.x, T.z) + 0.1, T.z, 1, '#cdbd9a', 0.8);

      // The Kevins
      kevins.begin(); eyes.begin(); hats.begin(); lips.begin();
      H.kevins.forEach((k, i) => {
        k.flop = Math.max(0, (k.flop ?? 0) - dt); if (!near(k, C, 150)) return; const size = (0.85 + s.kevinWidth * 0.5) * (k.big ? 3.6 : 1), h = y(k.x, k.z) + (k.busy || k.wild ? rand(0.004 * size) : 0) + (k.building ? Math.abs(Math.sin(t * 8 + i)) * 0.12 : 0), tip = k.building ? Math.sin(t * 8 + i) * 0.2 : k.wild ? 0.16 : 0;
        kevins.add(k.x, h, k.z, k.yaw + k.flop * 14, size, k.wild ? '#ff5a3c' : KEVIN_COLS[i % 6], tip); if (s.eyes) eyes.add(k.x, h, k.z, k.yaw + Math.sin(t * 9 + i) * 0.03, size, null, tip); if (s.hats) hats.add(k.x, h, k.z, k.yaw, size, null, tip); if (s.tash) lips.add(k.x, h, k.z, k.yaw, size, null, tip);
        if (k.wild) { P.add(k.x + Math.sin(k.yaw) * 0.5, h + 0.2, k.z + Math.cos(k.yaw) * 0.5, Math.sin(k.yaw) * 4 + rand(), 1, Math.cos(k.yaw) * 4 + rand(), { color: Math.random() < 0.5 ? '#ffb648' : '#8f9296', size: 0.3, kind: 1, life: 0.5, gravity: -0.5, grow: 1, alpha: 0.6 }); }
        if (k.cut && Math.random() < (k.big ? 0.9 : 0.3)) fx.burst(k.x, h + 0.2, k.z, k.big ? 4 : 1, ['#7ea33c', '#a9b654'], k.big ? 3 : 1.6, 0.06 * (k.big ? 2 : 1));
        if (k.building && Math.random() < dt * 4) fx.burst(k.x, h + 0.7, k.z, 2, ['#d9b482', '#e8dcbc'], 1.6);
      });
      kevins.end(); eyes.end(); hats.end(); lips.end();
      fit(goats, H.goats.length, (i) => M.goat(i % 2 ? { coat: '#6d5747', patch: '#3d322b' } : { coat: '#f4efe4', patch: '#d9c9ae' }));
      H.goats.forEach((k, i) => { const o = goats[i]; o.position.set(k.x, y(k.x, k.z), k.z); o.rotation.y = k.yaw; o.scale.setScalar(0.88); o.visible = near(k, C, 110); if (o.visible) M.animateGoat(o, k.chew > 0 ? 0 : Math.min(k.pace ?? 0, 3), t + i, k.chew > 0, k.chew > 0 || !k.busy); });
      fit(drones, H.drones.length, () => M.drone());
      H.drones.forEach((k, i) => { const o = drones[i], low = k.leaf >= 0 && Math.hypot(k.tx - k.x, k.tz - k.z) < 1.2, hy = Math.max(y(k.x, k.z), 0) + (low ? 0.9 : 2.3) + Math.sin(t * 2.2 + i) * 0.1; o.position.set(k.x, lerp(o.position.y || hy, hy, 1 - Math.exp(-5 * dt)), k.z); o.rotation.set(-0.16, k.yaw, Math.sin(t * 1.7 + i) * 0.06); for (const q of o.userData.props) q.rotation.y += dt * 42; o.userData.sack.scale.setScalar(0.35 + k.load / 14 * 0.75); o.visible = near(k, C, 110); });
      fit(winds, H.tornadoes.length, () => tornado());
      H.tornadoes.forEach((k, i) => { const o = winds[i]; o.position.set(k.x, y(k.x, k.z), k.z); o.rotation.y = turn(o.rotation.y, k.yaw, 0.1); o.userData.mat.uniforms.t.value = t + i * 3; if (near(k, C, 80) && Math.random() < dt * 40) { const a = t * 9 + i, r = 0.3 + Math.random(); P.add(k.x + Math.cos(a) * r, o.position.y + r * 2, k.z + Math.sin(a) * r, -Math.sin(a) * 5, 2, Math.cos(a) * 5, { color: ['#d8571f', '#e8952a', '#a9b654', '#d8ccb0'][i % 4], size: 0.13, life: 0.8, gravity: 0 }); } });
      const n0 = H.menders[0]; nigel.visible = !!n0 && near(n0, C, 110); if (nigel.visible) { nigel.position.set(n0.x, y(n0.x, n0.z), n0.z); nigel.rotation.set(0, n0.yaw, 0); const on = n0.at && !n0.at.done; poseGolfer(nigel, { pace: on ? 0 : n0.pace, state: on ? 'mend' : 'walk' }, t); if (on && Math.random() < dt * 5) fx.burst(n0.at.x, nigel.position.y + 0.6, n0.at.z, 2, ['#d9b482', '#e8dcbc'], 1.6); }
      const g0 = H.gophers[0]; mate.visible = !!g0; if (g0) { mate.position.set(g0.x, y(g0.x, g0.z) + Math.abs(Math.sin(t * 10)) * (g0.pace ? 0.1 : 0.02), g0.z); mate.rotation.y = g0.yaw; mate.rotation.x = g0.chew > 0.3 ? 0.4 : 0; mate.userData.stars.visible = false; }

      // Golfers
      balls.begin(); const seen = new Set();
      for (const g of game.guests.list) {
        seen.add(g); let o = players.get(g); if (!o) { o = add(golfer(g.look)); o.userData.ride = add(cart(['#f2ead2', '#e0ad2f', '#7fb0c8'][g.look % 3])); players.set(g, o); } const close = near(g, C, 120), R = o.userData.ride; o.visible = close; R.visible = close && !!g.riding;
        if (close) { o.position.set(g.x, y(g.x, g.z) + (g.riding ? -0.1 : 0), g.z); o.rotation.set(0, g.yaw, 0); poseGolfer(o, g, t); if (g.riding) { R.position.set(g.x, y(g.x, g.z), g.z); R.rotation.y = g.yaw; } }
        const b = g.ball; if (b && near(b, C, 120)) { balls.add(b.x, y(b.x, b.z) + b.y + 0.05, b.z, 0, 1 + b.y * 0.12); if (!b.rest) P.add(b.x, y(b.x, b.z) + b.y, b.z, 0, 0, 0, { color: '#ffffff', size: 0.07, kind: 1, life: 0.35, gravity: 0, alpha: 0.5 }); }
      }
      for (const [g, o] of players) if (!seen.has(g)) { o.userData.free(); scene.remove(o, o.userData.ride); players.delete(g); }
      for (const b of game.guests.lost) if (near(b, C, 60)) { balls.add(b.x, y(b.x, b.z) + 0.08, b.z, 0, 1.7); if (Math.random() < dt * 2) P.add(b.x + rand(0.1), y(b.x, b.z) + 0.2, b.z + rand(0.1), 0, 0.5, 0, { color: '#ffffff', size: 0.16, kind: 2, life: 0.7, gravity: 0 }); }
      balls.end();

      // The hire carts, and whoever is in them
      fit(taxis, game.hire.list.length, (i) => { const o = new THREE.Group(), c = cart(['#e0ad2f', '#7fb0c8', '#d8593a', '#8fb878', '#c79ad0'][i % 5]); o.add(c); o.userData = { c, riders: [0, 1, 2, 3].map((k) => { const g = golfer(i * 5 + k * 3 + 1); o.add(g); return g; }) }; return o; });
      game.hire.list.forEach((k, i) => { const o = taxis[i], far = Math.hypot(k.x - C.x, k.z - C.z), big = !!game.owned.stretch, U = o.userData; o.visible = far < 130; if (!o.visible) return; o.position.set(k.x, y(k.x, k.z) + rand(0.004) * k.speed, k.z); o.rotation.set(Math.atan((y(k.x - Math.sin(k.yaw), k.z - Math.cos(k.yaw)) - y(k.x + Math.sin(k.yaw), k.z + Math.cos(k.yaw))) / 2), k.yaw, 0, 'YXZ'); U.c.scale.z = big ? 1.7 : 1;
        U.riders.forEach((g, n) => { g.visible = far < 60 && (n < 2 || big); if (!g.visible) return; g.position.set(n % 2 ? 0.27 : -0.27, -0.1, n < 2 ? (big ? -0.35 : 0.1) : 0.75); g.rotation.set(0, Math.sin(t * 0.7 + n * 2 + i) * 0.2, 0); poseGolfer(g, { riding: true, state: k.hold > 0 && n % 2 ? 'cheer' : 'walk', swing: 0 }, t + i + n); }); if (k.speed > 7 && Math.random() < dt * 8) fx.puff(k.x + Math.sin(k.yaw), y(k.x, k.z) + 0.1, k.z + Math.cos(k.yaw), 1, '#cdbd9a', 0.5); });

      // Whatever is going on
      const gh = show?.kind === 'gopher' ? show : null; for (const o of [pal, boss]) o.visible = false;
      if (gh) { const o = gh.boss ? boss : pal, k = gh.boss ? 2.4 : 1.25; o.visible = gh.up > 0.03; o.scale.setScalar(k); o.userData.wear(gh.look); o.position.set(gh.x, y(gh.x, gh.z) - 0.66 * k * (1 - gh.up), gh.z); o.rotation.y = Math.atan2(-(p.x - gh.x), -(p.z - gh.z)); o.rotation.z = Math.sin(t * 2) * 0.05 + Math.sin(gh.shake * 30) * gh.shake * 0.3; const st = o.userData.stars; st.visible = gh.shake > 0; st.rotation.y = t * 7; }
      const fl = show?.kind === 'geese' ? show.flock : []; fit(geese, fl.length, () => bird(world.course.shore ? 'gull' : 'goose')); fl.forEach((g, i) => { const o = geese[i], air = g.state === 'fly' || g.state === 'land'; o.visible = g.state !== 'gone'; o.position.set(g.x, y(g.x, g.z) + (air ? g.y : 0), g.z); o.rotation.set(g.peck && !air ? 0.5 : 0, g.yaw, air ? 0 : Math.sin(t * 6 + i) * 0.05); flap(o, t + i, air ? 1 : 0); });
      cones.begin(); if (show?.kind === 'cones') for (const c of show.cones) cones.add(c.x, y(c.x, c.z) + c.y + (c.down && !c.y ? 0.14 : 0), c.z, c.spin * 0.7, 1, null, c.down ? 1.45 + (c.y ? c.spin : 0) : 0); cones.end();
      const dk = show?.kind === 'dunk' ? show : null; sunk.visible = !!dk; wreck.forEach((g, i) => { g.visible = !!dk; if (dk) { const a = dk.yaw + (i ? 0.5 : -0.5), k = dk.pulled; g.position.set(dk.x + Math.cos(a) * 0.7, WATER_Y + 0.15 + k * 0.5, dk.z + Math.sin(a) * 0.7); g.rotation.set(0, dk.yaw + i + Math.sin(t + i) * 0.2, 0); poseGolfer(g, { state: 'cheer', swing: 0 }, t + i); } });
      if (dk) { sunk.position.set(dk.x, WATER_Y - 0.75 + dk.pulled * 0.8, dk.z); sunk.rotation.set(0.28 * (1 - dk.pulled), dk.yaw, 0.18 + Math.sin(t) * 0.03); if (Math.random() < dt * 2) fx.splash(dk.x + rand(), dk.z + rand(), 3, 1); }

      guests.forEach((o, i) => { const [x, z] = o.userData.at; o.position.set(x, y(x, z), z); o.rotation.set(0, Math.atan2(-(1.5 - x), -(-15.5 - z)) + Math.sin(t * 0.7 + i) * 0.2, 0); poseGolfer(o, { state: (t * 0.4 + i * 0.37) % 1 < 0.6 ? 'cheer' : 'wait', swing: 0 }, t + i); });

      // Life returning
      for (const d of ducks) { const { h, i } = d.userData, done = game.logOf(h.def.id).finished, [x, z, r] = h.def.pond, a = t * (0.07 + i * 0.011) + i * 1.7, R = r * (0.36 + 0.1 * i); d.visible = (done || h.progress('pond') > 0.3 + i * 0.15) && Math.hypot(C.x - x, C.z - z) < 90; if (!d.visible) continue; d.position.set(x + Math.cos(a) * R, WATER_Y - 0.17 + Math.sin(t * 1.4 + i) * 0.012, z + Math.sin(a) * R); d.rotation.y = -a + Math.PI; d.rotation.x = Math.sin(t * 0.31 + i * 2) > 0.96 ? 1.1 : 0; if (Math.random() < dt * 0.5) for (const q of view.ponds) q.splash(d.position.x, d.position.z); }
      const life = (game.done + game.hole.overall()) / (game.course.holes.length + 1); birds.forEach((b, i) => { const q = b.userData, a = t * q.s + q.p, f = Math.sin(t * 9 + i * 2) * (Math.sin(t * 0.7 + i) > -0.2 ? 0.26 : 0.04) + 0.1, v = b.geometry.attributes.position; b.visible = i < 3 + life * 8; b.position.set(C.x + Math.cos(a) * q.r, q.h + C.y + Math.sin(t * 0.4 + i), C.z + Math.sin(a) * q.r); b.rotation.y = -a; v.setY(1, f); v.setY(5, f); v.needsUpdate = true; });
      const bloom = game.hole.overall(); butterflies.forEach((b, i) => { const q = b.userData; b.visible = i < bloom * 15; if (!b.visible) return; if (Math.hypot(q.x - p.x, q.z - p.z) > 20) { const a = Math.random() * 6.28, r = 7 + Math.random() * 10; q.x = p.x + Math.cos(a) * r; q.z = p.z + Math.sin(a) * r; } const x = q.x + Math.sin(t * 0.5 + q.p) * 2.4 + Math.sin(t * 1.7 + q.p) * 0.4, z = q.z + Math.cos(t * 0.42 + q.p) * 2.4, f = Math.abs(Math.sin(t * 13 + i)) * 0.08, v = b.geometry.attributes.position; b.position.set(x, y(x, z) + 0.75 + Math.sin(t * 2.3 + q.p) * 0.3, z); b.rotation.y = t * 0.5 + q.p; for (const k of [1, 2, 4, 5]) v.setY(k, f); v.needsUpdate = true; });
    },
  };
}
