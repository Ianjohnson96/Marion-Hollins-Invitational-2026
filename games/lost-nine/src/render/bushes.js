import * as THREE from 'three';
import { part, ball, cyl, rod } from './shared.js';
import { crowd } from './folk.js';
import { foliage, trunkOf, whole } from './plants.js';
import { makeRng, clamp } from '../sim/rng.js';
import { OBJECTS } from '../sim/hole.js';

const PI = Math.PI, DARK = '#26401d', GREENS = { bush: ['#7fa94a', '#6f9a44', '#93b552', '#5f8c42'], sapling: ['#96bb55', '#86ad4c', '#a9c55e'] };
/** What the leaves of each hang on: a dark middle to stop you seeing daylight through it, stems, and a few berries. */
const BLOBS = {
  bush: [[0, 0.62, 0, 0.6], ...Array.from({ length: 5 }, (_, i) => { const a = i / 5 * PI * 2 + (i % 2) * 0.3; return [Math.cos(a) * 0.45, 0.38 + (i % 3) * 0.07, Math.sin(a) * 0.45, 0.44 - (i % 2) * 0.05]; })],
  sapling: Array.from({ length: 7 }, (_, i) => { const a = i * 2.4, d = 0.42 * (1 - i * 0.12); return [Math.cos(a) * d, 1.08 + i * 0.17, Math.sin(a) * d, 0.42 - i * 0.02]; }),
};
const HARD = {
  bush() { const r = makeRng(17); return [...BLOBS.bush.map(([x, y, z, R]) => part(ball(R * 0.54, 8, 6), DARK, { p: [x, y, z] })), ...[0, 1, 2].map((i) => rod([Math.cos(i * 2.1) * 0.05, 0, Math.sin(i * 2.1) * 0.05], [Math.cos(i * 2.1) * 0.3, 0.45, Math.sin(i * 2.1) * 0.3], 0.022, '#6b5140', 6)), ...Array.from({ length: 14 }, (_, i) => { const a = r() * 6.28, h = 0.3 + r() * 0.62, d = 0.8 * (1.25 - h * 0.62); return part(ball(0.034, 8, 6), i % 3 ? '#d9442c' : '#e4b93c', { p: [Math.cos(a) * d, h, Math.sin(a) * d] }); })]; },
  sapling() { return [part(cyl(0.032, 0.07, 1.7, 8), '#77604a', { p: [0, 0.85, 0] }), ...BLOBS.sapling.map(([x, y, z]) => rod([0, y - 0.24, 0], [x, y, z], 0.016, '#77604a', 5))]; },
};
/** Any number of one plant: its leaves in one drawing and its wood in another. */
function grove(kind, mat, max) {
  const hard = crowd(HARD[kind](), max), leaves = new THREE.InstancedMesh(whole(trunkOf(0.02, 0.004, []), foliage(BLOBS[kind], kind === 'bush' ? 20 : 11, 1.15, 41)), mat, max), O = new THREE.Object3D(), C = new THREE.Color(), set = GREENS[kind]; let n = 0;
  leaves.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); leaves.frustumCulled = false; leaves.castShadow = leaves.receiveShadow = true;
  return {
    meshes: [hard.mesh, leaves], begin() { n = 0; hard.begin(); },
    add(x, y, z, yaw, s, rx = 0, rz = 0) { if (n >= max) return; hard.add(x, y, z, yaw, s, null, rx, rz); O.position.set(x, y, z); O.rotation.set(rx, yaw, rz, 'YXZ'); if (Array.isArray(s)) O.scale.set(...s); else O.scale.setScalar(s); O.updateMatrix(); leaves.setMatrixAt(n, O.matrix); leaves.setColorAt(n++, C.set(set[Math.abs(Math.floor(x * 3.7 + z * 5.3)) % set.length])); },
    end() { hard.end(); leaves.count = n; leaves.visible = n > 0; leaves.instanceMatrix.needsUpdate = true; leaves.instanceColor.needsUpdate = true; },
  };
}

/** Bushes and saplings, all in two drawings however many there are. They shrink as they are hacked at, and trees go over. */
export function createBushes(scene, world, mat) {
  const kinds = { bush: grove('bush', mat, 160), sapling: grove('sapling', mat, 90) }, falling = []; for (const k in kinds) scene.add(...kinds[k].meshes);
  return {
    falling, /** Off to one side, so whoever did it gets to watch. */
    fell(o, C) { falling.push({ ...o, t: 0, way: Math.atan2(o.x - C.x, o.z - C.z) + (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.45) }); },
    frame(dt, game, C, t, landed) {
      for (const k in kinds) kinds[k].begin();
      for (const h of game.near(C.x, C.z, 72)) for (const o of h.objects) {
        const c = kinds[o.type]; if (!c || o.hp <= 0 || (o.x - C.x) ** 2 + (o.z - C.z) ** 2 > 5184) continue; o.shake = Math.max(0, (o.shake ?? 0) - dt * 4.5);
        const left = o.type === 'bush' ? 0.62 + 0.38 * clamp(o.hp / OBJECTS.bush.hp, 0, 1) : 1, s = left * (1.05 + (Math.abs(o.rot * 37) % 1) * 0.36), q = o.shake, w = Math.sin(t * 1.3 + o.x) * 0.025;
        c.add(o.x, world.y(o.x, o.z), o.z, o.rot, [s * (1 + q * 0.1), s * (1 - q * 0.12), s * (1 + q * 0.1)], w + Math.sin(t * 46) * q * 0.09, w * 0.6);
      }
      for (let i = falling.length - 1; i >= 0; i--) { // Over they go
        const f = falling[i]; const was = f.t; f.t += dt; if (f.what === 'sapling' && was < 0.62 && f.t >= 0.62) landed(f); if (f.t > (f.what === 'sapling' ? 1.35 : 0.85)) { falling.splice(i, 1); continue; } const a = f.what === 'sapling' ? (f.t < 0.62 ? f.t * f.t * 4 : 1.54 - Math.max(0, Math.sin((f.t - 0.62) * 14)) * 0.09 * Math.max(0, 1 - (f.t - 0.62) * 4)) : f.t * 0.9, s = f.what === 'sapling' ? 1 - Math.max(0, f.t - 1) * 3 : Math.max(0.01, 0.62 - f.t * 1.4);
        kinds[f.what].add(f.x, world.y(f.x, f.z), f.z, f.way, Math.max(0.01, s), a);
      }
      for (const k in kinds) kinds[k].end();
    },
  };
}
