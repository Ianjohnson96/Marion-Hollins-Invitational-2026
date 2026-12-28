import { makeRng, noise2 } from './rng.js';
import { S } from './hole.js';

/** Loose leaves. state: 0 lying, 1 moving, 2 gone. `loose` counts the moving ones, so a still hole costs nothing. */
export function createLeaves(hole, saved = null) {
  const { def } = hole, max = def.leaves;
  const L = {
    n: max, x: new Float32Array(max), y: new Float32Array(max), z: new Float32Array(max),
    vx: new Float32Array(max), vy: new Float32Array(max), vz: new Float32Array(max),
    state: new Uint8Array(max), spin: new Float32Array(max), hue: new Float32Array(max), moved: true, loose: 0,
    stir(i) { if (this.state[i] === 0) { this.state[i] = 1; this.loose++; } this.moved = true; },
    drop(i) { if (this.state[i] === 1) this.loose--; this.state[i] = 2; this.moved = true; },
  };
  const rng = makeRng(def.seed + 303), w = hole.W / 4, h = hole.H / 4;
  for (let i = 0; i < max; i++) {
    let x = 0, z = 0;
    for (let t = 0; t < 400; t++) {
      x = hole.x0 + rng() * w; z = hole.z0 + rng() * h;
      if (!hole.inside(x, z) || hole.surfaceAt(x, z) === S.WATER) continue;
      if (noise2(x * 0.17, z * 0.17, def.seed + 61) > (max > 3000 ? 0.18 : 0.35) + rng() * 0.4) break;
    }
    if (!hole.inside(x, z)) [x, z] = def.trailer;
    L.x[i] = x; L.z[i] = z; L.y[i] = hole.y(x, z); L.spin[i] = rng() * 6.28; L.hue[i] = rng();
  }
  if (saved) {
    const k = Math.min(max, saved.length / 2);
    for (let i = 0; i < max; i++) {
      if (i < k) { L.x[i] = saved[i * 2]; L.z[i] = saved[i * 2 + 1]; L.y[i] = hole.y(L.x[i], L.z[i]); } else L.state[i] = 2;
    }
    if (hole.jobs.leaves) hole.jobs.leaves.left = k;
  }
  return L;
}

/** Move the loose ones. `gone(i, how)` is called when one leaves the hole or lands in a bin ([x, z] points). */
export function stepLeaves(L, hole, bins, netReach, dt, gone) {
  if (!L.loose) return;
  const drag = Math.exp(-2.1 * dt);
  for (let i = 0; i < L.n; i++) {
    if (L.state[i] !== 1) continue;
    L.moved = true;
    L.vx[i] *= drag; L.vz[i] *= drag; L.vy[i] -= 5.5 * dt; L.vy[i] *= Math.exp(-1.2 * dt);
    L.x[i] += L.vx[i] * dt; L.y[i] += L.vy[i] * dt; L.z[i] += L.vz[i] * dt;
    const sp = Math.hypot(L.vx[i], L.vz[i]);
    L.spin[i] += sp * dt * 3;
    if (!hole.inside(L.x[i], L.z[i])) { L.drop(i); gone(i, 'woods'); continue; }
    if (sp > 0.8 && bins.some((b) => (L.x[i] - b.x) ** 2 + (L.z[i] - b.z) ** 2 < netReach * netReach)) { L.drop(i); gone(i, 'net'); continue; }
    const g = hole.surfaceAt(L.x[i], L.z[i]) === S.WATER ? -0.1 : hole.y(L.x[i], L.z[i]);
    if (L.y[i] <= g) {
      L.y[i] = g; L.vy[i] = sp > 2 ? sp * 0.22 : 0;
      if (sp < 0.35) { L.state[i] = 0; L.loose--; L.vx[i] = L.vz[i] = L.vy[i] = 0; }
    }
  }
}
