import { PLAN, solids } from '../data/clubhouse.js';
import { blobEdge, createHole, edgeDistance, greenOf, pondEdge, segDist } from './hole.js';
import { createLeaves } from './leaves.js';
import { clamp, lerp, makeRng, noise2, smooth } from './rng.js';

/** How far into the woods you may wander, in metres. */
export const WOODS = 11;
/** By the sea you may go a little further, and get your feet wet. */
const BEACH = 18;
/** The height of the sea, on a course that has one. */
export const SEA_Y = -1.35;
/** Everything within this many metres of a hole is open rough, so neighbours share one piece of ground. */
export const PARK = 9;
const BORDER = 64, FAR = -60;
/** Which trees grow round each hole: share of round, slim, spreading and pine, and how thickly. */
const WOOD_MIX = {
  1: [6, 2, 3, 0, 1], 2: [0, 1, 1, 8, 0.75], 3: [2, 7, 2, 0, 0.9], 4: [3, 4, 2, 2, 0.8], 5: [1, 1, 2, 2, 0.5], 6: [4, 1, 6, 0, 1.05], 7: [3, 0, 8, 0, 1.15], 8: [1, 8, 0, 0, 0.6], 9: [5, 3, 4, 0, 1],
  10: [2, 0, 9, 0, 0.9], 11: [3, 3, 2, 0, 0.7], 12: [1, 6, 1, 2, 0.8], 13: [3, 3, 3, 2, 0.8], 14: [0, 1, 1, 9, 0.7], 15: [3, 1, 3, 6, 1.15], 16: [2, 7, 2, 0, 0.6], 17: [6, 1, 4, 0, 0.9], 18: [5, 3, 4, 1, 1], 19: [5, 1, 3, 1, 0.75],
};

const lands = new WeakMap();
/** The land under a whole course: heights, distance to the nearest open ground, trees. Shared by every game on it. */
function landOf(course) {
  const had = lands.get(course); if (had) return had;
  const { hub, legs } = course, holes = course.areas.filter((d) => !d.path), seed = course.seed;
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  const box = holes.map((h) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z, r] of h.spine) { a = Math.min(a, x - r); b = Math.min(b, z - r); c = Math.max(c, x + r); d = Math.max(d, z + r); } x0 = Math.min(x0, a); z0 = Math.min(z0, b); x1 = Math.max(x1, c); z1 = Math.max(z1, d); return [a, b, c, d]; });
  x0 = Math.floor(x0 - BORDER); z0 = Math.floor(z0 - BORDER); const w = Math.ceil(x1 + BORDER - x0) + 1, h = Math.ceil(z1 + BORDER - z0) + 1;
  const ground = new Float32Array(w * h), open = new Float32Array(w * h), nearest = new Uint8Array(w * h), way = new Float32Array(w * h).fill(99);
  for (const { line } of legs) for (let k = 1; k < line.length; k++) { const [a, b] = [line[k - 1], line[k]]; for (let j = Math.floor(Math.min(a[1], b[1]) - z0) - 6; j <= Math.max(a[1], b[1]) - z0 + 7; j++) for (let i = Math.floor(Math.min(a[0], b[0]) - x0) - 6; i <= Math.max(a[0], b[0]) - x0 + 7; i++) { const c = j * w + i, d = segDist(x0 + i, z0 + j, ...a, ...b)[0]; if (d < way[c]) way[c] = d; } }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i, z = z0 + j, c = j * w + i; let e = FAR, own = 0, mine = -1e9;
    holes.forEach((d, k) => {
      const b = box[k], gap = Math.max(b[0] - x, x - b[2], b[1] - z, z - b[3]);
      if (gap > 46) { if (-gap > mine) { mine = -gap; own = k; } return; }
      const v = edgeDistance(d, x, z); if (v > mine) { mine = v; own = k; } e = Math.max(e, v);
    });
    const dh = Math.hypot(x - hub.x, z - hub.z);
    e = Math.max(e + PARK, 4 - way[c]); open[c] = e; nearest[c] = own + 1;

    let y = 0.45 + (noise2(x * 0.035, z * 0.035, seed) - 0.5) * 2.6 + (noise2(x * 0.11, z * 0.11, seed + 7) - 0.5) * 0.5;
    // The woods rise gently, so every hole sits in its own shallow valley.
    y += smooth(2, 34, -e) * (4.5 + noise2(x * 0.03, z * 0.03, seed + 3) * 5) + smooth(30, 60, -e) * 7;
    // By the sea: a ridge of dunes, then a beach, then nothing but water.
    if (course.shore) y = 0.9 + (noise2(x * 0.035, z * 0.035, seed) - 0.5) * 1.5 + (noise2(x * 0.13, z * 0.13, seed + 7) - 0.5) * 0.45 + smooth(1, 7, -e) * smooth(15, 9, -e) * (Math.max(0, noise2(x * 0.06, z * 0.06, seed + 3) - 0.42) * 6.5 - 0.3) - smooth(9, 36, -e) * 8.5;
    y = lerp(y, 0.6, smooth(hub.r + 5, hub.r - 8, dh));
    holes.forEach((d, k) => {
      const b = box[k]; if (x < b[0] - 9 || x > b[2] + 9 || z < b[1] - 9 || z > b[3] + 9) return;
      if (d.grounds) return;
      const [gx, gz, gr] = greenOf(d);
      y = lerp(y, 0.75 + (x - gx) * 0.012 + (noise2(x * 0.16, z * 0.16, seed + 5) - 0.5) * 0.35, smooth(gr + 5, gr - 3, Math.hypot(x - gx, z - gz)));
      y = lerp(y, 0.55, smooth(6, 3, Math.hypot(x - d.tee[0], z - d.tee[1])));
      if (d.pond) { const q = -pondEdge(d.pond, x, z, d.seed); y = lerp(y, 0.16, smooth(6, 0.8, q)); y = lerp(y, -1.15, smooth(0.8, -3.6, q)); }
      for (const q of d.bunkers ?? []) y -= 0.55 * smooth(-0.7, 1.3, blobEdge(q, x, z, d.seed + 21));
    });
    ground[c] = y;
  }

  const read = (a) => (x, z) => {
    const fx = clamp(x - x0, 0, w - 1.001), fz = clamp(z - z0, 0, h - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const p = a[j * w + i], q = a[j * w + i + 1], r = a[(j + 1) * w + i], s = a[(j + 1) * w + i + 1];
    return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v;
  };
  const y = read(ground), edge = read(open), at = (a, x, z) => a[clamp(Math.round(z - z0), 0, h - 1) * w + clamp(Math.round(x - x0), 0, w - 1)], near = (x, z) => at(nearest, x, z), pathway = (x, z) => at(way, x, z);

  // Thick round the outside, thinning with distance because nobody walks back there. Between the holes, only a tree here and there.
  const rng = makeRng(seed + 23), trees = [], GAP = 3.5, hash = new Map(), gap = (x, z) => { let m = -99; for (let k = 0; k < holes.length; k++) { const b = box[k]; if (x < b[0] - 12 || x > b[2] + 12 || z < b[1] - 12 || z > b[3] + 12) continue; m = Math.max(m, edgeDistance(holes[k], x, z)); } return -m; };
  for (let z = z0 + 6; z < z0 + h - 6; z += GAP) for (let x = x0 + 6; x < x0 + w - 6; x += GAP) {
    const px = x + rng() * GAP * 0.8, pz = z + rng() * GAP * 0.8, e = -edge(px, pz), luck = rng(), size = rng(), turn = rng() * 6.28; let pick = rng();
    if (e > 56 || pathway(px, pz) < 3) continue; const id = near(px, pz), mix = (course.woods ?? WOOD_MIX)[id] ?? WOOD_MIX[1]; if (course.shore && (e > 9 || noise2(px * 0.05, pz * 0.05, seed + 41) < 0.52)) continue;
    if (e < 0.6) { if (luck > 0.15 * mix[4] || gap(px, pz) < 2.6) continue; } else if (luck > (e < 9 ? 0.8 : e < 20 ? 0.36 : e < 38 ? 0.17 : 0.1) * (e < 20 ? mix[4] : 1)) continue;
    if (Math.hypot(px - hub.x, pz - hub.z) < hub.r + 4 || holes.some((d) => Math.hypot(px - d.mark[0], pz - d.mark[1]) < (d.foot || 4) + 2.6 || (!d.grounds && Math.hypot(px - d.tee[0], pz - d.tee[1]) < 7))) continue;
    pick *= mix[0] + mix[1] + mix[2] + mix[3]; let kind = 0; while (kind < 3 && (pick -= mix[kind]) > 0) kind++;
    trees.push({ x: px, z: pz, y: y(px, pz) - 0.1, s: 0.8 + size * 0.55, turn, kind, hole: id, e });
  }
  for (const t of trees) { const k = `${Math.floor(t.x / 4)},${Math.floor(t.z / 4)}`; if (!hash.has(k)) hash.set(k, []); hash.get(k).push(t); }
  const treesNear = (x, z, f) => { const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = hash.get(`${i + a},${j + b}`); if (l) for (const t of l) f(t); } };
  // Ways to walk: points along holes and cart paths, joined where they pass close by.
  const pts = [[hub.x, hub.z]], links = [[]], join = (a, b) => { const d = Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]); links[a].push([b, d]); links[b].push([a, d]); };
  for (const line of [...course.holes.map((d) => d.spine), ...legs.map((l) => l.line)]) {
    let last = -1;
    line.forEach((q, i) => { const n = i ? Math.max(1, Math.round(Math.hypot(q[0] - line[i - 1][0], q[1] - line[i - 1][1]) / 7)) : 1; for (let k = 1; k <= n; k++) { const t = k / n, a = line[i - 1] ?? q; pts.push([a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t]); links.push([]); if (last >= 0) join(last, pts.length - 1); last = pts.length - 1; } });
  }
  for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) if (Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]) < (a ? 12 : 34)) join(a, b);
  /** A path on open ground from one place to another, as points. */
  const route = (ax, az, bx, bz) => {
    const close = (x, z) => { let k = 0, bd = 1e9; pts.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; k = i; } }); return k; };
    const from = close(ax, az), to = close(bx, bz), far = pts.map(() => Infinity), back = pts.map(() => -1), open = new Set([from]); far[from] = 0;
    while (open.size) { let c = -1; for (const i of open) if (c < 0 || far[i] < far[c]) c = i; open.delete(c); if (c === to) break; for (const [n, d] of links[c]) if (far[c] + d < far[n]) { far[n] = far[c] + d; back[n] = c; open.add(n); } }
    const out = [[bx, bz]]; for (let c = to; c >= 0 && c !== from; c = back[c]) out.unshift(pts[c]); return out;
  };
  const L = { x0, z0, w, h, y, edge, near, pathway, trees, treesNear, route };
  lands.set(course, L); return L;
}

/** Does a straight line pass through a building? */
function crosses(b, r, ax, az, bx, bz) {
  let t0 = 0, t1 = 1;
  for (const [p, q, c, e] of [[ax, bx - ax, b.x, b.hw + r], [az, bz - az, b.z, b.hd + r]]) {
    if (Math.abs(q) < 1e-6) { if (Math.abs(p - c) >= e) return false; continue; }
    const u = (c - e - p) / q, v = (c + e - p) / q; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 < t1;
}

/** Every corner a walker can turn at, how far each is from every other on foot, and which to make for first. */
function cornersOf(boxes) {
  const at = boxes.flatMap((b) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [b.x + i * (b.hw + 0.8), b.z + j * (b.hd + 0.8)])).filter(([x, z]) => boxes.every((b) => Math.abs(x - b.x) > b.hw + 0.32 || Math.abs(z - b.z) > b.hd + 0.32)), n = at.length;
  const far = at.map((a, i) => at.map((b, k) => (i === k ? 0 : boxes.some((q) => crosses(q, 0.2, ...a, ...b)) ? Infinity : Math.hypot(a[0] - b[0], a[1] - b[1])))), via = far.map((row) => row.map((_, k) => k));
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (far[i][k] + far[k][j] < far[i][j]) { far[i][j] = far[i][k] + far[k][j]; via[i][j] = via[i][k]; }
  return { at, far, via };
}

/** Landmarks you cannot walk through, and how big round they are. */
const SOLID = { boat: 2, boathouse: 2, junktower: 2, chapel: 2, treehouse: 1.3, windmill: 2.6, cider: 2.2, greenhouse: 2.4, flamingo: 0.6, bus: 1.9, volcano: 3.6, dinosaur: 1.5, saucer: 1.2, bigball: 1.4,
  lighthouse: 2.1, castle: 2.6, wreck: 2.8, helter: 1.9, crane: 1.5, whale: 2.6, icecream: 1.9, lobster: 2, fort: 2.6, submarine: 2.4, mermaid: 1.8, wheel: 1.6, bell: 1.3 };

/** One course with its holes, its lawn and its cart paths, in whatever state the save says. */
export function createWorld(course, saved = {}) {
  const land = landOf(course), B = [...Object.values(course.buildings), ...Object.values(course.stations)];
  const holes = course.areas.map((d) => createHole(d, saved[d.id]?.grid ?? null));
  for (const h of holes) { h.y = land.y; h.leaves = createLeaves(h, saved[h.def.id]?.leaves ?? null); }
  // Things too big to walk through. Buildings are boxes; the rest are round.
  const round = [...B.filter((b) => b.round).map((b) => [b.x, b.z, b.hw - 0.3]), ...course.holes.filter((d) => SOLID[d.landmark]).map((d) => [d.mark[0], d.mark[1], SOLID[d.landmark]])];
  const boxes = B.filter((b) => !b.round), corners = cornersOf(boxes), club = course.buildings.club, floor = club && Math.min(land.y(club.x - club.hw, club.z), land.y(club.x + club.hw, club.z), land.y(club.x, club.z + club.hd), land.y(club.x, club.z)) - 0.04 + PLAN.floor; let inner = /** @type {number[][]} */ ([]);
  const bridges = holes.flatMap((h) => h.mends.filter((o) => o.type === 'bridge').map((o) => { const s = Math.sin(o.rot), c = Math.cos(o.rot), l = o.len / 2 + 0.7, a = land.y(o.x - s * l, o.z - c * l), b = land.y(o.x + s * l, o.z + c * l); return { o, s, c, l, /** height of the deck this far along from the middle */ h: (v) => { const t = (v / l + 1) / 2; return a + (b - a) * t + 0.06 + 2.2 * t * (1 - t); } }; }));
  return {
    ...land, course, /** how far past the open ground you may walk */ reach: course.shore ? BEACH : WOODS, holes, round, boxes, bridges,
    /** What the walls and furniture of the clubhouse are now. */ open(built) { inner = solids(built); },
    /** Height of a floor or a mended bridge under a point, or null. A bridge climbs a little in the middle. */
    deck(x, z) { if (club && Math.abs(x - club.x) < PLAN.x && z < club.z + PLAN.porch && z > club.z + PLAN.back) return floor; for (const q of bridges) { if (!q.o.done) continue; const dx = x - q.o.x, dz = z - q.o.z, v = dx * q.s + dz * q.c; if (Math.abs(v) > q.l || Math.abs(dx * q.c - dz * q.s) > 0.95) continue; return q.h(v); } return null; },
    byId: (n) => holes[n - 1],
    /** The hole under a point, if any. */
    at: (x, z) => holes.find((h) => h.inside(x, z)) ?? null,
    /** Where to step next to get from a to b without walking through a building. */
    around(ax, az, bx, bz, r = 0.15) {
      if (!boxes.some((b) => Math.hypot(ax - b.x, az - b.z) < 40 && crosses(b, r, ax, az, bx, bz))) return [bx, bz];
      const { at, far, via } = corners, clear = (px, pz, qx, qz) => !boxes.some((b) => crosses(b, 0.1, px, pz, qx, qz)), end = at.map((c) => (clear(c[0], c[1], bx, bz) ? Math.hypot(c[0] - bx, c[1] - bz) : Infinity)); let best = null, bd = Infinity;
      at.forEach((c, i) => { const near = Math.hypot(c[0] - ax, c[1] - az); if (near >= bd || !clear(ax, az, ...c)) return; for (let k = 0; k < at.length; k++) { const q = near + far[i][k] + end[k]; if (q < bd) { bd = q; best = near < Math.max(0.35, r) ? (i === k ? [bx, bz] : at[via[i][k]]) : c; } } });
      return best ?? [bx, bz];
    },
    /** Keep a walker of radius r out of trunks and walls. */
    collide(p, r = 0.3, onFoot = false) {
      const push = (x, z, R) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < R && d > 1e-4) { p.x = x + dx / d * R; p.z = z + dz / d * R; } };
      land.treesNear(p.x, p.z, (t) => push(t.x, t.z, 0.34 * t.s + r));
      for (const [x, z, R] of round) push(x, z, R + r);
      this.walls(p, r, onFoot);
    },
    walls(p, r, onFoot = false) {
      for (const b of boxes) {
        if (onFoot && b === club) { if (Math.abs(p.x - b.x) < b.hw + 1 && Math.abs(p.z - b.z) < b.hd + 1) for (const [x, z, hw, hd] of inner) keepOut(p, r, b.x + x, b.z + z, hw, hd); continue; }
        keepOut(p, r, b.x, b.z, b.hw, b.hd);
      }
    },
  };
}
/** Push a round walker out of a box by the shortest way. Corners are rounded, so nobody catches on a door frame. */
function keepOut(p, r, x, z, hw, hd) {
  const dx = p.x - x, dz = p.z - z, ix = hw - Math.abs(dx), iz = hd - Math.abs(dz);
  if (ix > 0 && iz > 0) { if (ix < iz) p.x = x + Math.sign(dx || 1) * (hw + r); else p.z = z + Math.sign(dz || 1) * (hd + r); return; }
  const nx = dx - Math.max(-hw, Math.min(hw, dx)), nz = dz - Math.max(-hd, Math.min(hd, dz)), d = Math.hypot(nx, nz); if (d < r && d > 1e-6) { p.x += nx / d * (r - d); p.z += nz / d * (r - d); }
}
