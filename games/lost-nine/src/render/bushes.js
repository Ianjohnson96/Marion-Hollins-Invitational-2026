import * as THREE from 'three';
import { part, ball, cyl, rod } from './shared.js';
import { crowd } from './folk.js';
import { makeRng, clamp } from '../sim/rng.js';
import { OBJECTS } from '../sim/hole.js';

const PI = Math.PI, DARK = ['#355c26', '#3f6a2b', '#2f5322'], LIGHT = ['#5f8e38', '#74a043', '#86b04a', '#4c7a30', '#9bbd55'];
/** A clump of foliage: a dark middle with leaves standing off it, lighter towards the top. */
function clump(r, x, y, z, size, leaves) {
  const out = [part(ball(size * 0.76, 8, 6), DARK[Math.floor(r() * 3)], { p: [x, y, z], s: [1, 0.88, 1] })];
  for (let i = 0; i < leaves; i++) {
    const u = 1 - (i + 0.5) / leaves * 1.55, a = i * 2.4 + r() * 0.6, w = Math.sqrt(Math.max(0, 1 - u * u)), d = size * (0.86 + r() * 0.24), s = size * (0.24 + r() * 0.16);
    out.push(part(new THREE.OctahedronGeometry(s, 0), LIGHT[Math.min(4, Math.floor(r() * 3 + Math.max(0, u) * 2.2))], { p: [x + Math.cos(a) * w * d, y + u * d * 0.9, z + Math.sin(a) * w * d], r: [u * 1.1 + r() * 0.7, -a, r() * 0.9], s: [1, 0.34, 0.8] }));
  }
  return out;
}
function bush() {
  const r = makeRng(17), out = clump(r, 0, 0.58, 0, 0.46, 46);
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + r() * 0.6; out.push(...clump(r, Math.cos(a) * 0.42, 0.34 + r() * 0.16, Math.sin(a) * 0.42, 0.33 + r() * 0.08, 27)); }
  for (let i = 0; i < 9; i++) { const a = r() * 6.28, h = 0.35 + r() * 0.5; out.push(part(ball(0.042, 6, 4), i % 3 ? '#e4b93c' : '#d8593a', { p: [Math.cos(a) * 0.66 * (1.2 - h * 0.6), h, Math.sin(a) * 0.66 * (1.2 - h * 0.6)] })); }
  return out;
}
function sapling() {
  const r = makeRng(23), out = [part(cyl(0.035, 0.07, 1.7, 7), '#7a5a3c', { p: [0, 0.85, 0] })];
  for (let i = 0; i < 7; i++) { const a = i * 2.4, y = 1.02 + i * 0.17, d = 0.42 * (1 - i * 0.12), x = Math.cos(a) * d, z = Math.sin(a) * d; out.push(rod([0, y - 0.22, 0], [x * 0.8, y, z * 0.8], 0.018, '#7a5a3c', 5), ...clump(r, x, y + 0.06, z, 0.31 - i * 0.012, 25)); }
  return out;
}

/** Bushes and saplings, all in two drawings however many there are. They shrink as they are hacked at, and trees go over. */
export function createBushes(scene, world) {
  const kinds = { bush: crowd(bush(), 160), sapling: crowd(sapling(), 90) }, falling = []; for (const k in kinds) scene.add(kinds[k].mesh);
  return {
    falling, /** Off to one side, so whoever did it gets to watch. */
    fell(o, C) { falling.push({ ...o, t: 0, way: Math.atan2(o.x - C.x, o.z - C.z) + (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.45) }); },
    frame(dt, game, C, t, landed) {
      for (const k in kinds) kinds[k].begin();
      for (const h of game.near(C.x, C.z, 72)) for (const o of h.objects) {
        const c = kinds[o.type]; if (!c || o.hp <= 0 || (o.x - C.x) ** 2 + (o.z - C.z) ** 2 > 5184) continue; o.shake = Math.max(0, (o.shake ?? 0) - dt * 4.5);
        const left = o.type === 'bush' ? 0.62 + 0.38 * clamp(o.hp / OBJECTS.bush.hp, 0, 1) : 1, s = left * (1.05 + (Math.abs(o.rot * 37) % 1) * 0.36), q = o.shake, w = Math.sin(t * 1.3 + o.x) * 0.025;
        c.add(o.x, world.y(o.x, o.z), o.z, o.rot, [s * (1 + q * 0.1), s * (1 - q * 0.12), s * (1 + q * 0.1)], null, w + Math.sin(t * 46) * q * 0.09, w * 0.6);
      }
      for (let i = falling.length - 1; i >= 0; i--) { // Over they go
        const f = falling[i]; const was = f.t; f.t += dt; if (f.what === 'sapling' && was < 0.62 && f.t >= 0.62) landed(f); if (f.t > (f.what === 'sapling' ? 1.35 : 0.85)) { falling.splice(i, 1); continue; } const a = f.what === 'sapling' ? (f.t < 0.62 ? f.t * f.t * 4 : 1.54 - Math.max(0, Math.sin((f.t - 0.62) * 14)) * 0.09 * Math.max(0, 1 - (f.t - 0.62) * 4)) : f.t * 0.9, s = f.what === 'sapling' ? 1 - Math.max(0, f.t - 1) * 3 : Math.max(0.01, 0.62 - f.t * 1.4);
        kinds[f.what].add(f.x, world.y(f.x, f.z), f.z, f.way, Math.max(0.01, s), null, a);
      }
      for (const k in kinds) kinds[k].end();
    },
  };
}
