import { makeRng, noise2, clamp, lerp, smooth } from './rng.js';

export const CELL = 0.25;
/** The share of the short grass on each sheet that has stayed short. Nobody has been here since 1987. */
const THICK = 0.7;
const TAU = Math.PI * 2;

/** What can be lying on a cell. */
export const K = { NONE: 0, WEED: 1, TALL: 2, BRAMBLE: 3, SAND: 4, ALGAE: 5, DIRT: 6, /** grass and moss over a cart path */ MOSS: 7, /** scorched ground that wants turf */ BARE: 8, /** sand blown over the grass */ DRIFT: 9 };
export const STAGES = [0, 1, 3, 4, 2, 1, 3, 2, 1, 2];
/** Bag space taken by one cell, for one stage cleared. */
export const UNITS = [0, 0.02, 0.02, 0.028, 0.05, 0.075, 0.03, 0.03, 0.05, 0.03];
/** Surfaces. */
export const S = { OUT: 0, FAIRWAY: 1, GREEN: 2, TEE: 3, FRINGE: 4, BUNKER: 5, WATER: 6, PATH: 7 };

/** Grid jobs, in the order the scorecard lists them. */
export const JOBS = {
  weeds: { name: 'Weeds', kinds: [K.WEED, K.TALL], weight: 5 },
  leaves: { name: 'Leaves', weight: 2 },
  brambles: { name: 'Brambles', kinds: [K.BRAMBLE], weight: 2 },
  sand: { name: 'Bunkers', kinds: [K.SAND], weight: 1.5 },
  drifts: { name: 'Sand drifts', kinds: [K.DRIFT], weight: 1.5 },
  pond: { name: 'Pond', kinds: [K.ALGAE], weight: 2.5 },
  paths: { name: 'Paths', kinds: [K.DIRT], weight: 2 },
  growth: { name: 'Overgrowth', lawn: 'The yard', kinds: [K.MOSS], weight: 5 },
  holes: { name: 'Potholes', types: ['pothole'], weight: 1.5 },
  logs: { name: 'Bushes', types: ['bush', 'sapling', 'log'], weight: 2 },
  junk: { name: 'Junk', types: ['fridge', 'tyres', 'trolley', 'sofa', 'tv', 'bath', 'gnome', 'barrel', 'pumpkin', 'flamingo', 'pot', 'crate', 'anchor', 'dinghy', 'buoy', 'deckchair', 'bucket', 'cone', 'ring', 'cannonball'], weight: 2 },
  moles: { name: 'Molehills', types: ['mole'], weight: 2 },
  sprinklers: { name: 'Sprinklers', mends: ['sprinkler'], weight: 1 },
  repairs: { name: 'Repairs', mends: ['bridge', 'fence', 'bench'], weight: 1 },
  turf: { name: 'Bare patches', kinds: [K.BARE], weight: 1 },
  flag: { name: 'Cup and flag', mends: ['cup'], weight: 0.6 },
};
/** How much of a job counts as finished. Chasing the last strays is no fun, and leaves have the most of them. */
export const doneAt = (id) => (id === 'leaves' ? 0.86 : JOBS[id].mends ? 0.999 : 0.95);

/** What a chore is called on this hole: a course may have its own word for it. */
export const jobName = (id, def) => def?.jobNames?.[id] ?? ((def?.grounds && JOBS[id].lawn) || JOBS[id].name);

export const OBJECTS = {
  /** bulk: how much of the bag it fills */ bush: { hp: 5, r: 0.6, pay: 4, solid: true, tool: 'cut', bulk: 0.8 }, sapling: { hp: 8, r: 0.35, pay: 6, solid: true, tool: 'cut', bulk: 1 },
  log: { hp: 14, r: 1.2, pay: 9, solid: true, tool: 'cut', bulk: 1.2 },
  fridge: { hp: 7, r: 0.6, pay: 9, solid: true, tool: 'hammer' },
  tyres: { hp: 4, r: 0.6, pay: 5, solid: true, tool: 'hammer' },
  trolley: { hp: 5, r: 0.6, pay: 7, solid: true, tool: 'hammer' },
  sofa: { hp: 6, r: 0.9, pay: 8, solid: true, tool: 'hammer' },
  tv: { hp: 3, r: 0.5, pay: 6, solid: true, tool: 'hammer' },
  bath: { hp: 8, r: 0.9, pay: 10, solid: true, tool: 'hammer' },
  gnome: { hp: 1, r: 0.35, pay: 14, solid: true, tool: 'hammer' },
  barrel: { hp: 5, r: 0.5, pay: 7, solid: true, tool: 'hammer' },
  pumpkin: { hp: 2, r: 0.5, pay: 6, solid: true, tool: 'hammer' },
  flamingo: { hp: 1, r: 0.3, pay: 5, solid: true, tool: 'hammer' },
  // Washed up by the sea
  pot: { hp: 4, r: 0.45, pay: 6, solid: true, tool: 'hammer' }, crate: { hp: 5, r: 0.55, pay: 8, solid: true, tool: 'hammer' }, anchor: { hp: 9, r: 0.8, pay: 12, solid: true, tool: 'hammer' }, dinghy: { hp: 8, r: 1, pay: 11, solid: true, tool: 'hammer' }, buoy: { hp: 4, r: 0.5, pay: 7, solid: true, tool: 'hammer' },
  deckchair: { hp: 2, r: 0.5, pay: 5, solid: true, tool: 'hammer' }, bucket: { hp: 1, r: 0.35, pay: 6, solid: true, tool: 'hammer' }, cone: { hp: 3, r: 0.5, pay: 8, solid: true, tool: 'hammer' }, ring: { hp: 1, r: 0.55, pay: 5, solid: true, tool: 'hammer' }, cannonball: { hp: 6, r: 0.35, pay: 9, solid: true, tool: 'hammer' },
  pothole: { hp: 2, r: 0.6, pay: 7, solid: false, tool: 'hammer' },
  mole: { hp: 2, r: 0.5, pay: 1.6, solid: false, tool: 'hammer' },
};

/** Things to put right by holding E: seconds of work, how near you must be, and what it pays. `wood` needs planks fetching first. */
export const MENDS = {
  sprinkler: { name: 'broken sprinkler', work: 2.2, r: 2, pay: 12 }, fence: { name: 'broken fence', work: 2.4, r: 2.1, pay: 14, wood: true }, bench: { name: 'broken bench', work: 2, r: 1.9, pay: 14, wood: true },
  bridge: { name: 'broken bridge', work: 5, r: 2.6, pay: 45, wood: true }, cup: { name: 'cup and flag', work: 2.4, r: 2.2, pay: 20 },
};

export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return [Math.hypot(px - ax - dx * t, pz - az - dz * t), t];
}

/** Metres inside the playable edge (positive) or outside it (negative). */
export function edgeDistance(def, x, z) {
  let best = -1e9;
  const sp = def.spine;
  for (let i = 0; i + 1 < sp.length; i++) {
    const [d, t] = segDist(x, z, sp[i][0], sp[i][1], sp[i + 1][0], sp[i + 1][1]);
    const e = t * t * (3 - 2 * t);
    best = Math.max(best, lerp(sp[i][2], sp[i + 1][2], e) - d);
  }
  return best + (noise2(x * 0.22, z * 0.22, def.seed) - 0.5) * (def.path ? 0.5 : 2.2);
}

export const blobEdge = (b, x, z, seed, wobble = 0.9) =>
  b[2] - Math.hypot(x - b[0], z - b[1]) + (noise2(x * 0.7, z * 0.7, seed) - 0.5) * wobble;

/** Metres inside the water, with bays and headlands rather than a circle. */
export function pondEdge(p, x, z, seed) {
  const dx = x - p[0], dz = z - p[1], d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
  const bank = p[2] * (0.92 + 0.13 * Math.sin(a * 2 + seed) + 0.09 * Math.sin(a * 3 + seed * 2.3) + 0.045 * Math.sin(a * 7 + seed));
  return Math.min(bank, p[2] * 1.12) - d;
}

export const greenOf = (def) => def.spine[def.spine.length - 1];

export const WATER_Y = -0.12;

/** Where a world point falls on the hole's own sheet: [across, along], tee at 0,0 and playing towards -z. */
export function toSheet(def, x, z) {
  const dx = x - def.tee[0], dz = z - def.tee[1], c = Math.cos(def.turn), s = -Math.sin(def.turn);
  return [dx * c + dz * s, -dx * s + dz * c];
}

/** The parts of a hole that never change. Worked out once, then shared by every game. */
const layouts = new WeakMap();
function layoutOf(def) {
  const had = layouts.get(def); if (had) return had;
  const pad = 3;
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const [x, z, r] of def.spine) {
    minX = Math.min(minX, x - r - pad); maxX = Math.max(maxX, x + r + pad);
    minZ = Math.min(minZ, z - r - pad); maxZ = Math.max(maxZ, z + r + pad);
  }
  // Whole metres and whole blocks, so every hole lines up with the picture of the course on the graphics card.
  const x0 = Math.floor(minX), z0 = Math.floor(minZ);
  const W = Math.ceil((maxX - x0) / 2) * 8, H = Math.ceil((maxZ - z0) / 2) * 8, n = W * H;
  const surface = new Uint8Array(n), kind = new Uint8Array(n), full = new Uint8Array(n), base = new Float32Array(n), dir = new Uint8Array(n);
  const [gx, gz, gr] = greenOf(def), pond = def.pond ?? null;

  /** The floor of the maintenance yard: old concrete, under thirty years of grass. */
  const inYard = (x, z) => { const y = def.yard; if (!y) return false; const r = 2.4, dx = Math.max(0, Math.abs(x - y.x) - y.hw + r), dz = Math.max(0, Math.abs(z - y.z) - y.hd + r); return Math.hypot(dx, dz) < r + (noise2(x * 0.6, z * 0.6, def.seed + 61) - 0.5) * 0.7; };
  const onPath = (x, z) => {
    let best = 1e9;
    for (const path of def.paths ?? []) for (let i = 0; i + 1 < path.length; i++) best = Math.min(best, segDist(x, z, ...path[i], ...path[i + 1])[0] - def.pathWidth);
    for (const p of def.plazas ?? []) best = Math.min(best, Math.hypot(x - p[0], z - p[1]) - p[2]);
    return best < 0;
  };
  // Tall weeds go where the noise is highest, so the share comes out as asked.
  const tallNoise = (x, z, along) => noise2(x * 0.13, z * 0.13, def.seed + 31) + smooth(-3, -10, along) * smooth(-26, -12, along) * 0.35;
  const sample = [], tall = new Float32Array(n);
  // A cart path is long and thin, so follow it rather than search the whole box.
  if (def.path) for (let k = 1; k < def.spine.length; k++) {
    const [ax, az, r] = def.spine[k - 1], [bx, bz] = def.spine[k], lo = (a, b, o) => Math.floor((Math.min(a, b) - r - 0.4 - o) / CELL), hi = (a, b, o) => Math.ceil((Math.max(a, b) + r + 0.4 - o) / CELL);
    for (let j = lo(az, bz, z0); j <= hi(az, bz, z0); j++) for (let i = lo(ax, bx, x0); i <= hi(ax, bx, x0); i++) {
      const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL, c = j * W + i, v = noise2(x * 0.8, z * 0.8, def.seed + 51);
      if (surface[c] || segDist(x, z, ax, az, bx, bz)[0] > r + (v - 0.5) * 0.3 || def.skip(x, z)) continue; surface[c] = S.PATH; kind[c] = K.MOSS; base[c] = v;
    }
  }
  else for (let bj = 0; bj < H; bj += 8) for (let bi = 0; bi < W; bi += 8) {
    if (edgeDistance(def, x0 + bi * CELL + 1, z0 + bj * CELL + 1) < -3.6) continue; // A block well outside
    for (let j = bj; j < bj + 8; j++) for (let i = bi; i < bi + 8; i++) {
      const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL, c = j * W + i, e = edgeDistance(def, x, z);
      if (e <= 0) continue;
      const [ax, az] = toSheet(def, x, z);
      let s = e < 1.3 ? S.FRINGE : S.FAIRWAY;
      if (def.footprints?.some(([a, b, w, d, round]) => (round ? Math.hypot(x - a, z - b) < w : Math.abs(x - a) < w && Math.abs(z - b) < d))) continue;
      if (def.grounds) { /* no tee, no green */ } else if (Math.hypot(x - gx, z - gz) < gr - 2.2) s = S.GREEN;
      else if (Math.abs(ax) < 2.6 && az > -3.2 && az < 4) s = S.TEE;
      if (pond && pondEdge(pond, x, z, def.seed) > 0) s = S.WATER;
      const court = inYard(x, z); if (court || (def.paths && s !== S.WATER && onPath(x, z))) s = S.PATH;
      else if (s !== S.WATER) for (const b of def.bunkers ?? []) if (blobEdge(b, x, z, def.seed + 21) > 0) s = S.BUNKER;
      surface[c] = s; if (def.stands?.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.1)) continue;
      if (def.bare && (s === S.FAIRWAY || s === S.FRINGE) && def.bare.some((q) => blobEdge(q, x, z, def.seed + 71, 0.7) > 0)) kind[c] = K.BARE;
      else if (def.drifts && (s === S.FAIRWAY || s === S.FRINGE || s === S.GREEN) && def.drifts.some((q) => blobEdge(q, x, z, def.seed + 81, 1.3) > 0)) kind[c] = K.DRIFT;
      else if (s === S.WATER) kind[c] = K.ALGAE;
      else if (s === S.PATH) kind[c] = court ? K.MOSS : K.DIRT;
      else if (s === S.BUNKER) kind[c] = K.SAND;
      else {
        kind[c] = (def.brambles ?? []).some((q) => blobEdge(q, x, z, def.seed + 41) > 0) ? K.BRAMBLE : K.WEED;
        if (kind[c] === K.WEED) sample.push(tall[c] = tallNoise(x, z, az));
      }
      const v = noise2(x * 0.8, z * 0.8, def.seed + 51);
      base[c] = v; dir[c] = Math.floor(ax / 1.6) & 1 ? 128 : 0;
    }
  }
  sample.sort((a, b) => a - b);
  const cutoff = sample[Math.floor(sample.length * (1 - def.tall) * THICK)] ?? 9, facing = Math.round((((def.turn / TAU) % 1) + 1) % 1 * 256);
  const blockTotal = new Uint16Array((W / 8) * (H / 8));
  for (let c = 0; c < n; c++) {
    if (!kind[c]) continue;
    if (kind[c] === K.WEED && tall[c] > cutoff) kind[c] = K.TALL;
    full[c] = STAGES[kind[c]]; const v = base[c];
    base[c] = kind[c] === K.TALL ? 1.25 + v * 0.65 : kind[c] === K.WEED ? 0.35 + v * 0.4 : kind[c] === K.BRAMBLE ? 0.9 + v * 0.5 : kind[c] === K.MOSS ? 0.3 + v * 0.45 : kind[c] === K.BARE ? 0.03 : kind[c] === K.DRIFT ? 0.1 + v * 0.16 : 0.3;
    // The resting mow pattern, used where the course finishes itself.
    dir[c] = (dir[c] + facing) & 255;
    blockTotal[(Math.floor(c / W) >> 3) * (W / 8) + ((c % W) >> 3)] += full[c];
  }
  const L = { x0, z0, W, H, n, surface, kind, full, base, dir, blockTotal };
  layouts.set(def, L); return L;
}

/**
 * One hole of a placed course (see course.js).
 * @param {any} def
 * @param {{stage?:Uint8Array,dir?:Uint8Array,hp?:number[],moles?:number[][]}|null} [saved]
 */
export function createHole(def, saved = null) {
  const { x0, z0, W, H, n, surface, kind, full, base, blockTotal, dir: rest } = layoutOf(def);
  const stage = full.slice(), dir = rest.slice(), time = new Float32Array(n).fill(-9), [gx, gz] = greenOf(def);

  const rng = makeRng(def.seed + 101);
  const objects = (def.objects ?? []).map(([type, x, z, rot]) => ({ type, x, z, rot, hp: OBJECTS[type].hp, r: OBJECTS[type].r, v: rng() }));
  let spareMoles = 0;
  const moleSpot = (r = Math.random) => {
    for (let t = 0; t < 600; t++) {
      const x = x0 + r() * W * CELL, z = z0 + r() * H * CELL;
      const c = Math.floor((z - z0) / CELL) * W + Math.floor((x - x0) / CELL);
      if ((surface[c] === S.FAIRWAY || surface[c] === S.GREEN) && edgeDistance(def, x, z) > 1.5) return [x, z];
    }
    return [gx, gz];
  };
  if (def.moles) {
    spareMoles = Math.round(def.moles * 0.4);
    for (let i = 0; i < def.moles; i++) { const [x, z] = moleSpot(rng); objects.push({ type: 'mole', x, z, rot: rng() * 6, hp: OBJECTS.mole.hp, r: OBJECTS.mole.r, v: rng() }); }
  }

  /** Sprinklers, fences, benches, bridges, and the cup: t is seconds of work done. */
  const mends = (def.mends ?? []).map(([type, x, z, rot, pile, len], i) => { const done = !!saved?.mends?.[i]; return { type, x, z, rot, pile, len, t: 0, done, burst: done }; });

  const hole = {
    mends, def, W, H, x0, z0, touched: !!saved, /** counts changes, so a save can skip what has not moved */ changes: 0, dirs: 0, y: /** @type {(x:number,z:number)=>number} */ (() => 0), leaves: /** @type {any} */ (null), surface, kind, stage, full, base, dir, time, objects, spareMoles, moleSpot,
    /** job name -> { total, left } counted in stages */
    jobs: /** @type {Record<string, {total:number,left:number,done:boolean}>} */ ({}),
    /** What changed since the picture was last updated, as cell bounds. */
    dirty: /** @type {number[]|null} */ ([0, 0, W - 1, H - 1]),
    mark(i, j) { this.changes++; this.dirs++; const d = this.dirty; if (!d) { this.dirty = [i, j, i, j]; return; } if (i < d[0]) d[0] = i; if (j < d[1]) d[1] = j; if (i > d[2]) d[2] = i; if (j > d[3]) d[3] = j; },
    markAll() { this.changes++; this.dirs++; this.dirty = [0, 0, W - 1, H - 1]; },
    // Work left per 2 m block, so helpers can find it cheaply.
    bw: W / 8, bh: H / 8, blockTotal, blocks: /** @type {Uint16Array} */ (new Uint16Array(0)),

    idx(x, z) {
      const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL);
      return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i;
    },
    inside(x, z) { const c = this.idx(x, z); return c >= 0 && surface[c] !== S.OUT; },
    surfaceAt(x, z) { const c = this.idx(x, z); return c < 0 ? 0 : surface[c]; },
    edge: (x, z) => edgeDistance(def, x, z),

    /** Height of what stands on a cell now, in metres. */
    heightOf(c) {
      const k = kind[c], s = stage[c];
      if (!s) return 0;
      return base[c] * (s / full[c]);
    },

    /**
     * Clear cells under a rotated rectangle. `power` is how many extra stages one pass takes.
     * @returns {{cells:number, units:number, tall:number, touched:number}}
     */
    clearRect(kinds, x, z, angle, width, length, power, now, wait = 0.6) {
      const sin = Math.sin(angle), cos = Math.cos(angle), hw2 = width / 2, hl = length / 2;
      const r = Math.hypot(hw2, hl) + CELL;
      return this._clear(kinds, x, z, r, power, now, wait, angle, (dx, dz) =>
        Math.abs(dx * cos - dz * sin) <= hw2 && Math.abs(dx * sin + dz * cos) <= hl);
    },
    clearCircle(kinds, x, z, radius, power, now, wait = 0, angle = -1) {
      return this._clear(kinds, x, z, radius, power, now, wait, angle, (dx, dz) => dx * dx + dz * dz <= radius * radius);
    },
    _clear(kinds, x, z, r, power, now, wait, angle, hit) {
      const out = { cells: 0, units: 0, tall: 0, touched: 0, kind: 0, patches: /** @type {number[][]|null} */ (null) };
      const i0 = Math.max(0, Math.floor((x - r - x0) / CELL)), i1 = Math.min(W - 1, Math.floor((x + r - x0) / CELL));
      const j0 = Math.max(0, Math.floor((z - r - z0) / CELL)), j1 = Math.min(H - 1, Math.floor((z + r - z0) / CELL));
      const d8 = angle < 0 && angle !== -1 || angle >= 0 ? Math.round((((angle % TAU) + TAU) % TAU) / TAU * 256) & 255 : -1;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const c = j * W + i, k = kind[c];
          if (!k || !hit(x0 + (i + 0.5) * CELL - x, z0 + (j + 0.5) * CELL - z)) continue;
          if (!kinds.includes(k)) continue;
          out.touched++;
          if (!stage[c]) { if (d8 >= 0 && now - time[c] > 1.5) { dir[c] = d8; time[c] = now; this.mark(i, j); } continue; }
          if (stage[c] > 1 + power) out.tall++;
          if (now - time[c] < wait) continue;
          const take = Math.min(stage[c], 1 + power);
          stage[c] -= take; time[c] = now; this.touched = true;
          if (d8 >= 0) dir[c] = d8;
          const b = (j >> 3) * this.bw + (i >> 3); this.blocks[b] -= take;
          // A whole 2 m square come clean is worth a little fuss.
          if (!this.blocks[b] && blockTotal[b] > 50) (out.patches ??= []).push([x0 + (i >> 3) * 2 + 1, z0 + (j >> 3) * 2 + 1]);
          for (const id in this.jobs) { const J = JOBS[id]; if (J.kinds?.includes(k)) this.jobs[id].left -= take; }
          out.cells++; out.units += take * UNITS[k]; out.kind = k;
          this.mark(i, j);
        }
      }
      return out;
    },
    /** Finish a whole grid job. Returns the bag units that were left in it. */
    finishJob(id) {
      const kinds = JOBS[id].kinds; let units = 0;
      if (!kinds) return 0;
      for (let c = 0; c < n; c++) if (stage[c] && kinds.includes(kind[c])) {
        units += stage[c] * UNITS[kind[c]]; stage[c] = 0;
      }
      this.jobs[id].left = 0; this.markAll();
      this.blocks.fill(0); this.touched = true;
      for (let c = 0; c < n; c++) if (stage[c]) this.blocks[(Math.floor(c / W) >> 3) * this.bw + ((c % W) >> 3)] += stage[c];
      return units;
    },
    recount() {
      this.jobs = {};
      this.blocks = new Uint16Array(this.bw * this.bh);
      const by = new Float64Array(STAGES.length), left = new Float64Array(STAGES.length);
      for (let c = 0; c < n; c++) {
        if (!kind[c]) continue;
        by[kind[c]] += full[c]; left[kind[c]] += stage[c];
        if (stage[c]) this.blocks[(Math.floor(c / W) >> 3) * this.bw + ((c % W) >> 3)] += stage[c];
      }
      for (const id in JOBS) {
        const J = JOBS[id];
        let total = 0, l = 0;
        if (J.kinds) for (const k of J.kinds) { total += by[k]; l += left[k]; }
        else if (J.types) {
          for (const o of objects) if (J.types.includes(o.type)) { total++; if (o.hp > 0) l++; }
          if (id === 'moles') { l += this.spareMoles; total += this.spareMoles; }
        } else if (J.mends) { for (const o of mends) if (J.mends.includes(o.type)) { total++; if (!o.done) l++; } }
        else if (id === 'leaves') { total = def.leaves; l = def.leaves; }
        if (total > 0) this.jobs[id] = { total, left: l, done: false };
      }
    },
    /** Work within a few steps, straight on if possible. Cheap enough to ask constantly. */
    workNear(kinds, x, z, yaw) {
      const bi = Math.floor((x - x0) / 2), bj = Math.floor((z - z0) / 2), fx = -Math.sin(yaw), fz = -Math.cos(yaw); let best = null, bd = 9;
      for (let j = Math.max(0, bj - 1); j <= Math.min(this.bh - 1, bj + 1); j++) for (let i = Math.max(0, bi - 1); i <= Math.min(this.bw - 1, bi + 1); i++) {
        if (!this.blocks[j * this.bw + i]) continue;
        for (let q = 0; q < 64; q++) {
          const ci = i * 8 + (q & 7), cj = j * 8 + (q >> 3), c = cj * W + ci; if (!stage[c] || !kinds.includes(kind[c])) continue;
          const px = x0 + (ci + 0.5) * CELL, pz = z0 + (cj + 0.5) * CELL, dx = px - x, dz = pz - z, d = Math.hypot(dx, dz) || 0.01, v = d * (1.8 - (dx * fx + dz * fz) / d);
          if (v < bd) { bd = v; best = [px, pz]; }
        }
      }
      return best;
    },
    /** Nearest cell with one of `kinds` still to clear. */
    nearestWork(kinds, x, z, avoid = null) {
      const bi = Math.floor((x - x0) / 2), bj = Math.floor((z - z0) / 2);
      let best = null, bd = 1e9;
      for (let j = 0; j < this.bh; j++) for (let i = 0; i < this.bw; i++) {
        if (!this.blocks[j * this.bw + i]) continue;
        const d = (i - bi) ** 2 + (j - bj) ** 2 + (avoid?.(i, j) ?? 0);
        if (d >= bd) continue;
        for (let q = 0; q < 64; q++) {
          const ci = i * 8 + ((q * 5) & 7), cj = j * 8 + (q >> 3);
          if (ci >= W || cj >= H) continue;
          const c = cj * W + ci;
          if (stage[c] && kinds.includes(kind[c])) { bd = d; best = [x0 + (ci + 0.5) * CELL, z0 + (cj + 0.5) * CELL]; break; }
        }
      }
      return best;
    },
    progress(id) { const j = this.jobs[id]; return j ? 1 - Math.max(0, j.left) / j.total : 1; },
    /** The same, but counting each job as done when it would be ticked off, so the last percent is not a lie. */
    share() { let w = 0, p = 0; for (const id in this.jobs) { w += JOBS[id].weight; p += JOBS[id].weight * (this.jobs[id].done ? 1 : Math.min(1, this.progress(id) / doneAt(id))); } return w ? p / w : 1; },
    overall() {
      let w = 0, p = 0;
      for (const id in this.jobs) { w += JOBS[id].weight; p += JOBS[id].weight * this.progress(id); }
      return w ? p / w : 1;
    },
  };
  if (saved) {
    if (saved.stage?.length === n) stage.set(saved.stage.map((v, c) => Math.min(v, full[c])));
    if (saved.dir?.length === n) for (let c = 0; c < n; c++) if (stage[c] < full[c]) dir[c] = saved.dir[c];
    if (saved.moles) {
      for (const m of saved.moles) objects.push({ type: 'mole', x: m[0], z: m[1], rot: 0, hp: OBJECTS.mole.hp, r: OBJECTS.mole.r, v: 0.5 });
      hole.spareMoles = Math.max(0, hole.spareMoles - saved.moles.length);
    }
    saved.hp?.forEach((hp, i) => { if (objects[i]) objects[i].hp = hp; });
  }
  hole.recount();
  return hole;
}
