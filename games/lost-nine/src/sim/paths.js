import { edgeDistance, segDist } from './hole.js';
import { makeRng } from './rng.js';

/** Half the width of a cart path, and how far its middle keeps from the edge of a hole. */
export const PATH_HALF = 1.3;
const OFF = 2.6, TIGHT = 1.35, STEP = 1;

/** A quick way out of a heap: smallest first. */
function heap() {
  const a = []; const less = (i, j) => a[i][0] < a[j][0], swap = (i, j) => { [a[i], a[j]] = [a[j], a[i]]; };
  return {
    get size() { return a.length; },
    push(v) { a.push(v); for (let i = a.length - 1; i > 0;) { const p = (i - 1) >> 1; if (!less(i, p)) break; swap(i, p); i = p; } },
    pop() { const top = a[0], end = a.pop(); if (a.length) { a[0] = end; for (let i = 0; ;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && less(l, m)) m = l; if (r < a.length && less(r, m)) m = r; if (m === i) break; swap(i, m); i = m; } } return top; },
  };
}

/**
 * Lay the cart paths: one leg a hole, from the buggy stand, along the side of every hole in turn, and back.
 * Each leg finds its own way round the holes, the landmarks and the buildings, so new courses need no drawing.
 * Every leg becomes an area of its own (see hole.js), with its own percentage, after the holes and the lawn.
 */
export function layPaths(course) {
  const { holes, buildings, lawn, loops } = course, grounds = course.areas.find((d) => d.grounds), all = course.areas.slice();
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const d of all) for (const [x, z, r] of d.spine) { x0 = Math.min(x0, x - r - 14); z0 = Math.min(z0, z - r - 14); x1 = Math.max(x1, x + r + 14); z1 = Math.max(z1, z + r + 14); }
  x0 = Math.floor(x0); z0 = Math.floor(z0); const w = Math.ceil(x1 - x0), h = Math.ceil(z1 - z0), room = new Float32Array(w * h).fill(20);
  // Room at every metre: how far it is to the nearest thing a path may not cross.
  for (const d of all) {
    let a = 1e9, b = 1e9, c = -1e9, e = -1e9; for (const [x, z, r] of d.spine) { a = Math.min(a, x - r); b = Math.min(b, z - r); c = Math.max(c, x + r); e = Math.max(e, z + r); }
    for (let j = Math.max(0, Math.floor(b - 9 - z0)); j < Math.min(h, e + 9 - z0); j++) for (let i = Math.max(0, Math.floor(a - 9 - x0)); i < Math.min(w, c + 9 - x0); i++) { const v = -edgeDistance(d, x0 + i, z0 + j); if (v < room[j * w + i]) room[j * w + i] = v; }
  }
  const keep = [...holes.filter((d) => d.foot).map((d) => [d.mark[0], d.mark[1], d.foot + 0.2]), ...Object.entries(buildings).map(([k, b]) => [b.x, b.z, k === 'stand' ? 2.7 : Math.max(b.hw, b.hd)])];
  for (const [x, z, r] of keep) for (let j = Math.max(0, Math.floor(z - r - 6 - z0)); j < Math.min(h, z + r + 6 - z0); j++) for (let i = Math.max(0, Math.floor(x - r - 6 - x0)); i < Math.min(w, x + r + 6 - x0); i++) { const v = Math.hypot(x0 + i - x, z0 + j - z) - r; if (v < room[j * w + i]) room[j * w + i] = v; }
  const free = (x, z) => { const i = Math.round(x - x0), j = Math.round(z - z0); return i < 0 || j < 0 || i >= w || j >= h ? -9 : room[j * w + i]; };

  const used = new Uint8Array(w * h);
  const find = (from, to) => {
    const at = ([x, z]) => Math.min(h - 1, Math.max(0, Math.round(z - z0))) * w + Math.min(w - 1, Math.max(0, Math.round(x - x0))), s = at(from), g = at(to), gi = g % w, gj = Math.floor(g / w);
    const cost = new Float64Array(w * h).fill(1e9), back = new Int32Array(w * h).fill(-1), q = heap(); cost[s] = 0; q.push([0, s]);
    while (q.size) {
      const [, c] = q.pop(); if (c === g) break; const i = c % w, j = Math.floor(c / w);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue; const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= w || J >= h) continue; const n = J * w + I, r = room[n];
        // Inside a hole is as good as shut, but it must never be unable to finish.
        const step = Math.hypot(a, b) * STEP * (r < TIGHT ? 60 : 1 + Math.max(0, OFF - r) * 1.4 + Math.max(0, r - 7) * 0.12) * (used[n] ? 0.8 : 1), v = cost[c] + step;
        if (v < cost[n]) { cost[n] = v; back[n] = c; q.push([v + Math.hypot(I - gi, J - gj) * 0.8, n]); }
      }
    }
    const out = []; for (let c = g; c >= 0; c = back[c]) out.unshift([x0 + (c % w), z0 + Math.floor(c / w)]); return out;
  };
  /** Pull the string tight, then round the corners. */
  const smoothed = (p) => {
    let q = p; for (let k = 0; k < 14; k++) q = q.map((v, i) => { if (!i || i === q.length - 1) return v; const n = [(q[i - 1][0] + v[0] * 2 + q[i + 1][0]) / 4, (q[i - 1][1] + v[1] * 2 + q[i + 1][1]) / 4]; return free(...n) >= Math.min(TIGHT, free(...v)) ? n : v; });
    const out = [q[0]]; for (let i = 1; i < q.length; i++) { const l = out[out.length - 1]; if (Math.hypot(q[i][0] - l[0], q[i][1] - l[1]) >= 2.5 || i === q.length - 1) out.push(q[i]); } return out;
  };
  const stand = [buildings.stand.x + 4.6, buildings.stand.z];
  for (const [first, final] of loops) {
    let last = stand;
    for (let n = first; n <= final; n++) {
      const d = holes[n - 1], sp = d.spine, along = [sp[1], sp[Math.floor(sp.length / 2)], sp[sp.length - 2]].map((q, k) => {
        const a = sp[Math.max(0, sp.indexOf(q) - 1)], b = sp[Math.min(sp.length - 1, sp.indexOf(q) + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * d.side, nz = (b[0] - a[0]) / l * d.side;
        let r = q[2]; while (r < q[2] + 6 && edgeDistance(d, q[0] + nx * r, q[1] + nz * r) > -OFF) r += 0.25; return [q[0] + nx * r, q[1] + nz * r, k];
      });
      const raw = []; let from = last; for (const to of [...along, ...(n === final ? [stand] : [])]) { raw.push(...find(from, to).slice(raw.length ? 1 : 0)); from = to; }
      // Where it doubled back to reach a point, leave the detour out.
      for (let i = 0; i < raw.length; i++) for (let k = Math.min(raw.length - 1, i + 70); k > i + 2; k--) if (Math.hypot(raw[k][0] - raw[i][0], raw[k][1] - raw[i][1]) < 1.6) { raw.splice(i + 1, k - i - 1); break; }
      const line = smoothed(raw); last = line[line.length - 1];
      for (const [x, z] of raw) used[Math.round(z - z0) * w + Math.round(x - x0)] = 1;
      const len = line.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - line[i - 1][0], q[1] - line[i - 1][1]) : 0), 0), rng = makeRng(d.seed + 900), i = n - 1;
      const before = course.legs.map((l) => l.line), mine = (x, z) => !before.some((p) => p.some((q, k) => k && Math.abs(q[0] - x) < 6 && Math.abs(q[1] - z) < 6 && segDist(x, z, ...p[k - 1], ...q)[0] < PATH_HALF + 0.3));
      // Potholes want the hammer, so the first few legs have none.
      const holesIn = []; if (i > 1) for (let s = 9; s < len - 6; s += 13 + rng() * 9) { let t = s, k = 1; while (k < line.length - 1 && t > Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1])) { t -= Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]); k++; } const [x, z] = line[k], o = (rng() - 0.5) * 1.2; if (mine(x + o, z + o)) holesIn.push(['pothole', x + o, z + o, rng() * 6]); }
      const m = line.slice(Math.floor(line.length / 2)).find((q) => mine(q[0], q[1])) ?? line[Math.floor(line.length / 2)];
      course.legs.push({
        id: lawn + n, leg: n, path: true, name: `Cart path, ${n === final ? 'the way home' : `leg ${n}`}`, seed: d.seed + 700, pay: d.pay, tough: 1, tee: line[0], turn: 0, line, len, noBin: true, trailer: [m[0], m[1]], flower: 'daisy', landmark: 'path', mark: [0, 400],
        spine: line.map(([x, z]) => [x, z, PATH_HALF]), tall: 0, leaves: 0, leafPay: 0, finds: [], objects: holesIn, skip: (x, z) => !mine(x, z) || all.some((q) => Math.abs(q.tee[0] - x) < 320 && edgeDistance(q, x, z) > 0),
      });
    }
  }
  void grounds; course.areas.push(...course.legs);
}
