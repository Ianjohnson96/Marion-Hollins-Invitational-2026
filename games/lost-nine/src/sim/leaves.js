import { makeRng, noise2 } from './rng.js';
import { S } from './hole.js';

/** Loose leaves. state: 0 lying, 1 moving, 2 gone. */
export function createLeaves(hole, saved = null) {
  const { def } = hole;
  const max = def.leaves;
  const L = {
    n: max, x: new Float32Array(max), y: new Float32Array(max), z: new Float32Array(max),
    vx: new Float32Array(max), vy: new Float32Array(max), vz: new Float32Array(max),
    state: new Uint8Array(max), spin: new Float32Array(max), hue: new Float32Array(max), moved: true,
  };
  const rng = makeRng(def.seed + 303);
  const w = hole.W / 4, h = hole.H / 4;
  for (let i = 0; i < max; i++) {
    let x = 0, z = 0;
    for (let t = 0; t < 200; t++) {
      x = hole.x0 + rng() * w; z = hole.z0 + rng() * h;
      if (!hole.inside(x, z) || hole.surfaceAt(x, z) === S.WATER) continue;
      if (noise2(x * 0.17, z * 0.17, def.seed + 61) > (max > 3000 ? 0.18 : 0.35) + rng() * 0.4) break;
    }
    if (!hole.inside(x, z)) { x = def.spine[1][0]; z = def.spine[1][1]; }
    L.x[i] = x; L.z[i] = z; L.y[i] = hole.y(x, z); L.spin[i] = rng() * 6.28; L.hue[i] = rng();
  }
  if (saved) {
    const k = Math.min(max, saved.length / 2);
    for (let i = 0; i < max; i++) {
      if (i < k) { L.x[i] = saved[i * 2]; L.z[i] = saved[i * 2 + 1]; L.y[i] = hole.y(L.x[i], L.z[i]); } else L.state[i] = 2;
    }
    hole.jobs.leaves && (hole.jobs.leaves.left = k);
  }
  return L;
}

/** Move the loose ones. `gone(i, how)` is called when one leaves the hole or lands in the trailer. */
export function stepLeaves(L, hole, trailer, netReach, dt, gone) {
  const drag = Math.exp(-2.1 * dt);
  for (let i = 0; i < L.n; i++) {
    if (L.state[i] !== 1) continue;
    L.moved = true;
    L.vx[i] *= drag; L.vz[i] *= drag; L.vy[i] -= 5.5 * dt; L.vy[i] *= Math.exp(-1.2 * dt);
    L.x[i] += L.vx[i] * dt; L.y[i] += L.vy[i] * dt; L.z[i] += L.vz[i] * dt;
    const sp = Math.hypot(L.vx[i], L.vz[i]);
    L.spin[i] += sp * dt * 3;
    if (!hole.inside(L.x[i], L.z[i])) { L.state[i] = 2; gone(i, 'woods'); continue; }
    if (sp > 0.8 && Math.hypot(L.x[i] - trailer.x, L.z[i] - trailer.z) < netReach) { L.state[i] = 2; gone(i, 'net'); continue; }
    const g = hole.surfaceAt(L.x[i], L.z[i]) === S.WATER ? -0.1 : hole.y(L.x[i], L.z[i]);
    if (L.y[i] <= g) {
      L.y[i] = g; L.vy[i] = sp > 2 ? sp * 0.22 : 0;
      if (sp < 0.35) { L.state[i] = 0; L.vx[i] = L.vz[i] = L.vy[i] = 0; }
    }
  }
}
