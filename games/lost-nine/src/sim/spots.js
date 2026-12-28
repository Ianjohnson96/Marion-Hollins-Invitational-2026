import { blobEdge, edgeDistance, greenOf, pondEdge, segDist } from './hole.js';
import { makeRng } from './rng.js';

/** How far in from the edge each thing likes to stand, and the room it wants round it. */
const LIKES = { sprinkler: [2.2, 1], fence: [1, 2.4], bench: [1.5, 1.4], turf: [2.4, 2.2], pile: [1, 0.9] };

/**
 * Find a place on one hole for everything that needs mending there. Always the same places, clear of whatever is already standing.
 * @returns {{mends: any[][], bare: number[][]}} mends are [type, x, z, turn, plank pile or null, length]; bare patches are [x, z, radius]
 */
export function spotsFor(def, broken) {
  const rng = makeRng(def.seed * 7 + 3), sp = def.spine, mends = [], bare = [], taken = [], [gx, gz, gr] = greenOf(def);
  const free = (x, z, r, far = 0) => edgeDistance(def, x, z) > 0.5 && !(def.pond && pondEdge(def.pond, x, z, def.seed) > -r - 0.6) && !(def.bunkers ?? []).some((b) => blobEdge(b, x, z, def.seed + 21, 0) > -r - 0.4) && !(def.brambles ?? []).some((b) => blobEdge(b, x, z, def.seed + 41, 0) > -r * 0.4)
    && Math.hypot(x - gx, z - gz) > gr - 1 + r && Math.hypot(x - def.tee[0], z - def.tee[1]) > 6 + r && Math.hypot(x - def.trailer[0], z - def.trailer[1]) > 2.2 + r && Math.hypot(x - def.mark[0], z - def.mark[1]) > (def.foot || 1) + r + 0.4
    && !(def.objects ?? []).some((o) => Math.hypot(o[1] - x, o[2] - z) < 1.3 + r) && !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < Math.max(q + r + 0.4, far))
    && !(def.plazas ?? []).some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + r) && !(def.paths ?? []).some((path) => path.some((q, i) => i && segDist(x, z, ...path[i - 1], ...q)[0] < def.pathWidth + r));
  /** The middle of the hole some way along it, and which way it runs there. */
  const along = (t) => { let left = t * (sp.length - 1); const i = Math.min(sp.length - 2, Math.floor(left)); left -= i; const a = sp[i], b = sp[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * left, a[1] + (b[1] - a[1]) * left, (b[0] - a[0]) / l, (b[1] - a[1]) / l, a[2] + (b[2] - a[2]) * left]; };
  const spot = (type, i, n) => {
    const [inset, room] = LIKES[type]; let best = null;
    for (let k = 0; k < 260; k++) {
      const [x, z, ux, uz, r] = along(0.14 + 0.72 * Math.min(1, Math.max(0, (i + rng() * (1 + k * 0.012) - k * 0.006) / n))), side = k % 2 ? 1 : -1, nx = -uz * side, nz = ux * side; let d = type === 'turf' ? rng() * r * 0.4 : r * (0.35 + rng() * 0.3);
      if (type === 'fence' || type === 'bench') { d = 0; while (d < 30 && edgeDistance(def, x + nx * (d + 0.25), z + nz * (d + 0.25)) > inset) d += 0.25; }
      const q = [x + nx * d, z + nz * d, Math.atan2(nx, nz)]; if (free(q[0], q[1], room, k < 150 ? 9 : 0)) { best = q; break; }
    }
    if (best) taken.push([best[0], best[1], room]); return best;
  };
  /** Planks wait a few steps away. */
  const pile = (x, z) => { for (let k = 0; k < 160; k++) { const a = rng() * 6.283, d = 3.6 + rng() * 2.4 + k * 0.03, q = [x + Math.cos(a) * d, z + Math.sin(a) * d]; if (edgeDistance(def, ...q) > 1 && free(q[0], q[1], 0.9)) { taken.push([...q, 0.9]); return q; } } return null; };

  if (broken.bridge && def.pond) { // Across the narrowest bay with dry land at both ends
    const [px, pz, R] = def.pond; let best = null, bd = 1e9;
    for (let a = 0; a < 6.283; a += 0.13) for (let d = R * 0.4; d < R * 1.05; d += 0.35) {
      const c = [px + Math.cos(a) * d, pz + Math.sin(a) * d], ax = -Math.sin(a), az = Math.cos(a); if (pondEdge(def.pond, ...c, def.seed) < 0.8) continue;
      const reach = (s) => { let l = 0; while (l < 20 && pondEdge(def.pond, c[0] + ax * l * s, c[1] + az * l * s, def.seed) > -0.7) l += 0.2; return l; }, f = reach(1), b = reach(-1), len = f + b, mid = [c[0] + ax * (f - b) / 2, c[1] + az * (f - b) / 2];
      const ends = [1, -1].map((s) => [mid[0] + ax * s * (len / 2 + 0.7), mid[1] + az * s * (len / 2 + 0.7)]); if (len > 11 || !ends.every(([x, z]) => edgeDistance(def, x, z) > 1.1 && !(def.objects ?? []).some((o) => Math.hypot(o[1] - x, o[2] - z) < 1.9) && Math.hypot(x - def.trailer[0], z - def.trailer[1]) > 3 && Math.hypot(x - def.mark[0], z - def.mark[1]) > (def.foot || 1) + 1.4)) continue;
      const q = Math.abs(len - 8); if (q < bd) { bd = q; best = [...mid, Math.atan2(ax, az), len, ends]; }
    }
    if (best) { const [x, z, rot, len, ends] = best; for (const e of ends) taken.push([...e, 1.4]); mends.push(['bridge', x, z, rot, pile(...ends[0]) ?? pile(...ends[1]), len]); }
  }
  for (const type of ['turf', 'fence', 'bench', 'sprinkler']) for (let i = 0, n = broken[type] ?? 0; i < n; i++) {
    const q = spot(type, i, n); if (!q) continue;
    if (type === 'turf') bare.push([q[0], q[1], 1.5 + rng() * 0.5]); else mends.push([type, ...q, type === 'sprinkler' ? null : pile(q[0], q[1]), type === 'fence' ? 4.2 : 0]);
  }
  mends.push(['cup', gx, gz, 0, null, 0]); return { mends, bare };
}

/** Bushes and young trees that have come up where nobody was looking, in clumps, a few on every hole. */
export function plantBushes(def) {
  const rng = makeRng(def.seed * 13 + 5), out = [], sp = def.spine, want = def.bushes ?? (def.grounds ? 9 : 12 + Math.round(sp.length * 1.2)), [gx, gz, gr] = greenOf(def), yard = def.yard;
  const clear = (x, z) => edgeDistance(def, x, z) > 0.9 && !(def.pond && pondEdge(def.pond, x, z, def.seed) > -1.2) && !(def.bunkers ?? []).some((b) => blobEdge(b, x, z, def.seed + 21, 0) > -0.8) && !(def.brambles ?? []).some((b) => blobEdge(b, x, z, def.seed + 41, 0) > -0.2)
    && (def.grounds ? Math.hypot(x, z - 10) > 9 : Math.hypot(x - gx, z - gz) > gr - 1.2 && Math.hypot(x - def.tee[0], z - def.tee[1]) > 5.5) && Math.hypot(x - def.trailer[0], z - def.trailer[1]) > 3 && Math.hypot(x - def.mark[0], z - def.mark[1]) > (def.foot || 1) + 1.2
    && !(yard && Math.abs(x - yard.x) < yard.hw + 1.5 && Math.abs(z - yard.z) < yard.hd + 1.5) && !(def.footprints ?? []).some(([a, b, w, d]) => Math.abs(x - a) < w + 1.6 && Math.abs(z - b) < d + 1.6)
    && ![...(def.objects ?? []), ...out].some((o) => Math.hypot(o[1] - x, o[2] - z) < 1.7) && !(def.mends ?? []).some((q) => Math.hypot(q[1] - x, q[2] - z) < 2.8 + (q[5] ?? 0) / 2 || (q[4] && Math.hypot(q[4][0] - x, q[4][1] - z) < 1.8)) && !(def.bare ?? []).some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + 1)
    && !(def.finds ?? []).some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.3) && !(def.plazas ?? []).some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + 0.8) && !(def.paths ?? []).some((path) => path.some((q, i) => i && segDist(x, z, ...path[i - 1], ...q)[0] < def.pathWidth + 0.8));
  for (let k = 0; k < 2600 && out.length < want; k++) {
    const i = Math.floor(rng() * (sp.length - 1)), t = rng(), a = sp[i], b = sp[i + 1], r = (a[2] + (b[2] - a[2]) * t) * (def.grounds ? Math.sqrt(rng()) : 0.35 + rng() * 0.6), w = rng() * 6.283, last = out.at(-1), clump = last && rng() < 0.55;
    const x = clump ? last[1] + (rng() - 0.5) * 6 : a[0] + (b[0] - a[0]) * t + Math.cos(w) * r, z = clump ? last[2] + (rng() - 0.5) * 6 : a[1] + (b[1] - a[1]) * t + Math.sin(w) * r;
    if (clear(x, z)) out.push([rng() < 0.32 ? 'sapling' : 'bush', x, z, rng() * 6.283]);
  }
  return out;
}
